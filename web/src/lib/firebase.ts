import { initializeApp, getApps, type FirebaseApp } from "firebase/app";
import {
  getAuth,
  GoogleAuthProvider,
  signInAnonymously,
  signInWithPopup,
  linkWithPopup,
  signInWithCredential,
  signOut as fbSignOut,
  onAuthStateChanged,
  type Auth,
  type User,
} from "firebase/auth";
import { getFirestore, type Firestore } from "firebase/firestore";
import { getStorage, type FirebaseStorage } from "firebase/storage";

const firebaseConfig = {
  apiKey: process.env.NEXT_PUBLIC_FIREBASE_API_KEY,
  authDomain: process.env.NEXT_PUBLIC_FIREBASE_AUTH_DOMAIN,
  projectId: process.env.NEXT_PUBLIC_FIREBASE_PROJECT_ID,
  storageBucket: process.env.NEXT_PUBLIC_FIREBASE_STORAGE_BUCKET,
  messagingSenderId: process.env.NEXT_PUBLIC_FIREBASE_MESSAGING_SENDER_ID,
  appId: process.env.NEXT_PUBLIC_FIREBASE_APP_ID,
};

export const isFirebaseConfigured = Boolean(
  firebaseConfig.apiKey && firebaseConfig.projectId && firebaseConfig.appId
);

let app: FirebaseApp | null = null;
let auth: Auth | null = null;
let db: Firestore | null = null;
let storage: FirebaseStorage | null = null;
let silentAnonPromise: Promise<User | null> | null = null;

export function getFirebaseClients() {
  if (!isFirebaseConfigured || typeof window === "undefined") {
    return { app: null, auth: null, db: null, storage: null };
  }
  if (!app) {
    app = getApps().length > 0 ? getApps()[0] : initializeApp(firebaseConfig);
    auth = getAuth(app);
    db = getFirestore(app);
    storage = getStorage(app);
  }
  return { app, auth, db, storage };
}

/**
 * Ensures 100% of visitors immediately receive a cloud-backed Firebase UID via silent Anonymous Auth
 * without overwriting an existing persisted Google or Anonymous session.
 */
export async function ensureSilentAnonymousAuth(): Promise<User | null> {
  const { auth: a } = getFirebaseClients();
  if (!a) return null;

  if (typeof a.authStateReady === "function") {
    await a.authStateReady();
  }
  if (a.currentUser) {
    return a.currentUser;
  }
  if (silentAnonPromise) {
    return silentAnonPromise;
  }

  silentAnonPromise = signInAnonymously(a)
    .then((cred) => cred.user)
    .catch((err) => {
      console.warn("Silent anonymous auth unavailable:", err);
      return null;
    })
    .finally(() => {
      silentAnonPromise = null;
    });

  return silentAnonPromise;
}

export interface GoogleUpgradeResult {
  user: User | null;
  mode: "linked_anonymous" | "merged_existing_google" | "direct_signin" | "disabled";
  previousUid: string | null;
}

/**
 * Links the current anonymous UID permanently to a Google Account (`linkWithPopup`),
 * or seamlessly signs into an already-registered Google Account and runs `onMigrateFromPreviousUid`
 * so zero saves are ever lost!
 *
 * CRITICAL FOR SAFARI / FIREFOX / MOBILE POPUP BLOCKERS:
 * Zero `await` calls occur before `linkWithPopup` / `signInWithPopup` so `window.open()` executes
 * synchronously inside the browser's transient user-activation gesture!
 */
export async function upgradeOrSignInWithGoogle<TSnapshot = unknown>(callbacks?: {
  captureSnapshot?: (previousUser: User | null) => Promise<TSnapshot>;
  onMigrateFromPreviousUid?: (
    targetUser: User,
    previousUid: string,
    snapshot: TSnapshot | undefined
  ) => Promise<void>;
}): Promise<GoogleUpgradeResult> {
  const { auth: a } = getFirebaseClients();
  if (!a) {
    return { user: null, mode: "disabled", previousUid: null };
  }

  const provider = new GoogleAuthProvider();
  provider.setCustomParameters({ prompt: "select_account" });

  const current = a.currentUser;
  const previousUid = current?.uid ?? null;

  // Kick off local/cloud snapshot capture in parallel WITHOUT awaiting so `linkWithPopup` keeps transient user activation!
  const earlySnapshotPromise: Promise<TSnapshot | undefined> = callbacks?.captureSnapshot
    ? callbacks.captureSnapshot(current).catch(() => undefined)
    : Promise.resolve(undefined);

  if (current && current.isAnonymous) {
    try {
      const linked = await linkWithPopup(current, provider);
      return {
        user: linked.user,
        mode: "linked_anonymous",
        previousUid,
      };
    } catch (err: unknown) {
      const code = (err as { code?: string })?.code || "";
      if (
        code === "auth/credential-already-in-use" ||
        code === "auth/email-already-in-use" ||
        code === "auth/account-exists-with-different-credential"
      ) {
        const pendingCred = GoogleAuthProvider.credentialFromError(err as never);
        if (pendingCred) {
          // `a.currentUser` is STILL the anonymous user (`previousUid`), and `signInWithCredential` uses token XHR (no popup)!
          const freshSnapshot = callbacks?.captureSnapshot
            ? await callbacks.captureSnapshot(a.currentUser).catch(() => earlySnapshotPromise)
            : await earlySnapshotPromise;

          const signedIn = await signInWithCredential(a, pendingCred);
          if (
            previousUid &&
            previousUid !== signedIn.user.uid &&
            callbacks?.onMigrateFromPreviousUid
          ) {
            await callbacks.onMigrateFromPreviousUid(signedIn.user, previousUid, freshSnapshot);
          }

          return {
            user: signedIn.user,
            mode: "merged_existing_google",
            previousUid,
          };
        }

        const fallbackSignedIn = await signInWithPopup(a, provider);
        const earlySnap = await earlySnapshotPromise;
        if (
          previousUid &&
          previousUid !== fallbackSignedIn.user.uid &&
          callbacks?.onMigrateFromPreviousUid
        ) {
          await callbacks.onMigrateFromPreviousUid(fallbackSignedIn.user, previousUid, earlySnap);
        }

        return {
          user: fallbackSignedIn.user,
          mode: "merged_existing_google",
          previousUid,
        };
      }
      throw err;
    }
  }

  const res = await signInWithPopup(a, provider);
  return {
    user: res.user,
    mode: "direct_signin",
    previousUid,
  };
}

export async function signInWithGoogle(): Promise<User | null> {
  const res = await upgradeOrSignInWithGoogle();
  return res.user;
}

export async function signOutUser(): Promise<void> {
  const { auth: a } = getFirebaseClients();
  if (!a) return;
  await fbSignOut(a);
  // Immediately provision a fresh isolated anonymous session so guest cloud saves remain protected
  await ensureSilentAnonymousAuth();
}

export function subscribeAuth(cb: (user: User | null) => void): () => void {
  const { auth: a } = getFirebaseClients();
  if (!a) {
    cb(null);
    return () => {};
  }

  let active = true;
  const unsub = onAuthStateChanged(a, (u) => {
    if (!active) return;
    if (u) {
      cb(u);
    } else {
      void ensureSilentAnonymousAuth().then((anon) => {
        if (active && anon) cb(anon);
        else if (active) cb(null);
      });
    }
  });

  return () => {
    active = false;
    unsub();
  };
}
