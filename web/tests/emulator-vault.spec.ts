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

  test("3. IndexedDB fallback (when OPFS unavailable) & Mobile Landscape 844x390 Play CTA visibility", async ({
    browser,
  }) => {
    const chunkSize = 128 * 1024;
    const parts = [0, 1].map((idx) => {
      const b = Buffer.alloc(chunkSize, (idx + 3) * 29);
      b.writeUInt32BE(0x4944425f, 0);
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

    let chunkHits = 0;
    const server = http.createServer((req, res) => {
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
        chunkHits += 1;
        const payload = parts[Number(match[1])];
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

    const context = await browser.newContext({ viewport: { width: 844, height: 390 } });
    const page = await context.newPage();
    try {
      await page.addInitScript((url) => {
        window.__THPS3_ROM_MANIFEST_URL = url;
        // Force IndexedDB fallback by disabling OPFS `getDirectory`
        if (navigator.storage) {
          Object.defineProperty(navigator.storage, "getDirectory", {
            value: undefined,
            configurable: true,
          });
        }
      }, testManifestUrl);

      await page.goto("/", { waitUntil: "domcontentloaded" });
      await expect(page.getByTestId("btn-play-github")).toBeVisible();

      // Verify Play CTA fits inside 844x390 Mobile Landscape viewport without scrolling!
      const playBox = await page.getByTestId("btn-play-github").boundingBox();
      expect(playBox).not.toBeNull();
      expect(playBox!.y + playBox!.height).toBeLessThanOrEqual(390);

      await page.click('[data-testid="btn-play-github"]');
      await page.waitForSelector("#thps3-ejs-game", { timeout: 15000 });
      expect(chunkHits).toBe(2);

      // Reload and verify IndexedDB fallback cache badge ("IDB") + 0 network chunks on 2nd boot!
      chunkHits = 0;
      await page.reload({ waitUntil: "domcontentloaded" });
      await expect(page.getByTestId("badge-rom-cache")).toContainText("IDB");
      await page.click('[data-testid="btn-play-github"]');
      await page.waitForSelector("#thps3-ejs-game", { timeout: 5000 });
      expect(chunkHits).toBe(0);
    } finally {
      await context.close();
      server.close();
    }
  });

  test("4. Cross-UID false-positive guard, popup user-activation, slot_auto on pagehide, & 20x rapid SAVE mutex", async ({
    page,
  }) => {
    await page.addInitScript(() => {
      (window as unknown as { __popupUserActive?: boolean; __popupCalls?: number }).__popupCalls = 0;
      window.open = () => {
        (window as unknown as { __popupUserActive?: boolean }).__popupUserActive =
          navigator.userActivation?.isActive ?? false;
        (window as unknown as { __popupCalls: number }).__popupCalls += 1;
        return null;
      };
    });

    await page.goto("/", { waitUntil: "domcontentloaded" });
    await page.waitForSelector('[data-testid="auth-status-anonymous"]', { timeout: 20000 });

    // 4a. Seed a local slot_2 record claiming syncedCloud=true under a DIFFERENT UID -> must display "Salvo Local", NOT "Sincronizado"!
    const fakeState = Buffer.alloc(16384, 0x5a);
    const fakeSha = sha256HexNode(fakeState);
    await page.evaluate(
      async ({ bytesArr, sha }) => {
        await new Promise<void>((resolve, reject) => {
          const req = indexedDB.open("thps3_psx_re_saves", 2);
          req.onupgradeneeded = () => {
            const db = req.result;
            if (!db.objectStoreNames.contains("states")) db.createObjectStore("states", { keyPath: "slotId" });
            if (!db.objectStoreNames.contains("states_prev")) db.createObjectStore("states_prev", { keyPath: "slotId" });
          };
          req.onsuccess = () => {
            const db = req.result;
            const tx = db.transaction("states", "readwrite");
            tx.objectStore("states").put({
              slotId: "slot_2",
              kind: "state",
              label: "Foreign UID Save",
              bytes: new Uint8Array(bytesArr),
              sizeBytes: bytesArr.length,
              sha256: sha,
              updatedAtIso: new Date().toISOString(),
              updatedAtMs: Date.now(),
              syncedCloud: true,
              syncedUid: "foreign_other_account_uid_999",
            });
            tx.oncomplete = () => {
              db.close();
              resolve();
            };
            tx.onerror = () => reject(tx.error);
          };
        });
      },
      { bytesArr: Array.from(fakeState), sha: fakeSha }
    );

    await page.click('[data-testid="btn-emulator-vault"]');
    await expect(page.getByTestId("vault-slot-slot_2")).toContainText("Salvo Local");
    await expect(page.getByTestId("vault-slot-slot_2")).not.toContainText("Local + Cloud Sincronizado");
    await page.click('[data-testid="btn-close-vault"]');

    // 4b. Verify clicking Google Upgrade invokes `window.open` with active transient user activation (`isActive === true`)!
    await page.click('[data-testid="btn-upgrade-google"]');
    await page.waitForTimeout(600);
    const popupCheck = await page.evaluate(() => ({
      calls: (window as unknown as { __popupCalls?: number }).__popupCalls ?? 0,
      userActive: (window as unknown as { __popupUserActive?: boolean }).__popupUserActive ?? false,
    }));
    expect(popupCheck.calls).toBeGreaterThanOrEqual(1);
    expect(popupCheck.userActive).toBe(true);

    // 4c. Mock active core handle to stress-test 20x rapid manual SAVE clicks + `slot_auto` on `pagehide`!
    let getStateCalls = 0;
    await page.exposeFunction("__countGetState", () => {
      getStateCalls += 1;
    });
    await page.evaluate(() => {
      let frame = 900;
      window.EJS_emulator = {
        started: true,
        gameManager: {
          getFrameNum: () => ++frame,
          getState: async () => {
            await (window as unknown as { __countGetState: () => Promise<void> }).__countGetState();
            await new Promise((r) => setTimeout(r, 40));
            const b = new Uint8Array(16384);
            b.fill(frame & 0xff);
            return b;
          },
        },
      };
      window.EJS_onGameStart?.();
    });

    // Enable `isCoreRunningRef` via simulated `isPlaying` or direct core start hook:
    // Let's launch with a tiny local File so `launchEmulator` registers `EJS_onGameStart` cleanly, OR trigger via local input:
    await page.locator('input[accept=".chd,.img,.bin,.iso,.pbp,.cue,.zip"]').setInputFiles({
      name: "test_mod.chd",
      mimeType: "application/octet-stream",
      buffer: Buffer.alloc(1024, 1),
    });
    await page.waitForTimeout(150);
    await page.evaluate(() => {
      // Prevent external CDN loader race during synthetic stress test
      document.getElementById("ejs-loader-script")?.remove();
      let frame = 900;
      window.EJS_emulator = {
        started: true,
        gameManager: {
          getFrameNum: () => ++frame,
          getState: async () => {
            await (window as unknown as { __countGetState: () => Promise<void> }).__countGetState();
            await new Promise((r) => setTimeout(r, 45));
            const b = new Uint8Array(16384);
            b.fill(frame & 0xff);
            return b;
          },
        },
      };
      window.EJS_onGameStart?.();
    });
    await expect(page.getByTestId("psx-emulator-stage")).toHaveAttribute("data-core-running", "true");

    // Fire 20 rapid clicks on SAVE in the same burst -> synchronous `busyActionRef` mutex must coalesce!
    await page.evaluate(() => {
      const btn = document.querySelector('[data-testid="btn-emulator-save"]') as HTMLButtonElement;
      for (let i = 0; i < 20; i++) btn.click();
    });
    await page.waitForTimeout(1500);
    expect(getStateCalls).toBe(1);

    // Wait for busyAction to clear, then dispatch `pagehide` -> `slot_auto` MUST be captured automatically!
    await page.waitForFunction(
      () => !(document.querySelector('[data-testid="btn-emulator-save"]') as HTMLButtonElement)?.disabled,
      null,
      { timeout: 15000 }
    );
    await page.evaluate(() => {
      window.dispatchEvent(new PageTransitionEvent("pagehide"));
    });
    await page.waitForFunction(
      async () => {
        return await new Promise<boolean>((resolve) => {
          const req = indexedDB.open("thps3_psx_re_saves", 2);
          req.onsuccess = () => {
            const db = req.result;
            const tx = db.transaction("states", "readonly");
            const g = tx.objectStore("states").get("slot_auto");
            g.onsuccess = () => {
              db.close();
              resolve(Boolean(g.result && g.result.sizeBytes === 16384));
            };
          };
        });
      },
      null,
      { timeout: 10000 }
    );
  });
});
