/**
 * THPS3 PS1 (SLUS-01419) — Zero-LFS GitHub CDN Parallel Streamer,
 * Per-Chunk + Global SHA-256 Verifier, and Instant Local Cache (OPFS + IndexedDB Fallback).
 */

export const DEFAULT_GITHUB_ROM_MANIFEST_URL =
  "https://raw.githubusercontent.com/WagnerxOliveira/thps3-psx-rom-cdn/main/v1/rom_manifest.json";

export const FALLBACK_GITHUB_PAGES_MANIFEST_URL =
  "https://wagnerxoliveira.github.io/thps3-psx-rom-cdn/v1/rom_manifest.json";

const IDB_NAME = "thps3_rom_cache_v1";
const IDB_VERSION = 1;
const STORE_MANIFESTS = "manifests";
const STORE_CHUNKS = "chunks";
const STORE_ROMS = "roms";

export interface RomChunkMeta {
  index: number;
  fileName: string;
  sizeBytes: number;
  sha256: string;
}

export interface RomManifest {
  version: number;
  discId: string;
  title?: string;
  fileName: string;
  format: string;
  totalBytes: number;
  sha256: string;
  chunkSize: number;
  chunkCount?: number;
  chunks: RomChunkMeta[];
}

export type RomLoadPhase =
  | "checking_cache"
  | "fetching_manifest"
  | "downloading"
  | "verifying_sha256"
  | "assembling"
  | "ready";

export interface RomDownloadProgress {
  phase: RomLoadPhase;
  percent: number;
  downloadedBytes: number;
  totalBytes: number;
  speedMBps: number;
  completedChunks: number;
  totalChunks: number;
  activeChunkIndex: number;
  verifiedChunks: number;
  resumedFromBytes: number;
  storageBackend: "opfs" | "idb";
  statusText: string;
}

export interface RomLoadResult {
  file: File;
  blobUrl: string;
  manifest: RomManifest;
  fromCache: boolean;
  storageBackend: "opfs" | "idb";
  elapsedMs: number;
  networkBytesFetched: number;
}

export interface LocalCacheProbe {
  cached: boolean;
  manifest: RomManifest | null;
  partialBytes: number;
  storageBackend: "opfs" | "idb" | null;
}

declare global {
  interface Window {
    __THPS3_ROM_MANIFEST_URL?: string;
  }
}

export function resolveConfiguredManifestUrl(): string {
  if (typeof window !== "undefined" && window.__THPS3_ROM_MANIFEST_URL) {
    return window.__THPS3_ROM_MANIFEST_URL;
  }
  const envUrl = process.env.NEXT_PUBLIC_GITHUB_ROM_MANIFEST_URL;
  if (envUrl && envUrl.trim().length > 0) {
    return envUrl.trim();
  }
  return DEFAULT_GITHUB_ROM_MANIFEST_URL;
}

/**
 * Native WebCrypto SHA-256 hex digest for chunks and buffers.
 */
export async function sha256HexBuffer(data: ArrayBuffer | Uint8Array): Promise<string> {
  let buf: ArrayBuffer;
  if (data instanceof Uint8Array) {
    if (data.byteOffset === 0 && data.byteLength === data.buffer.byteLength && data.buffer instanceof ArrayBuffer) {
      buf = data.buffer;
    } else {
      buf = new ArrayBuffer(data.byteLength);
      new Uint8Array(buf).set(data);
    }
  } else {
    buf = data;
  }
  const digest = await crypto.subtle.digest("SHA-256", buf);
  const arr = new Uint8Array(digest);
  let hex = "";
  for (let i = 0; i < arr.length; i++) {
    hex += arr[i].toString(16).padStart(2, "0");
  }
  return hex;
}

/**
 * Streaming / incremental SHA-256 across large multi-chunk ROMs so mobile browsers (iOS Safari)
 * never need a duplicate 400+ MB contiguous ArrayBuffer just to verify the global hash.
 */
class IncrementalSha256 {
  private static readonly K = new Uint32Array([
    0x428a2f98, 0x71374491, 0xb5c0fbcf, 0xe9b5dba5, 0x3956c25b, 0x59f111f1, 0x923f82a4, 0xab1c5ed5,
    0xd807aa98, 0x12835b01, 0x243185be, 0x550c7dc3, 0x72be5d74, 0x80deb1fe, 0x9bdc06a7, 0xc19bf174,
    0xe49b69c1, 0xefbe4786, 0x0fc19dc6, 0x240ca1cc, 0x2de92c6f, 0x4a7484aa, 0x5cb0a9dc, 0x76f988da,
    0x983e5152, 0xa831c66d, 0xb00327c8, 0xbf597fc7, 0xc6e00bf3, 0xd5a79147, 0x06ca6351, 0x14292967,
    0x27b70a85, 0x2e1b2138, 0x4d2c6dfc, 0x53380d13, 0x650a7354, 0x766a0abb, 0x81c2c92e, 0x92722c85,
    0xa2bfe8a1, 0xa81a664b, 0xc24b8b70, 0xc76c51a3, 0xd192e819, 0xd6990624, 0xf40e3585, 0x106aa070,
    0x19a4c116, 0x1e376c08, 0x2748774c, 0x34b0bcb5, 0x391c0cb3, 0x4ed8aa4a, 0x5b9cca4f, 0x682e6ff3,
    0x748f82ee, 0x78a5636f, 0x84c87814, 0x8cc70208, 0x90befffa, 0xa4506ceb, 0xbef9a3f7, 0xc67178f2,
  ]);

  private h = new Uint32Array([
    0x6a09e667, 0xbb67ae85, 0x3c6ef372, 0xa54ff53a,
    0x510e527f, 0x9b05688c, 0x1f83d9ab, 0x5be0cd19,
  ]);
  private buf = new Uint8Array(64);
  private bufLen = 0;
  private totalBytes = 0;
  private w = new Uint32Array(64);

  update(chunk: Uint8Array): void {
    this.totalBytes += chunk.byteLength;
    let offset = 0;

    if (this.bufLen > 0) {
      const needed = 64 - this.bufLen;
      if (chunk.byteLength < needed) {
        this.buf.set(chunk, this.bufLen);
        this.bufLen += chunk.byteLength;
        return;
      }
      this.buf.set(chunk.subarray(0, needed), this.bufLen);
      this.processBlock(this.buf, 0);
      this.bufLen = 0;
      offset += needed;
    }

    while (offset + 64 <= chunk.byteLength) {
      this.processBlock(chunk, offset);
      offset += 64;
    }

    if (offset < chunk.byteLength) {
      const rem = chunk.subarray(offset);
      this.buf.set(rem, 0);
      this.bufLen = rem.byteLength;
    }
  }

  private processBlock(block: Uint8Array, offset: number): void {
    const w = this.w;
    for (let i = 0; i < 16; i++) {
      const j = offset + i * 4;
      w[i] = ((block[j] << 24) | (block[j + 1] << 16) | (block[j + 2] << 8) | block[j + 3]) >>> 0;
    }
    for (let i = 16; i < 64; i++) {
      const s0 = (((w[i - 15] >>> 7) | (w[i - 15] << 25)) ^ ((w[i - 15] >>> 18) | (w[i - 15] << 14)) ^ (w[i - 15] >>> 3)) >>> 0;
      const s1 = (((w[i - 2] >>> 17) | (w[i - 2] << 15)) ^ ((w[i - 2] >>> 19) | (w[i - 2] << 13)) ^ (w[i - 2] >>> 10)) >>> 0;
      w[i] = (w[i - 16] + s0 + w[i - 7] + s1) >>> 0;
    }

    let a = this.h[0];
    let b = this.h[1];
    let c = this.h[2];
    let d = this.h[3];
    let e = this.h[4];
    let f = this.h[5];
    let g = this.h[6];
    let h = this.h[7];

    const K = IncrementalSha256.K;
    for (let i = 0; i < 64; i++) {
      const S1 = (((e >>> 6) | (e << 26)) ^ ((e >>> 11) | (e << 21)) ^ ((e >>> 25) | (e << 7))) >>> 0;
      const ch = ((e & f) ^ (~e & g)) >>> 0;
      const temp1 = (h + S1 + ch + K[i] + w[i]) >>> 0;
      const S0 = (((a >>> 2) | (a << 30)) ^ ((a >>> 13) | (a << 19)) ^ ((a >>> 22) | (a << 10))) >>> 0;
      const maj = ((a & b) ^ (a & c) ^ (b & c)) >>> 0;
      const temp2 = (S0 + maj) >>> 0;

      h = g;
      g = f;
      f = e;
      e = (d + temp1) >>> 0;
      d = c;
      c = b;
      b = a;
      a = (temp1 + temp2) >>> 0;
    }

    this.h[0] = (this.h[0] + a) >>> 0;
    this.h[1] = (this.h[1] + b) >>> 0;
    this.h[2] = (this.h[2] + c) >>> 0;
    this.h[3] = (this.h[3] + d) >>> 0;
    this.h[4] = (this.h[4] + e) >>> 0;
    this.h[5] = (this.h[5] + f) >>> 0;
    this.h[6] = (this.h[6] + g) >>> 0;
    this.h[7] = (this.h[7] + h) >>> 0;
  }

  digestHex(): string {
    const bitHi = Math.floor((this.totalBytes * 8) / 0x100000000) >>> 0;
    const bitLo = ((this.totalBytes * 8) & 0xffffffff) >>> 0;

    this.buf[this.bufLen++] = 0x80;
    if (this.bufLen > 56) {
      this.buf.fill(0, this.bufLen, 64);
      this.processBlock(this.buf, 0);
      this.bufLen = 0;
    }
    this.buf.fill(0, this.bufLen, 56);
    const dv = new DataView(this.buf.buffer, this.buf.byteOffset, 64);
    dv.setUint32(56, bitHi, false);
    dv.setUint32(60, bitLo, false);
    this.processBlock(this.buf, 0);

    let out = "";
    for (let i = 0; i < 8; i++) {
      out += this.h[i].toString(16).padStart(8, "0");
    }
    return out;
  }
}

function openRomCacheDb(): Promise<IDBDatabase> {
  return new Promise((resolve, reject) => {
    const req = indexedDB.open(IDB_NAME, IDB_VERSION);
    req.onupgradeneeded = () => {
      const db = req.result;
      if (!db.objectStoreNames.contains(STORE_MANIFESTS)) {
        db.createObjectStore(STORE_MANIFESTS, { keyPath: "id" });
      }
      if (!db.objectStoreNames.contains(STORE_CHUNKS)) {
        db.createObjectStore(STORE_CHUNKS, { keyPath: "key" });
      }
      if (!db.objectStoreNames.contains(STORE_ROMS)) {
        db.createObjectStore(STORE_ROMS, { keyPath: "sha256" });
      }
    };
    req.onsuccess = () => resolve(req.result);
    req.onerror = () => reject(req.error);
  });
}

async function idbGetRecord<T>(storeName: string, key: string): Promise<T | null> {
  const db = await openRomCacheDb();
  return new Promise((resolve, reject) => {
    const tx = db.transaction(storeName, "readonly");
    const req = tx.objectStore(storeName).get(key);
    req.onsuccess = () => resolve((req.result as T) ?? null);
    req.onerror = () => reject(req.error);
  });
}

async function idbPutRecord<T>(storeName: string, value: T): Promise<void> {
  const db = await openRomCacheDb();
  return new Promise((resolve, reject) => {
    const tx = db.transaction(storeName, "readwrite");
    tx.objectStore(storeName).put(value);
    tx.oncomplete = () => resolve();
    tx.onerror = () => reject(tx.error);
  });
}

async function idbDeleteRecord(storeName: string, key: string): Promise<void> {
  const db = await openRomCacheDb();
  return new Promise((resolve, reject) => {
    const tx = db.transaction(storeName, "readwrite");
    tx.objectStore(storeName).delete(key);
    tx.oncomplete = () => resolve();
    tx.onerror = () => reject(tx.error);
  });
}

async function getOpfsRoot(): Promise<FileSystemDirectoryHandle | null> {
  try {
    if (typeof navigator === "undefined" || !navigator.storage || typeof navigator.storage.getDirectory !== "function") {
      return null;
    }
    const root = await navigator.storage.getDirectory();
    const probeHandle = await root.getFileHandle("__thps3_opfs_probe", { create: true });
    if (typeof probeHandle.createWritable !== "function") {
      return null;
    }
    return root;
  } catch {
    return null;
  }
}

function opfsRomName(manifest: RomManifest): string {
  const safeName = manifest.fileName.replace(/[^a-zA-Z0-9._-]/g, "_");
  return `rom_${manifest.sha256.slice(0, 16)}_${safeName}`;
}

function opfsPartName(manifestSha: string, chunkIndex: number): string {
  return `part_${manifestSha.slice(0, 16)}_${String(chunkIndex).padStart(3, "0")}.bin`;
}

function idbPartKey(manifestSha: string, chunkIndex: number): string {
  return `${manifestSha}:part:${chunkIndex}`;
}

async function readCompleteCachedRom(manifest: RomManifest): Promise<{ file: File; backend: "opfs" | "idb" } | null> {
  // 1. Check OPFS first (zero-copy File handle backed directly by browser disk!)
  const opfs = await getOpfsRoot();
  if (opfs) {
    try {
      const fh = await opfs.getFileHandle(opfsRomName(manifest), { create: false });
      const file = await fh.getFile();
      if (file.size === manifest.totalBytes) {
        const namedFile =
          file.name === manifest.fileName
            ? file
            : new File([file], manifest.fileName, { type: "application/octet-stream" });
        return { file: namedFile, backend: "opfs" };
      }
    } catch {
      // Not in OPFS
    }
  }

  // 2. Fallback to IndexedDB full ROM store
  try {
    const row = await idbGetRecord<{ sha256: string; fileName: string; totalBytes: number; blob: Blob }>(
      STORE_ROMS,
      manifest.sha256
    );
    if (row && row.blob && row.blob.size === manifest.totalBytes) {
      const file = new File([row.blob], manifest.fileName, { type: "application/octet-stream" });
      return { file, backend: "idb" };
    }
  } catch {
    // Not in IDB
  }

  return null;
}

async function readVerifiedPartialChunk(
  opfs: FileSystemDirectoryHandle | null,
  manifestSha: string,
  chunk: RomChunkMeta
): Promise<Uint8Array | null> {
  if (opfs) {
    try {
      const fh = await opfs.getFileHandle(opfsPartName(manifestSha, chunk.index), { create: false });
      const f = await fh.getFile();
      if (f.size === chunk.sizeBytes) {
        const buf = await f.arrayBuffer();
        const sha = await sha256HexBuffer(buf);
        if (sha === chunk.sha256.toLowerCase()) {
          return new Uint8Array(buf);
        }
      }
    } catch {
      // ignore missing/corrupt OPFS chunk
    }
  }

  try {
    const row = await idbGetRecord<{
      key: string;
      blob?: Blob;
      bytes?: ArrayBuffer | Uint8Array;
      sha256: string;
    }>(STORE_CHUNKS, idbPartKey(manifestSha, chunk.index));
    if (row) {
      if (row.blob && row.blob.size === chunk.sizeBytes) {
        const ab = await row.blob.arrayBuffer();
        const sha = await sha256HexBuffer(ab);
        if (sha === chunk.sha256.toLowerCase()) {
          return new Uint8Array(ab);
        }
      } else if (row.bytes) {
        const u8 = row.bytes instanceof Uint8Array ? row.bytes : new Uint8Array(row.bytes);
        if (u8.byteLength === chunk.sizeBytes) {
          const sha = await sha256HexBuffer(u8);
          if (sha === chunk.sha256.toLowerCase()) {
            return u8;
          }
        }
      }
    }
  } catch {
    // ignore
  }

  return null;
}

async function readVerifiedPartialChunkDiskBlob(
  opfs: FileSystemDirectoryHandle | null,
  manifestSha: string,
  chunk: RomChunkMeta,
  hasher: IncrementalSha256
): Promise<Blob | null> {
  if (opfs) {
    try {
      const fh = await opfs.getFileHandle(opfsPartName(manifestSha, chunk.index), { create: false });
      const f = await fh.getFile();
      if (f.size === chunk.sizeBytes) {
        const buf = await f.arrayBuffer();
        const sha = await sha256HexBuffer(buf);
        if (sha === chunk.sha256.toLowerCase()) {
          hasher.update(new Uint8Array(buf));
          return f;
        }
      }
    } catch {
      // fallback to IDB
    }
  }

  try {
    const row = await idbGetRecord<{
      key: string;
      blob?: Blob;
      bytes?: ArrayBuffer | Uint8Array;
      sha256: string;
    }>(STORE_CHUNKS, idbPartKey(manifestSha, chunk.index));
    if (row) {
      if (row.blob && row.blob.size === chunk.sizeBytes) {
        const buf = await row.blob.arrayBuffer();
        const sha = await sha256HexBuffer(buf);
        if (sha === chunk.sha256.toLowerCase()) {
          hasher.update(new Uint8Array(buf));
          return row.blob;
        }
      } else if (row.bytes) {
        const u8 = row.bytes instanceof Uint8Array ? row.bytes : new Uint8Array(row.bytes);
        if (u8.byteLength === chunk.sizeBytes) {
          const sha = await sha256HexBuffer(u8);
          if (sha === chunk.sha256.toLowerCase()) {
            hasher.update(u8);
            const copy = new ArrayBuffer(u8.byteLength);
            new Uint8Array(copy).set(u8);
            return new Blob([copy], { type: "application/octet-stream" });
          }
        }
      }
    }
  } catch {
    // ignore
  }

  return null;
}

async function writeVerifiedPartialChunk(
  opfs: FileSystemDirectoryHandle | null,
  manifestSha: string,
  chunk: RomChunkMeta,
  bytes: Uint8Array
): Promise<void> {
  if (opfs) {
    try {
      const fh = await opfs.getFileHandle(opfsPartName(manifestSha, chunk.index), { create: true });
      const writable = await fh.createWritable();
      const copy = new Uint8Array(bytes.byteLength);
      copy.set(bytes);
      await writable.write(copy.buffer);
      await writable.close();
      return;
    } catch {
      // Fallback to IDB chunk store
    }
  }
  const copy = new ArrayBuffer(bytes.byteLength);
  new Uint8Array(copy).set(bytes);
  await idbPutRecord(STORE_CHUNKS, {
    key: idbPartKey(manifestSha, chunk.index),
    sha256: chunk.sha256.toLowerCase(),
    sizeBytes: chunk.sizeBytes,
    blob: new Blob([copy], { type: "application/octet-stream" }),
  });
}

async function cleanupPartialChunks(
  opfs: FileSystemDirectoryHandle | null,
  manifestSha: string,
  chunks: RomChunkMeta[]
): Promise<void> {
  for (const c of chunks) {
    if (opfs) {
      try {
        await opfs.removeEntry(opfsPartName(manifestSha, c.index));
      } catch {
        // ignore
      }
    }
    try {
      await idbDeleteRecord(STORE_CHUNKS, idbPartKey(manifestSha, c.index));
    } catch {
      // ignore
    }
  }
}

/**
 * Fast non-destructive local cache probe for Hero UI badge ("Cache Local Pronto • Boot Instantâneo").
 */
export async function probeLocalRomCache(): Promise<LocalCacheProbe> {
  if (typeof window === "undefined" || typeof indexedDB === "undefined") {
    return { cached: false, manifest: null, partialBytes: 0, storageBackend: null };
  }
  try {
    const saved = await idbGetRecord<{
      id: string;
      manifestUrl: string;
      manifest: RomManifest;
    }>(STORE_MANIFESTS, "active");

    const configuredUrl = resolveConfiguredManifestUrl();
    if (!saved || !saved.manifest || saved.manifestUrl !== configuredUrl) {
      return { cached: false, manifest: null, partialBytes: 0, storageBackend: null };
    }

    const complete = await readCompleteCachedRom(saved.manifest);
    if (complete) {
      return {
        cached: true,
        manifest: saved.manifest,
        partialBytes: saved.manifest.totalBytes,
        storageBackend: complete.backend,
      };
    }

    // Check how many partial chunks exist so UI can offer "Retomar Download (XX%)"
    const opfs = await getOpfsRoot();
    let partialBytes = 0;
    for (const c of saved.manifest.chunks) {
      if (opfs) {
        try {
          const fh = await opfs.getFileHandle(opfsPartName(saved.manifest.sha256, c.index), { create: false });
          const f = await fh.getFile();
          if (f.size === c.sizeBytes) {
            partialBytes += c.sizeBytes;
            continue;
          }
        } catch {
          // check IDB next
        }
      }
      const row = await idbGetRecord<{ sizeBytes: number }>(
        STORE_CHUNKS,
        idbPartKey(saved.manifest.sha256, c.index)
      );
      if (row && row.sizeBytes === c.sizeBytes) {
        partialBytes += c.sizeBytes;
      }
    }

    return {
      cached: false,
      manifest: saved.manifest,
      partialBytes,
      storageBackend: opfs ? "opfs" : "idb",
    };
  } catch {
    return { cached: false, manifest: null, partialBytes: 0, storageBackend: null };
  }
}

function getCandidateManifestUrls(primaryUrl: string): string[] {
  const urls = [primaryUrl];
  if (primaryUrl === DEFAULT_GITHUB_ROM_MANIFEST_URL) {
    urls.push(FALLBACK_GITHUB_PAGES_MANIFEST_URL);
  } else if (primaryUrl === FALLBACK_GITHUB_PAGES_MANIFEST_URL) {
    urls.push(DEFAULT_GITHUB_ROM_MANIFEST_URL);
  }
  return urls;
}

async function fetchManifestWithFallback(
  primaryUrl: string,
  signal?: AbortSignal
): Promise<{ manifest: RomManifest; baseUrls: string[] }> {
  const candidates = getCandidateManifestUrls(primaryUrl);
  let lastErr: unknown = null;

  for (const url of candidates) {
    try {
      const res = await fetch(url, {
        method: "GET",
        mode: "cors",
        cache: "no-cache",
        signal,
      });
      if (!res.ok) {
        throw new Error(`HTTP ${res.status} ao buscar manifesto ${url}`);
      }
      const manifest = (await res.json()) as RomManifest;
      if (
        !manifest ||
        !manifest.sha256 ||
        !Array.isArray(manifest.chunks) ||
        manifest.chunks.length === 0 ||
        manifest.totalBytes <= 0
      ) {
        throw new Error("rom_manifest.json inválido ou incompleto.");
      }

      const baseUrls = candidates.map((u) => u.substring(0, u.lastIndexOf("/") + 1));
      return { manifest, baseUrls };
    } catch (err) {
      if (signal?.aborted) throw err;
      lastErr = err;
    }
  }

  throw lastErr instanceof Error ? lastErr : new Error("Falha ao buscar rom_manifest.json do GitHub CDN.");
}

async function fetchChunkBytesWithRetry(
  baseUrls: string[],
  chunk: RomChunkMeta,
  onDeltaBytes: (delta: number, resetAttemptBytes?: number) => void,
  signal?: AbortSignal,
  maxRetries = 4
): Promise<Uint8Array> {
  let lastError: unknown = null;

  for (let attempt = 0; attempt < maxRetries; attempt++) {
    if (signal?.aborted) {
      throw new DOMException("Download cancelado pelo usuário", "AbortError");
    }

    const baseUrl = baseUrls[attempt % baseUrls.length];
    const url = `${baseUrl}${chunk.fileName}`;
    let attemptLoaded = 0;

    try {
      const res = await fetch(url, {
        method: "GET",
        mode: "cors",
        signal,
      });
      if (!res.ok) {
        throw new Error(`HTTP ${res.status} em ${chunk.fileName}`);
      }

      let bytes: Uint8Array;
      if (res.body && typeof res.body.getReader === "function") {
        const reader = res.body.getReader();
        const out = new Uint8Array(chunk.sizeBytes);
        let offset = 0;
        const extraChunks: Uint8Array[] = [];

        while (true) {
          const { done, value } = await reader.read();
          if (done) break;
          if (value && value.byteLength > 0) {
            if (offset + value.byteLength <= out.byteLength) {
              out.set(value, offset);
            } else {
              extraChunks.push(value);
            }
            offset += value.byteLength;
            attemptLoaded += value.byteLength;
            onDeltaBytes(value.byteLength);
          }
        }

        if (extraChunks.length === 0 && offset === chunk.sizeBytes) {
          bytes = out;
        } else {
          const merged = new Uint8Array(offset);
          const firstCopy = Math.min(offset, out.byteLength);
          merged.set(out.subarray(0, firstCopy), 0);
          let pos = firstCopy;
          for (const ex of extraChunks) {
            merged.set(ex, pos);
            pos += ex.byteLength;
          }
          bytes = merged;
        }
      } else {
        const ab = await res.arrayBuffer();
        bytes = new Uint8Array(ab);
        attemptLoaded = bytes.byteLength;
        onDeltaBytes(bytes.byteLength);
      }

      if (bytes.byteLength !== chunk.sizeBytes) {
        throw new Error(
          `Tamanho incorreto em ${chunk.fileName}: esperado ${chunk.sizeBytes}, recebido ${bytes.byteLength}`
        );
      }

      const actualSha = await sha256HexBuffer(bytes);
      if (actualSha !== chunk.sha256.toLowerCase()) {
        throw new Error(
          `Falha de integridade SHA-256 em ${chunk.fileName}: esperado ${chunk.sha256.slice(0, 12)}, obtido ${actualSha.slice(0, 12)}`
        );
      }

      return bytes;
    } catch (err) {
      if (attemptLoaded > 0) {
        onDeltaBytes(-attemptLoaded);
      }
      if (signal?.aborted || (err instanceof DOMException && err.name === "AbortError")) {
        throw err;
      }
      lastError = err;
      if (attempt < maxRetries - 1) {
        const backoffMs = Math.min(4000, 450 * Math.pow(2, attempt));
        await new Promise((r) => setTimeout(r, backoffMs));
      }
    }
  }

  throw lastError instanceof Error ? lastError : new Error(`Falha ao baixar ${chunk.fileName}`);
}

/**
 * Loads SLUS-01419 instantly (< 1s, 0 network ROM bytes) from local OPFS/IndexedDB if already verified,
 * or streams chunks in parallel from GitHub CDN with per-chunk + global SHA-256 verification and resume support.
 */
export async function loadOrStreamGithubRom(options?: {
  manifestUrl?: string;
  concurrency?: number;
  signal?: AbortSignal;
  onProgress?: (progress: RomDownloadProgress) => void;
}): Promise<RomLoadResult> {
  const startPerf = performance.now();
  const primaryManifestUrl = options?.manifestUrl || resolveConfiguredManifestUrl();
  const concurrency = Math.max(1, Math.min(6, options?.concurrency ?? 4));
  const signal = options?.signal;
  const onProgress = options?.onProgress;

  // Request persistent storage silently to protect OPFS/IDB from eviction on mobile/Safari
  try {
    if (typeof navigator !== "undefined" && navigator.storage && typeof navigator.storage.persist === "function") {
      void navigator.storage.persist().catch(() => false);
    }
  } catch {
    // ignore
  }

  const opfs = await getOpfsRoot();
  const defaultBackend: "opfs" | "idb" = opfs ? "opfs" : "idb";

  // FAST PATH (< 1s, 0 MB network): check local verified cache first!
  try {
    const cachedRecord = await idbGetRecord<{
      id: string;
      manifestUrl: string;
      manifest: RomManifest;
    }>(STORE_MANIFESTS, "active");

    if (cachedRecord && cachedRecord.manifest && cachedRecord.manifestUrl === primaryManifestUrl) {
      onProgress?.({
        phase: "checking_cache",
        percent: 100,
        downloadedBytes: cachedRecord.manifest.totalBytes,
        totalBytes: cachedRecord.manifest.totalBytes,
        speedMBps: 0,
        completedChunks: cachedRecord.manifest.chunks.length,
        totalChunks: cachedRecord.manifest.chunks.length,
        activeChunkIndex: cachedRecord.manifest.chunks.length,
        verifiedChunks: cachedRecord.manifest.chunks.length,
        resumedFromBytes: cachedRecord.manifest.totalBytes,
        storageBackend: defaultBackend,
        statusText: "Cache local verificado • Iniciando boot instantâneo...",
      });

      const cachedRom = await readCompleteCachedRom(cachedRecord.manifest);
      if (cachedRom) {
        const blobUrl = URL.createObjectURL(cachedRom.file);
        return {
          file: cachedRom.file,
          blobUrl,
          manifest: cachedRecord.manifest,
          fromCache: true,
          storageBackend: cachedRom.backend,
          elapsedMs: Math.round(performance.now() - startPerf),
          networkBytesFetched: 0,
        };
      }
    }
  } catch {
    // Proceed to network manifest fetch
  }

  onProgress?.({
    phase: "fetching_manifest",
    percent: 0,
    downloadedBytes: 0,
    totalBytes: 0,
    speedMBps: 0,
    completedChunks: 0,
    totalChunks: 0,
    activeChunkIndex: 0,
    verifiedChunks: 0,
    resumedFromBytes: 0,
    storageBackend: defaultBackend,
    statusText: "Consultando manifesto criptográfico no GitHub CDN...",
  });

  const { manifest, baseUrls } = await fetchManifestWithFallback(primaryManifestUrl, signal);
  const sortedChunks = [...manifest.chunks].sort((a, b) => a.index - b.index);
  const totalChunks = sortedChunks.length;

  // Save manifest metadata immediately so interrupted downloads can resume cleanly after reload
  await idbPutRecord(STORE_MANIFESTS, {
    id: "active",
    manifestUrl: primaryManifestUrl,
    manifest,
    updatedAtIso: new Date().toISOString(),
  });

  // Re-check if full ROM with matching manifest.sha256 already exists locally
  const existingComplete = await readCompleteCachedRom(manifest);
  if (existingComplete) {
    const blobUrl = URL.createObjectURL(existingComplete.file);
    return {
      file: existingComplete.file,
      blobUrl,
      manifest,
      fromCache: true,
      storageBackend: existingComplete.backend,
      elapsedMs: Math.round(performance.now() - startPerf),
      networkBytesFetched: 0,
    };
  }

  // Inspect existing verified partial chunks to support instant resume (e.g. from 70%)
  const presentIndices = new Set<number>();
  let resumedBytes = 0;

  for (const chunk of sortedChunks) {
    if (signal?.aborted) {
      throw new DOMException("Download cancelado pelo usuário", "AbortError");
    }
    const existingBytes = await readVerifiedPartialChunk(opfs, manifest.sha256, chunk);
    if (existingBytes) {
      presentIndices.add(chunk.index);
      resumedBytes += chunk.sizeBytes;
    }
  }

  let liveDownloadedBytes = resumedBytes;
  let networkBytesFetched = 0;
  let completedChunks = presentIndices.size;
  let verifiedChunks = presentIndices.size;
  let activeChunkIndex = 0;
  const downloadStartMs = performance.now();

  const emitDownloadProgress = (phase: RomLoadPhase, customStatus?: string) => {
    const elapsedSec = Math.max(0.05, (performance.now() - downloadStartMs) / 1000);
    const speedMBps = networkBytesFetched > 0 ? networkBytesFetched / (1024 * 1024) / elapsedSec : 0;
    const clampedBytes = Math.max(0, Math.min(manifest.totalBytes, liveDownloadedBytes));
    const percent = manifest.totalBytes > 0 ? Math.min(100, (clampedBytes / manifest.totalBytes) * 100) : 0;

    onProgress?.({
      phase,
      percent,
      downloadedBytes: clampedBytes,
      totalBytes: manifest.totalBytes,
      speedMBps,
      completedChunks,
      totalChunks,
      activeChunkIndex: Math.min(totalChunks, activeChunkIndex + 1),
      verifiedChunks,
      resumedFromBytes: resumedBytes,
      storageBackend: defaultBackend,
      statusText:
        customStatus ||
        `Baixando do GitHub CDN • Parte ${Math.min(totalChunks, completedChunks + 1)} de ${totalChunks} • SHA-256 (${verifiedChunks}/${totalChunks})`,
    });
  };

  const missingQueue = sortedChunks.filter((c) => !presentIndices.has(c.index));
  emitDownloadProgress(
    "downloading",
    resumedBytes > 0 && missingQueue.length > 0
      ? `Retomando de ${Math.round((resumedBytes / manifest.totalBytes) * 100)}% • Parte ${completedChunks + 1} de ${totalChunks}`
      : undefined
  );

  // Parallel worker pool (3..4 concurrent connections)
  let queueCursor = 0;
  const workers = Array.from({ length: Math.min(concurrency, Math.max(1, missingQueue.length)) }, async () => {
    while (queueCursor < missingQueue.length) {
      const current = missingQueue[queueCursor++];
      if (!current) break;
      activeChunkIndex = current.index;

      const bytes = await fetchChunkBytesWithRetry(
        baseUrls,
        current,
        (delta) => {
          liveDownloadedBytes += delta;
          networkBytesFetched = Math.max(0, networkBytesFetched + delta);
          emitDownloadProgress("downloading");
        },
        signal,
        4
      );

      await writeVerifiedPartialChunk(opfs, manifest.sha256, current, bytes);
      completedChunks += 1;
      verifiedChunks += 1;
      emitDownloadProgress(
        "verifying_sha256",
        `SHA-256 validado: Parte ${completedChunks} de ${totalChunks}`
      );
    }
  });

  if (missingQueue.length > 0) {
    await Promise.all(workers);
  }

  // Assemble all verified chunks in deterministic order + verify global SHA-256
  emitDownloadProgress("assembling", "Verificando SHA-256 global e gravando imagem no cache persistente...");

  const globalHasher = new IncrementalSha256();
  let finalFile: File | null = null;
  let finalBackend: "opfs" | "idb" = defaultBackend;

  if (opfs) {
    try {
      const targetHandle = await opfs.getFileHandle(opfsRomName(manifest), { create: true });
      const writable = await targetHandle.createWritable();
      for (const chunk of sortedChunks) {
        const partBytes = await readVerifiedPartialChunk(opfs, manifest.sha256, chunk);
        if (!partBytes) {
          throw new Error(`Parte ${chunk.fileName} ausente durante montagem OPFS.`);
        }
        globalHasher.update(partBytes);
        const copy = new Uint8Array(partBytes.byteLength);
        copy.set(partBytes);
        await writable.write(copy.buffer);
      }
      await writable.close();

      const globalSha = globalHasher.digestHex();
      if (globalSha !== manifest.sha256.toLowerCase()) {
        await opfs.removeEntry(opfsRomName(manifest)).catch(() => {});
        throw new Error(`SHA-256 global inválido (${globalSha} !== ${manifest.sha256})`);
      }

      const diskFile = await targetHandle.getFile();
      finalFile = new File([diskFile], manifest.fileName, { type: "application/octet-stream" });
      finalBackend = "opfs";
    } catch (err) {
      if (err instanceof Error && err.message.includes("SHA-256 global")) {
        throw err;
      }
      // Fallback to IndexedDB Blob assembly below
      finalFile = null;
    }
  }

  if (!finalFile) {
    const fallbackHasher = new IncrementalSha256();
    const blobParts: Blob[] = [];
    for (const chunk of sortedChunks) {
      const partBlob = await readVerifiedPartialChunkDiskBlob(
        opfs,
        manifest.sha256,
        chunk,
        fallbackHasher
      );
      if (!partBlob) {
        throw new Error(`Parte ${chunk.fileName} ausente durante montagem IndexedDB.`);
      }
      blobParts.push(partBlob);
    }
    const globalSha = fallbackHasher.digestHex();
    if (globalSha !== manifest.sha256.toLowerCase()) {
      throw new Error(`SHA-256 global inválido (${globalSha} !== ${manifest.sha256})`);
    }

    const fullBlob = new Blob(blobParts, { type: "application/octet-stream" });
    await idbPutRecord(STORE_ROMS, {
      sha256: manifest.sha256,
      fileName: manifest.fileName,
      totalBytes: manifest.totalBytes,
      blob: fullBlob,
      savedAtIso: new Date().toISOString(),
    });
    const persisted = await readCompleteCachedRom(manifest);
    finalFile =
      persisted?.file ?? new File([fullBlob], manifest.fileName, { type: "application/octet-stream" });
    finalBackend = "idb";
  }

  // Clean up temporary partial chunk files now that the full verified ROM is persisted
  await cleanupPartialChunks(opfs, manifest.sha256, sortedChunks);

  const blobUrl = URL.createObjectURL(finalFile);
  onProgress?.({
    phase: "ready",
    percent: 100,
    downloadedBytes: manifest.totalBytes,
    totalBytes: manifest.totalBytes,
    speedMBps: 0,
    completedChunks: totalChunks,
    totalChunks,
    activeChunkIndex: totalChunks,
    verifiedChunks: totalChunks,
    resumedFromBytes: resumedBytes,
    storageBackend: finalBackend,
    statusText: "Imagem verificada (SHA-256 OK) • Iniciando PS1...",
  });

  return {
    file: finalFile,
    blobUrl,
    manifest,
    fromCache: false,
    storageBackend: finalBackend,
    elapsedMs: Math.round(performance.now() - startPerf),
    networkBytesFetched,
  };
}
