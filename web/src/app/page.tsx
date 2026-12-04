import React from "react";
import { Code2, Disc, Music, Film, Box, Trophy, Users, Cpu, BookOpen, Compass } from "lucide-react";
import summary from "@/data/summary.json";
import PsxEmulatorHero from "@/components/PsxEmulatorHero";
import AudioExplorer from "@/components/AudioExplorer";
import VideoGallery from "@/components/VideoGallery";
import Geometry3DExplorer from "@/components/Geometry3DExplorer";
import GapsExplorer from "@/components/GapsExplorer";
import SkatersTricksExplorer from "@/components/SkatersTricksExplorer";
import CollectiblesExplorer from "@/components/CollectiblesExplorer";
import MemoryOffsetsExplorer from "@/components/MemoryOffsetsExplorer";
import HistoryModdingSection from "@/components/HistoryModdingSection";

const NAV_LINKS = [
  { href: "#play", label: "Jogar PS1" },
  { href: "#audio", label: "Áudios" },
  { href: "#videos", label: "Vídeos" },
  { href: "#geometry", label: "Fases 3D" },
  { href: "#gaps", label: "Gaps" },
  { href: "#skaters", label: "Skatistas" },
  { href: "#collectibles", label: "Coletáveis" },
  { href: "#memory", label: "Memória & Offsets" },
  { href: "#history", label: "História" },
];

const REPO_URL =
  process.env.NEXT_PUBLIC_GITHUB_REPO_URL ||
  "https://github.com/WagnerxOliveira/thps3-psx-reverse-engineering";

export default function HomePage() {
  return (
    <div className="min-h-dvh flex flex-col">
      {/* STICKY GLASSMORPHIC TOP NAVIGATION */}
      <header className="sticky top-0 z-30 bg-[#07090f]/85 backdrop-blur-md border-b border-white/10">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 h-14 [@media(max-height:500px)]:h-10 flex items-center justify-between gap-4">
          <a href="#play" className="flex items-center gap-2 font-mono font-bold text-sm text-white shrink-0">
            <Disc className="w-5 h-5 text-cyan-400 animate-[spin_14s_linear_infinite]" />
            <span>THPS3<span className="text-cyan-400">_RE</span></span>
            <span className="hidden md:inline text-[10px] px-1.5 py-0.5 rounded bg-white/5 border border-white/10 text-slate-400">
              SLUS-01419
            </span>
          </a>

          <nav className="hidden lg:flex items-center gap-1 overflow-x-auto">
            {NAV_LINKS.map((l) => (
              <a
                key={l.href}
                href={l.href}
                className="px-2.5 py-1.5 rounded-lg text-xs font-mono text-slate-300 hover:text-cyan-300 hover:bg-white/5 transition whitespace-nowrap"
              >
                {l.label}
              </a>
            ))}
          </nav>

          <a
            href={REPO_URL}
            target="_blank"
            rel="noreferrer"
            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-white/5 hover:bg-white/10 border border-white/15 text-xs font-mono text-white transition shrink-0"
          >
            <Code2 className="w-4 h-4 text-cyan-400" />
            <span className="hidden sm:inline">GitHub Docs</span>
          </a>
        </div>
      </header>

      <main className="flex-1">
        {/* TOP OF PAGE: PLAYABLE PS1 BROWSER EMULATOR WITH MOBILE AUTO-ROTATE, FULLSCREEN, TRANSPARENT PADLOCK & TOP SAVE/LOAD */}
        <PsxEmulatorHero />

        {/* TELEMETRY KPI STRIP */}
        <section className="max-w-7xl mx-auto px-4 sm:px-6 pb-8">
          <div className="grid grid-cols-2 sm:grid-cols-4 lg:grid-cols-8 gap-2.5">
            {[
              { icon: Music, label: "Áudios & SFX", val: summary.audio_total, color: "text-cyan-400", href: "#audio" },
              { icon: Film, label: "Vídeos STR", val: summary.videos_total, color: "text-amber-400", href: "#videos" },
              { icon: Box, label: "Modelos 3D", val: summary.models_3d_total, color: "text-cyan-300", href: "#geometry" },
              { icon: Trophy, label: "Gaps", val: summary.gaps_total, color: "text-emerald-400", href: "#gaps" },
              { icon: Users, label: "Skatistas", val: summary.skaters_total, color: "text-fuchsia-400", href: "#skaters" },
              { icon: Compass, label: "Coletáveis", val: summary.collectibles_total, color: "text-amber-300", href: "#collectibles" },
              { icon: Cpu, label: "Memória RAM", val: summary.memory_entries, color: "text-sky-400", href: "#memory" },
              { icon: BookOpen, label: "Offsets Hex", val: summary.master_offsets, color: "text-rose-400", href: "#memory" },
            ].map((k) => {
              const Icon = k.icon;
              return (
                <a
                  key={k.label}
                  href={k.href}
                  className="rounded-xl bg-[#0d131f] hover:bg-[#131b2c] border border-white/10 hover:border-cyan-500/40 p-3 transition group"
                >
                  <Icon className={`w-4 h-4 ${k.color} mb-1.5`} />
                  <div className="text-xl font-bold font-mono text-white group-hover:text-cyan-300 transition">
                    {k.val}
                  </div>
                  <div className="text-[10px] font-mono text-slate-400 uppercase tracking-wider">
                    {k.label}
                  </div>
                </a>
              );
            })}
          </div>
        </section>

        {/* ALL 8 REVERSE ENGINEERING MODULES */}
        <AudioExplorer />
        <VideoGallery />
        <Geometry3DExplorer />
        <GapsExplorer />
        <SkatersTricksExplorer />
        <CollectiblesExplorer />
        <MemoryOffsetsExplorer />
        <HistoryModdingSection />
      </main>

      <footer className="border-t border-white/10 py-8 bg-[#05070c]">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 flex flex-col sm:flex-row items-center justify-between gap-4 text-xs font-mono text-slate-500">
          <div>
            THPS3 PS1 (`SLUS-01419`) Reverse Engineering &amp; Preservation Lab • Projeto Desperrengue • Clean-Room Research
          </div>
          <div className="flex items-center gap-4">
            <a href={REPO_URL} target="_blank" rel="noreferrer" className="hover:text-cyan-400 transition">
              GitHub Repository
            </a>
            <span>•</span>
            <span>Cloud Firebase + Google Drive Vault + Vercel</span>
          </div>
        </div>
      </footer>
    </div>
  );
}
