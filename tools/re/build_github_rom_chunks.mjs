#!/usr/bin/env node
/**
 * Deterministic ROM Chunker & Cryptographic Manifest Generator (THPS3 PS1 — SLUS-01419)
 * Splits a verified compressed disc image (.chd / .pbp) into <= 40 MiB binary parts
 * suitable for zero-LFS, CORS-native GitHub Raw / GitHub Pages CDN delivery.
 */
import fs from "node:fs";
import path from "node:path";
import crypto from "node:crypto";

const DEFAULT_CHUNK_BYTES = 35 * 1024 * 1024; // 35 MiB (36,700,160 bytes <= 40 MiB)
const MAX_ALLOWED_CHUNK_BYTES = 40 * 1024 * 1024; // Hard gate: 40 MiB

function parseArgs(argv) {
  const opts = {
    input: path.resolve("work/SLUS-01419.chd"),
    outDir: path.resolve("work/github_rom_cdn/v1"),
    discId: "SLUS-01419",
    title: "Tony Hawk's Pro Skater 3 (PS1 NTSC-U)",
    chunkBytes: DEFAULT_CHUNK_BYTES,
    prefix: "slus-01419",
  };
  for (let i = 2; i < argv.length; i++) {
    const arg = argv[i];
    if (arg === "--input" && argv[i + 1]) opts.input = path.resolve(argv[++i]);
    else if (arg === "--out-dir" && argv[i + 1]) opts.outDir = path.resolve(argv[++i]);
    else if (arg === "--disc-id" && argv[i + 1]) opts.discId = argv[++i];
    else if (arg === "--chunk-mib" && argv[i + 1]) {
      opts.chunkBytes = Math.floor(Number(argv[++i]) * 1024 * 1024);
    } else if (arg === "--prefix" && argv[i + 1]) {
      opts.prefix = argv[++i];
    }
  }
  if (!Number.isFinite(opts.chunkBytes) || opts.chunkBytes <= 0 || opts.chunkBytes > MAX_ALLOWED_CHUNK_BYTES) {
    throw new Error(`Invalid chunk size ${opts.chunkBytes}: must be > 0 and <= ${MAX_ALLOWED_CHUNK_BYTES} bytes (40 MiB).`);
  }
  return opts;
}

function sha256Buffer(buf) {
  return crypto.createHash("sha256").update(buf).digest("hex");
}

async function main() {
  const opts = parseArgs(process.argv);
  if (!fs.existsSync(opts.input)) {
    throw new Error(`Input ROM not found: ${opts.input}`);
  }

  const stat = fs.statSync(opts.input);
  const totalBytes = stat.size;
  if (totalBytes <= 0) {
    throw new Error(`Input ROM is empty: ${opts.input}`);
  }

  fs.mkdirSync(opts.outDir, { recursive: true });
  // Remove any stale .partXXX files in outDir before writing fresh deterministic chunks
  for (const existing of fs.readdirSync(opts.outDir)) {
    if (/\.part\d{3}$/i.test(existing) || existing === "rom_manifest.json") {
      fs.unlinkSync(path.join(opts.outDir, existing));
    }
  }

  const ext = path.extname(opts.input).replace(/^\./, "").toLowerCase() || "chd";
  const fileName = path.basename(opts.input);

  const globalHash = crypto.createHash("sha256");
  const chunks = [];

  const fd = fs.openSync(opts.input, "r");
  try {
    let offset = 0;
    let index = 0;
    const readBuf = Buffer.allocUnsafe(opts.chunkBytes);

    while (offset < totalBytes) {
      const toRead = Math.min(opts.chunkBytes, totalBytes - offset);
      let bytesReadTotal = 0;
      while (bytesReadTotal < toRead) {
        const n = fs.readSync(fd, readBuf, bytesReadTotal, toRead - bytesReadTotal, offset + bytesReadTotal);
        if (n <= 0) break;
        bytesReadTotal += n;
      }
      if (bytesReadTotal !== toRead) {
        throw new Error(`Short read at offset ${offset}: expected ${toRead}, got ${bytesReadTotal}`);
      }

      const slice = readBuf.subarray(0, bytesReadTotal);
      globalHash.update(slice);
      const chunkSha256 = sha256Buffer(slice);
      const partName = `${opts.prefix}.part${String(index).padStart(3, "0")}`;
      const partPath = path.join(opts.outDir, partName);
      fs.writeFileSync(partPath, slice);

      // Verify written chunk on disk immediately
      const diskBuf = fs.readFileSync(partPath);
      const diskSha = sha256Buffer(diskBuf);
      if (diskBuf.length !== bytesReadTotal || diskSha !== chunkSha256) {
        throw new Error(`Chunk verification failed for ${partName}`);
      }

      chunks.push({
        index,
        fileName: partName,
        sizeBytes: bytesReadTotal,
        sha256: chunkSha256,
      });

      console.log(
        `[chunk ${String(index).padStart(3, "0")}] ${partName} | ${(bytesReadTotal / (1024 * 1024)).toFixed(2)} MiB | sha256=${chunkSha256}`
      );

      offset += bytesReadTotal;
      index += 1;
    }
  } finally {
    fs.closeSync(fd);
  }

  const totalSha256 = globalHash.digest("hex");
  const summedBytes = chunks.reduce((acc, c) => acc + c.sizeBytes, 0);
  if (summedBytes !== totalBytes) {
    throw new Error(`Chunk byte sum mismatch: ${summedBytes} !== ${totalBytes}`);
  }

  const manifest = {
    version: 1,
    discId: opts.discId,
    title: opts.title,
    fileName,
    format: ext,
    emulatorCore: "pcsx_rearmed",
    totalBytes,
    sha256: totalSha256,
    chunkSize: opts.chunkBytes,
    chunkCount: chunks.length,
    generatedAt: new Date().toISOString(),
    chunks,
  };

  const manifestPath = path.join(opts.outDir, "rom_manifest.json");
  fs.writeFileSync(manifestPath, JSON.stringify(manifest, null, 2) + "\n", "utf8");

  console.log("\n=== ROM MANIFEST SUMMARY ===");
  console.log(`Disc ID     : ${manifest.discId}`);
  console.log(`File        : ${manifest.fileName} (${(totalBytes / (1024 * 1024)).toFixed(2)} MiB / ${totalBytes} bytes)`);
  console.log(`Global SHA  : ${manifest.sha256}`);
  console.log(`Chunks      : ${manifest.chunkCount} parts (max ${(opts.chunkBytes / (1024 * 1024)).toFixed(1)} MiB each)`);
  console.log(`Manifest    : ${manifestPath}`);
}

main().catch((err) => {
  console.error("FATAL:", err);
  process.exit(1);
});
