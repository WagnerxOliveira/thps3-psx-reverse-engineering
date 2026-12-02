"use client";

import React from "react";
import { BookOpen, Wrench, Sparkles } from "lucide-react";
import historyData from "@/data/game_history.json";
import parksData from "@/data/premade_parks.json";

export default function HistoryModdingSection() {
  return (
    <section id="history" className="py-12 border-t border-white/10">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 space-y-10">
        {/* HISTORY HEADER */}
        <div>
          <span className="text-xs font-mono uppercase tracking-widest text-amber-400">
            PRESERVAÇÃO HISTÓRICA • SHABA GAMES / NEVERSOFT / ACTIVISION (2001)
          </span>
          <h2 className="text-2xl sm:text-3xl font-bold text-white mt-1 flex items-center gap-2.5">
            <BookOpen className="w-7 h-7 text-amber-400" />
            História Completa de Tony Hawk&apos;s Pro Skater 3 (PS1)
          </h2>
          <p className="text-sm text-slate-300 mt-2 max-w-3xl leading-relaxed">
            {historyData.tagline}
          </p>
        </div>

        {/* CHAPTERS TIMELINE */}
        <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
          {historyData.chapters.map((ch) => (
            <article
              key={ch.id}
              className="rounded-2xl bg-[#0d131f] border border-white/10 p-5 flex flex-col justify-between"
            >
              <div>
                <div className="text-xs font-mono text-cyan-400 mb-1">{ch.year}</div>
                <h3 className="text-lg font-bold text-white mb-2">{ch.title}</h3>
                <p className="text-xs sm:text-sm text-slate-300 leading-relaxed mb-4">
                  {ch.summary}
                </p>
              </div>
              <div className="p-3 rounded-xl bg-cyan-500/5 border border-cyan-500/20 text-[11px] font-mono text-cyan-200/90 leading-relaxed">
                <strong className="text-cyan-400">Evidência Binária:</strong> {ch.technical_note}
              </div>
            </article>
          ))}
        </div>

        {/* PS1 VS PS2 TABLE */}
        <div className="rounded-2xl bg-[#0d131f] border border-white/10 overflow-hidden">
          <div className="px-5 py-3.5 border-b border-white/10">
            <h3 className="text-sm font-bold text-white">
              Comparativo Técnico: PlayStation 1 (`SLUS-01419`) vs. PS2 / GameCube / Xbox
            </h3>
          </div>
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead className="bg-white/[0.03] text-slate-400 font-mono border-b border-white/10">
                <tr>
                  <th className="px-4 py-2.5">Aspecto</th>
                  <th className="px-4 py-2.5 text-cyan-300">PlayStation 1 (Shaba Games)</th>
                  <th className="px-4 py-2.5 text-amber-300">PS2 / GC / Xbox (Neversoft)</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-white/5">
                {historyData.version_comparison.map((row, i) => (
                  <tr key={i} className="hover:bg-white/[0.02]">
                    <td className="px-4 py-2.5 font-semibold text-white">{row.aspect}</td>
                    <td className="px-4 py-2.5 text-slate-200">{row.ps1}</td>
                    <td className="px-4 py-2.5 text-slate-400">{row.ps2_gc_xbox}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>

        {/* 50 PRE-MADE PARKS + MODDING COOKBOOK */}
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
          {/* Modding Cookbook */}
          <div className="rounded-2xl bg-[#0d131f] border border-emerald-500/25 p-5">
            <h3 className="text-lg font-bold text-white flex items-center gap-2 mb-3">
              <Wrench className="w-5 h-5 text-emerald-400" />
              Blueprint de Modificação Total (Modding Round-Trip)
            </h3>
            <p className="text-xs text-slate-300 leading-relaxed mb-4">
              O pipeline em <code className="text-cyan-300">tools/re/wad_repacker.py</code> valida reempacotamento{" "}
              <strong className="text-emerald-300">100% bit-a-bit idêntico (SHA-256)</strong> ao{" "}
              <code className="text-cyan-300">CD.HED</code> e <code className="text-cyan-300">CD.WAD</code> originais,
              permitindo modificar áudios, vídeos, fases 3D, texturas, stats, manobras, especiais, gaps e coletáveis.
            </p>
            <pre className="p-3.5 rounded-xl bg-black/60 border border-white/10 text-[11px] font-mono text-emerald-300 overflow-x-auto leading-relaxed">{`# Algoritmo exato de hash do CD.HED (SLUS_014.19 @ 0x80054B44)
def thps3_hed_hash(name: str) -> int:
    crc = 0xFFFFFFFF
    for ch in name.encode("latin1"):
        if 0x41 <= ch <= 0x5A: ch += 0x20
        idx = (ch ^ crc) & 0xFF
        for _ in range(8):
            crc = ((crc << 1) | (crc >> 31)) & 0xFFFFFFFF
            if idx & 1: crc ^= 0xEDB88320
            idx >>= 1
    return crc`}</pre>
            <ul className="mt-4 space-y-1.5 text-xs text-slate-300 font-mono">
              <li>• Stats/Decks/Desbloqueios: <span className="text-cyan-300">SLUS_014.19 @ 0x0A829C</span></li>
              <li>• Metas de Fase / Gap Ranges: <span className="text-cyan-300">SLUS_014.19 @ 0x0A9C04</span></li>
              <li>• Pontos/Nomes dos 237 Gaps: <span className="text-cyan-300">SLUS_014.19 @ 0x0AD90C</span></li>
              <li>• Manobras &amp; Especiais: <span className="text-cyan-300">CD.WAD/tricks.bin (opcode 0x0A/0x0B)</span></li>
              <li>• Distribuição legal: patch diferencial <span className="text-amber-300">.xdelta / .ppf / JSON</span></li>
            </ul>
          </div>

          {/* 50 Pre-Made Create-A-Park Maps */}
          <div className="rounded-2xl bg-[#0d131f] border border-white/10 p-5">
            <h3 className="text-lg font-bold text-white flex items-center gap-2 mb-2">
              <Sparkles className="w-5 h-5 text-amber-400" />
              50 Pistas Pré-Prontas do Create-A-Park (`CDParks.txt`)
            </h3>
            <p className="text-xs text-slate-400 mb-3">
              Todas as 50 pistas binárias (`magic 0x00004E25`, índices `1256..1305` em `CD.WAD`) catalogadas com seus nomes originais:
            </p>
            <div className="grid grid-cols-2 sm:grid-cols-3 gap-1.5 max-h-[290px] overflow-y-auto pr-1 text-[11px] font-mono">
              {parksData.parks.map((p) => (
                <div
                  key={p.park_id}
                  className="px-2 py-1 rounded bg-white/[0.03] border border-white/5 text-slate-300 truncate"
                  title={`${p.name} (${p.wad_offset_hex})`}
                >
                  <span className="text-slate-500 mr-1">#{String(p.park_id).padStart(2, "0")}</span>
                  {p.name}
                </div>
              ))}
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}
