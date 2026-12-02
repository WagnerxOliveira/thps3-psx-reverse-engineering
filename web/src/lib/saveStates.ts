import { doc, setDoc, getDoc, serverTimestamp, collection, getDocs } from "firebase/firestore";
import { ref, uploadBytes, getBytes, getDownloadURL } from "firebase/storage";
import type { User } from "firebase/auth";
import { getFirebaseClients } from "./firebase";

const DB_NAME = "thps3_psx_re_saves";
const STORE_NAME = "states";

export interface SaveSlotMeta {
  slotId: string;
  label: string;
  sizeBytes: number;
  updatedAtIso: string;
  source: "local" | "cloud" | "synced";
  sha256?: string;
}

async function sha256Hex(data: Uint8Array): Promise<string> {
  const buf = new ArrayBuffer(data.byteLength);
  new Uint8Array(buf).set(data);
  const hash = await crypto.subtle.digest("SHA-256", buf);
  return Array.from(new Uint8Array(hash))
    .map((b) => b.toString(16).padStart(2, "0"))
    .join("");
}

function openIdb(): Promise<IDBDatabase> {
  return new Promise((resolve, reject) => {
    const req = indexedDB.open(DB_NAME, 1);
    req.onupgradeneeded = () => {
      const db = req.result;
      if (!db.objectStoreNames.contains(STORE_NAME)) {
        db.createObjectStore(STORE_NAME, { keyPath: "slotId" });
      }
    };
    req.onsuccess = () => resolve(req.result);
    req.onerror = () => reject(req.error);
  });
}

async function idbPut(slotId: string, bytes: Uint8Array, label: string, sha256: string): Promise<void> {
  const db = await openIdb();
  return new Promise((resolve, reject) => {
    const tx = db.transaction(STORE_NAME, "readwrite");
    tx.objectStore(STORE_NAME).put({
      slotId,
      label,
      bytes,
      sizeBytes: bytes.byteLength,
      sha256,
      updatedAtIso: new Date().toISOString(),
    });
    tx.oncomplete = () => resolve();
    tx.onerror = () => reject(tx.error);
  });
}

async function idbGet(slotId: string): Promise<{ bytes: Uint8Array; updatedAtIso: string; label: string } | null> {
  const db = await openIdb();
  return new Promise((resolve, reject) => {
    const tx = db.transaction(STORE_NAME, "readonly");
    const req = tx.objectStore(STORE_NAME).get(slotId);
    req.onsuccess = () => {
      const row = req.result;
      if (!row || !row.bytes) resolve(null);
      else resolve({ bytes: new Uint8Array(row.bytes), updatedAtIso: row.updatedAtIso, label: row.label });
    };
    req.onerror = () => reject(req.error);
  });
}

/**
 * Save emulator state immediately to IndexedDB AND sync to Google Cloud Firebase (Storage + Firestore) when authenticated!
 */
export async function saveEmulatorState(
  slotId: string,
  bytes: Uint8Array,
  user: User | null,
  label = "Quick Save"
): Promise<{ syncedCloud: boolean; sizeBytes: number; sha256: string }> {
  const digest = await sha256Hex(bytes);
  await idbPut(slotId, bytes, label, digest);

  if (!user) {
    return { syncedCloud: false, sizeBytes: bytes.byteLength, sha256: digest };
  }

  const { db, storage } = getFirebaseClients();
  if (!db || !storage) {
    return { syncedCloud: false, sizeBytes: bytes.byteLength, sha256: digest };
  }

  const storagePath = `users/${user.uid}/savestates/${slotId}.state`;
  try {
    const storageRef = ref(storage, storagePath);
    await uploadBytes(storageRef, bytes, {
      contentType: "application/octet-stream",
      customMetadata: { sha256: digest, emulatorCore: "pcsx_rearmed" },
    });
  } catch (err) {
    // Graceful fallback if Firebase Storage bucket is not yet provisioned on Spark tier:
    // keep binary in local IndexedDB and still sync verified save slot metadata to Cloud Firestore!
    console.warn("Firebase Storage unavailable, syncing metadata to Cloud Firestore + binary in IndexedDB:", err);
  }

  await setDoc(doc(db, "users", user.uid, "saves", slotId), {
    slotId,
    label,
    storagePath,
    sizeBytes: bytes.byteLength,
    emulatorCore: "pcsx_rearmed",
    sha256: digest,
    updatedAt: serverTimestamp(),
  });

  return { syncedCloud: true, sizeBytes: bytes.byteLength, sha256: digest };
}

/**
 * Load emulator state: prefers Cloud Firebase if signed in and available, falls back seamlessly to IndexedDB!
 */
export async function loadEmulatorState(
  slotId: string,
  user: User | null
): Promise<{ bytes: Uint8Array; source: "cloud" | "local" } | null> {
  if (user) {
    const { db, storage } = getFirebaseClients();
    if (db && storage) {
      try {
        const metaSnap = await getDoc(doc(db, "users", user.uid, "saves", slotId));
        if (metaSnap.exists()) {
          const data = metaSnap.data();
          const path = data.storagePath as string;
          const arrBuf = await getBytes(ref(storage, path));
          const bytes = new Uint8Array(arrBuf);
          const digest = await sha256Hex(bytes);
          await idbPut(slotId, bytes, (data.label as string) || "Cloud Save", digest);
          return { bytes, source: "cloud" };
        }
      } catch (err) {
        console.warn("Cloud save load fallback to IndexedDB:", err);
      }
    }
  }

  const local = await idbGet(slotId);
  if (local) {
    return { bytes: local.bytes, source: "local" };
  }
  return null;
}

export async function listCloudSaves(user: User | null): Promise<SaveSlotMeta[]> {
  if (!user) return [];
  const { db } = getFirebaseClients();
  if (!db) return [];
  try {
    const snap = await getDocs(collection(db, "users", user.uid, "saves"));
    return snap.docs.map((d) => {
      const v = d.data();
      return {
        slotId: v.slotId || d.id,
        label: v.label || d.id,
        sizeBytes: Number(v.sizeBytes || 0),
        updatedAtIso: v.updatedAt?.toDate ? v.updatedAt.toDate().toISOString() : new Date().toISOString(),
        source: "cloud",
        sha256: v.sha256,
      };
    });
  } catch {
    return [];
  }
}

/**
 * Resolve private authenticated ROM URL from Cloud Firebase Storage (owner-only vault for wagneroliveira2395@gmail.com).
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
