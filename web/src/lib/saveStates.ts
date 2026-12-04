import {
  doc,
  getDoc,
  getDocs,
  collection,
  writeBatch,
  serverTimestamp,
  Bytes,
} from "firebase/firestore";
import { ref, getBytes, getDownloadURL } from "firebase/storage";
import type { User } from "firebase/auth";
import { getFirebaseClients } from "./firebase";

const DB_NAME = "thps3_psx_re_saves";
const DB_VERSION = 2;
const STORE_CURRENT = "states";
const STORE_PREV = "states_prev";

/**
 * 700 KiB per binary Firestore chunk (716,800 bytes — safely under the 750,000-byte security rule cap
 * and Firestore's 1 MiB document ceiling).
 * Up to 8 chunks (0..7) = ~5.6 MiB Gzipped capacity (more than enough for any PS1 3.5 MiB hardware state).
 */
export const FIRESTORE_CHUNK_MAX_BYTES = 700 * 1024;
export const FIRESTORE_MAX_CHUNKS = 8;

export type SaveKind = "srm" | "state";

export interface SaveSlotDefinition {
  slotId: string;
  kind: SaveKind;
  defaultLabel: string;
}

export const SAVE_SLOTS_CATALOG: readonly SaveSlotDefinition[] = [
  { slotId: "slot_srm_card1", kind: "srm", defaultLabel: "Memory Card Slot 1 (.srm)" },
  { slotId: "slot_quick", kind: "state", defaultLabel: "Quick Save (HUD)" },
  { slotId: "slot_auto", kind: "state", defaultLabel: "Auto Snapshot" },
  { slotId: "slot_1", kind: "state", defaultLabel: "Cofre Manual • Slot 1" },
  { slotId: "slot_2", kind: "state", defaultLabel: "Cofre Manual • Slot 2" },
  { slotId: "slot_3", kind: "state", defaultLabel: "Cofre Manual • Slot 3" },
] as const;

export interface PsxMemoryCardInspection {
  isFormattedMc: boolean;
  usedBlocks: number;
  hasActiveSaves: boolean;
  saveCodes: string[];
}

export interface SaveSlotMeta {
  slotId: string;
  kind: SaveKind;
  label: string;
  sizeBytes: number;
  compressedSizeBytes?: number;
  chunkCount?: number;
  updatedAtIso: string;
  updatedAtMs: number;
  source: "local" | "cloud" | "synced";
  sha256: string;
  thumbnailUrl?: string;
  mcInfo?: PsxMemoryCardInspection;
}

interface IdbSaveRecord {
  slotId: string;
  kind: SaveKind;
  label: string;
  bytes: Uint8Array;
  sizeBytes: number;
  sha256: string;
  updatedAtIso: string;
  updatedAtMs: number;
  syncedCloud: boolean;
  syncedUid?: string;
  thumbnailUrl?: string;
}

export async function sha256Hex(data: Uint8Array): Promise<string> {
  const buf = new ArrayBuffer(data.byteLength);
  new Uint8Array(buf).set(data);
  const hash = await crypto.subtle.digest("SHA-256", buf);
  return Array.from(new Uint8Array(hash))
    .map((b) => b.toString(16).padStart(2, "0"))
    .join("");
}

/**
 * Native browser Gzip compression (`CompressionStream('gzip')`).
 */
export async function gzipCompress(raw: Uint8Array): Promise<Uint8Array> {
  const copy = new ArrayBuffer(raw.byteLength);
  new Uint8Array(copy).set(raw);
  const cs = new CompressionStream("gzip");
  const stream = new Blob([copy]).stream().pipeThrough(cs);
  const ab = await new Response(stream).arrayBuffer();
  return new Uint8Array(ab);
}

/**
 * Native browser Gzip decompression (`DecompressionStream('gzip')`).
 */
export async function gzipDecompress(compressed: Uint8Array): Promise<Uint8Array> {
  const copy = new ArrayBuffer(compressed.byteLength);
  new Uint8Array(copy).set(compressed);
  const ds = new DecompressionStream("gzip");
  const stream = new Blob([copy]).stream().pipeThrough(ds);
  const ab = await new Response(stream).arrayBuffer();
  return new Uint8Array(ab);
}

/**
 * Parses standard PS1 Memory Card (.srm / .mcr, 131,072 bytes = 16 blocks * 8 KiB) directory frames (1..15)
 * so we never overwrite an active THPS3 Career save with an empty formatted card!
 */
export function inspectPsxMemoryCard(bytes: Uint8Array): PsxMemoryCardInspection {
  if (!bytes || bytes.byteLength < 2048 || bytes[0] !== 0x4d || bytes[1] !== 0x43) {
    return { isFormattedMc: false, usedBlocks: 0, hasActiveSaves: false, saveCodes: [] };
  }

  let usedBlocks = 0;
  const codes: string[] = [];

  for (let block = 1; block <= 15; block++) {
    const dirOffset = block * 128;
    if (dirOffset + 128 > bytes.byteLength) break;
    const allocState = bytes[dirOffset];
    // 0x51 = first/single allocated block, 0x52 = middle link, 0x53 = end link
    if (allocState === 0x51 || allocState === 0x52 || allocState === 0x53) {
      usedBlocks += 1;
      if (allocState === 0x51) {
        let name = "";
        for (let i = 10; i < 31; i++) {
          const ch = bytes[dirOffset + i];
          if (ch === 0) break;
          if (ch >= 32 && ch <= 126) name += String.fromCharCode(ch);
        }
        if (name) codes.push(name);
      }
    }
  }

  return {
    isFormattedMc: true,
    usedBlocks,
    hasActiveSaves: usedBlocks > 0,
    saveCodes: codes,
  };
}

/**
 * Anti-corruption validator: rejects unbooted JSON placeholders, truncated files, or oversized payloads.
 */
export function validateSavePayload(bytes: Uint8Array, kind: SaveKind): void {
  if (!bytes || !(bytes instanceof Uint8Array) || bytes.byteLength === 0) {
    throw new Error("Payload de save vazio.");
  }

  // Detect and reject legacy/accidental JSON placeholder strings before boot
  const headerSlice = bytes.subarray(0, Math.min(256, bytes.byteLength));
  try {
    const preview = new TextDecoder("utf-8", { fatal: false }).decode(headerSlice).trimStart();
    if (
      preview.startsWith("{") &&
      (preview.includes("slot_placeholder_before_boot") || preview.includes('"discId"'))
    ) {
      throw new Error("O core PS1 ainda não iniciou o jogo — gravação bloqueada para proteger seu save.");
    }
  } catch (err) {
    if (err instanceof Error && err.message.includes("gravação bloqueada")) {
      throw err;
    }
  }

  if (kind === "srm") {
    if (bytes.byteLength < 8192 || bytes.byteLength > 1048576) {
      throw new Error(
        `Tamanho inválido de Memory Card (.srm): ${bytes.byteLength} bytes (esperado ~131072 bytes).`
      );
    }
  } else {
    if (bytes.byteLength < 4096 || bytes.byteLength > 10 * 1024 * 1024) {
      throw new Error(
        `Save State (.state) inválido ou emulador ainda não iniciado (${bytes.byteLength} bytes).`
      );
    }
  }
}

function inferKindFromSlot(slotId: string, explicitKind?: SaveKind): SaveKind {
  if (explicitKind) return explicitKind;
  if (slotId.includes("srm") || slotId.includes("card")) return "srm";
  return "state";
}

function sanitizeThumbnailUrl(url?: string): string | undefined {
  if (!url || typeof url !== "string") return undefined;
  if (url.length > 145000) return undefined;
  if (/^data:image\/(png|jpeg|jpg|webp);base64,[A-Za-z0-9+/=]+$/.test(url)) {
    return url;
  }
  if (/^https:\/\/[^\s]+$/.test(url)) {
    return url;
  }
  return undefined;
}

function openIdb(): Promise<IDBDatabase> {
  return new Promise((resolve, reject) => {
    const req = indexedDB.open(DB_NAME, DB_VERSION);
    req.onupgradeneeded = () => {
      const db = req.result;
      if (!db.objectStoreNames.contains(STORE_CURRENT)) {
        db.createObjectStore(STORE_CURRENT, { keyPath: "slotId" });
      }
      if (!db.objectStoreNames.contains(STORE_PREV)) {
        db.createObjectStore(STORE_PREV, { keyPath: "slotId" });
      }
    };
    req.onsuccess = () => resolve(req.result);
    req.onerror = () => reject(req.error);
  });
}

/**
 * Writes save atomically to IndexedDB AND rotates the previous intact version into `states_prev`!
 */
async function idbPutWithBackup(record: IdbSaveRecord): Promise<void> {
  const db = await openIdb();
  return new Promise((resolve, reject) => {
    const tx = db.transaction([STORE_CURRENT, STORE_PREV], "readwrite");
    const curStore = tx.objectStore(STORE_CURRENT);
    const prevStore = tx.objectStore(STORE_PREV);

    const existingReq = curStore.get(record.slotId);
    existingReq.onsuccess = () => {
      const existing = existingReq.result as IdbSaveRecord | undefined;
      if (
        existing &&
        existing.bytes &&
        existing.bytes.byteLength > 0 &&
        existing.sha256 &&
        existing.sha256 !== record.sha256
      ) {
        prevStore.put(existing);
      }
      curStore.put(record);
    };
    existingReq.onerror = () => {
      curStore.put(record);
    };

    tx.oncomplete = () => resolve();
    tx.onerror = () => reject(tx.error);
  });
}

function isRecordSyncedForUser(
  rec: { syncedCloud?: boolean; syncedUid?: string },
  user: User | null
): boolean {
  return Boolean(user && rec.syncedCloud && rec.syncedUid === user.uid);
}

const slotWriteQueues = new Map<string, Promise<unknown>>();

function withSlotWriteLock<T>(slotId: string, task: () => Promise<T>): Promise<T> {
  const previous = slotWriteQueues.get(slotId) ?? Promise.resolve();
  const next = previous.catch(() => undefined).then(task);
  slotWriteQueues.set(
    slotId,
    next.finally(() => {
      if (slotWriteQueues.get(slotId) === next) {
        slotWriteQueues.delete(slotId);
      }
    })
  );
  return next;
}

async function idbGetVerified(slotId: string): Promise<IdbSaveRecord | null> {
  const db = await openIdb();
  const readFromStore = (storeName: string): Promise<IdbSaveRecord | null> =>
    new Promise((resolve, reject) => {
      const tx = db.transaction(storeName, "readonly");
      const req = tx.objectStore(storeName).get(slotId);
      req.onsuccess = () => {
        const row = req.result as IdbSaveRecord | undefined;
        if (!row || !row.bytes) {
          resolve(null);
          return;
        }
        resolve({
          ...row,
          kind: inferKindFromSlot(slotId, row.kind),
          bytes: row.bytes instanceof Uint8Array ? row.bytes : new Uint8Array(row.bytes),
          updatedAtMs: Number(row.updatedAtMs || Date.parse(row.updatedAtIso || "") || Date.now()),
          syncedCloud: Boolean(row.syncedCloud),
        });
      };
      req.onerror = () => reject(req.error);
    });

  // Check primary slot first and verify SHA-256
  const cur = await readFromStore(STORE_CURRENT);
  if (cur) {
    try {
      validateSavePayload(cur.bytes, cur.kind);
      const actualSha = await sha256Hex(cur.bytes);
      if (!cur.sha256 || actualSha === cur.sha256.toLowerCase()) {
        return { ...cur, sha256: actualSha };
      }
      console.warn(`SHA-256 mismatch on local slot ${slotId}, falling back to rotating backup (prev)...`);
    } catch (e) {
      console.warn(`Invalid primary local slot ${slotId}, checking rotating backup (prev):`, e);
    }
  }

  // Automatic self-healing fallback to rotating `states_prev` + repair primary `states` store!
  const prev = await readFromStore(STORE_PREV);
  if (prev) {
    try {
      validateSavePayload(prev.bytes, prev.kind);
      const actualSha = await sha256Hex(prev.bytes);
      if (!prev.sha256 || actualSha === prev.sha256.toLowerCase()) {
        const healed: IdbSaveRecord = { ...prev, sha256: actualSha };
        await new Promise<void>((resolve) => {
          const tx = db.transaction(STORE_CURRENT, "readwrite");
          tx.objectStore(STORE_CURRENT).put(healed);
          tx.oncomplete = () => resolve();
          tx.onerror = () => resolve();
        });
        return healed;
      }
    } catch {
      // both unreadable
    }
  }

  return null;
}

async function idbListAllVerified(): Promise<IdbSaveRecord[]> {
  const db = await openIdb();
  const keys = await new Promise<string[]>((resolve, reject) => {
    const tx = db.transaction([STORE_CURRENT, STORE_PREV], "readonly");
    const keySet = new Set<string>();
    const curKeysReq = tx.objectStore(STORE_CURRENT).getAllKeys();
    const prevKeysReq = tx.objectStore(STORE_PREV).getAllKeys();
    curKeysReq.onsuccess = () => {
      for (const k of curKeysReq.result || []) keySet.add(String(k));
    };
    prevKeysReq.onsuccess = () => {
      for (const k of prevKeysReq.result || []) keySet.add(String(k));
    };
    tx.oncomplete = () => resolve(Array.from(keySet));
    tx.onerror = () => reject(tx.error);
  });

  const verified: IdbSaveRecord[] = [];
  for (const slotId of keys) {
    const rec = await idbGetVerified(slotId).catch(() => null);
    if (rec && rec.bytes && rec.bytes.byteLength > 0) {
      verified.push(rec);
    }
  }
  return verified;
}

/**
 * Uploads Gzipped binary chunks + verified SHA-256 metadata atomically to Cloud Firestore (`southamerica-east1`).
 * NEVER returns `true` unless all binary chunks were actually committed to Cloud Firestore!
 */
async function uploadBinaryChunksToFirestore(params: {
  slotId: string;
  kind: SaveKind;
  label: string;
  rawBytes: Uint8Array;
  rawSha256: string;
  user: User;
  updatedAtMs: number;
  thumbnailUrl?: string;
}): Promise<{ compressedSizeBytes: number; chunkCount: number }> {
  const { db } = getFirebaseClients();
  if (!db) {
    throw new Error("Cloud Firestore não inicializado.");
  }

  const compressed = await gzipCompress(params.rawBytes);
  const compressedSha256 = await sha256Hex(compressed);

  const chunkCount = Math.max(1, Math.ceil(compressed.byteLength / FIRESTORE_CHUNK_MAX_BYTES));
  if (chunkCount > FIRESTORE_MAX_CHUNKS) {
    throw new Error(
      `Payload comprimido excede o limite de ${FIRESTORE_MAX_CHUNKS} chunks (${compressed.byteLength} bytes).`
    );
  }

  const batch = writeBatch(db);
  const saveDocRef = doc(db, "users", params.user.uid, "saves", params.slotId);

  for (let i = 0; i < chunkCount; i++) {
    const start = i * FIRESTORE_CHUNK_MAX_BYTES;
    const end = Math.min(compressed.byteLength, start + FIRESTORE_CHUNK_MAX_BYTES);
    const slice = compressed.slice(start, end);
    const chunkSha = await sha256Hex(slice);

    const chunkRef = doc(db, "users", params.user.uid, "saves", params.slotId, "chunks", String(i));
    batch.set(chunkRef, {
      index: i,
      slotId: params.slotId,
      data: Bytes.fromUint8Array(slice),
      sizeBytes: slice.byteLength,
      sha256: chunkSha,
      updatedAt: serverTimestamp(),
    });
  }

  // Clean up any stale trailing chunks (e.g. if a smaller save overwrites a larger previous save)
  for (let staleIdx = chunkCount; staleIdx < FIRESTORE_MAX_CHUNKS; staleIdx++) {
    const staleRef = doc(db, "users", params.user.uid, "saves", params.slotId, "chunks", String(staleIdx));
    batch.delete(staleRef);
  }

  const storagePath = `users/${params.user.uid}/savestates/${params.slotId}.${params.kind}`;
  const cleanThumb = sanitizeThumbnailUrl(params.thumbnailUrl);

  const metaDoc: Record<string, unknown> = {
    slotId: params.slotId,
    kind: params.kind,
    label: params.label.slice(0, 80).trim() || params.slotId,
    storageBackend: "firestore_chunks",
    storagePath,
    rawSizeBytes: params.rawBytes.byteLength,
    sizeBytes: params.rawBytes.byteLength,
    compressedSizeBytes: compressed.byteLength,
    chunkCount,
    rawSha256: params.rawSha256,
    compressedSha256,
    sha256: params.rawSha256,
    emulatorCore: "pcsx_rearmed",
    clientUpdatedAtMs: params.updatedAtMs,
    updatedAt: serverTimestamp(),
  };

  if (cleanThumb) {
    metaDoc.thumbnailUrl = cleanThumb;
  }

  batch.set(saveDocRef, metaDoc);
  await batch.commit();

  return {
    compressedSizeBytes: compressed.byteLength,
    chunkCount,
  };
}

/**
 * Downloads, reassembles, Gzip-decompresses, and cryptographically verifies a save from Cloud Firestore chunks!
 */
async function downloadVerifiedSaveFromCloud(
  slotId: string,
  user: User
): Promise<{
  bytes: Uint8Array;
  kind: SaveKind;
  label: string;
  sha256: string;
  updatedAtIso: string;
  updatedAtMs: number;
  thumbnailUrl?: string;
} | null> {
  const { db, storage } = getFirebaseClients();
  if (!db) return null;

  const metaRef = doc(db, "users", user.uid, "saves", slotId);
  const metaSnap = await getDoc(metaRef);
  if (!metaSnap.exists()) return null;

  const data = metaSnap.data();
  const kind = inferKindFromSlot(slotId, data.kind as SaveKind | undefined);
  const label = (typeof data.label === "string" && data.label.trim()) || slotId;
  const serverMs = data.updatedAt?.toMillis ? Number(data.updatedAt.toMillis()) : 0;
  const clientMs = typeof data.clientUpdatedAtMs === "number" ? data.clientUpdatedAtMs : 0;
  const updatedAtMs = Math.max(serverMs, clientMs) || Date.now();
  const updatedAtIso = new Date(updatedAtMs).toISOString();
  const expectedRawSha = String(data.rawSha256 || data.sha256 || "").toLowerCase();
  const expectedRawSize = Number(data.rawSizeBytes || data.sizeBytes || 0);
  const thumbnailUrl = typeof data.thumbnailUrl === "string" ? data.thumbnailUrl : undefined;

  // Primary backend: Gzipped binary chunks in Cloud Firestore (`firestore_chunks`)
  if (data.storageBackend === "firestore_chunks" || typeof data.chunkCount === "number") {
    const chunkCount = Number(data.chunkCount || 0);
    if (chunkCount < 1 || chunkCount > FIRESTORE_MAX_CHUNKS) {
      throw new Error(`chunkCount inválido no documento Cloud (${chunkCount}).`);
    }

    const chunkSnaps = await Promise.all(
      Array.from({ length: chunkCount }, (_, idx) =>
        getDoc(doc(db, "users", user.uid, "saves", slotId, "chunks", String(idx)))
      )
    );

    const parts: Uint8Array[] = [];
    let totalCompressedLen = 0;

    for (let idx = 0; idx < chunkCount; idx++) {
      const cSnap = chunkSnaps[idx];
      if (!cSnap.exists()) {
        throw new Error(`Chunk binário ${idx}/${chunkCount} ausente no Cloud Firestore.`);
      }
      const cData = cSnap.data();
      const rawField = cData.data as Bytes | undefined;
      if (!rawField || typeof rawField.toUint8Array !== "function") {
        throw new Error(`Campo binário corrompido no chunk ${idx}.`);
      }
      const u8 = rawField.toUint8Array();
      if (typeof cData.sizeBytes === "number" && u8.byteLength !== cData.sizeBytes) {
        throw new Error(`Tamanho divergente no chunk ${idx}: ${u8.byteLength} !== ${cData.sizeBytes}`);
      }
      if (typeof cData.sha256 === "string") {
        const cSha = await sha256Hex(u8);
        if (cSha !== cData.sha256.toLowerCase()) {
          throw new Error(`SHA-256 inválido no chunk ${idx}.`);
        }
      }
      parts.push(u8);
      totalCompressedLen += u8.byteLength;
    }

    const compressed = new Uint8Array(totalCompressedLen);
    let offset = 0;
    for (const p of parts) {
      compressed.set(p, offset);
      offset += p.byteLength;
    }

    if (typeof data.compressedSha256 === "string") {
      const compSha = await sha256Hex(compressed);
      if (compSha !== data.compressedSha256.toLowerCase()) {
        throw new Error("SHA-256 do stream Gzip divergente.");
      }
    }

    const rawBytes = await gzipDecompress(compressed);
    if (expectedRawSize > 0 && rawBytes.byteLength !== expectedRawSize) {
      throw new Error(`Tamanho descomprimido divergente (${rawBytes.byteLength} !== ${expectedRawSize}).`);
    }

    const actualRawSha = await sha256Hex(rawBytes);
    if (expectedRawSha && actualRawSha !== expectedRawSha) {
      throw new Error(`Falha de verificação SHA-256 do save na nuvem (${actualRawSha} !== ${expectedRawSha}).`);
    }

    validateSavePayload(rawBytes, kind);
    return {
      bytes: rawBytes,
      kind,
      label,
      sha256: actualRawSha,
      updatedAtIso,
      updatedAtMs,
      thumbnailUrl,
    };
  }

  // Legacy fallback if a save was ever stored in Firebase Cloud Storage
  if (storage && typeof data.storagePath === "string") {
    const arrBuf = await getBytes(ref(storage, data.storagePath));
    const rawBytes = new Uint8Array(arrBuf);
    const actualRawSha = await sha256Hex(rawBytes);
    if (expectedRawSha && actualRawSha !== expectedRawSha) {
      throw new Error("SHA-256 divergente no Firebase Storage.");
    }
    validateSavePayload(rawBytes, kind);
    return {
      bytes: rawBytes,
      kind,
      label,
      sha256: actualRawSha,
      updatedAtIso,
      updatedAtMs,
      thumbnailUrl,
    };
  }

  return null;
}

/**
 * Save emulator state or Memory Card (.srm) to local IndexedDB (with rotating backup)
 * AND sync compressed binary chunks to Cloud Firestore.
 * Guarantees `syncedCloud: true` ONLY when real binary chunks are committed to Cloud Firestore!
 */
export async function saveEmulatorState(
  slotId: string,
  bytes: Uint8Array,
  user: User | null,
  label = "Quick Save",
  options?: {
    kind?: SaveKind;
    thumbnailUrl?: string;
    allowEmptyMemoryCardOverwrite?: boolean;
  }
): Promise<{
  syncedCloud: boolean;
  sizeBytes: number;
  compressedSizeBytes?: number;
  chunkCount?: number;
  sha256: string;
}> {
  const kind = inferKindFromSlot(slotId, options?.kind);
  const inputCopy = new Uint8Array(bytes);
  validateSavePayload(inputCopy, kind);

  return withSlotWriteLock(slotId, async () => {
    // Protect against overwriting an existing active Memory Card save with a newly formatted empty card
    if (kind === "srm" && !options?.allowEmptyMemoryCardOverwrite) {
      const incomingMc = inspectPsxMemoryCard(inputCopy);
      if (incomingMc.isFormattedMc && !incomingMc.hasActiveSaves) {
        const existingLocal = await idbGetVerified(slotId);
        if (existingLocal && inspectPsxMemoryCard(existingLocal.bytes).hasActiveSaves) {
          return {
            syncedCloud: isRecordSyncedForUser(existingLocal, user),
            sizeBytes: existingLocal.sizeBytes,
            sha256: existingLocal.sha256,
          };
        }
      }
    }

    const digest = await sha256Hex(inputCopy);
    const nowMs = Date.now();
    const nowIso = new Date(nowMs).toISOString();
    const cleanThumb = sanitizeThumbnailUrl(options?.thumbnailUrl);

    // 1. Always write to local IndexedDB (with automatic `prev` rotation) first
    await idbPutWithBackup({
      slotId,
      kind,
      label,
      bytes: new Uint8Array(inputCopy),
      sizeBytes: inputCopy.byteLength,
      sha256: digest,
      updatedAtIso: nowIso,
      updatedAtMs: nowMs,
      syncedCloud: false,
      syncedUid: user?.uid,
      thumbnailUrl: cleanThumb,
    });

    if (!user) {
      return { syncedCloud: false, sizeBytes: inputCopy.byteLength, sha256: digest };
    }

    const { db } = getFirebaseClients();
    if (!db) {
      return { syncedCloud: false, sizeBytes: inputCopy.byteLength, sha256: digest };
    }

    // 2. Compress with Gzip + commit verified binary chunks atomically to Cloud Firestore
    try {
      const cloudRes = await uploadBinaryChunksToFirestore({
        slotId,
        kind,
        label,
        rawBytes: inputCopy,
        rawSha256: digest,
        user,
        updatedAtMs: nowMs,
        thumbnailUrl: cleanThumb,
      });

      // Update local record to mark confirmed cloud sync scoped strictly to `user.uid`
      await idbPutWithBackup({
        slotId,
        kind,
        label,
        bytes: new Uint8Array(inputCopy),
        sizeBytes: inputCopy.byteLength,
        sha256: digest,
        updatedAtIso: nowIso,
        updatedAtMs: nowMs,
        syncedCloud: true,
        syncedUid: user.uid,
        thumbnailUrl: cleanThumb,
      });

      return {
        syncedCloud: true,
        sizeBytes: inputCopy.byteLength,
        compressedSizeBytes: cloudRes.compressedSizeBytes,
        chunkCount: cloudRes.chunkCount,
        sha256: digest,
      };
    } catch (err) {
      console.warn(
        `Falha ao sincronizar binário do slot ${slotId} na nuvem Firebase (mantido seguro localmente):`,
        err
      );
      return {
        syncedCloud: false,
        sizeBytes: inputCopy.byteLength,
        sha256: digest,
      };
    }
  });
}

/**
 * Loads the freshest verified save across Cloud Firestore and Local IndexedDB,
 * never overwriting a newer or non-empty Memory Card save with an older or blank one!
 */
export async function loadEmulatorState(
  slotId: string,
  user: User | null
): Promise<{
  bytes: Uint8Array;
  source: "cloud" | "local";
  sha256: string;
  kind: SaveKind;
  label: string;
  updatedAtIso: string;
} | null> {
  const local = await idbGetVerified(slotId);
  let cloud: Awaited<ReturnType<typeof downloadVerifiedSaveFromCloud>> = null;

  if (user) {
    try {
      cloud = await downloadVerifiedSaveFromCloud(slotId, user);
    } catch (err) {
      console.warn(`Fallback para IndexedDB local ao ler slot ${slotId} da nuvem:`, err);
      cloud = null;
    }
  }

  if (cloud && local) {
    // For PS1 Memory Card (.srm), always prefer active career blocks over a blank formatted card
    if (cloud.kind === "srm") {
      const cloudMc = inspectPsxMemoryCard(cloud.bytes);
      const localMc = inspectPsxMemoryCard(local.bytes);
      if (cloudMc.hasActiveSaves && !localMc.hasActiveSaves) {
        await idbPutWithBackup({
          slotId,
          kind: cloud.kind,
          label: cloud.label,
          bytes: cloud.bytes,
          sizeBytes: cloud.bytes.byteLength,
          sha256: cloud.sha256,
          updatedAtIso: cloud.updatedAtIso,
          updatedAtMs: cloud.updatedAtMs,
          syncedCloud: true,
          syncedUid: user?.uid,
          thumbnailUrl: cloud.thumbnailUrl,
        });
        return {
          bytes: cloud.bytes,
          source: "cloud",
          sha256: cloud.sha256,
          kind: cloud.kind,
          label: cloud.label,
          updatedAtIso: cloud.updatedAtIso,
        };
      }
      if (localMc.hasActiveSaves && !cloudMc.hasActiveSaves) {
        return {
          bytes: local.bytes,
          source: "local",
          sha256: local.sha256,
          kind: local.kind,
          label: local.label,
          updatedAtIso: local.updatedAtIso,
        };
      }
    }

    // Prefer whichever revision is newer (or cloud if identical timestamp/hash when verifying sync)
    if (cloud.updatedAtMs >= local.updatedAtMs) {
      await idbPutWithBackup({
        slotId,
        kind: cloud.kind,
        label: cloud.label,
        bytes: cloud.bytes,
        sizeBytes: cloud.bytes.byteLength,
        sha256: cloud.sha256,
        updatedAtIso: cloud.updatedAtIso,
        updatedAtMs: cloud.updatedAtMs,
        syncedCloud: true,
        syncedUid: user?.uid,
        thumbnailUrl: cloud.thumbnailUrl,
      });
      return {
        bytes: cloud.bytes,
        source: "cloud",
        sha256: cloud.sha256,
        kind: cloud.kind,
        label: cloud.label,
        updatedAtIso: cloud.updatedAtIso,
      };
    }

    return {
      bytes: local.bytes,
      source: "local",
      sha256: local.sha256,
      kind: local.kind,
      label: local.label,
      updatedAtIso: local.updatedAtIso,
    };
  }

  if (cloud) {
    await idbPutWithBackup({
      slotId,
      kind: cloud.kind,
      label: cloud.label,
      bytes: cloud.bytes,
      sizeBytes: cloud.bytes.byteLength,
      sha256: cloud.sha256,
      updatedAtIso: cloud.updatedAtIso,
      updatedAtMs: cloud.updatedAtMs,
      syncedCloud: true,
      syncedUid: user?.uid,
      thumbnailUrl: cloud.thumbnailUrl,
    });
    return {
      bytes: cloud.bytes,
      source: "cloud",
      sha256: cloud.sha256,
      kind: cloud.kind,
      label: cloud.label,
      updatedAtIso: cloud.updatedAtIso,
    };
  }

  if (local) {
    return {
      bytes: local.bytes,
      source: "local",
      sha256: local.sha256,
      kind: local.kind,
      label: local.label,
      updatedAtIso: local.updatedAtIso,
    };
  }

  return null;
}

/**
 * Lists unified save slots merging Local IndexedDB + Cloud Firestore metadata for the Vault Drawer UI.
 */
export async function listUnifiedSaveVault(user: User | null): Promise<SaveSlotMeta[]> {
  const localRows = await idbListAllVerified().catch(() => [] as IdbSaveRecord[]);
  const bySlot = new Map<string, SaveSlotMeta>();

  for (const row of localRows) {
    const mcInfo = row.kind === "srm" ? inspectPsxMemoryCard(row.bytes) : undefined;
    bySlot.set(row.slotId, {
      slotId: row.slotId,
      kind: row.kind,
      label: row.label,
      sizeBytes: row.sizeBytes,
      updatedAtIso: row.updatedAtIso,
      updatedAtMs: row.updatedAtMs,
      source: isRecordSyncedForUser(row, user) ? "synced" : "local",
      sha256: row.sha256,
      thumbnailUrl: row.thumbnailUrl,
      mcInfo,
    });
  }

  if (user) {
    const { db } = getFirebaseClients();
    if (db) {
      try {
        const snap = await getDocs(collection(db, "users", user.uid, "saves"));
        for (const d of snap.docs) {
          const v = d.data();
          const slotId = String(v.slotId || d.id);
          const kind = inferKindFromSlot(slotId, v.kind as SaveKind | undefined);
          const cloudSha = String(v.rawSha256 || v.sha256 || "");
          const serverMs = v.updatedAt?.toMillis ? Number(v.updatedAt.toMillis()) : 0;
          const clientMs = typeof v.clientUpdatedAtMs === "number" ? v.clientUpdatedAtMs : 0;
          const cloudMs = Math.max(serverMs, clientMs) || Date.now();
          const cloudIso = new Date(cloudMs).toISOString();

          const existing = bySlot.get(slotId);
          if (!existing) {
            bySlot.set(slotId, {
              slotId,
              kind,
              label: String(v.label || slotId),
              sizeBytes: Number(v.rawSizeBytes || v.sizeBytes || 0),
              compressedSizeBytes: typeof v.compressedSizeBytes === "number" ? v.compressedSizeBytes : undefined,
              chunkCount: typeof v.chunkCount === "number" ? v.chunkCount : undefined,
              updatedAtIso: cloudIso,
              updatedAtMs: cloudMs,
              source: "cloud",
              sha256: cloudSha,
              thumbnailUrl: typeof v.thumbnailUrl === "string" ? v.thumbnailUrl : undefined,
            });
          } else if (existing.sha256 === cloudSha) {
            bySlot.set(slotId, {
              ...existing,
              source: "synced",
              compressedSizeBytes: typeof v.compressedSizeBytes === "number" ? v.compressedSizeBytes : existing.compressedSizeBytes,
              chunkCount: typeof v.chunkCount === "number" ? v.chunkCount : existing.chunkCount,
              thumbnailUrl: existing.thumbnailUrl || (typeof v.thumbnailUrl === "string" ? v.thumbnailUrl : undefined),
            });
          } else if (cloudMs > existing.updatedAtMs) {
            bySlot.set(slotId, {
              slotId,
              kind,
              label: String(v.label || existing.label),
              sizeBytes: Number(v.rawSizeBytes || v.sizeBytes || existing.sizeBytes),
              compressedSizeBytes: typeof v.compressedSizeBytes === "number" ? v.compressedSizeBytes : undefined,
              chunkCount: typeof v.chunkCount === "number" ? v.chunkCount : undefined,
              updatedAtIso: cloudIso,
              updatedAtMs: cloudMs,
              source: "cloud",
              sha256: cloudSha,
              thumbnailUrl: (typeof v.thumbnailUrl === "string" ? v.thumbnailUrl : undefined) || existing.thumbnailUrl,
            });
          }
        }
      } catch (err) {
        console.warn("Could not list cloud saves:", err);
      }
    }
  }

  return Array.from(bySlot.values()).sort((a, b) => b.updatedAtMs - a.updatedAtMs);
}

export async function listCloudSaves(user: User | null): Promise<SaveSlotMeta[]> {
  return listUnifiedSaveVault(user);
}

/**
 * Captures all local/anonymous saves in memory before switching UID (e.g. `auth/credential-already-in-use`),
 * and merges them into the target Google Account without overwriting newer cloud saves!
 */
export interface SaveMigrationSnapshot {
  records: IdbSaveRecord[];
}

export async function captureSavesSnapshotForMigration(
  previousUser?: User | null
): Promise<SaveMigrationSnapshot> {
  const localRecords = await idbListAllVerified().catch(() => [] as IdbSaveRecord[]);
  const bySlot = new Map<string, IdbSaveRecord>();

  for (const r of localRecords) {
    bySlot.set(r.slotId, {
      ...r,
      bytes: new Uint8Array(r.bytes),
    });
  }

  // Also include any verified Cloud Firestore saves owned by `previousUser` that may be newer or absent locally
  if (previousUser) {
    const { db } = getFirebaseClients();
    if (db) {
      try {
        const snap = await getDocs(collection(db, "users", previousUser.uid, "saves"));
        for (const d of snap.docs) {
          const slotId = String(d.data().slotId || d.id);
          const local = bySlot.get(slotId);
          const serverMs = d.data().updatedAt?.toMillis ? Number(d.data().updatedAt.toMillis()) : 0;
          const clientMs = typeof d.data().clientUpdatedAtMs === "number" ? d.data().clientUpdatedAtMs : 0;
          const cloudMs = Math.max(serverMs, clientMs) || 0;
          if (!local || cloudMs > local.updatedAtMs) {
            const downloaded = await downloadVerifiedSaveFromCloud(slotId, previousUser).catch(() => null);
            if (downloaded) {
              bySlot.set(slotId, {
                slotId,
                kind: downloaded.kind,
                label: downloaded.label,
                bytes: new Uint8Array(downloaded.bytes),
                sizeBytes: downloaded.bytes.byteLength,
                sha256: downloaded.sha256,
                updatedAtIso: downloaded.updatedAtIso,
                updatedAtMs: downloaded.updatedAtMs,
                syncedCloud: false,
                thumbnailUrl: downloaded.thumbnailUrl,
              });
            }
          }
        }
      } catch {
        // Ignore offline / permission errors during pre-switch cloud read
      }
    }
  }

  return {
    records: Array.from(bySlot.values()),
  };
}

export async function mergeSnapshotIntoAccount(
  snapshot: SaveMigrationSnapshot | undefined,
  targetUser: User
): Promise<number> {
  const effectiveSnapshot = snapshot ?? (await captureSavesSnapshotForMigration());
  let migratedCount = 0;
  for (const rec of effectiveSnapshot.records) {
    try {
      const existingTargetCloud = await downloadVerifiedSaveFromCloud(rec.slotId, targetUser).catch(() => null);
      if (existingTargetCloud) {
        // Keep target Google save if it's newer (unless local is active MC and cloud is blank MC)
        if (rec.kind === "srm") {
          const localMc = inspectPsxMemoryCard(rec.bytes);
          const cloudMc = inspectPsxMemoryCard(existingTargetCloud.bytes);
          if (!localMc.hasActiveSaves && cloudMc.hasActiveSaves) {
            continue;
          }
        }
        if (existingTargetCloud.updatedAtMs >= rec.updatedAtMs) {
          continue;
        }
      }

      const res = await saveEmulatorState(rec.slotId, rec.bytes, targetUser, rec.label, {
        kind: rec.kind,
        thumbnailUrl: rec.thumbnailUrl,
      });
      if (res.syncedCloud) migratedCount += 1;
    } catch (err) {
      console.warn(`Failed to migrate slot ${rec.slotId}:`, err);
    }
  }
  return migratedCount;
}

/**
 * Uploads any purely local (`!isRecordSyncedForUser`) saves into the authenticated user's Cloud Firestore
 * without overwriting newer cloud saves.
 */
export async function syncUnsyncedLocalSavesToUser(user: User): Promise<number> {
  const localRecords = await idbListAllVerified().catch(() => [] as IdbSaveRecord[]);
  const unsynced = localRecords.filter((r) => !isRecordSyncedForUser(r, user));
  if (unsynced.length === 0) return 0;
  return mergeSnapshotIntoAccount({ records: unsynced }, user);
}

/**
 * Sovereign Local Export: triggers browser file download of `.srm` (Libretro/DuckStation compatible) or `.state`.
 */
export function triggerSaveFileDownload(bytes: Uint8Array, slotId: string, kind: SaveKind): void {
  const copy = new ArrayBuffer(bytes.byteLength);
  new Uint8Array(copy).set(bytes);
  const blob = new Blob([copy], { type: "application/octet-stream" });
  const url = URL.createObjectURL(blob);
  const ext = kind === "srm" ? "srm" : "state";
  const a = document.createElement("a");
  a.href = url;
  a.download =
    kind === "srm"
      ? `THPS3_SLUS-01419_MemoryCard1.${ext}`
      : `THPS3_SLUS-01419_${slotId}.${ext}`;
  a.click();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}

/**
 * Sovereign Local Import: imports a `.srm` / `.mcr` / `.mcd` or `.state` file from disk into the Vault!
 */
export async function importSaveFileToVault(
  file: File,
  targetSlotId: string,
  user: User | null
): Promise<{
  slotId: string;
  kind: SaveKind;
  bytes: Uint8Array;
  syncedCloud: boolean;
  sha256: string;
}> {
  const ab = await file.arrayBuffer();
  const bytes = new Uint8Array(ab);
  const lower = file.name.toLowerCase();
  const isSrmFile =
    lower.endsWith(".srm") ||
    lower.endsWith(".mcr") ||
    lower.endsWith(".mcd") ||
    (bytes.byteLength === 131072 && bytes[0] === 0x4d && bytes[1] === 0x43);

  const kind: SaveKind = isSrmFile ? "srm" : inferKindFromSlot(targetSlotId);
  const finalSlotId = isSrmFile ? "slot_srm_card1" : targetSlotId;
  const label = isSrmFile
    ? `Memory Card Importado (${file.name.slice(0, 40)})`
    : `Importado (${file.name.slice(0, 45)})`;

  const res = await saveEmulatorState(finalSlotId, bytes, user, label, {
    kind,
    allowEmptyMemoryCardOverwrite: true,
  });

  return {
    slotId: finalSlotId,
    kind,
    bytes,
    syncedCloud: res.syncedCloud,
    sha256: res.sha256,
  };
}

/**
 * Resolve private authenticated ROM URL from Cloud Firebase Storage (optional owner vault).
 */
export async function resolveOwnerVaultRomUrl(user: User | null): Promise<string | null> {
  if (!user) return null;
  const { storage } = getFirebaseClients();
  if (!storage) return null;
  const candidates = [
    `private_vault/${user.uid}/SLUS-01419.chd`,
    `private_vault/${user.uid}/SLUS-01419.pbp`,
    `private_vault/${user.uid}/SLUS-01419.img`,
  ];
  for (const c of candidates) {
    try {
      const url = await getDownloadURL(ref(storage, c));
      if (url) return url;
    } catch {
      // try next format
    }
  }
  return null;
}
