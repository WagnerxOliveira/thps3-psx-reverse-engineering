"use client";

import React, { useMemo, useState } from "react";
import { Film, Download, Play } from "lucide-react";
import videoCatalog from "@/data/video_catalog.json";
import { downloadMediaFile, getPosterUrl, getVideoUrl } from "@/lib/media";

interface VideoRec {
  id: string;
  title: string;
  category: string;
  description: string;
  source_file: string;
  lba_start: number;
  lba_end: number;
  sector_count: number;
  raw_offset_hex: string;
  width: number;
  height: number;
  fps: number;
  frame_count: number;
  duration_sec: number;
  has_audio: boolean;
  mp4_path: string;
  mp4_size_bytes: number;
  poster_path: string;
}

const videos = videoCatalog.videos as VideoRec[];

export default function VideoGallery() {
  const [cat, setCat] = useState<string>("all");
  const [selected, setSelected] = useState<VideoRec>(videos[0]);

  const filtered = useMemo(
    () => (cat === "all" ? videos : videos.filter((v) => v.category === cat)),
    [cat]
  );

  return (
    <section id="videos" className="py-12 border-t border-white/10">
      <div className="max-w-7xl mx-auto px-4 sm:px-6">
        <div className="flex flex-wrap items-end justify-between gap-4 mb-6">
          <div>
            <span className="text-xs font-mono uppercase tracking-widest text-amber-400">
              FASE 4 • PSX MDEC BS + CD-XA AUDIO (.STR → H.264/AAC)
            </span>
            <h2 className="text-2xl sm:text-3xl font-bold text-white mt-1">
              Todos os Vídeos FMV do Jogo ({videoCatalog.total_videos})
            </h2>
            <p className="text-sm text-slate-400 mt-1">
              Todos os 19 filmes `.STR` extraídos dos setores brutos Mode 2/2352 com áudio sincronizado (Intro, Logos, 13 Pro Videos e 2 Bails).
            </p>
          </div>
          <div className="flex flex-wrap gap-2">
            {[
              { id: "all", label: `Todos (${videos.length})` },
              { id: "intro", label: "Intro (1)" },
              { id: "logo", label: "Logos (3)" },
              { id: "pro_video", label: "Pro Videos (13)" },
              { id: "bails", label: "Bails (2)" },
            ].map((t) => (
              <button
                key={t.id}
                type="button"
                onClick={() => setCat(t.id)}
                className={`px-3 py-1.5 rounded-lg text-xs font-mono border transition cursor-pointer ${
                  cat === t.id
                    ? "bg-amber-500/20 border-amber-400 text-amber-200"
                    : "bg-white/5 border-white/10 text-slate-300 hover:bg-white/10"
                }`}
              >
                {t.label}
              </button>
            ))}
          </div>
        </div>

        {/* FEATURED VIDEO PLAYER */}
        <div className="grid grid-cols-1 lg:grid-cols-3 gap-6 mb-6">
          <div className="lg:col-span-2 rounded-2xl overflow-hidden bg-black border border-white/15">
            <video
              key={selected.id}
              controls
              playsInline
              poster={getPosterUrl(selected.poster_path)}
              src={getVideoUrl(selected.mp4_path)}
              className="w-full aspect-[4/3] bg-black"
            />
          </div>
          <div className="rounded-2xl bg-[#0d131f] border border-white/10 p-5 flex flex-col justify-between">
            <div>
              <div className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded bg-amber-500/10 border border-amber-500/30 text-amber-300 text-[11px] font-mono mb-3">
                <Film className="w-3.5 h-3.5" />
                {selected.source_file}
              </div>
              <h3 className="text-xl font-bold text-white">{selected.title}</h3>
              <p className="text-xs text-slate-400 mt-1 mb-5">{selected.description}</p>

              <dl className="grid grid-cols-2 gap-3 text-xs font-mono">
                <div className="p-2.5 rounded-lg bg-white/5 border border-white/5">
                  <dt className="text-slate-500 text-[10px]">LBA INTERVAL</dt>
                  <dd className="text-cyan-300 mt-0.5">{selected.lba_start}..{selected.lba_end}</dd>
                </div>
                <div className="p-2.5 rounded-lg bg-white/5 border border-white/5">
                  <dt className="text-slate-500 text-[10px]">RAW DISC OFFSET</dt>
                  <dd className="text-cyan-300 mt-0.5">{selected.raw_offset_hex}</dd>
                </div>
                <div className="p-2.5 rounded-lg bg-white/5 border border-white/5">
                  <dt className="text-slate-500 text-[10px]">RESOLUÇÃO / FPS</dt>
                  <dd className="text-white mt-0.5">{selected.width}×{selected.height} @ {selected.fps}fps</dd>
                </div>
                <div className="p-2.5 rounded-lg bg-white/5 border border-white/5">
                  <dt className="text-slate-500 text-[10px]">DURAÇÃO / FRAMES</dt>
                  <dd className="text-white mt-0.5">{selected.duration_sec}s ({selected.frame_count}f)</dd>
                </div>
                <div className="p-2.5 rounded-lg bg-white/5 border border-white/5">
                  <dt className="text-slate-500 text-[10px]">SETORES RAW</dt>
                  <dd className="text-slate-200 mt-0.5">{selected.sector_count.toLocaleString("pt-BR")}</dd>
                </div>
                <div className="p-2.5 rounded-lg bg-white/5 border border-white/5">
                  <dt className="text-slate-500 text-[10px]">MP4 SIZE</dt>
                  <dd className="text-slate-200 mt-0.5">{(selected.mp4_size_bytes / (1024 * 1024)).toFixed(2)} MB</dd>
                </div>
              </dl>
            </div>

            <button
              type="button"
              onClick={() => downloadMediaFile(getVideoUrl(selected.mp4_path), `${selected.id}.mp4`)}
              className="mt-5 w-full inline-flex items-center justify-center gap-2 px-4 py-2.5 rounded-xl bg-amber-500 hover:bg-amber-400 text-slate-950 font-semibold text-xs transition cursor-pointer"
            >
              <Download className="w-4 h-4" />
              Baixar Vídeo MP4 ({selected.source_file})
            </button>
          </div>
        </div>

        {/* POSTER THUMBNAIL GRID */}
        <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-5 gap-3">
          {filtered.map((v) => {
            const isSel = v.id === selected.id;
            return (
              <button
                key={v.id}
                type="button"
                onClick={() => setSelected(v)}
                className={`group text-left rounded-xl overflow-hidden border transition cursor-pointer ${
                  isSel
                    ? "border-amber-400 ring-1 ring-amber-400/50 bg-amber-500/10"
                    : "border-white/10 bg-[#0d131f] hover:border-white/30"
                }`}
              >
                <div className="relative aspect-[4/3] bg-black overflow-hidden">
                  <img
                    src={getPosterUrl(v.poster_path)}
                    alt={v.title}
                    loading="lazy"
                    className="w-full h-full object-cover group-hover:scale-105 transition duration-300"
                  />
                  <div className="absolute inset-0 bg-black/30 group-hover:bg-black/10 flex items-center justify-center transition">
                    <div className="w-8 h-8 rounded-full bg-black/60 border border-white/30 flex items-center justify-center">
                      <Play className="w-3.5 h-3.5 text-white ml-0.5" />
                    </div>
                  </div>
                  <span className="absolute bottom-1.5 right-1.5 px-1.5 py-0.5 rounded bg-black/75 text-[10px] font-mono text-white">
                    {v.duration_sec}s
                  </span>
                </div>
                <div className="p-2.5">
                  <div className="text-xs font-semibold text-white truncate">{v.title}</div>
                  <div className="text-[10px] font-mono text-slate-400 truncate">{v.source_file}</div>
                </div>
              </button>
            );
          })}
        </div>
      </div>
    </section>
  );
}
