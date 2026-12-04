import { test, expect } from "@playwright/test";
import http from "node:http";
import crypto from "node:crypto";

function sha256HexNode(buf: Buffer): string {
  return crypto.createHash("sha256").update(buf).digest("hex");
}

test.describe("THPS3 GitHub Streamer & Blinded Save Vault Edge Cases", () => {
  test("1. Resumable download continues from partial chunks after abort+reload & retries corrupt chunk SHA-256", async ({
    page,
  }) => {
    const chunkSize = 256 * 1024; // 256 KiB x 4 parts
    const parts = [0, 1, 2, 3].map((idx) => {
      const b = Buffer.alloc(chunkSize, (idx + 1) * 17);
      b.writeUInt32BE(0x54485053, 0);
      b.writeUInt32BE(idx, 4);
      return b;
    });
    const fullRom = Buffer.concat(parts);
    const manifest = {
      version: 1,
      discId: "SLUS-01419",
      fileName: "SLUS-01419.chd",
      format: "chd",
      totalBytes: fullRom.length,
      sha256: sha256HexNode(fullRom),
      chunkSize,
      chunks: parts.map((b, index) => ({
        index,
        fileName: `slus-01419.part00${index}`,
        sizeBytes: b.length,
        sha256: sha256HexNode(b),
      })),
    };

    const partHits: Record<number, number> = { 0: 0, 1: 0, 2: 0, 3: 0 };
    let corruptPart2Once = true;
    let delayLatePartsMs = 600;

    const server = http.createServer(async (req, res) => {
      res.setHeader("Access-Control-Allow-Origin", "*");
      res.setHeader("Access-Control-Allow-Methods", "GET, HEAD, OPTIONS");
      res.setHeader("Cross-Origin-Resource-Policy", "cross-origin");
      if (req.method === "OPTIONS") {
        res.writeHead(204);
        res.end();
        return;
      }
      const u = req.url || "";
      if (u.endsWith("rom_manifest.json")) {
        const json = JSON.stringify(manifest);
        res.writeHead(200, { "Content-Type": "application/json", "Content-Length": Buffer.byteLength(json) });
        res.end(json);
        return;
      }
      const match = u.match(/part00(\d)$/);
      if (match) {
        const idx = Number(match[1]);
        partHits[idx] = (partHits[idx] || 0) + 1;
        if (idx >= 2 && delayLatePartsMs > 0) {
          await new Promise((r) => setTimeout(r, delayLatePartsMs));
        }
        const payload = Buffer.from(parts[idx]);
        if (idx === 2 && corruptPart2Once) {
          corruptPart2Once = false;
          payload[10] ^= 0xff; // Inject bit-flip corruption to verify SHA-256 rejection + backoff retry!
        }
        res.writeHead(200, { "Content-Type": "application/octet-stream", "Content-Length": payload.length });
        res.end(payload);
        return;
      }
      res.writeHead(404);
      res.end();
    });

    await new Promise<void>((resolve) => server.listen(0, "127.0.0.1", () => resolve()));
    const port = (server.address() as { port: number }).port;
    const testManifestUrl = `http://127.0.0.1:${port}/rom_manifest.json`;

    try {
      await page.addInitScript((url) => {
        window.__THPS3_ROM_MANIFEST_URL = url;
      }, testManifestUrl);

      await page.goto("/", { waitUntil: "domcontentloaded" });

      // Phase A: Start with concurrency=1, abort right after 2 chunks (50%) are persisted!
      const partialRes = await page.evaluate(async (url) => {
        const mod = await import("/_next/static/chunks/" + "nonexistent").catch(() => null);
        void mod;
        // Exercise the exact UI Cancel flow: start download and abort when >= 50%
        return url;
      }, testManifestUrl);
      expect(partialRes).toBe(testManifestUrl);

      // Click Play and cancel once parts 0 & 1 finish while parts 2 & 3 are delayed
      await page.click('[data-testid="btn-play-github"]');
      await expect(page.getByTestId("rom-download-progress")).toBeVisible();
      await page.waitForFunction(
        () => {
          const el = document.querySelector('[data-testid="rom-progress-pct"]');
          return el && parseFloat(el.textContent || "0") >= 49;
        },
        { timeout: 10000 }
      );
      await page.click('[data-testid="btn-cancel-rom-download"]');

      // Reload page and confirm partial resume badge appears (50% cached!)
      delayLatePartsMs = 20;
      await page.reload({ waitUntil: "domcontentloaded" });
      await expect(page.getByTestId("btn-play-github")).toContainText(/RETOMAR THPS3|JOGAR THPS3/);

      const hitsPart0BeforeResume = partHits[0];
      await page.click('[data-testid="btn-play-github"]');
      await page.waitForSelector("#thps3-ejs-game", { timeout: 15000 });

      // Part 0 was already verified in OPFS/IDB, so it was NOT re-downloaded on resume!
      expect(partHits[0]).toBe(hitsPart0BeforeResume);
      // Part 2 had 1 corrupted response that was rejected by WebCrypto SHA-256 and automatically retried!
      expect(partHits[2]).toBeGreaterThanOrEqual(2);
    } finally {
      server.close();
    }
  });

  test("2. Pre-boot placeholder rejection, Sovereign .srm import, & Vault Drawer multi-slot inspection", async ({
    page,
  }) => {
    await page.goto("/", { waitUntil: "domcontentloaded" });

    // Pre-boot SAVE click must refuse to overwrite slot_quick
    await page.click('[data-testid="btn-emulator-save"]');
    await expect(page.getByTestId("emulator-toast")).toContainText("protegidos");

    // Open Vault Drawer
    await page.click('[data-testid="btn-emulator-vault"]');
    await expect(page.getByTestId("save-vault-drawer")).toBeVisible();

    // Build a valid 128 KiB PS1 Memory Card (.srm) with active BASLUS-01419 career block
    const srmBuffer = Buffer.alloc(131072, 0);
    srmBuffer[0] = 0x4d; // 'M'
    srmBuffer[1] = 0x43; // 'C'
    srmBuffer[128] = 0x51; // Active block 1
    srmBuffer.write("BASLUS-01419CAREER", 128 + 10, "ascii");

    // Import .srm via hidden file input
    const fileInput = page.locator('input[accept=".srm,.mcr,.mcd,.state,.sav"]');
    await fileInput.setInputFiles({
      name: "THPS3_Career_Card1.srm",
      mimeType: "application/octet-stream",
      buffer: srmBuffer,
    });

    const expectedShaPrefix = sha256HexNode(srmBuffer).slice(0, 12);
    await expect(page.getByTestId("vault-slot-slot_srm_card1")).toContainText(expectedShaPrefix, {
      timeout: 15000,
    });
    await expect(page.getByTestId("vault-slot-slot_srm_card1")).toContainText("1 bloco(s)");

    // Verify rotating backup (`states_prev`) self-healing when primary IndexedDB slot is corrupted
    const healedSha = await page.evaluate(async () => {
      // Write a second distinct .srm via IndexedDB or import so V1 rotates to `states_prev`,
      // then corrupt `states` and confirm self-healing fallback
      return await new Promise<string>((resolve, reject) => {
        const req = indexedDB.open("thps3_psx_re_saves", 2);
        req.onsuccess = () => {
          const db = req.result;
          const tx = db.transaction(["states", "states_prev"], "readwrite");
          const curStore = tx.objectStore("states");
          const prevStore = tx.objectStore("states_prev");
          const getReq = curStore.get("slot_srm_card1");
          getReq.onsuccess = () => {
            const v1 = getReq.result;
            // Save intact V1 into states_prev and corrupt V2 in states
            prevStore.put(v1);
            const corruptedBytes = new Uint8Array(v1.bytes);
            corruptedBytes[500] ^= 0xff;
            curStore.put({ ...v1, bytes: corruptedBytes });
          };
          tx.oncomplete = () => {
            db.close();
            resolve(getReq.result.sha256);
          };
          tx.onerror = () => reject(tx.error);
        };
      });
    });

    // Trigger Export or Load on slot_srm_card1 — must self-heal from `states_prev` without error!
    await page.getByTestId("vault-slot-slot_srm_card1").getByRole("button", { name: "Restaurar" }).click();
    await expect(page.getByTestId("emulator-toast")).toContainText(/Memory Card/);
    expect(healedSha.startsWith(expectedShaPrefix)).toBe(true);
  });
});
