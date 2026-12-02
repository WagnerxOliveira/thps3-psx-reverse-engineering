"use client";

import React, { useEffect, useMemo, useRef, useState } from "react";
import {
  Play,
  Pause,
  Download,
  Search,
  Volume2,
  Music,
  Waves,
  Sparkles,
  Info,
} from "lucide-react";
import audioCatalog from "@/data/audio_catalog.json";
import { downloadMediaFile, getAudioUrl } from "@/lib/media";

interface AudioTrack {
  id: string;
  category: string;
  title: string;
  artist_or_context: string;
  source_file: string;
  lba_start: number;
  raw_offset_hex: string;
  archive_offset_hex: string;
  vab_bank?: string;
  codec: string;
  sample_rate_hz: number;
  channels: number;
  duration_sec: number;
  mp3_path: string | null;
  mp3_size_bytes?: number;
  download_filename?: string;
  rms: number;
  peak: number;
  waveform_peaks: number[];
}

const tracks = audioCatalog.tracks as AudioTrack[];

function fmtTime(sec: number) {
  if (!Number.isFinite(sec) || sec < 0) return "0:00";
  const m = Math.floor(sec / 60);
  const s = Math.floor(sec % 60);
  return `${m}:${String(s).padStart(2, "0")}`;
}

export default function AudioExplorer() {
  const audioRef = useRef<HTMLAudioElement | null>(null);
  const [category, setCategory] = useState<string>("all");
  const [bankFilter, setBankFilter] = useState<string>("all");
  const [query, setQuery] = useState<string>("");
  const [visibleCount, setVisibleCount] = useState<number>(36);
  const [currentTrack, setCurrentTrack] = useState<AudioTrack>(tracks[9] || tracks[0]);
  const [isPlaying, setIsPlaying] = useState<boolean>(false);
  const [currentTime, setCurrentTime] = useState<number>(0);
  const [duration, setDuration] = useState<number>(currentTrack?.duration_sec || 0);
  const [volume, setVolume] = useState<number>(0.85);
  const [audioError, setAudioError] = useState<string | null>(null);

  const vabBanks = useMemo(() => {
    const s = new Set<string>();
    for (const t of tracks) {
      if (t.vab_bank) s.add(t.vab_bank);
    }
    return Array.from(s).sort();
  }, []);

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    return tracks.filter((t) => {
      if (category !== "all" && t.category !== category) return false;
      if (bankFilter !== "all" && t.vab_bank !== bankFilter) return false;
      if (
        q &&
        !(
          t.title.toLowerCase().includes(q) ||
          t.artist_or_context.toLowerCase().includes(q) ||
          t.source_file.toLowerCase().includes(q) ||
          t.raw_offset_hex.toLowerCase().includes(q) ||
          t.id.toLowerCase().includes(q)
        )
      ) {
        return false;
      }
      return true;
    });
  }, [category, bankFilter, query]);

  const playTrack = (track: AudioTrack) => {
    setAudioError(null);
    const el = audioRef.current;
    if (!el) return;
    if (currentTrack.id === track.id) {
      if (isPlaying) {
        el.pause();
        setIsPlaying(false);
      } else {
        el.play().then(() => setIsPlaying(true)).catch(() => setAudioError("Configure Firebase Storage ou rode localmente para streaming de áudio."));
      }
      return;
    }
    setCurrentTrack(track);
    setCurrentTime(0);
    setDuration(track.duration_sec);
    const url = getAudioUrl(track.mp3_path);
    el.src = url;
    el.volume = volume;
    el.play()
      .then(() => setIsPlaying(true))
      .catch(() => {
        setIsPlaying(false);
        setAudioError("Mídia ainda não sincronizada no Cloud Storage ou bloqueada pelo autoplay.");
      });
  };

  useEffect(() => {
    if (audioRef.current) audioRef.current.volume = volume;
  }, [volume]);

  const progress = duration > 0 ? Math.min(1, currentTime / duration) : 0;

  return (
    <section id="audio" className="py-12 border-t border-white/10">
      <div className="max-w-7xl mx-auto px-4 sm:px-6">
        <div className="flex flex-wrap items-end justify-between gap-4 mb-6">
          <div>
            <span className="text-xs font-mono uppercase tracking-widest text-cyan-400">
              FASE 3 • CD-ROM XA ADPCM + 15 BANCOS SPU VAB v5
            </span>
            <h2 className="text-2xl sm:text-3xl font-bold text-white mt-1">
              Áudios, Trilha Sonora &amp; Efeitos Especiais ({audioCatalog.total_playable_audio_files})
            </h2>
            <p className="text-sm text-slate-400 mt-1">
              Ouça diretamente no navegador com visualizador de forma de onda ou faça download individual de cada faixa XA (37,8 kHz) e efeito SPU ADPCM.
            </p>
          </div>
          <div className="flex flex-wrap gap-2 text-xs font-mono">
            <span className="px-2.5 py-1 rounded bg-cyan-500/10 border border-cyan-500/30 text-cyan-300">
              {audioCatalog.soundtrack_xa_count} OST XA
            </span>
            <span className="px-2.5 py-1 rounded bg-emerald-500/10 border border-emerald-500/30 text-emerald-300">
              {audioCatalog.ambience_xa_count} Ambientes de Fase
            </span>
            <span className="px-2.5 py-1 rounded bg-amber-500/10 border border-amber-500/30 text-amber-300">
              {audioCatalog.sfx_vab_count + audioCatalog.ui_vab_count} SFX SPU
            </span>
          </div>
        </div>

        {/* ACTIVE DECK PLAYER WITH WAVEFORM SCRUBBER */}
        <div className="rounded-2xl bg-[#0d131f] border border-cyan-500/30 p-4 sm:p-5 mb-6 shadow-[0_0_30px_rgba(0,229,255,0.08)]">
          <audio
            ref={audioRef}
            onTimeUpdate={(e) => setCurrentTime(e.currentTarget.currentTime)}
            onLoadedMetadata={(e) => setDuration(e.currentTarget.duration || currentTrack.duration_sec)}
            onEnded={() => setIsPlaying(false)}
          />
          <div className="flex flex-col lg:flex-row lg:items-center gap-4">
            <div className="flex items-center gap-3.5 min-w-0 lg:w-1/3">
              <button
                type="button"
                onClick={() => playTrack(currentTrack)}
                className="w-12 h-12 shrink-0 rounded-xl bg-cyan-500 hover:bg-cyan-400 text-slate-950 flex items-center justify-center shadow-[0_0_20px_rgba(0,229,255,0.35)] transition cursor-pointer"
                aria-label={isPlaying ? "Pausar áudio" : "Tocar áudio"}
              >
                {isPlaying ? <Pause className="w-5 h-5" /> : <Play className="w-5 h-5 ml-0.5" />}
              </button>
              <div className="min-w-0">
                <div className="text-sm font-semibold text-white truncate">{currentTrack.title}</div>
                <div className="text-xs text-slate-400 truncate">{currentTrack.artist_or_context}</div>
                <div className="text-[11px] font-mono text-cyan-300/80 mt-0.5">
                  {currentTrack.source_file} • LBA {currentTrack.lba_start} • {currentTrack.raw_offset_hex} •{" "}
                  {(currentTrack.sample_rate_hz / 1000).toFixed(1)} kHz
                </div>
              </div>
            </div>

            {/* Interactive Waveform Bars */}
            <div className="flex-1">
              <div
                className="h-12 flex items-end gap-[2px] cursor-pointer select-none px-1"
                onClick={(e) => {
                  const rect = e.currentTarget.getBoundingClientRect();
                  const pct = Math.max(0, Math.min(1, (e.clientX - rect.left) / rect.width));
                  if (audioRef.current && duration > 0) {
                    audioRef.current.currentTime = pct * duration;
                    setCurrentTime(pct * duration);
                  }
                }}
              >
                {(currentTrack.waveform_peaks || []).map((pk, idx, arr) => {
                  const active = idx / arr.length <= progress;
                  const h = Math.max(12, Math.min(100, Math.round(pk * 100)));
                  return (
                    <div
                      key={idx}
                      className={`flex-1 rounded-sm transition-colors ${
                        active ? "bg-cyan-400" : "bg-slate-700 hover:bg-slate-500"
                      }`}
                      style={{ height: `${h}%` }}
                    />
                  );
                })}
              </div>
              <div className="flex items-center justify-between text-[11px] font-mono text-slate-400 mt-1 px-1">
                <span>{fmtTime(currentTime)}</span>
                <span>{currentTrack.codec}</span>
                <span>{fmtTime(duration)}</span>
              </div>
            </div>

            {/* Volume + Direct Download */}
            <div className="flex items-center gap-3 shrink-0">
              <div className="flex items-center gap-1.5">
                <Volume2 className="w-4 h-4 text-slate-400" />
                <input
                  type="range"
                  min={0}
                  max={1}
                  step={0.05}
                  value={volume}
                  onChange={(e) => setVolume(Number(e.target.value))}
                  className="w-20 accent-cyan-400"
                  aria-label="Volume"
                />
              </div>
              <button
                type="button"
                onClick={() =>
                  downloadMediaFile(
                    getAudioUrl(currentTrack.mp3_path),
                    currentTrack.download_filename || `${currentTrack.id}.mp3`
                  )
                }
                className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg bg-white/5 hover:bg-white/10 border border-white/15 text-xs font-mono text-white transition cursor-pointer"
              >
                <Download className="w-3.5 h-3.5 text-cyan-400" />
                Baixar MP3
              </button>
            </div>
          </div>
          {audioError && (
            <div className="mt-3 text-xs font-mono text-amber-300 bg-amber-500/10 border border-amber-500/30 rounded-lg px-3 py-2">
              {audioError}
            </div>
          )}
        </div>

        {/* FILTERS BAR */}
        <div className="flex flex-wrap items-center gap-2 mb-4">
          {[
            { id: "all", label: `Todos (${tracks.length})`, icon: Waves },
            { id: "soundtrack", label: `Trilha Sonora XA (${audioCatalog.soundtrack_xa_count})`, icon: Music },
            { id: "ambience", label: `Ambientes das Fases (${audioCatalog.ambience_xa_count})`, icon: Sparkles },
            { id: "sfx", label: `Efeitos SPU (${audioCatalog.sfx_vab_count})`, icon: Volume2 },
            { id: "ui", label: `Menus / UI (${audioCatalog.ui_vab_count})`, icon: Info },
          ].map((tab) => {
            const Icon = tab.icon;
            return (
              <button
                key={tab.id}
                type="button"
                onClick={() => {
                  setCategory(tab.id);
                  setVisibleCount(36);
                }}
                className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-mono border transition cursor-pointer ${
                  category === tab.id
                    ? "bg-cyan-500/20 border-cyan-400 text-cyan-200"
                    : "bg-white/5 border-white/10 text-slate-300 hover:bg-white/10"
                }`}
              >
                <Icon className="w-3.5 h-3.5" />
                {tab.label}
              </button>
            );
          })}

          <select
            value={bankFilter}
            onChange={(e) => setBankFilter(e.target.value)}
            className="px-3 py-1.5 rounded-lg bg-[#0d131f] border border-white/15 text-xs font-mono text-slate-200"
          >
            <option value="all">Todos os bancos VAB (15)</option>
            {vabBanks.map((b) => (
              <option key={b} value={b}>
                {b}
              </option>
            ))}
          </select>

          <div className="relative flex-1 min-w-[200px]">
            <Search className="w-3.5 h-3.5 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="Buscar por nome, banco VAB, LBA ou offset hex..."
              className="w-full pl-9 pr-3 py-1.5 rounded-lg bg-[#0d131f] border border-white/15 text-xs font-mono text-white placeholder:text-slate-500 focus:outline-none focus:border-cyan-400"
            />
          </div>
        </div>

        {/* TRACKS GRID */}
        <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-3">
          {filtered.slice(0, visibleCount).map((t) => {
            const active = currentTrack.id === t.id;
            return (
              <div
                key={t.id}
                className={`rounded-xl p-3 border transition flex items-center justify-between gap-3 ${
                  active
                    ? "bg-cyan-500/10 border-cyan-400/60"
                    : "bg-[#0d131f]/90 border-white/10 hover:border-white/25"
                }`}
              >
                <div className="flex items-center gap-3 min-w-0">
                  <button
                    type="button"
                    onClick={() => playTrack(t)}
                    className={`w-9 h-9 shrink-0 rounded-lg flex items-center justify-center transition cursor-pointer ${
                      active && isPlaying
                        ? "bg-cyan-400 text-slate-950"
                        : "bg-white/5 hover:bg-cyan-500/20 text-cyan-300 border border-white/10"
                    }`}
                    aria-label={`Tocar ${t.title}`}
                  >
                    {active && isPlaying ? <Pause className="w-4 h-4" /> : <Play className="w-4 h-4 ml-0.5" />}
                  </button>
                  <div className="min-w-0">
                    <div className="text-xs font-semibold text-white truncate">{t.title}</div>
                    <div className="text-[11px] text-slate-400 truncate">{t.artist_or_context}</div>
                    <div className="text-[10px] font-mono text-slate-500 mt-0.5">
                      {t.raw_offset_hex} • {(t.sample_rate_hz / 1000).toFixed(1)}kHz • {t.duration_sec}s
                    </div>
                  </div>
                </div>
                <button
                  type="button"
                  onClick={() =>
                    downloadMediaFile(getAudioUrl(t.mp3_path), t.download_filename || `${t.id}.mp3`)
                  }
                  title="Baixar MP3"
                  className="p-2 rounded-lg bg-white/5 hover:bg-white/15 border border-white/10 text-slate-300 hover:text-cyan-300 transition shrink-0 cursor-pointer"
                >
                  <Download className="w-3.5 h-3.5" />
                </button>
              </div>
            );
          })}
        </div>

        {visibleCount < filtered.length && (
          <div className="mt-5 text-center">
            <button
              type="button"
              onClick={() => setVisibleCount((c) => c + 48)}
              className="px-5 py-2 rounded-xl bg-white/5 hover:bg-white/10 border border-white/15 text-xs font-mono text-cyan-300 transition cursor-pointer"
            >
              Carregar mais ({filtered.length - visibleCount} áudios restantes)
            </button>
          </div>
        )}

        {/* Forensic Note: THPS.WAV + music.txt */}
        <div className="mt-6 rounded-xl bg-amber-500/5 border border-amber-500/25 p-4 text-xs text-slate-300 flex flex-col sm:flex-row gap-3 items-start">
          <Info className="w-4 h-4 text-amber-400 shrink-0 mt-0.5" />
          <div>
            <strong className="text-amber-300">Nota Forense (`THPS.WAV` @ LBA 284273 / 32,28 MB):</strong>{" "}
            Análise integral das 16.140.600 amostras PCM de 16 bits comprovou amplitude máxima de 256 (`RMS = 6,03` / `-74,7 dBFS`),
            confirmando que `THPS.WAV` é um arquivo de padding quase-silencioso utilizado para deslocar os dados do jogo para as trilhas externas mais rápidas do CD-ROM PS1.
            Além disso, `CD.WAD/music.txt` registra os 21 créditos licenciados distribuídos entre as 12 faixas de gameplay em `COMPILED.XA` (slots 16–27) e os 13 Pro Videos em `X/*.STR`.
          </div>
        </div>
      </div>
    </section>
  );
}
