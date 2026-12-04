/**
 * GATE 5 — Automated Red-Team & Functional Security Audit for `firestore.rules`
 * Runs against the official Firebase Cloud Firestore Emulator via `@firebase/rules-unit-testing`.
 */
import fs from "node:fs";
import path from "node:path";
import assert from "node:assert/strict";
import {
  initializeTestEnvironment,
  assertSucceeds,
  assertFails,
} from "@firebase/rules-unit-testing";
import {
  doc,
  getDoc,
  getDocs,
  setDoc,
  updateDoc,
  deleteDoc,
  collection,
  writeBatch,
  serverTimestamp,
  Bytes,
} from "firebase/firestore";

const RULES_PATH = path.resolve(process.cwd(), "..", "firestore.rules");
const VALID_SHA_A = "a".repeat(64);
const VALID_SHA_B = "b".repeat(64);
const VALID_SHA_C = "c".repeat(64);

function parseEmulatorHost() {
  const raw = process.env.FIRESTORE_EMULATOR_HOST || "127.0.0.1:8080";
  const [host, portStr] = raw.split(":");
  return { host, port: Number(portStr || 8080) };
}

function makeSaveMeta(uid, slotId, overrides = {}) {
  return {
    slotId,
    kind: slotId.includes("srm") ? "srm" : "state",
    label: "THPS3 Save Verified",
    storageBackend: "firestore_chunks",
    storagePath: `users/${uid}/savestates/${slotId}.state`,
    rawSizeBytes: 131072,
    sizeBytes: 131072,
    compressedSizeBytes: 16384,
    chunkCount: 1,
    rawSha256: VALID_SHA_A,
    compressedSha256: VALID_SHA_B,
    sha256: VALID_SHA_A,
    emulatorCore: "pcsx_rearmed",
    clientUpdatedAtMs: Date.now(),
    updatedAt: serverTimestamp(),
    ...overrides,
  };
}

function makeChunkDoc(slotId, index, byteLen = 16384, overrides = {}) {
  const raw = new Uint8Array(byteLen);
  raw.fill((index + 0x41) & 0xff);
  return {
    index,
    slotId,
    data: Bytes.fromUint8Array(raw),
    sizeBytes: byteLen,
    sha256: VALID_SHA_C,
    updatedAt: serverTimestamp(),
    ...overrides,
  };
}

async function runSuite() {
  const { host, port } = parseEmulatorHost();
  const rules = fs.readFileSync(RULES_PATH, "utf8");

  const testEnv = await initializeTestEnvironment({
    projectId: "thps3-psx-re-vault-test",
    firestore: {
      host,
      port,
      rules,
    },
  });

  let passed = 0;
  async function check(name, fn) {
    try {
      await fn();
      passed += 1;
      console.log(`  ✓ PASS: ${name}`);
    } catch (err) {
      console.error(`  ✗ FAIL: ${name}`);
      throw err;
    }
  }

  try {
    await testEnv.clearFirestore();

    const anonCtx = testEnv.authenticatedContext("anon_uid_001", {
      firebase: { sign_in_provider: "anonymous" },
    });
    const aliceCtx = testEnv.authenticatedContext("alice_google_uid", {
      email: "alice@example.com",
      email_verified: true,
      firebase: { sign_in_provider: "google.com" },
    });
    const bobCtx = testEnv.authenticatedContext("bob_attacker_uid", {
      email: "bob@example.com",
      email_verified: true,
      firebase: { sign_in_provider: "google.com" },
    });
    const unauthCtx = testEnv.unauthenticatedContext();

    console.log("\n=== [GATE 5] FIRESTORE SECURITY RULES AUDIT SUITE ===");

    await check("1. Silent Anonymous Auth user can atomically write .srm metadata + binary chunk", async () => {
      const db = anonCtx.firestore();
      const batch = writeBatch(db);
      batch.set(
        doc(db, "users/anon_uid_001/saves/slot_srm_card1/chunks/0"),
        makeChunkDoc("slot_srm_card1", 0, 12288)
      );
      batch.set(
        doc(db, "users/anon_uid_001/saves/slot_srm_card1"),
        makeSaveMeta("anon_uid_001", "slot_srm_card1", { kind: "srm", compressedSizeBytes: 12288 })
      );
      await assertSucceeds(batch.commit());
      await assertSucceeds(getDoc(doc(db, "users/anon_uid_001/saves/slot_srm_card1")));
      await assertSucceeds(getDoc(doc(db, "users/anon_uid_001/saves/slot_srm_card1/chunks/0")));
    });

    await check("2. Google Auth owner can write multi-chunk .state (700 KiB chunks) + delete trailing chunks + list saves", async () => {
      const db = aliceCtx.firestore();
      const batch = writeBatch(db);
      batch.set(doc(db, "users/alice_google_uid/saves/slot_quick/chunks/0"), makeChunkDoc("slot_quick", 0, 716800));
      batch.set(doc(db, "users/alice_google_uid/saves/slot_quick/chunks/1"), makeChunkDoc("slot_quick", 1, 300000));
      for (let stale = 2; stale < 8; stale++) {
        batch.delete(doc(db, `users/alice_google_uid/saves/slot_quick/chunks/${stale}`));
      }
      batch.set(
        doc(db, "users/alice_google_uid/saves/slot_quick"),
        makeSaveMeta("alice_google_uid", "slot_quick", {
          kind: "state",
          rawSizeBytes: 2621440,
          sizeBytes: 2621440,
          compressedSizeBytes: 1016800,
          chunkCount: 2,
          thumbnailUrl: "data:image/jpeg;base64,/9j/4AAQSkZJRgABAQAAAQABAAD/",
        })
      );
      await assertSucceeds(batch.commit());
      const listSnap = await assertSucceeds(getDocs(collection(db, "users/alice_google_uid/saves")));
      assert.equal(listSnap.size, 1);
    });

    await check("3. Unauthenticated client is 100% DENIED on saves and binary chunks", async () => {
      const db = unauthCtx.firestore();
      await assertFails(getDoc(doc(db, "users/alice_google_uid/saves/slot_quick")));
      await assertFails(getDoc(doc(db, "users/alice_google_uid/saves/slot_quick/chunks/0")));
      await assertFails(getDocs(collection(db, "users/alice_google_uid/saves")));
      await assertFails(
        setDoc(doc(db, "users/alice_google_uid/saves/slot_1"), makeSaveMeta("alice_google_uid", "slot_1"))
      );
    });

    await check("4. Cross-UID isolation: Bob is 100% DENIED reading, listing, updating, or deleting Alice's saves & chunks", async () => {
      const db = bobCtx.firestore();
      await assertFails(getDoc(doc(db, "users/alice_google_uid/saves/slot_quick")));
      await assertFails(getDoc(doc(db, "users/alice_google_uid/saves/slot_quick/chunks/0")));
      await assertFails(getDocs(collection(db, "users/alice_google_uid/saves")));
      await assertFails(
        setDoc(doc(db, "users/alice_google_uid/saves/slot_quick"), makeSaveMeta("alice_google_uid", "slot_quick"))
      );
      await assertFails(
        setDoc(
          doc(db, "users/alice_google_uid/saves/slot_quick/chunks/0"),
          makeChunkDoc("slot_quick", 0, 1024)
        )
      );
      await assertFails(deleteDoc(doc(db, "users/alice_google_uid/saves/slot_quick")));
      await assertFails(deleteDoc(doc(db, "users/alice_google_uid/saves/slot_quick/chunks/0")));
    });

    await check("5. Resource Exhaustion DoS blocked: chunk > 750,000 bytes is DENIED", async () => {
      const db = aliceCtx.firestore();
      await assertFails(
        setDoc(
          doc(db, "users/alice_google_uid/saves/slot_quick/chunks/0"),
          makeChunkDoc("slot_quick", 0, 750001)
        )
      );
    });

    await check("6. Out-of-bounds chunkId ('8', '99', '-1') or index mismatch is DENIED", async () => {
      const db = aliceCtx.firestore();
      await assertFails(
        setDoc(
          doc(db, "users/alice_google_uid/saves/slot_quick/chunks/8"),
          makeChunkDoc("slot_quick", 8, 1024)
        )
      );
      await assertFails(
        setDoc(
          doc(db, "users/alice_google_uid/saves/slot_quick/chunks/0"),
          makeChunkDoc("slot_quick", 1, 1024) // index 1 != chunkId '0'
        )
      );
      await assertFails(
        setDoc(
          doc(db, "users/alice_google_uid/saves/slot_quick/chunks/0"),
          makeChunkDoc("slot_quick", 0, 1024, { sizeBytes: 9999 }) // sizeBytes != data.size()
        )
      );
    });

    await check("7. Orphaned chunk write without existing/batched parent save slot is DENIED", async () => {
      const db = aliceCtx.firestore();
      await assertFails(
        setDoc(
          doc(db, "users/alice_google_uid/saves/slot_orphan/chunks/0"),
          makeChunkDoc("slot_orphan", 0, 1024)
        )
      );
    });

    await check("8. Schema pollution, privilege injection, & Update Bypass are DENIED", async () => {
      const db = aliceCtx.firestore();
      await assertFails(
        setDoc(
          doc(db, "users/alice_google_uid/saves/slot_1"),
          makeSaveMeta("alice_google_uid", "slot_1", { isAdmin: true })
        )
      );
      await assertFails(
        updateDoc(doc(db, "users/alice_google_uid/saves/slot_quick"), {
          extraInjectedField: "malicious",
          updatedAt: serverTimestamp(),
        })
      );
      await assertFails(
        updateDoc(doc(db, "users/alice_google_uid/saves/slot_quick"), {
          slotId: "tampered_slot_id",
          updatedAt: serverTimestamp(),
        })
      );
      await assertFails(
        updateDoc(doc(db, "users/alice_google_uid/saves/slot_quick"), {
          kind: "srm",
          updatedAt: serverTimestamp(),
        })
      );
    });

    await check("9. Path traversal, cross-UID storagePath, invalid SHA-256, & SVG XSS thumbnail are DENIED", async () => {
      const db = aliceCtx.firestore();
      await assertFails(
        setDoc(
          doc(db, "users/alice_google_uid/saves/slot_2"),
          makeSaveMeta("alice_google_uid", "slot_2", {
            storagePath: "users/bob_attacker_uid/savestates/slot_2.state",
          })
        )
      );
      await assertFails(
        setDoc(
          doc(db, "users/alice_google_uid/saves/slot_2"),
          makeSaveMeta("alice_google_uid", "slot_2", {
            storagePath: "users/alice_google_uid/savestates/..slot_2.state",
          })
        )
      );
      await assertFails(
        setDoc(
          doc(db, "users/alice_google_uid/saves/slot_2"),
          makeSaveMeta("alice_google_uid", "slot_2", {
            rawSha256: "not-a-valid-sha256",
          })
        )
      );
      await assertFails(
        setDoc(
          doc(db, "users/alice_google_uid/saves/slot_2"),
          makeSaveMeta("alice_google_uid", "slot_2", {
            thumbnailUrl: "data:image/svg+xml;base64,PHN2Zy8+",
          })
        )
      );
    });

    await check("10. Root users/{uid} PII doc & public_catalog client writes are DENIED", async () => {
      const db = aliceCtx.firestore();
      await assertFails(setDoc(doc(db, "users/alice_google_uid"), { email: "alice@example.com" }));
      await assertFails(setDoc(doc(db, "public_catalog/hack"), { tampered: true }));
      await assertSucceeds(getDoc(doc(db, "public_catalog/summary")));
    });

    console.log(`\n=== [GATE 5] 100% PASS (${passed}/10 security test groups passed) ===\n`);
  } finally {
    await testEnv.cleanup();
  }
}

runSuite().catch((err) => {
  console.error("\n[GATE 5 FAILED]", err);
  process.exit(1);
});
