"use client";

import React, { useCallback, useEffect, useRef, useState } from "react";
import type { User } from "firebase/auth";
import {
  Save,
  FolderOpen,
  Lock,
  Unlock,
  Maximize2,
  Minimize2,
  Gamepad2,
  Upload,
  Cloud,
  LogIn,
  LogOut,
  HardDrive,
  RotateCw,
  Eye,
  EyeOff,
  CheckCircle2,
  Download,
  Play,
  ShieldCheck,
  X,
  Archive,
  RefreshCw,
  FileUp,
  AlertTriangle,
} from "lucide-react";
import {
  isFirebaseConfigured,
  ensureSilentAnonymousAuth,
  upgradeOrSignInWithGoogle,
  signOutUser,
  subscribeAuth,
} from "@/lib/firebase";
import {
  SAVE_SLOTS_CATALOG,
  saveEmulatorState,
  loadEmulatorState,
  listUnifiedSaveVault,
  captureSavesSnapshotForMigration,
  mergeSnapshotIntoAccount,
  syncUnsyncedLocalSavesToUser,
  triggerSaveFileDownload,
  importSaveFileToVault,
  inspectPsxMemoryCard,
  sha256Hex,
  type SaveSlotMeta,
  type SaveKind,
} from "@/lib/saveStates";
import {
  loadOrStreamGithubRom,
  probeLocalRomCache,
  type RomDownloadProgress,
  type LocalCacheProbe,
} from "@/lib/romLoader";

interface EmscriptenFS {
  analyzePath: (path: string) => { exists: boolean };
  mkdir: (path: string) => void;
  unlink: (path: string) => void;
  writeFile: (path: string, data: Uint8Array) => void;
  readFile: (path: string) => Uint8Array;
  syncfs?: (populate: boolean, cb: (err?: unknown) => void) => void;
}

interface EmulatorCoreHandle {
  started?: boolean;
  canvas?: HTMLCanvasElement;
  on?: (event: string, cb: (...args: unknown[]) => void) => void;
  gameManager?: {
    FS?: EmscriptenFS;
    getState?: () => Uint8Array | ArrayBuffer | Promise<Uint8Array | ArrayBuffer>;
    loadState?: (state: Uint8Array) => void | Promise<void>;
    getSaveFile?: (flush?: boolean) => Uint8Array | null | Promise<Uint8Array | null>;
    getSaveFilePath?: () => string;
    saveSaveFiles?: () => void;
    loadSaveFiles?: () => void;
    getFrameNum?: () => number;
    screenshot?: () => Promise<Uint8Array>;
  };
}

declare global {
  interface Window {
    EJS_player?: string;
    EJS_core?: string;
    EJS_gameUrl?: string | File | Blob;
    EJS_gameName?: string;
    EJS_pathtodata?: string;
    EJS_startOnLoaded?: boolean;
    EJS_biosUrl?: string;
    EJS_color?: string;
    EJS_CacheLimit?: number;
    EJS_VirtualGamepadSettings?: unknown;
    EJS_emulator?: EmulatorCoreHandle;
    EJS_ready?: () => void;
    EJS_onGameStart?: () => void;
    EJS_onSaveSave?: (payload?: { save?: Uint8Array }) => void;
  }
}

const DEFAULT_PCSX_SRM_FS_PATH = "/data/saves/PCSX-ReARMed/SLUS-01419.srm";
const AUTO_SNAPSHOT_STORAGE_KEY = "thps3_auto_snapshot_v1";
const AUTO_SNAPSHOT_INTERVAL_MS = 90_000;

/**
 * Captures a real non-black 160x120 JPEG thumbnail from `pcsx_rearmed`.
 * Uses `gameManager.screenshot()` (bounded with a 450ms timeout) because Emscripten's WebGL2 `<canvas>`
 * defaults to `preserveDrawingBuffer: false` and reads as solid black outside `requestAnimationFrame`.
 */
async function captureEmulatorThumbnailDataUrl(
  stageEl: HTMLElement | null
): Promise<string | undefined> {
  const thumbW = 160;
  const thumbH = 120;

  try {
    const gm = window.EJS_emulator?.gameManager;
    if (
      typeof document !== "undefined" &&
      document.visibilityState === "visible" &&
      gm &&
      typeof gm.screenshot === "function"
    ) {
      const pngBytes = await Promise.race([
        gm.screenshot(),
        new Promise<null>((resolve) => setTimeout(() => resolve(null), 450)),
      ]);
      if (pngBytes && pngBytes.byteLength > 64) {
        const copy = new ArrayBuffer(pngBytes.byteLength);
        new Uint8Array(copy).set(pngBytes);
        const bmp = await createImageBitmap(new Blob([copy], { type: "image/png" }));
        try {
          const offscreen = document.createElement("canvas");
          offscreen.width = thumbW;
          offscreen.height = thumbH;
          const ctx = offscreen.getContext("2d");
          if (ctx) {
            ctx.drawImage(bmp, 0, 0, thumbW, thumbH);
            const url = offscreen.toDataURL("image/jpeg", 0.72);
            if (url.length <= 140000) return url;
          }
        } finally {
          if (typeof bmp.close === "function") bmp.close();
        }
      }
    }
  } catch {
    // Fallback to direct canvas sample below
  }

  try {
    const srcCanvas =
      window.EJS_emulator?.canvas ||
      (stageEl?.querySelector("canvas") as HTMLCanvasElement | null);
    if (!srcCanvas || srcCanvas.width === 0 || srcCanvas.height === 0) return undefined;

    const offscreen = document.createElement("canvas");
    offscreen.width = thumbW;
    offscreen.height = thumbH;
    const ctx = offscreen.getContext("2d");
    if (!ctx) return undefined;
    ctx.drawImage(srcCanvas, 0, 0, thumbW, thumbH);

    const pixels = ctx.getImageData(0, 0, thumbW, thumbH).data;
    let hasVisiblePixels = false;
    for (let i = 0; i < pixels.length; i += 16) {
      if (pixels[i] > 8 || pixels[i + 1] > 8 || pixels[i + 2] > 8) {
        hasVisiblePixels = true;
        break;
      }
    }
    if (!hasVisiblePixels) return undefined;

    const url = offscreen.toDataURL("image/jpeg", 0.65);
    return url.length <= 140000 ? url : undefined;
  } catch {
    return undefined;
  }
}

function writeSrmToEmscriptenFs(fs: EmscriptenFS, savePath: string, srmBytes: Uint8Array): void {
  const parts = savePath.split("/");
  let current = "";
  for (let i = 0; i < parts.length - 1; i++) {
    if (!parts[i]) continue;
    current += "/" + parts[i];
    if (!fs.analyzePath(current).exists) {
      try {
        fs.mkdir(current);
      } catch {
        // ignore existing dir
      }
    }
  }

  if (fs.analyzePath(savePath).exists) {
    try {
      fs.unlink(savePath);
    } catch {
      // ignore
    }
  }

  fs.writeFile(savePath, srmBytes);
}

function injectSrmBytesIntoEmulator(srmBytes: Uint8Array): boolean {
  const gm = window.EJS_emulator?.gameManager;
  if (!gm || !gm.FS || typeof gm.getSaveFilePath !== "function") return false;
  const savePath = gm.getSaveFilePath();
  if (!savePath) return false;

  writeSrmToEmscriptenFs(gm.FS, savePath, srmBytes);
  if (typeof gm.loadSaveFiles === "function") {
    gm.loadSaveFiles();
  }
  if (typeof gm.FS.syncfs === "function") {
    try {
      gm.FS.syncfs(false, () => {});
    } catch {
      // ignore
    }
  }
  return true;
}

export default function PsxEmulatorHero() {
  const stageRef = useRef<HTMLDivElement | null>(null);
  const emuMountRef = useRef<HTMLDivElement | null>(null);
  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const biosInputRef = useRef<HTMLInputElement | null>(null);
  const saveImportInputRef = useRef<HTMLInputElement | null>(null);
  const wakeLockRef = useRef<WakeLockSentinel | null>(null);
  const romAbortRef = useRef<AbortController | null>(null);

  const userRef = useRef<User | null>(null);
  const busyActionRef = useRef<string | null>(null);
  const isCoreRunningRef = useRef<boolean>(false);
  const srmBootSyncDoneRef = useRef<boolean>(false);
  const lastSyncedSrmShaRef = useRef<string | null>(null);
  const srmSyncInFlightRef = useRef<boolean>(false);
  const autoSnapshotEnabledRef = useRef<boolean>(true);
  const autoSnapInFlightRef = useRef<boolean>(false);
  const lastAutoSnapFrameRef = useRef<number | null>(null);

  const [user, setUser] = useState<User | null>(null);
  const [romName, setRomName] = useState<string>("");
  const [biosUrl, setBiosUrl] = useState<string>("");
  const [biosName, setBiosName] = useState<string>("HLE BIOS Integrada");
  const [isPlaying, setIsPlaying] = useState<boolean>(false);
  const [isCoreRunning, setIsCoreRunning] = useState<boolean>(false);
  const [isFullscreen, setIsFullscreen] = useState<boolean>(false);
  const [isCssImmersive, setIsCssImmersive] = useState<boolean>(false);
  const [isScreenLocked, setIsScreenLocked] = useState<boolean>(false);
  const [isLandscape, setIsLandscape] = useState<boolean>(false);
  const [hudUltraFaint, setHudUltraFaint] = useState<boolean>(false);
  const [toast, setToast] = useState<{ text: string; kind: "ok" | "info" | "warn" } | null>(null);
  const [busyAction, setBusyAction] = useState<string | null>(null);
  const [autoSnapshotEnabled, setAutoSnapshotEnabled] = useState<boolean>(() => {
    if (typeof window === "undefined") return true;
    try {
      return window.localStorage.getItem(AUTO_SNAPSHOT_STORAGE_KEY) !== "0";
    } catch {
      return true;
    }
  });

  const setBusy = useCallback((next: string | null) => {
    busyActionRef.current = next;
    setBusyAction(next);
  }, []);

  useEffect(() => {
    autoSnapshotEnabledRef.current = autoSnapshotEnabled;
  }, [autoSnapshotEnabled]);

  const handleToggleAutoSnapshot = useCallback(() => {
    setAutoSnapshotEnabled((prev) => {
      const next = !prev;
      autoSnapshotEnabledRef.current = next;
      try {
        window.localStorage.setItem(AUTO_SNAPSHOT_STORAGE_KEY, next ? "1" : "0");
      } catch {
        // ignore
      }
      return next;
    });
  }, []);

  // One-Click GitHub ROM Streamer & Local Cache State
  const [cacheProbe, setCacheProbe] = useState<LocalCacheProbe>({
    cached: false,
    manifest: null,
    partialBytes: 0,
    storageBackend: null,
  });
  const [romProgress, setRomProgress] = useState<RomDownloadProgress | null>(null);
  const [romDownloadPaused, setRomDownloadPaused] = useState<boolean>(false);
  const [romError, setRomError] = useState<string | null>(null);

  // Multi-Layer Save Vault State
  const [isVaultOpen, setIsVaultOpen] = useState<boolean>(false);
  const [vaultSlots, setVaultSlots] = useState<SaveSlotMeta[]>([]);
  const [importTargetSlot, setImportTargetSlot] = useState<string>("slot_1");
  const [srmSafeBadge, setSrmSafeBadge] = useState<string | null>(null);

  const showToast = useCallback((text: string, kind: "ok" | "info" | "warn" = "ok") => {
    setToast({ text, kind });
  }, []);

  useEffect(() => {
    if (!toast) return;
    const t = setTimeout(() => setToast(null), 2800);
    return () => clearTimeout(t);
  }, [toast]);

  useEffect(() => {
    if (!srmSafeBadge) return;
    const t = setTimeout(() => setSrmSafeBadge(null), 4000);
    return () => clearTimeout(t);
  }, [srmSafeBadge]);

  // Probe OPFS / IndexedDB ROM cache on mount so returning players see "Boot Instantâneo"
  const refreshCacheProbe = useCallback(async () => {
    const res = await probeLocalRomCache();
    setCacheProbe(res);
  }, []);

  useEffect(() => {
    let cancelled = false;
    probeLocalRomCache().then((res) => {
      if (!cancelled) setCacheProbe(res);
    });
    return () => {
      cancelled = true;
    };
  }, []);

  // Refresh Save Vault metadata list
  const refreshSaveVault = useCallback(async (targetUser?: User | null) => {
    const list = await listUnifiedSaveVault(targetUser !== undefined ? targetUser : userRef.current);
    setVaultSlots(list);
  }, []);

  // Subscribe to Firebase Auth (automatically provisions silent anonymous session if unauthenticated!)
  useEffect(() => {
    return subscribeAuth((u) => {
      userRef.current = u;
      setUser(u);
      void refreshSaveVault(u);
    });
  }, [refreshSaveVault]);

  // Track mobile orientation & auto-adapt layout
  useEffect(() => {
    const updateOrientation = () => {
      if (typeof window === "undefined") return;
      const land =
        window.matchMedia("(orientation: landscape)").matches ||
        window.innerWidth > window.innerHeight;
      setIsLandscape(land);
    };
    updateOrientation();
    window.addEventListener("orientationchange", updateOrientation);
    window.addEventListener("resize", updateOrientation);
    return () => {
      window.removeEventListener("orientationchange", updateOrientation);
      window.removeEventListener("resize", updateOrientation);
    };
  }, []);

  // Track native Fullscreen state changes
  useEffect(() => {
    const onFsChange = () => {
      const active = Boolean(document.fullscreenElement);
      setIsFullscreen(active);
      if (!active) setIsCssImmersive(false);
    };
    document.addEventListener("fullscreenchange", onFsChange);
    return () => document.removeEventListener("fullscreenchange", onFsChange);
  }, []);

  // Lock body scroll & touch bounce while screen lock or immersive fullscreen is active
  useEffect(() => {
    if (isScreenLocked || isCssImmersive) {
      document.documentElement.style.overflow = "hidden";
      document.body.style.overflow = "hidden";
      document.body.style.overscrollBehavior = "none";
    } else {
      document.documentElement.style.overflow = "";
      document.body.style.overflow = "";
      document.body.style.overscrollBehavior = "";
    }
    return () => {
      document.documentElement.style.overflow = "";
      document.body.style.overflow = "";
      document.body.style.overscrollBehavior = "";
    };
  }, [isScreenLocked, isCssImmersive]);

  /**
   * Reads live Memory Card (.srm) from `pcsx_rearmed` and persists to Local + Cloud Firestore if changed.
   */
  const checkAndSyncMemoryCard = useCallback(
    async (opts?: { forceFlush?: boolean; silent?: boolean }) => {
      if (!isCoreRunningRef.current || !srmBootSyncDoneRef.current) return false;
      if (srmSyncInFlightRef.current) return false;

      const gm = window.EJS_emulator?.gameManager;
      if (!gm || typeof gm.getSaveFile !== "function") return false;

      srmSyncInFlightRef.current = true;
      try {
        const firstRead = await gm.getSaveFile(true);
        if (!firstRead || firstRead.byteLength < 8192) return false;
        const firstBytes = firstRead instanceof Uint8Array ? new Uint8Array(firstRead) : new Uint8Array(firstRead);
        const firstSha = await sha256Hex(firstBytes);

        // Establish initial baseline if not yet recorded
        if (lastSyncedSrmShaRef.current === null) {
          const mcInfo = inspectPsxMemoryCard(firstBytes);
          if (!mcInfo.hasActiveSaves && !opts?.forceFlush) {
            lastSyncedSrmShaRef.current = firstSha;
            return false;
          }
        }

        if (firstSha === lastSyncedSrmShaRef.current && !opts?.forceFlush) {
          return false;
        }

        // If not an urgent pagehide flush, wait 900ms and re-verify hash so we never capture mid-save block writes
        let finalBytes = firstBytes;
        let finalSha = firstSha;
        if (!opts?.forceFlush) {
          await new Promise((r) => setTimeout(r, 900));
          const secondRead = await gm.getSaveFile(true);
          if (secondRead && secondRead.byteLength >= 8192) {
            finalBytes = secondRead instanceof Uint8Array ? new Uint8Array(secondRead) : new Uint8Array(secondRead);
            finalSha = await sha256Hex(finalBytes);
          }
        }

        const mcCheck = inspectPsxMemoryCard(finalBytes);
        if (mcCheck.isFormattedMc && !mcCheck.hasActiveSaves && !opts?.forceFlush) {
          lastSyncedSrmShaRef.current = finalSha;
          return false;
        }

        const thumb = opts?.forceFlush
          ? undefined
          : await captureEmulatorThumbnailDataUrl(stageRef.current);

        const res = await saveEmulatorState(
          "slot_srm_card1",
          finalBytes,
          userRef.current,
          "Memory Card Slot 1 (.srm)",
          {
            kind: "srm",
            thumbnailUrl: thumb,
          }
        );

        lastSyncedSrmShaRef.current = res.sha256;
        setSrmSafeBadge(
          res.syncedCloud ? "Memory Card salvo na nuvem ✓" : "Memory Card salvo localmente ✓"
        );
        if (!opts?.silent) {
          showToast(
            res.syncedCloud
              ? "Memory Card salvo com segurança na nuvem ✓"
              : "Memory Card salvo com segurança ✓",
            "ok"
          );
        }
        void refreshSaveVault();
        return true;
      } catch (err) {
        console.warn("Auto-sync de Memory Card (.srm) ignorado:", err);
        return false;
      } finally {
        srmSyncInFlightRef.current = false;
      }
    },
    [refreshSaveVault, showToast]
  );

  /**
   * Captures `slot_auto` ("Auto Snapshot" periódico opcional / ao ocultar ou fechar a aba).
   */
  const captureAutoSnapshot = useCallback(
    async (opts?: { urgent?: boolean }) => {
      if (!autoSnapshotEnabledRef.current) return false;
      if (!isCoreRunningRef.current || busyActionRef.current || autoSnapInFlightRef.current) {
        return false;
      }
      const gm = window.EJS_emulator?.gameManager;
      if (!gm || typeof gm.getState !== "function") return false;
      const frameNum = typeof gm.getFrameNum === "function" ? gm.getFrameNum() : 100;
      if (frameNum < 60) return false;
      if (!opts?.urgent && lastAutoSnapFrameRef.current === frameNum) return false;

      autoSnapInFlightRef.current = true;
      try {
        const raw = await gm.getState();
        const stateBytes = raw instanceof Uint8Array ? raw : new Uint8Array(raw);
        const thumb = opts?.urgent
          ? undefined
          : await captureEmulatorThumbnailDataUrl(stageRef.current);

        await saveEmulatorState("slot_auto", stateBytes, userRef.current, "Auto Snapshot", {
          kind: "state",
          thumbnailUrl: thumb,
        });
        lastAutoSnapFrameRef.current = frameNum;
        void refreshSaveVault();
        return true;
      } catch (err) {
        console.warn("Auto-snapshot (slot_auto) ignorado:", err);
        return false;
      } finally {
        autoSnapInFlightRef.current = false;
      }
    },
    [refreshSaveVault]
  );

  // Automatic 5-second non-intrusive `.srm` Memory Card watcher + periodic/close `slot_auto` snapshot!
  useEffect(() => {
    if (!isCoreRunning) return;

    const srmInterval = setInterval(() => {
      void checkAndSyncMemoryCard({ silent: true });
    }, 5000);

    const autoSnapInterval = autoSnapshotEnabled
      ? setInterval(() => {
          void captureAutoSnapshot({ urgent: false });
        }, AUTO_SNAPSHOT_INTERVAL_MS)
      : null;

    const onVisibilityChange = () => {
      if (document.visibilityState === "hidden") {
        void checkAndSyncMemoryCard({ forceFlush: true, silent: true });
        void captureAutoSnapshot({ urgent: true });
      }
    };
    const onPageHide = () => {
      void checkAndSyncMemoryCard({ forceFlush: true, silent: true });
      void captureAutoSnapshot({ urgent: true });
    };

    document.addEventListener("visibilitychange", onVisibilityChange);
    window.addEventListener("pagehide", onPageHide);

    return () => {
      clearInterval(srmInterval);
      if (autoSnapInterval) clearInterval(autoSnapInterval);
      document.removeEventListener("visibilitychange", onVisibilityChange);
      window.removeEventListener("pagehide", onPageHide);
    };
  }, [isCoreRunning, autoSnapshotEnabled, checkAndSyncMemoryCard, captureAutoSnapshot]);

  /**
   * Auto-restores the newest verified `.srm` Memory Card into Slot 1 as soon as `pcsx_rearmed` starts!
   * Awaits silent Firebase Auth readiness on cold boots so cloud `.srm` saves are never missed!
   */
  const restoreMemoryCardOnBoot = useCallback(async () => {
    try {
      const activeUser =
        userRef.current || (isFirebaseConfigured ? await ensureSilentAnonymousAuth() : null);
      if (activeUser && !userRef.current) {
        userRef.current = activeUser;
      }
      const loaded = await loadEmulatorState("slot_srm_card1", activeUser);
      if (loaded && loaded.bytes.byteLength >= 8192) {
        const injected = injectSrmBytesIntoEmulator(loaded.bytes);
        if (injected) {
          lastSyncedSrmShaRef.current = loaded.sha256;
          setSrmSafeBadge(
            loaded.source === "cloud"
              ? "Memory Card restaurado da nuvem ✓"
              : "Memory Card restaurado ✓"
          );
        }
      } else {
        const gm = window.EJS_emulator?.gameManager;
        if (gm && typeof gm.getSaveFile === "function") {
          const initial = await gm.getSaveFile(false);
          if (initial && initial.byteLength >= 8192) {
            lastSyncedSrmShaRef.current = await sha256Hex(new Uint8Array(initial));
          }
        }
      }
    } catch (err) {
      console.warn("Restauração inicial do Memory Card ignorada:", err);
    } finally {
      srmBootSyncDoneRef.current = true;
      void refreshSaveVault();
    }
  }, [refreshSaveVault]);

  // Boot EmulatorJS WASM PS1 core (`pcsx_rearmed`) with either a `File` instance or URL
  const launchEmulator = useCallback(
    (romSource: File | string, displayTitle: string, optionalBiosUrl?: string) => {
      setRomName(displayTitle);
      setIsPlaying(true);
      setIsCoreRunning(false);
      isCoreRunningRef.current = false;
      srmBootSyncDoneRef.current = false;
      lastSyncedSrmShaRef.current = null;
      lastAutoSnapFrameRef.current = null;

      // Pre-fetch newest Memory Card (.srm) in parallel so `saveDatabaseLoaded` can stage it before frame 0!
      const prefetchedSrmPromise = (async () => {
        const activeUser =
          userRef.current || (isFirebaseConfigured ? await ensureSilentAnonymousAuth() : null);
        return loadEmulatorState("slot_srm_card1", activeUser).catch(() => null);
      })();

      setTimeout(() => {
        const mount = emuMountRef.current;
        if (!mount) return;
        mount.innerHTML = "";

        const prev = document.getElementById("ejs-loader-script");
        if (prev) prev.remove();

        const targetDiv = document.createElement("div");
        targetDiv.id = "thps3-ejs-game";
        targetDiv.style.width = "100%";
        targetDiv.style.height = "100%";
        mount.appendChild(targetDiv);

        window.EJS_player = "#thps3-ejs-game";
        window.EJS_core = "psx";
        window.EJS_gameName = "SLUS-01419";
        window.EJS_gameUrl = romSource;
        window.EJS_pathtodata = "https://cdn.emulatorjs.org/stable/data/";
        window.EJS_startOnLoaded = true;
        window.EJS_color = "#00E5FF";
        window.EJS_CacheLimit = 0; // Managed by our cryptographic OPFS/IndexedDB cache

        if (optionalBiosUrl || biosUrl) {
          window.EJS_biosUrl = optionalBiosUrl || biosUrl;
        } else {
          delete window.EJS_biosUrl;
        }

        window.EJS_ready = () => {
          window.EJS_emulator?.on?.("saveDatabaseLoaded", (fsArg: unknown) => {
            const fs = (fsArg as EmscriptenFS | undefined) || window.EJS_emulator?.gameManager?.FS;
            if (!fs) return;
            void prefetchedSrmPromise.then((preloaded) => {
              if (preloaded && preloaded.bytes.byteLength >= 8192 && !isCoreRunningRef.current) {
                try {
                  writeSrmToEmscriptenFs(fs, DEFAULT_PCSX_SRM_FS_PATH, preloaded.bytes);
                  lastSyncedSrmShaRef.current = preloaded.sha256;
                } catch {
                  // `restoreMemoryCardOnBoot` will inject via `getSaveFilePath()` once started
                }
              }
            });
          });
        };

        window.EJS_onGameStart = () => {
          isCoreRunningRef.current = true;
          setIsCoreRunning(true);
          void restoreMemoryCardOnBoot();
        };

        window.EJS_onSaveSave = (payload) => {
          if (payload?.save && payload.save.byteLength >= 8192) {
            const rawSave = new Uint8Array(payload.save);
            void (async () => {
              const thumb = await captureEmulatorThumbnailDataUrl(stageRef.current);
              const res = await saveEmulatorState(
                "slot_srm_card1",
                rawSave,
                userRef.current,
                "Memory Card Slot 1 (.srm)",
                { kind: "srm", thumbnailUrl: thumb }
              );
              lastSyncedSrmShaRef.current = res.sha256;
              setSrmSafeBadge("Memory Card salvo ✓");
              void refreshSaveVault();
            })();
          } else {
            void checkAndSyncMemoryCard({ forceFlush: true });
          }
        };

        const script = document.createElement("script");
        script.id = "ejs-loader-script";
        script.src = "https://cdn.emulatorjs.org/stable/data/loader.js";
        script.async = true;
        document.body.appendChild(script);
      }, 40);
    },
    [biosUrl, restoreMemoryCardOnBoot, refreshSaveVault, checkAndSyncMemoryCard]
  );

  // Fallback readiness poller in case EmulatorJS starts before/without firing window.EJS_onGameStart
  useEffect(() => {
    if (!isPlaying || isCoreRunning) return;
    const poll = setInterval(() => {
      if (window.EJS_emulator?.started && window.EJS_emulator?.gameManager) {
        isCoreRunningRef.current = true;
        setIsCoreRunning(true);
        if (!srmBootSyncDoneRef.current) {
          void restoreMemoryCardOnBoot();
        }
        clearInterval(poll);
      }
    }, 300);
    return () => clearInterval(poll);
  }, [isPlaying, isCoreRunning, restoreMemoryCardOnBoot]);

  /**
   * ONE-CLICK PLAY DIRECT FROM GITHUB CDN (with OPFS/IndexedDB instant <1s 2nd boot!)
   */
  const handlePlayFromGithub = async () => {
    if (busyActionRef.current === "github_rom") return;
    setBusy("github_rom");
    setRomError(null);
    setRomDownloadPaused(false);

    const controller = new AbortController();
    romAbortRef.current = controller;

    try {
      const result = await loadOrStreamGithubRom({
        concurrency: 4,
        signal: controller.signal,
        onProgress: (p) => setRomProgress(p),
      });

      setRomProgress(null);
      void refreshCacheProbe();

      if (result.fromCache) {
        showToast(
          `Boot instantâneo do cache local (${result.elapsedMs} ms • 0 MB rede) ✓`,
          "ok"
        );
      } else {
        showToast(
          `THPS3 verificado por SHA-256 e salvo no cache local (${result.storageBackend.toUpperCase()}) ✓`,
          "ok"
        );
      }

      launchEmulator(result.file, "Tony Hawk's Pro Skater 3 [SLUS-01419]");
    } catch (err: unknown) {
      if (
        controller.signal.aborted ||
        (err instanceof DOMException && err.name === "AbortError")
      ) {
        setRomDownloadPaused(true);
        void refreshCacheProbe();
        showToast("Download pausado — progresso parcial preservado para retomar.", "info");
      } else {
        const msg = err instanceof Error ? err.message : "Falha ao baixar imagem do GitHub CDN.";
        setRomError(msg);
        showToast("Erro ao obter imagem do GitHub — tente novamente.", "warn");
      }
    } finally {
      romAbortRef.current = null;
      setBusy(null);
    }
  };

  const handleCancelGithubDownload = () => {
    if (romAbortRef.current) {
      romAbortRef.current.abort();
    }
  };

  // Local ROM / Mod picker handler
  const handleLocalRomFile = (file: File) => {
    showToast(`Carregando ${file.name}...`, "info");
    launchEmulator(file, file.name);
  };

  const handleLocalBiosFile = (file: File) => {
    const objUrl = URL.createObjectURL(file);
    setBiosUrl(objUrl);
    setBiosName(file.name);
    showToast(`BIOS carregada: ${file.name}`, "ok");
  };

  // Permanent Google Account Upgrade (`linkWithPopup` + zero-loss merge on `credential-already-in-use`)
  // Invokes `upgradeOrSignInWithGoogle` synchronously before any `await` so Safari/Firefox never block the popup!
  const handleGoogleAccountUpgrade = async () => {
    if (!isFirebaseConfigured) {
      showToast("Modo offline: saves ativos em IndexedDB local.", "info");
      return;
    }
    if (busyActionRef.current) return;
    setBusy("auth");
    try {
      const result = await upgradeOrSignInWithGoogle({
        captureSnapshot: (prevUser) => captureSavesSnapshotForMigration(prevUser),
        onMigrateFromPreviousUid: async (targetUser, _prevUid, snap) => {
          await mergeSnapshotIntoAccount(snap, targetUser);
        },
      });

      if (result.user) {
        if (result.mode === "linked_anonymous" || result.mode === "direct_signin") {
          await syncUnsyncedLocalSavesToUser(result.user).catch(() => 0);
        }
        await refreshSaveVault(result.user);
        if (result.mode === "linked_anonymous") {
          showToast(`Conta vinculada permanente: ${result.user.email} ✓`, "ok");
        } else if (result.mode === "merged_existing_google") {
          showToast(`Saves mesclados na Conta Google: ${result.user.email} ✓`, "ok");
        } else {
          showToast(`Conectado: ${result.user.email} ✓`, "ok");
        }
      }
    } catch {
      showToast("Vínculo com Conta Google cancelado.", "warn");
    } finally {
      setBusy(null);
    }
  };

  // FULLSCREEN toggle (Native Fullscreen API + landscape lock on Android + 100dvh immersive fallback on iOS Safari)
  const handleToggleFullscreen = async () => {
    const el = stageRef.current;
    if (!el) return;

    const currentlyExpanded = isFullscreen || isCssImmersive;
    if (currentlyExpanded) {
      try {
        if (document.fullscreenElement) {
          await document.exitFullscreen();
        }
      } catch {
        // ignore
      }
      setIsFullscreen(false);
      setIsCssImmersive(false);
      try {
        if (screen.orientation && "unlock" in screen.orientation && !isScreenLocked) {
          screen.orientation.unlock();
        }
      } catch {
        // iOS Safari does not support orientation.unlock
      }
      showToast("Tela normal", "info");
      return;
    }

    if (el.requestFullscreen) {
      try {
        await Promise.race([
          el.requestFullscreen(),
          new Promise<void>((resolve) => setTimeout(resolve, 250)),
        ]);
        if (document.fullscreenElement) {
          setIsFullscreen(true);
          if (window.innerWidth < 1024 && screen.orientation && "lock" in screen.orientation) {
            try {
              await (screen.orientation as unknown as { lock: (o: string) => Promise<void> }).lock("landscape");
            } catch {
              // browser declined orientation lock
            }
          }
          showToast("Tela cheia ativada", "ok");
          return;
        }
      } catch {
        // Fallback to CSS full-viewport immersive mode
      }
    }
    setIsCssImmersive(true);
    showToast("Modo Tela Cheia Expandida", "ok");
  };

  // DISCREET PADLOCK toggle
  const handleToggleScreenLock = async () => {
    const nextLocked = !isScreenLocked;
    setIsScreenLocked(nextLocked);

    if (nextLocked) {
      try {
        if (screen.orientation && "lock" in screen.orientation) {
          const curType =
            screen.orientation.type || (isLandscape ? "landscape-primary" : "portrait-primary");
          await (screen.orientation as unknown as { lock: (o: string) => Promise<void> }).lock(curType);
        }
      } catch {
        // ignore
      }
      try {
        if ("wakeLock" in navigator) {
          wakeLockRef.current = await navigator.wakeLock.request("screen");
        }
      } catch {
        // ignore
      }
      showToast("Tela travada para jogar", "ok");
    } else {
      try {
        if (screen.orientation && "unlock" in screen.orientation) {
          screen.orientation.unlock();
        }
      } catch {
        // ignore
      }
      try {
        if (wakeLockRef.current) {
          await wakeLockRef.current.release();
          wakeLockRef.current = null;
        }
      } catch {
        // ignore
      }
      showToast("Tela destravada (rotação livre)", "info");
    }
  };

  /**
   * Saves a verified binary `.state` into any slot (`slot_quick`, `slot_1`, `slot_2`, `slot_3`).
   * Strictly refuses to write placeholder JSON if the WASM core has not booted!
   */
  const handleSaveToSlot = async (slotId: string, label: string) => {
    if (busyActionRef.current) return;
    const gm = window.EJS_emulator?.gameManager;
    const coreStarted = Boolean(isCoreRunningRef.current || window.EJS_emulator?.started);
    if (!coreStarted || !gm || typeof gm.getState !== "function") {
      showToast("Inicie o jogo antes de salvar — seus saves anteriores estão protegidos.", "warn");
      return;
    }

    setBusy(`save:${slotId}`);
    try {
      const raw = await gm.getState();
      const stateBytes = raw instanceof Uint8Array ? raw : new Uint8Array(raw);
      const thumb = await captureEmulatorThumbnailDataUrl(stageRef.current);

      const res = await saveEmulatorState(slotId, stateBytes, userRef.current, label, {
        kind: "state",
        thumbnailUrl: thumb,
      });

      // Also opportunistically sync Memory Card (.srm) at the same time
      void checkAndSyncMemoryCard({ silent: true });
      await refreshSaveVault();

      const kb = Math.max(1, Math.round((res.compressedSizeBytes || res.sizeBytes) / 1024));
      showToast(
        res.syncedCloud
          ? `Salvo e verificado na nuvem Firebase (${kb} KB Gzip) ✓`
          : `Salvo localmente (${Math.round(res.sizeBytes / 1024)} KB) ✓`,
        "ok"
      );
    } catch (err: unknown) {
      const msg = err instanceof Error ? err.message : "Erro ao salvar estado";
      showToast(msg, "warn");
    } finally {
      setBusy(null);
    }
  };

  /**
   * Loads a verified binary `.state` or `.srm` from Cloud Firestore / Local IndexedDB.
   */
  const handleLoadFromSlot = async (slotId: string) => {
    if (busyActionRef.current) return;
    setBusy(`load:${slotId}`);
    try {
      const loaded = await loadEmulatorState(slotId, userRef.current);
      if (!loaded) {
        showToast("Nenhum save encontrado neste slot.", "warn");
        return;
      }

      await refreshSaveVault();

      if (loaded.kind === "srm") {
        const injected = injectSrmBytesIntoEmulator(loaded.bytes);
        if (injected) {
          lastSyncedSrmShaRef.current = loaded.sha256;
          showToast(
            loaded.source === "cloud"
              ? "Memory Card (.srm) restaurado da nuvem Firebase ✓"
              : "Memory Card (.srm) restaurado no Slot 1 ✓",
            "ok"
          );
        } else {
          showToast(
            `Memory Card pronto (${Math.round(loaded.bytes.byteLength / 1024)} KB — inicie o jogo para injetar)`,
            "info"
          );
        }
        return;
      }

      const gm = window.EJS_emulator?.gameManager;
      if (gm && typeof gm.loadState === "function" && (isCoreRunningRef.current || window.EJS_emulator?.started)) {
        await gm.loadState(loaded.bytes);
        showToast(
          loaded.source === "cloud"
            ? "Save carregado e verificado do Cloud Firebase ✓"
            : "Save carregado do dispositivo ✓",
          "ok"
        );
      } else {
        showToast(
          `Save verificado (${Math.round(loaded.bytes.byteLength / 1024)} KB — inicie o jogo para aplicar)`,
          "info"
        );
      }
    } catch (err) {
      console.error(err);
      showToast("Erro ao restaurar save", "warn");
    } finally {
      setBusy(null);
    }
  };

  const handleExportSlotFile = async (slotId: string, kind: SaveKind) => {
    if (busyActionRef.current) return;
    setBusy(`export:${slotId}`);
    try {
      // If exporting live Memory Card while playing, flush from emulator first
      if (kind === "srm" && isCoreRunningRef.current) {
        await checkAndSyncMemoryCard({ forceFlush: true, silent: true });
      }
      const loaded = await loadEmulatorState(slotId, userRef.current);
      if (!loaded) {
        showToast("Slot vazio para exportar.", "warn");
        return;
      }
      triggerSaveFileDownload(loaded.bytes, slotId, loaded.kind);
      showToast(`Arquivo .${loaded.kind} exportado com sucesso ✓`, "ok");
    } finally {
      setBusy(null);
    }
  };

  const handleImportFileSelected = async (file: File) => {
    if (busyActionRef.current) return;
    setBusy("import");
    try {
      const imported = await importSaveFileToVault(file, importTargetSlot, userRef.current);
      if (imported.kind === "srm" && isCoreRunningRef.current) {
        injectSrmBytesIntoEmulator(imported.bytes);
        lastSyncedSrmShaRef.current = imported.sha256;
      } else if (
        imported.kind === "state" &&
        isCoreRunningRef.current &&
        window.EJS_emulator?.gameManager?.loadState
      ) {
        await window.EJS_emulator.gameManager.loadState(imported.bytes);
      }
      await refreshSaveVault();
      showToast(
        imported.syncedCloud
          ? `Save importado e sincronizado na nuvem (${imported.slotId}) ✓`
          : `Save importado localmente (${imported.slotId}) ✓`,
        "ok"
      );
    } catch (err: unknown) {
      const msg = err instanceof Error ? err.message : "Arquivo de save inválido.";
      showToast(msg, "warn");
    } finally {
      setBusy(null);
    }
  };

  const isExpanded = isFullscreen || isCssImmersive;
  const slotMap = new Map(vaultSlots.map((s) => [s.slotId, s]));
  const partialResumePct =
    cacheProbe.manifest && cacheProbe.partialBytes > 0 && !cacheProbe.cached
      ? Math.min(99, Math.max(1, Math.round((cacheProbe.partialBytes / cacheProbe.manifest.totalBytes) * 100)))
      : 0;

  return (
    <section
      id="play"
      className="relative pt-4 pb-10 [@media(max-height:500px)]:pt-1.5 [@media(max-height:500px)]:pb-3"
    >
      {/* Compact Header Strip */}
      <div className="max-w-7xl mx-auto px-4 sm:px-6 mb-4 [@media(max-height:500px)]:mb-1.5 flex flex-wrap items-center justify-between gap-3 [@media(max-height:500px)]:gap-2">
        <div>
          <div className="inline-flex [@media(max-height:500px)]:hidden items-center gap-2 px-2.5 py-1 rounded-full bg-cyan-500/10 border border-cyan-500/30 text-cyan-300 text-xs font-mono tracking-wider mb-2">
            <span className="w-2 h-2 rounded-full bg-cyan-400 animate-pulse" />
            SLUS-01419 • PSX / SHABA GAMES ENGINE • WEB EMULATOR + RE LAB
          </div>
          <h1 className="text-2xl sm:text-4xl [@media(max-height:500px)]:text-lg font-bold tracking-tight text-white">
            Tony Hawk&apos;s Pro Skater 3{" "}
            <span className="text-transparent bg-clip-text bg-gradient-to-r from-cyan-400 to-amber-400">
              PS1 Reverse Engineering
            </span>
          </h1>
        </div>

        {/* Cloud Firebase Account / Zero-Friction Anonymous + Google Upgrade Pill */}
        <div className="flex flex-wrap items-center gap-2">
          {user && !user.isAnonymous ? (
            <div
              data-testid="auth-status-google"
              className="flex items-center gap-2 px-3 py-1.5 [@media(max-height:500px)]:py-1 rounded-lg bg-emerald-500/10 border border-emerald-500/30 text-xs font-mono text-emerald-300"
            >
              <ShieldCheck className="w-3.5 h-3.5 text-emerald-400" />
              <span className="max-w-[180px] truncate">{user.email || "Conta Google"}</span>
              <button
                type="button"
                onClick={() => void signOutUser()}
                title="Sair da Conta Google"
                className="ml-1 p-1 rounded hover:bg-white/10 text-slate-300 hover:text-white transition cursor-pointer"
              >
                <LogOut className="w-3.5 h-3.5" />
              </button>
            </div>
          ) : (
            <div className="flex flex-wrap items-center gap-2">
              {user?.isAnonymous && (
                <span
                  data-testid="auth-status-anonymous"
                  className="inline-flex items-center gap-1.5 px-2.5 py-1.5 [@media(max-height:500px)]:py-1 rounded-lg bg-cyan-500/10 border border-cyan-500/25 text-[11px] font-mono text-cyan-300"
                >
                  <Cloud className="w-3.5 h-3.5 text-cyan-400" />
                  Backup Nuvem Auto Ativo
                </span>
              )}
              <button
                type="button"
                data-testid="btn-upgrade-google"
                onClick={handleGoogleAccountUpgrade}
                disabled={busyAction === "auth"}
                className="inline-flex items-center gap-2 px-3 py-1.5 [@media(max-height:500px)]:py-1 rounded-lg bg-white/5 hover:bg-white/10 border border-white/15 text-xs font-mono text-slate-200 transition cursor-pointer"
              >
                <LogIn className="w-3.5 h-3.5 text-amber-400" />
                <span>
                  {user?.isAnonymous
                    ? "Vincular Conta Google (PC/Celular)"
                    : "Conectar Cloud Firebase"}
                </span>
              </button>
            </div>
          )}
        </div>
      </div>

      {/* EMULATOR VIEWPORT STAGE */}
      <div className="max-w-7xl mx-auto px-0 sm:px-6">
        <div
          ref={stageRef}
          data-testid="psx-emulator-stage"
          data-screen-locked={isScreenLocked ? "true" : "false"}
          data-fullscreen={isExpanded ? "true" : "false"}
          data-core-running={isCoreRunning ? "true" : "false"}
          className={[
            "overflow-hidden bg-black border-y sm:border border-cyan-500/30 shadow-[0_0_50px_rgba(0,229,255,0.12)] transition-all duration-300",
            isCssImmersive
              ? "fixed inset-0 z-[9999] w-[100dvw] h-[100dvh] rounded-none border-none"
              : isFullscreen
              ? "relative w-full h-full rounded-none border-none"
              : isPlaying
              ? isLandscape
                ? "relative sm:rounded-2xl aspect-[16/9] max-h-[82dvh] [@media(max-height:500px)]:max-h-[calc(100dvh-94px)] w-full"
                : "relative sm:rounded-2xl aspect-[4/3] sm:aspect-[16/9] min-h-[340px] sm:min-h-[480px] w-full"
              : "relative sm:rounded-2xl min-h-[390px] sm:min-h-[480px] [@media(max-height:500px)]:min-h-[268px] w-full",
            isScreenLocked ? "touch-none select-none" : "",
          ].join(" ")}
          style={{
            paddingTop: isExpanded ? "env(safe-area-inset-top)" : undefined,
            paddingBottom: isExpanded ? "env(safe-area-inset-bottom)" : undefined,
          }}
        >
          {/* ====================================================================
              TRANSPARENT DISCREET TOP OVERLAY HUD (ALWAYS ACCESSIBLE, ZERO OVERLAP)
             ==================================================================== */}
          <div
            data-testid="emulator-top-hud"
            className={[
              "absolute top-2 left-2 right-2 z-40 flex items-center justify-between gap-1.5 pointer-events-none transition-opacity duration-300",
              hudUltraFaint ? "opacity-25 hover:opacity-95" : "opacity-85 hover:opacity-100",
            ].join(" ")}
            style={{ top: isExpanded ? "max(0.5rem, env(safe-area-inset-top))" : "0.5rem" }}
          >
            {/* Left subtle status pill (transparent) */}
            <div className="pointer-events-auto flex items-center gap-1.5 min-w-0">
              <span className="hidden md:inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-transparent border border-white/15 backdrop-blur-[2px] text-[11px] font-mono text-white/70 truncate max-w-[240px]">
                <Gamepad2 className="w-3 h-3 text-cyan-400/80 shrink-0" />
                <span className="truncate">
                  {isCoreRunning ? romName || "SLUS-01419" : isPlaying ? "INICIANDO PS1..." : "PS1 WASM READY"}
                </span>
              </span>
              {srmSafeBadge && (
                <span
                  data-testid="srm-sync-badge"
                  className="hidden sm:inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-transparent border border-emerald-400/40 text-[10px] font-mono text-emerald-300/90"
                >
                  <ShieldCheck className="w-2.5 h-2.5" /> {srmSafeBadge}
                </span>
              )}
              {isScreenLocked && (
                <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-transparent border border-amber-400/40 text-[10px] font-mono text-amber-300/85">
                  <Lock className="w-2.5 h-2.5" /> TRAVADA
                </span>
              )}
            </div>

            {/* Right Discreet Transparent Controls: SAVE | LOAD | COFRE | LOCK | FULLSCREEN | DIM */}
            <div className="pointer-events-auto flex items-center gap-1 sm:gap-1.5 ml-auto">
              <button
                type="button"
                data-testid="btn-emulator-save"
                onClick={() => void handleSaveToSlot("slot_quick", "THPS3 Quick Save")}
                disabled={busyAction === "save:slot_quick"}
                title={
                  isCoreRunning
                    ? "Salvar estado rápido (IndexedDB + Cloud Firestore Gzip)"
                    : "Inicie o jogo para habilitar gravação de Save State"
                }
                className={[
                  "inline-flex items-center gap-1 px-2 sm:px-3 min-h-[36px] sm:min-h-[38px] rounded-lg bg-transparent hover:bg-white/10 active:bg-white/20 border text-[11px] sm:text-xs font-mono backdrop-blur-[2px] transition cursor-pointer",
                  isCoreRunning
                    ? "border-white/20 text-white/80 hover:text-white"
                    : "border-white/15 text-white/50",
                ].join(" ")}
              >
                <Save className="w-3.5 h-3.5 shrink-0" />
                <span>SAVE</span>
              </button>

              <button
                type="button"
                data-testid="btn-emulator-load"
                onClick={() => void handleLoadFromSlot("slot_quick")}
                disabled={busyAction === "load:slot_quick"}
                title="Carregar Quick Save (Cloud Firebase / Local)"
                className="inline-flex items-center gap-1 px-2 sm:px-3 min-h-[36px] sm:min-h-[38px] rounded-lg bg-transparent hover:bg-white/10 active:bg-white/20 border border-white/20 text-white/80 hover:text-white text-[11px] sm:text-xs font-mono backdrop-blur-[2px] transition cursor-pointer"
              >
                <FolderOpen className="w-3.5 h-3.5 shrink-0" />
                <span>LOAD</span>
              </button>

              <button
                type="button"
                data-testid="btn-emulator-vault"
                onClick={() => {
                  void refreshSaveVault();
                  setIsVaultOpen((v) => !v);
                }}
                title="Abrir Cofre de Saves (Memory Card .srm + Slots Multi-Camada)"
                className={[
                  "inline-flex items-center gap-1 px-2 sm:px-2.5 min-h-[36px] sm:min-h-[38px] rounded-lg bg-transparent hover:bg-white/10 active:bg-white/20 border text-[11px] sm:text-xs font-mono backdrop-blur-[2px] transition cursor-pointer",
                  isVaultOpen
                    ? "border-cyan-400/60 text-cyan-300"
                    : "border-white/20 text-white/80 hover:text-white",
                ].join(" ")}
              >
                <Archive className="w-3.5 h-3.5 shrink-0" />
                <span className="hidden xs:inline sm:inline">COFRE</span>
              </button>

              <button
                type="button"
                data-testid="btn-emulator-lock"
                onClick={handleToggleScreenLock}
                aria-pressed={isScreenLocked}
                title={isScreenLocked ? "Destravar rotação e toque da tela" : "Travar tela e orientação para jogar"}
                className={[
                  "inline-flex items-center justify-center w-[36px] h-[36px] sm:w-[38px] sm:h-[38px] rounded-lg bg-transparent hover:bg-white/10 active:bg-white/20 border backdrop-blur-[2px] transition cursor-pointer",
                  isScreenLocked
                    ? "border-amber-400/60 text-amber-300"
                    : "border-white/20 text-white/75 hover:text-white",
                ].join(" ")}
              >
                {isScreenLocked ? <Lock className="w-4 h-4" /> : <Unlock className="w-4 h-4" />}
              </button>

              <button
                type="button"
                data-testid="btn-emulator-fullscreen"
                onClick={handleToggleFullscreen}
                aria-pressed={isExpanded}
                title={isExpanded ? "Sair da tela cheia" : "Expandir para tela cheia"}
                className="inline-flex items-center justify-center w-[36px] h-[36px] sm:w-[38px] sm:h-[38px] rounded-lg bg-transparent hover:bg-white/10 active:bg-white/20 border border-white/20 text-white/75 hover:text-white backdrop-blur-[2px] transition cursor-pointer"
              >
                {isExpanded ? <Minimize2 className="w-4 h-4" /> : <Maximize2 className="w-4 h-4" />}
              </button>

              <button
                type="button"
                data-testid="btn-emulator-dim"
                onClick={() => setHudUltraFaint((v) => !v)}
                title={hudUltraFaint ? "Restaurar visibilidade do HUD" : "Deixar HUD quase invisível"}
                className="hidden sm:inline-flex items-center justify-center w-[38px] h-[38px] rounded-lg bg-transparent hover:bg-white/10 border border-white/15 text-white/60 hover:text-white backdrop-blur-[2px] transition cursor-pointer"
              >
                {hudUltraFaint ? <Eye className="w-3.5 h-3.5" /> : <EyeOff className="w-3.5 h-3.5" />}
              </button>
            </div>
          </div>

          {/* Floating Toast Notification */}
          {toast && (
            <div
              data-testid="emulator-toast"
              className={[
                "absolute top-14 left-1/2 -translate-x-1/2 z-50 px-3.5 py-1.5 rounded-full bg-black/75 border backdrop-blur-md text-xs font-mono flex items-center gap-1.5 pointer-events-none max-w-[92vw] text-center",
                toast.kind === "warn"
                  ? "border-amber-400/50 text-amber-200"
                  : "border-cyan-400/45 text-cyan-200",
              ].join(" ")}
            >
              {toast.kind === "warn" ? (
                <AlertTriangle className="w-3.5 h-3.5 text-amber-400 shrink-0" />
              ) : (
                <CheckCircle2 className="w-3.5 h-3.5 text-cyan-400 shrink-0" />
              )}
              <span className="truncate">{toast.text}</span>
            </div>
          )}

          {/* ====================================================================
              DISCREET MULTI-LAYER SAVE VAULT DRAWER (`.srm` + Multi-Slot `.state`)
             ==================================================================== */}
          {isVaultOpen && (
            <div
              data-testid="save-vault-drawer"
              className="absolute inset-y-0 right-0 z-50 w-full sm:w-[420px] bg-[#070b14]/95 backdrop-blur-xl border-l border-cyan-500/30 flex flex-col text-left shadow-2xl"
            >
              <div className="px-4 py-3 border-b border-white/10 flex items-center justify-between gap-2">
                <div className="flex items-center gap-2">
                  <ShieldCheck className="w-4 h-4 text-cyan-400" />
                  <span className="font-mono font-bold text-xs sm:text-sm text-white">
                    COFRE DE SAVES BLINDADO
                  </span>
                </div>
                <div className="flex items-center gap-1.5">
                  <button
                    type="button"
                    onClick={() => void refreshSaveVault()}
                    title="Atualizar Cofre"
                    className="p-1.5 rounded-lg hover:bg-white/10 text-slate-300 hover:text-white transition cursor-pointer"
                  >
                    <RefreshCw className="w-3.5 h-3.5" />
                  </button>
                  <button
                    type="button"
                    data-testid="btn-close-vault"
                    onClick={() => setIsVaultOpen(false)}
                    title="Fechar Cofre"
                    className="p-1.5 rounded-lg hover:bg-white/10 text-slate-300 hover:text-white transition cursor-pointer"
                  >
                    <X className="w-4 h-4" />
                  </button>
                </div>
              </div>

              {/* Cloud Sync Identity Banner */}
              <div className="px-4 py-2.5 bg-white/[0.03] border-b border-white/10 text-xs">
                {user && !user.isAnonymous ? (
                  <div className="flex items-center justify-between gap-2 text-emerald-300 font-mono">
                    <span className="truncate">Cloud Google: {user.email}</span>
                    <span className="px-1.5 py-0.5 rounded bg-emerald-500/15 border border-emerald-400/30 text-[10px] shrink-0">
                      SINCRONIZADO ✓
                    </span>
                  </div>
                ) : (
                  <div className="space-y-2">
                    <div className="text-[11px] text-slate-300 leading-snug">
                      Seus saves já estão protegidos automaticamente na nuvem (sessão anônima{" "}
                      <code className="text-cyan-300">{user?.uid?.slice(0, 8) || "local"}</code>).
                    </div>
                    <button
                      type="button"
                      data-testid="btn-vault-link-google"
                      onClick={handleGoogleAccountUpgrade}
                      className="w-full py-1.5 px-3 rounded-lg bg-amber-500/15 hover:bg-amber-500/25 border border-amber-400/40 text-amber-200 font-mono text-[11px] font-semibold transition cursor-pointer"
                    >
                      Salvar Permanente na Conta Google (Sincronizar PC/Celular)
                    </button>
                  </div>
                )}
              </div>

              {/* Sovereign Import Strip */}
              <div className="px-4 py-2 border-b border-white/10 flex items-center justify-between gap-2 bg-[#090f1c]">
                <div className="flex items-center gap-1.5 text-[11px] font-mono text-slate-300">
                  <span>Importar p/:</span>
                  <select
                    value={importTargetSlot}
                    onChange={(e) => setImportTargetSlot(e.target.value)}
                    className="bg-black/60 border border-white/15 rounded px-1.5 py-0.5 text-[11px] text-cyan-300"
                  >
                    <option value="slot_srm_card1">Memory Card (.srm)</option>
                    <option value="slot_quick">Quick Save</option>
                    <option value="slot_1">Slot 1</option>
                    <option value="slot_2">Slot 2</option>
                    <option value="slot_3">Slot 3</option>
                  </select>
                </div>
                <button
                  type="button"
                  data-testid="btn-import-save"
                  onClick={() => saveImportInputRef.current?.click()}
                  className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-cyan-500/15 hover:bg-cyan-500/25 border border-cyan-400/35 text-cyan-200 text-[11px] font-mono transition cursor-pointer"
                >
                  <FileUp className="w-3 h-3" />
                  Importar .srm / .state
                </button>
              </div>

              {/* Slots List */}
              <div className="flex-1 overflow-y-auto p-3 space-y-2.5">
                {SAVE_SLOTS_CATALOG.map((def) => {
                  const meta = slotMap.get(def.slotId);
                  const isSrm = def.kind === "srm";
                  const isAutoSlot = def.slotId === "slot_auto";
                  return (
                    <div
                      key={def.slotId}
                      data-testid={`vault-slot-${def.slotId}`}
                      className="rounded-xl bg-white/[0.03] border border-white/10 p-3 space-y-2"
                    >
                      <div className="flex items-start justify-between gap-2">
                        <div className="min-w-0">
                          <div className="font-mono text-xs font-semibold text-white truncate flex items-center gap-2">
                            <span className="truncate">{def.defaultLabel}</span>
                            {isAutoSlot && (
                              <button
                                type="button"
                                data-testid="btn-toggle-autosnapshot"
                                onClick={handleToggleAutoSnapshot}
                                className={[
                                  "px-1.5 py-0.5 rounded text-[9px] font-mono border cursor-pointer shrink-0",
                                  autoSnapshotEnabled
                                    ? "bg-emerald-500/15 border-emerald-400/35 text-emerald-300"
                                    : "bg-white/5 border-white/15 text-slate-400",
                                ].join(" ")}
                              >
                                {autoSnapshotEnabled ? "AUTO ON" : "AUTO OFF"}
                              </button>
                            )}
                          </div>
                          {meta ? (
                            <div className="text-[10px] font-mono text-slate-400 space-y-0.5 mt-0.5">
                              <div>
                                {new Date(meta.updatedAtIso).toLocaleString("pt-BR")} •{" "}
                                {Math.max(1, Math.round(meta.sizeBytes / 1024))} KB
                                {meta.compressedSizeBytes
                                  ? ` (${Math.max(1, Math.round(meta.compressedSizeBytes / 1024))} KB Gzip)`
                                  : ""}
                              </div>
                              <div className="text-slate-500">
                                SHA-256: {meta.sha256.slice(0, 12)}…
                                {isSrm && meta.mcInfo?.hasActiveSaves
                                  ? ` • ${meta.mcInfo.usedBlocks} bloco(s)`
                                  : ""}
                              </div>
                            </div>
                          ) : (
                            <div className="text-[10px] font-mono text-slate-500 mt-0.5">
                              {isSrm
                                ? "Sincroniza automaticamente ao salvar Carreira no menu do jogo"
                                : isAutoSlot
                                ? "Snapshot automático a cada 90s e ao ocultar/fechar a aba"
                                : "Slot vazio"}
                            </div>
                          )}
                        </div>

                        {meta?.thumbnailUrl && (
                          // eslint-disable-next-line @next/next/no-img-element
                          <img
                            data-testid={`vault-thumb-${def.slotId}`}
                            src={meta.thumbnailUrl}
                            alt={def.defaultLabel}
                            className="w-16 h-12 rounded object-cover border border-white/15 shrink-0"
                          />
                        )}
                      </div>

                      <div className="flex flex-wrap items-center justify-between gap-1.5 pt-1">
                        <span
                          className={[
                            "text-[10px] font-mono px-1.5 py-0.5 rounded border",
                            meta?.source === "synced"
                              ? "bg-emerald-500/10 border-emerald-400/30 text-emerald-300"
                              : meta?.source === "cloud"
                              ? "bg-cyan-500/10 border-cyan-400/30 text-cyan-300"
                              : meta
                              ? "bg-amber-500/10 border-amber-400/30 text-amber-300"
                              : "bg-white/5 border-white/10 text-slate-500",
                          ].join(" ")}
                        >
                          {meta?.source === "synced"
                            ? "Local + Cloud Sincronizado ✓"
                            : meta?.source === "cloud"
                            ? "Cloud Firebase ✓"
                            : meta
                            ? "Salvo Local"
                            : "Disponível"}
                        </span>

                        <div className="flex items-center gap-1">
                          {isSrm ? (
                            <button
                              type="button"
                              disabled={!isCoreRunning}
                              onClick={() => void checkAndSyncMemoryCard({ forceFlush: true })}
                              className="px-2 py-1 rounded bg-cyan-500/15 hover:bg-cyan-500/25 disabled:opacity-40 border border-cyan-400/30 text-[10px] font-mono text-cyan-200 cursor-pointer"
                            >
                              Sincronizar Agora
                            </button>
                          ) : (
                            <button
                              type="button"
                              disabled={!isCoreRunning || busyAction === `save:${def.slotId}`}
                              onClick={() => void handleSaveToSlot(def.slotId, def.defaultLabel)}
                              className="px-2 py-1 rounded bg-cyan-500/15 hover:bg-cyan-500/25 disabled:opacity-40 border border-cyan-400/30 text-[10px] font-mono text-cyan-200 cursor-pointer"
                            >
                              Salvar Aqui
                            </button>
                          )}

                          {meta && (
                            <>
                              <button
                                type="button"
                                onClick={() => void handleLoadFromSlot(def.slotId)}
                                className="px-2 py-1 rounded bg-white/10 hover:bg-white/20 border border-white/20 text-[10px] font-mono text-white cursor-pointer"
                              >
                                Restaurar
                              </button>
                              <button
                                type="button"
                                onClick={() => void handleExportSlotFile(def.slotId, def.kind)}
                                title={`Baixar .${def.kind}`}
                                className="p-1 rounded bg-white/5 hover:bg-white/15 border border-white/15 text-slate-300 hover:text-white cursor-pointer"
                              >
                                <Download className="w-3 h-3" />
                              </button>
                            </>
                          )}
                        </div>
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>
          )}

          {/* EmulatorJS Mount Container */}
          <div
            ref={emuMountRef}
            className={`w-full h-full ${isPlaying ? "block" : "hidden"}`}
          />

          {/* Pre-Launch Hero Overlay */}
          {!isPlaying && (
            <div className="relative min-h-[390px] sm:min-h-[480px] [@media(max-height:500px)]:min-h-[268px] w-full h-full flex flex-col items-center justify-center px-4 sm:px-6 pt-16 pb-8 [@media(max-height:500px)]:pt-12 [@media(max-height:500px)]:pb-3 text-center bg-[radial-gradient(ellipse_at_top,_rgba(0,229,255,0.16),_rgba(7,9,15,0.97)_68%)]">
              <div className="w-14 h-14 sm:w-16 sm:h-16 [@media(max-height:500px)]:hidden rounded-2xl bg-cyan-500/10 border border-cyan-400/30 flex items-center justify-center mb-3.5 shadow-[0_0_30px_rgba(0,229,255,0.22)]">
                <Gamepad2 className="w-7 h-7 sm:w-8 sm:h-8 text-cyan-400" />
              </div>

              {/* Instant Local Cache Badge */}
              {cacheProbe.cached && (
                <div
                  data-testid="badge-rom-cache"
                  className="inline-flex items-center gap-1.5 px-3 py-1 [@media(max-height:500px)]:py-0.5 rounded-full bg-emerald-500/15 border border-emerald-400/40 text-emerald-300 text-[11px] font-mono mb-3 [@media(max-height:500px)]:mb-1.5"
                >
                  <CheckCircle2 className="w-3.5 h-3.5 text-emerald-400" />
                  Cache Local Pronto ({cacheProbe.storageBackend?.toUpperCase()}) • Boot Instantâneo
                </div>
              )}

              <h2 className="text-xl sm:text-2xl [@media(max-height:500px)]:text-base font-bold text-white mb-2 [@media(max-height:500px)]:mb-1">
                Jogue Tony Hawk&apos;s Pro Skater 3 (PS1) em 1 Clique
              </h2>
              <p className="text-xs sm:text-sm [@media(max-height:500px)]:text-[11px] text-slate-300 max-w-xl mb-5 [@media(max-height:500px)]:mb-2.5 leading-relaxed [@media(max-height:500px)]:leading-snug">
                Streaming paralelo verificado por <code className="text-cyan-300">SHA-256</code> direto do GitHub com{" "}
                <strong className="text-white">cache persistente OPFS</strong>,{" "}
                <strong className="text-emerald-300">Memory Card (.srm) automático</strong> e{" "}
                <strong className="text-amber-300">Save States Gzipados no Cloud Firebase</strong>.
              </p>

              {/* Real-Time Surgical Download Progress Bar */}
              {romProgress ? (
                <div
                  data-testid="rom-download-progress"
                  className="w-full max-w-lg rounded-2xl bg-[#0b1220]/90 border border-cyan-400/35 p-4 [@media(max-height:500px)]:p-2.5 mb-5 [@media(max-height:500px)]:mb-2 text-left shadow-[0_0_30px_rgba(0,229,255,0.15)]"
                >
                  <div className="flex items-center justify-between gap-2 text-xs font-mono mb-2 [@media(max-height:500px)]:mb-1">
                    <span className="text-cyan-300 font-semibold truncate">
                      {romProgress.statusText}
                    </span>
                    <span data-testid="rom-progress-pct" className="text-white font-bold shrink-0">
                      {romProgress.percent.toFixed(1)}%
                    </span>
                  </div>

                  <div className="w-full h-2.5 rounded-full bg-white/10 overflow-hidden mb-2.5 [@media(max-height:500px)]:mb-1.5">
                    <div
                      className="h-full bg-gradient-to-r from-cyan-400 via-sky-400 to-emerald-400 transition-all duration-150"
                      style={{ width: `${Math.max(2, Math.min(100, romProgress.percent))}%` }}
                    />
                  </div>

                  <div className="flex flex-wrap items-center justify-between gap-2 text-[11px] font-mono text-slate-300">
                    <span>
                      {(romProgress.downloadedBytes / (1024 * 1024)).toFixed(1)} /{" "}
                      {(romProgress.totalBytes / (1024 * 1024)).toFixed(1)} MB
                    </span>
                    <span>
                      {romProgress.speedMBps > 0 ? `${romProgress.speedMBps.toFixed(1)} MB/s • ` : ""}
                      Parte {Math.max(1, romProgress.activeChunkIndex)} de {Math.max(1, romProgress.totalChunks)}
                    </span>
                    <span className="text-emerald-300">
                      SHA-256: {romProgress.verifiedChunks}/{romProgress.totalChunks}
                    </span>
                  </div>

                  <div className="mt-3 [@media(max-height:500px)]:mt-1.5 flex justify-end">
                    <button
                      type="button"
                      data-testid="btn-cancel-rom-download"
                      onClick={handleCancelGithubDownload}
                      className="inline-flex items-center gap-1 px-3 py-1 rounded-lg bg-white/5 hover:bg-white/15 border border-white/20 text-[11px] font-mono text-slate-200 transition cursor-pointer"
                    >
                      <X className="w-3 h-3" />
                      Pausar / Cancelar
                    </button>
                  </div>
                </div>
              ) : (
                /* Primary 1-Click Play CTA + Secondary Mod Loader */
                <div className="flex flex-col sm:flex-row flex-wrap items-center justify-center gap-3 [@media(max-height:500px)]:gap-2 mb-5 [@media(max-height:500px)]:mb-2 w-full max-w-xl">
                  <button
                    type="button"
                    data-testid="btn-play-github"
                    onClick={() => void handlePlayFromGithub()}
                    disabled={busyAction === "github_rom"}
                    className="w-full sm:w-auto inline-flex items-center justify-center gap-2.5 px-6 py-3.5 [@media(max-height:500px)]:px-4 [@media(max-height:500px)]:py-2 rounded-xl bg-gradient-to-r from-cyan-400 to-sky-400 hover:from-cyan-300 hover:to-sky-300 text-slate-950 font-bold text-sm sm:text-base [@media(max-height:500px)]:text-xs shadow-[0_0_30px_rgba(0,229,255,0.42)] transition cursor-pointer"
                  >
                    <Play className="w-4 h-4 fill-slate-950 shrink-0" />
                    <span>
                      {romDownloadPaused || partialResumePct > 0
                        ? `RETOMAR THPS3 (${partialResumePct}% EM CACHE)`
                        : cacheProbe.cached
                        ? "JOGAR THPS3 AGORA (BOOT INSTANTÂNEO)"
                        : "JOGAR THPS3 AGORA (DIRETO DO GITHUB)"}
                    </span>
                  </button>

                  <button
                    type="button"
                    data-testid="btn-load-local-rom"
                    onClick={() => fileInputRef.current?.click()}
                    className="w-full sm:w-auto inline-flex items-center justify-center gap-2 px-4 py-2.5 [@media(max-height:500px)]:py-2 rounded-xl bg-white/5 hover:bg-white/10 border border-white/15 text-slate-200 font-mono text-xs transition cursor-pointer"
                  >
                    <Upload className="w-3.5 h-3.5 text-cyan-400" />
                    Carregar ISO / CHD / Mod Local
                  </button>
                </div>
              )}

              {romError && (
                <div
                  data-testid="rom-download-error"
                  className="max-w-lg mb-4 px-3.5 py-2 rounded-xl bg-rose-500/10 border border-rose-400/35 text-rose-200 text-xs font-mono"
                >
                  {romError}
                </div>
              )}

              {/* Discreet Secondary Strip: Optional BIOS + Mobile Orientation Hint + Cofre Shortcut */}
              <div className="flex flex-wrap items-center justify-center gap-x-4 gap-y-2 text-[11px] font-mono text-slate-400">
                <button
                  type="button"
                  onClick={() => biosInputRef.current?.click()}
                  className="inline-flex items-center gap-1.5 hover:text-cyan-300 transition cursor-pointer"
                >
                  <HardDrive className="w-3.5 h-3.5" />
                  BIOS: {biosName}
                </button>
                <span className="hidden sm:inline text-slate-600">•</span>
                <span className="inline-flex items-center gap-1.5">
                  <RotateCw className="w-3.5 h-3.5 text-cyan-400" />
                  Mobile: gire o celular p/ paisagem automática
                </span>
                <span className="hidden sm:inline text-slate-600">•</span>
                <button
                  type="button"
                  onClick={() => {
                    void refreshSaveVault();
                    setIsVaultOpen(true);
                  }}
                  className="inline-flex items-center gap-1 text-emerald-300 hover:text-emerald-200 cursor-pointer"
                >
                  <Archive className="w-3.5 h-3.5" />
                  Cofre de Saves ({vaultSlots.length})
                </button>
              </div>

              <input
                ref={fileInputRef}
                type="file"
                accept=".chd,.img,.bin,.iso,.pbp,.cue,.zip"
                className="hidden"
                onChange={(e) => {
                  const f = e.target.files?.[0];
                  if (f) handleLocalRomFile(f);
                }}
              />
              <input
                ref={biosInputRef}
                type="file"
                accept=".bin,.rom"
                className="hidden"
                onChange={(e) => {
                  const f = e.target.files?.[0];
                  if (f) handleLocalBiosFile(f);
                }}
              />
            </div>
          )}

          {/* Hidden Save Import Input (always mounted so Cofre Drawer works before & during gameplay!) */}
          <input
            ref={saveImportInputRef}
            type="file"
            accept=".srm,.mcr,.mcd,.state,.sav"
            className="hidden"
            onChange={(e) => {
              const f = e.target.files?.[0];
              if (f) void handleImportFileSelected(f);
              e.target.value = "";
            }}
          />
        </div>
      </div>
    </section>
  );
}
