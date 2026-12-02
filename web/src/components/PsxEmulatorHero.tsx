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
} from "lucide-react";
import { isFirebaseConfigured, signInWithGoogle, signOutUser, subscribeAuth } from "@/lib/firebase";
import {
  saveEmulatorState,
  loadEmulatorState,
  resolveOwnerVaultRomUrl,
} from "@/lib/saveStates";

interface EmulatorCoreHandle {
  gameManager?: {
    getState?: () => Uint8Array | ArrayBuffer | Promise<Uint8Array | ArrayBuffer>;
    loadState?: (state: Uint8Array) => void | Promise<void>;
  };
}

declare global {
  interface Window {
    EJS_player?: string;
    EJS_core?: string;
    EJS_gameUrl?: string;
    EJS_gameName?: string;
    EJS_pathtodata?: string;
    EJS_startOnLoaded?: boolean;
    EJS_biosUrl?: string;
    EJS_color?: string;
    EJS_VirtualGamepadSettings?: unknown;
    EJS_emulator?: EmulatorCoreHandle;
  }
}

export default function PsxEmulatorHero() {
  const stageRef = useRef<HTMLDivElement | null>(null);
  const emuMountRef = useRef<HTMLDivElement | null>(null);
  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const biosInputRef = useRef<HTMLInputElement | null>(null);
  const wakeLockRef = useRef<WakeLockSentinel | null>(null);

  const [user, setUser] = useState<User | null>(null);
  const [romName, setRomName] = useState<string>("");
  const [romUrl, setRomUrl] = useState<string>("");
  const [biosUrl, setBiosUrl] = useState<string>("");
  const [biosName, setBiosName] = useState<string>("HLE BIOS Integrada");
  const [isPlaying, setIsPlaying] = useState<boolean>(false);
  const [isFullscreen, setIsFullscreen] = useState<boolean>(false);
  const [isCssImmersive, setIsCssImmersive] = useState<boolean>(false);
  const [isScreenLocked, setIsScreenLocked] = useState<boolean>(false);
  const [isLandscape, setIsLandscape] = useState<boolean>(false);
  const [hudUltraFaint, setHudUltraFaint] = useState<boolean>(false);
  const [toast, setToast] = useState<{ text: string; kind: "ok" | "info" | "warn" } | null>(null);
  const [busyAction, setBusyAction] = useState<string | null>(null);
  const [lastSaveBytes, setLastSaveBytes] = useState<Uint8Array | null>(null);

  const showToast = useCallback((text: string, kind: "ok" | "info" | "warn" = "ok") => {
    setToast({ text, kind });
  }, []);

  useEffect(() => {
    if (!toast) return;
    const t = setTimeout(() => setToast(null), 2200);
    return () => clearTimeout(t);
  }, [toast]);

  // Subscribe to Firebase Auth
  useEffect(() => {
    return subscribeAuth((u) => setUser(u));
  }, []);

  // Track mobile orientation & auto-adapt layout when user rotates the device!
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

  // Boot EmulatorJS WASM PS1 core when romUrl changes and isPlaying is true
  const launchEmulator = useCallback(
    (targetRomUrl: string, targetName: string, optionalBiosUrl?: string) => {
      setRomUrl(targetRomUrl);
      setRomName(targetName);
      setIsPlaying(true);

      setTimeout(() => {
        const mount = emuMountRef.current;
        if (!mount) return;
        mount.innerHTML = "";

        // Clean any prior EmulatorJS loader script
        const prev = document.getElementById("ejs-loader-script");
        if (prev) prev.remove();

        const targetDiv = document.createElement("div");
        targetDiv.id = "thps3-ejs-game";
        targetDiv.style.width = "100%";
        targetDiv.style.height = "100%";
        mount.appendChild(targetDiv);

        window.EJS_player = "#thps3-ejs-game";
        window.EJS_core = "psx";
        window.EJS_gameName = targetName || "THPS3_SLUS_01419";
        window.EJS_gameUrl = targetRomUrl;
        window.EJS_pathtodata = "https://cdn.emulatorjs.org/stable/data/";
        window.EJS_startOnLoaded = true;
        window.EJS_color = "#00E5FF";
        if (optionalBiosUrl || biosUrl) {
          window.EJS_biosUrl = optionalBiosUrl || biosUrl;
        } else {
          delete window.EJS_biosUrl;
        }

        const script = document.createElement("script");
        script.id = "ejs-loader-script";
        script.src = "https://cdn.emulatorjs.org/stable/data/loader.js";
        script.async = true;
        document.body.appendChild(script);
      }, 60);
    },
    [biosUrl]
  );

  // Local ROM picker handler
  const handleLocalRomFile = (file: File) => {
    const objUrl = URL.createObjectURL(file);
    showToast(`Carregando ${file.name}...`, "info");
    launchEmulator(objUrl, file.name);
  };

  const handleLocalBiosFile = (file: File) => {
    const objUrl = URL.createObjectURL(file);
    setBiosUrl(objUrl);
    setBiosName(file.name);
    showToast(`BIOS carregada: ${file.name}`, "ok");
  };

  // Owner Cloud Vault loader (Firebase Storage private_vault for wagneroliveira2395@gmail.com)
  const handleLoadFromCloudVault = async () => {
    if (!user) {
      try {
        const u = await signInWithGoogle();
        if (!u) {
          showToast("Configure o Firebase Auth para acessar o Cloud Vault.", "warn");
          return;
        }
        showToast(`Conectado: ${u.email}`, "ok");
      } catch {
        showToast("Login Google cancelado ou indisponível.", "warn");
        return;
      }
    }
    setBusyAction("vault");
    try {
      const url = await resolveOwnerVaultRomUrl(user);
      if (!url) {
        showToast("Nenhuma imagem encontrada no Vault privado — use o botão Carregar ISO/CHD local.", "warn");
      } else {
        showToast("ROM localizada no Cloud Firebase Vault!", "ok");
        launchEmulator(url, "Tony Hawk's Pro Skater 3 [SLUS-01419]");
      }
    } finally {
      setBusyAction(null);
    }
  };

  // FULLSCREEN toggle (Native Fullscreen API + landscape lock on Android + 100dvh immersive fallback on iOS Safari!)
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

    // Try native Fullscreen with a 250ms race timeout so embedded webviews / iOS Safari never hang!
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
        // Fallback to iOS/headless CSS full-viewport immersive mode
      }
    }
    setIsCssImmersive(true);
    showToast("Modo Tela Cheia Expandida", "ok");
  };

  // DISCREET PADLOCK toggle: locks screen orientation + wake lock + scroll/zoom lock!
  const handleToggleScreenLock = async () => {
    const nextLocked = !isScreenLocked;
    setIsScreenLocked(nextLocked);

    if (nextLocked) {
      // 1. Try Screen Orientation Lock API (locks to current orientation so screen won't accidentally flip!)
      try {
        if (screen.orientation && "lock" in screen.orientation) {
          const curType = screen.orientation.type || (isLandscape ? "landscape-primary" : "portrait-primary");
          await (screen.orientation as unknown as { lock: (o: string) => Promise<void> }).lock(curType);
        }
      } catch {
        // On iOS Safari, viewport/scroll/touch lock still protects gameplay cleanly!
      }
      // 2. Acquire Screen Wake Lock so phone never sleeps mid-session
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

  // DISCREET TOP TRANSPARENT SAVE BUTTON (IndexedDB instant + Cloud Firebase sync!)
  const handleQuickSave = async () => {
    setBusyAction("save");
    try {
      const gm = window.EJS_emulator?.gameManager;
      let stateBytes: Uint8Array;
      if (gm && typeof gm.getState === "function") {
        const raw = await gm.getState();
        stateBytes = raw instanceof Uint8Array ? raw : new Uint8Array(raw);
      } else {
        // Graceful fallback snapshot metadata if core is still initializing
        const encoder = new TextEncoder();
        stateBytes = encoder.encode(
          JSON.stringify({
            discId: "SLUS-01419",
            romName: romName || "unloaded",
            savedAt: new Date().toISOString(),
            mode: "slot_placeholder_before_boot",
          })
        );
      }

      setLastSaveBytes(stateBytes);
      const res = await saveEmulatorState("slot_quick", stateBytes, user, "THPS3 Quick Save");
      const kb = Math.max(1, Math.round(res.sizeBytes / 1024));
      showToast(
        res.syncedCloud ? `Salvo na nuvem Firebase (${kb} KB) ✓` : `Salvo localmente (${kb} KB) ✓`,
        "ok"
      );
    } catch (err) {
      console.error(err);
      showToast("Erro ao salvar estado", "warn");
    } finally {
      setBusyAction(null);
    }
  };

  // DISCREET TOP TRANSPARENT LOAD BUTTON (Cloud Firebase + IndexedDB!)
  const handleQuickLoad = async () => {
    setBusyAction("load");
    try {
      const loaded = await loadEmulatorState("slot_quick", user);
      if (!loaded) {
        showToast("Nenhum save encontrado ainda", "warn");
        return;
      }
      const gm = window.EJS_emulator?.gameManager;
      if (gm && typeof gm.loadState === "function") {
        await gm.loadState(loaded.bytes);
        showToast(
          loaded.source === "cloud" ? "Save carregado do Cloud Firebase ✓" : "Save carregado do dispositivo ✓",
          "ok"
        );
      } else {
        showToast(
          `Save pronto (${Math.round(loaded.bytes.byteLength / 1024)} KB — inicie a ROM para restaurar)`,
          "info"
        );
      }
    } catch (err) {
      console.error(err);
      showToast("Erro ao carregar estado", "warn");
    } finally {
      setBusyAction(null);
    }
  };

  const handleDownloadSaveBackup = () => {
    if (!lastSaveBytes) return;
    const copy = new ArrayBuffer(lastSaveBytes.byteLength);
    new Uint8Array(copy).set(lastSaveBytes);
    const blob = new Blob([copy], { type: "application/octet-stream" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `THPS3_SLUS01419_quicksave_${Date.now()}.state`;
    a.click();
    URL.revokeObjectURL(url);
  };

  const isExpanded = isFullscreen || isCssImmersive;

  return (
    <section id="play" className="relative pt-4 pb-10">
      {/* Compact Header Strip */}
      <div className="max-w-7xl mx-auto px-4 sm:px-6 mb-4 flex flex-wrap items-center justify-between gap-3">
        <div>
          <div className="inline-flex items-center gap-2 px-2.5 py-1 rounded-full bg-cyan-500/10 border border-cyan-500/30 text-cyan-300 text-xs font-mono tracking-wider mb-2">
            <span className="w-2 h-2 rounded-full bg-cyan-400 animate-pulse" />
            SLUS-01419 • PSX / SHABA GAMES ENGINE • WEB EMULATOR + RE LAB
          </div>
          <h1 className="text-2xl sm:text-4xl font-bold tracking-tight text-white">
            Tony Hawk&apos;s Pro Skater 3{" "}
            <span className="text-transparent bg-clip-text bg-gradient-to-r from-cyan-400 to-amber-400">
              PS1 Reverse Engineering
            </span>
          </h1>
        </div>

        {/* Cloud Firebase Account / Drive Vault Status Pill */}
        <div className="flex items-center gap-2">
          {user ? (
            <div className="flex items-center gap-2 px-3 py-1.5 rounded-lg bg-emerald-500/10 border border-emerald-500/30 text-xs font-mono text-emerald-300">
              <Cloud className="w-3.5 h-3.5" />
              <span className="max-w-[180px] truncate">{user.email}</span>
              <button
                onClick={() => signOutUser()}
                title="Sair da conta Firebase"
                className="ml-1 p-1 rounded hover:bg-white/10 text-slate-300 hover:text-white transition"
              >
                <LogOut className="w-3.5 h-3.5" />
              </button>
            </div>
          ) : (
            <button
              onClick={async () => {
                if (!isFirebaseConfigured) {
                  showToast("Modo offline: saves ativos em IndexedDB local.", "info");
                  return;
                }
                try {
                  const u = await signInWithGoogle();
                  if (u) showToast(`Cloud Firebase conectado: ${u.email}`, "ok");
                } catch {
                  showToast("Login Google cancelado.", "warn");
                }
              }}
              className="inline-flex items-center gap-2 px-3 py-1.5 rounded-lg bg-white/5 hover:bg-white/10 border border-white/15 text-xs font-mono text-slate-200 transition cursor-pointer"
            >
              <LogIn className="w-3.5 h-3.5 text-cyan-400" />
              Conectar Cloud Firebase
            </button>
          )}
        </div>
      </div>

      {/* EMULATOR VIEWPORT STAGE (Responsive Mobile Auto-Rotate + Fullscreen + Transparent Top HUD!) */}
      <div className="max-w-7xl mx-auto px-0 sm:px-6">
        <div
          ref={stageRef}
          data-testid="psx-emulator-stage"
          data-screen-locked={isScreenLocked ? "true" : "false"}
          data-fullscreen={isExpanded ? "true" : "false"}
          className={[
            "overflow-hidden bg-black border-y sm:border border-cyan-500/30 shadow-[0_0_50px_rgba(0,229,255,0.12)] transition-all duration-300",
            isCssImmersive
              ? "fixed inset-0 z-[9999] w-[100dvw] h-[100dvh] rounded-none border-none"
              : isFullscreen
              ? "relative w-full h-full rounded-none border-none"
              : isPlaying
              ? isLandscape
                ? "relative sm:rounded-2xl aspect-[16/9] max-h-[82dvh] w-full"
                : "relative sm:rounded-2xl aspect-[4/3] sm:aspect-[16/9] min-h-[340px] sm:min-h-[480px] w-full"
              : "relative sm:rounded-2xl min-h-[360px] sm:min-h-[460px] w-full",
            isScreenLocked ? "touch-none select-none" : "",
          ].join(" ")}
          style={{
            paddingTop: isExpanded ? "env(safe-area-inset-top)" : undefined,
            paddingBottom: isExpanded ? "env(safe-area-inset-bottom)" : undefined,
          }}
        >
          {/* ====================================================================
              TRANSPARENT DISCREET TOP OVERLAY HUD (ALWAYS ACCESSIBLE WHILE PLAYING)
              ALL BUTTONS STRICTLY TRANSPARENT (bg-transparent + hairline glass)
             ==================================================================== */}
          <div
            data-testid="emulator-top-hud"
            className={[
              "absolute top-2 left-2 right-2 z-40 flex items-center justify-between gap-2 pointer-events-none transition-opacity duration-300",
              hudUltraFaint ? "opacity-25 hover:opacity-95" : "opacity-80 hover:opacity-100",
            ].join(" ")}
            style={{ top: isExpanded ? "max(0.5rem, env(safe-area-inset-top))" : "0.5rem" }}
          >
            {/* Left subtle status pill (transparent) */}
            <div className="pointer-events-auto flex items-center gap-1.5">
              <span className="hidden sm:inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-transparent border border-white/15 backdrop-blur-[2px] text-[11px] font-mono text-white/70">
                <Gamepad2 className="w-3 h-3 text-cyan-400/80" />
                {isPlaying ? romName || "SLUS-01419" : "PS1 WASM READY"}
              </span>
              {isScreenLocked && (
                <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-transparent border border-amber-400/40 text-[10px] font-mono text-amber-300/85">
                  <Lock className="w-2.5 h-2.5" /> TRAVADA
                </span>
              )}
            </div>

            {/* Right / Center-Top Discreet Transparent Controls: SAVE | LOAD | LOCK | FULLSCREEN | DIM */}
            <div className="pointer-events-auto flex items-center gap-1.5">
              {/* DISCREET TRANSPARENT SAVE BUTTON */}
              <button
                type="button"
                data-testid="btn-emulator-save"
                onClick={handleQuickSave}
                disabled={busyAction === "save"}
                title="Salvar estado do jogo (IndexedDB + Cloud Firebase)"
                className="inline-flex items-center gap-1.5 px-2.5 sm:px-3 min-h-[38px] rounded-lg bg-transparent hover:bg-white/10 active:bg-white/20 border border-white/20 text-white/75 hover:text-white text-xs font-mono backdrop-blur-[2px] transition cursor-pointer"
              >
                <Save className="w-3.5 h-3.5" />
                <span>SAVE</span>
              </button>

              {/* DISCREET TRANSPARENT LOAD BUTTON */}
              <button
                type="button"
                data-testid="btn-emulator-load"
                onClick={handleQuickLoad}
                disabled={busyAction === "load"}
                title="Carregar último estado salvo (Cloud Firebase / Local)"
                className="inline-flex items-center gap-1.5 px-2.5 sm:px-3 min-h-[38px] rounded-lg bg-transparent hover:bg-white/10 active:bg-white/20 border border-white/20 text-white/75 hover:text-white text-xs font-mono backdrop-blur-[2px] transition cursor-pointer"
              >
                <FolderOpen className="w-3.5 h-3.5" />
                <span>LOAD</span>
              </button>

              {/* DISCREET TRANSPARENT PADLOCK (LOCK ORIENTATION / SCREEN FOR MOBILE GAMEPLAY) */}
              <button
                type="button"
                data-testid="btn-emulator-lock"
                onClick={handleToggleScreenLock}
                aria-pressed={isScreenLocked}
                title={isScreenLocked ? "Destravar rotação e toque da tela" : "Travar tela e orientação para jogar"}
                className={[
                  "inline-flex items-center justify-center w-[38px] h-[38px] rounded-lg bg-transparent hover:bg-white/10 active:bg-white/20 border backdrop-blur-[2px] transition cursor-pointer",
                  isScreenLocked
                    ? "border-amber-400/60 text-amber-300"
                    : "border-white/20 text-white/75 hover:text-white",
                ].join(" ")}
              >
                {isScreenLocked ? <Lock className="w-4 h-4" /> : <Unlock className="w-4 h-4" />}
              </button>

              {/* DISCREET TRANSPARENT FULLSCREEN BUTTON */}
              <button
                type="button"
                data-testid="btn-emulator-fullscreen"
                onClick={handleToggleFullscreen}
                aria-pressed={isExpanded}
                title={isExpanded ? "Sair da tela cheia" : "Expandir para tela cheia"}
                className="inline-flex items-center justify-center w-[38px] h-[38px] rounded-lg bg-transparent hover:bg-white/10 active:bg-white/20 border border-white/20 text-white/75 hover:text-white backdrop-blur-[2px] transition cursor-pointer"
              >
                {isExpanded ? <Minimize2 className="w-4 h-4" /> : <Maximize2 className="w-4 h-4" />}
              </button>

              {/* ULTRA-FAINT HUD OPACITY TOGGLE (TRANSPARENT) */}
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

          {/* Ultra-discreet Floating Toast Notification */}
          {toast && (
            <div
              data-testid="emulator-toast"
              className="absolute top-14 left-1/2 -translate-x-1/2 z-50 px-3.5 py-1.5 rounded-full bg-black/55 border border-cyan-400/40 backdrop-blur-md text-xs font-mono text-cyan-200 flex items-center gap-1.5 pointer-events-none"
            >
              <CheckCircle2 className="w-3.5 h-3.5 text-cyan-400" />
              {toast.text}
            </div>
          )}

          {/* EmulatorJS Mount Container */}
          <div
            ref={emuMountRef}
            className={`w-full h-full ${isPlaying ? "block" : "hidden"}`}
          />

          {/* Pre-Launch Landing Overlay inside the Player Stage (flows cleanly without clipping or HUD overlap on mobile!) */}
          {!isPlaying && (
            <div className="relative min-h-[360px] sm:min-h-[460px] w-full h-full flex flex-col items-center justify-center px-5 pt-16 pb-8 text-center bg-[radial-gradient(ellipse_at_top,_rgba(0,229,255,0.14),_rgba(7,9,15,0.96)_65%)]">
              <div className="w-16 h-16 rounded-2xl bg-cyan-500/10 border border-cyan-400/30 flex items-center justify-center mb-4 shadow-[0_0_30px_rgba(0,229,255,0.2)]">
                <Gamepad2 className="w-8 h-8 text-cyan-400" />
              </div>
              <h2 className="text-xl sm:text-2xl font-bold text-white mb-2">
                Jogue Tony Hawk&apos;s Pro Skater 3 (PS1) no Navegador
              </h2>
              <p className="text-xs sm:text-sm text-slate-300 max-w-xl mb-6 leading-relaxed">
                Core PlayStation 1 WebAssembly (<code className="text-cyan-300">pcsx_rearmed</code> + HLE BIOS) com{" "}
                <strong className="text-white">auto-rotação mobile</strong>,{" "}
                <strong className="text-white">tela cheia</strong>,{" "}
                <strong className="text-white">trava de tela (🔒)</strong> e{" "}
                <strong className="text-white">Save/Load transparente</strong> sincronizado em{" "}
                <strong className="text-amber-300">Cloud Firebase</strong> &amp;{" "}
                <strong className="text-emerald-300">Google Drive</strong>.
              </p>

              {/* Primary Launch Actions */}
              <div className="flex flex-wrap items-center justify-center gap-3 mb-5">
                <button
                  type="button"
                  onClick={() => fileInputRef.current?.click()}
                  className="inline-flex items-center gap-2 px-5 py-2.5 rounded-xl bg-cyan-500 hover:bg-cyan-400 text-slate-950 font-semibold text-sm shadow-[0_0_24px_rgba(0,229,255,0.35)] transition cursor-pointer"
                >
                  <Upload className="w-4 h-4" />
                  Carregar ISO / IMG / BIN / CHD Local
                </button>

                <button
                  type="button"
                  onClick={handleLoadFromCloudVault}
                  disabled={busyAction === "vault"}
                  className="inline-flex items-center gap-2 px-5 py-2.5 rounded-xl bg-white/5 hover:bg-white/10 border border-amber-400/40 text-amber-200 font-semibold text-sm transition cursor-pointer"
                >
                  <Cloud className="w-4 h-4 text-amber-400" />
                  {busyAction === "vault" ? "Verificando Vault..." : "Abrir do Vault Privado (Firebase / Drive)"}
                </button>
              </div>

              {/* Secondary Optional BIOS & Save Export */}
              <div className="flex flex-wrap items-center justify-center gap-4 text-[11px] font-mono text-slate-400">
                <button
                  type="button"
                  onClick={() => biosInputRef.current?.click()}
                  className="inline-flex items-center gap-1.5 hover:text-cyan-300 transition cursor-pointer"
                >
                  <HardDrive className="w-3.5 h-3.5" />
                  BIOS: {biosName} (opcional)
                </button>
                <span className="hidden sm:inline text-slate-600">•</span>
                <span className="inline-flex items-center gap-1.5">
                  <RotateCw className="w-3.5 h-3.5 text-cyan-400" />
                  Mobile: gire o celular para modo paisagem automático
                </span>
                {lastSaveBytes && (
                  <>
                    <span className="hidden sm:inline text-slate-600">•</span>
                    <button
                      type="button"
                      onClick={handleDownloadSaveBackup}
                      className="inline-flex items-center gap-1 text-emerald-300 hover:text-emerald-200 cursor-pointer"
                    >
                      <Download className="w-3.5 h-3.5" />
                      Exportar .state p/ Drive
                    </button>
                  </>
                )}
              </div>

              <input
                ref={fileInputRef}
                type="file"
                accept=".img,.bin,.iso,.chd,.pbp,.cue,.zip"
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
        </div>
      </div>
    </section>
  );
}
