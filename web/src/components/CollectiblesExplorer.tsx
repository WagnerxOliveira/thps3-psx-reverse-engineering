"use client";

import React, { useMemo, useState } from "react";
import { Compass, Search } from "lucide-react";
import collectiblesData from "@/data/collectibles.json";

interface CollectibleRec {
  collectible_id: number;
  level_id: string;
  level_name: string;
  node_index: number;
  subtype_id: number;
  label: string;
  xyz_ps1: { x: number; y: number; z: number };
  xyz_meters: { x_m: number; y_m: number; z_m: number };
  source_file: string;
  file_offset_hex: string;
  wad_offset_hex: string;
}

const items = collectiblesData.collectibles as CollectibleRec[];

export default function CollectiblesExplorer() {
  const [lvl, setLvl] = useState<string>("all");
  const [q, setQ] = useState<string>("");

  const levels = useMemo(() => {
    const m = new Map<string, string>();
    for (const c of items) m.set(c.level_id, c.level_name);
    return Array.from(m.entries());
  }, []);

  const filtered = useMemo(() => {
    const s = q.trim().toLowerCase();
    return items.filter((c) => {
      if (lvl !== "all" && c.level_id !== lvl) return false;
      if (
        s &&
        !(
          c.label.toLowerCase().includes(s) ||
          c.level_name.toLowerCase().includes(s) ||
          c.source_file.toLowerCase().includes(s) ||
          c.file_offset_hex.toLowerCase().includes(s)
        )
      ) {
        return false;
      }
      return true;
    });
  }, [lvl, q]);

  return (
    <section id="collectibles" className="py-12 border-t border-white/10">
      <div className="max-w-7xl mx-auto px-4 sm:px-6">
        <div className="mb-6">
          <span className="text-xs font-mono uppercase tracking-widest text-amber-400">
            _TRG v2.0 TYPE 5 NODES • COORDENADAS 3D XYZ EXATAS
          </span>
          <h2 className="text-2xl sm:text-3xl font-bold text-white mt-1">
            Todos os Coletáveis do Jogo ({collectiblesData.total_collectibles})
          </h2>
          <p className="text-sm text-slate-400 mt-1">
            Mapeamento espacial exato de todas as letras S-K-A-T-E (6 fases × 5), 6 Secret Tapes, 54 Stat Points, 8 Decks ocultos, itens de objetivo e 5 tokens de Nova York.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2 mb-4">
          <select
            value={lvl}
            onChange={(e) => setLvl(e.target.value)}
            className="px-3 py-1.5 rounded-lg bg-[#0d131f] border border-white/15 text-xs font-mono text-white"
          >
            <option value="all">Todas as Fases ({items.length})</option>
            {levels.map(([id, name]) => (
              <option key={id} value={id}>
                {name}
              </option>
            ))}
          </select>

          <div className="relative flex-1 min-w-[220px]">
            <Search className="w-3.5 h-3.5 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              value={q}
              onChange={(e) => setQ(e.target.value)}
              placeholder="Filtrar por S-K-A-T-E, Secret Tape, Stat Point, Deck ou offset..."
              className="w-full pl-9 pr-3 py-1.5 rounded-lg bg-[#0d131f] border border-white/15 text-xs font-mono text-white"
            />
          </div>
        </div>

        <div className="rounded-2xl bg-[#0d131f] border border-white/10 overflow-hidden">
          <div className="max-h-[420px] overflow-auto">
            <table className="w-full text-left text-xs font-mono">
              <thead className="sticky top-0 bg-[#101828] text-slate-400 border-b border-white/10">
                <tr>
                  <th className="px-4 py-2.5">Fase</th>
                  <th className="px-3 py-2.5">Coletável</th>
                  <th className="px-3 py-2.5">Coordenadas PS1 (X, Y, Z)</th>
                  <th className="px-3 py-2.5">Metros (X, Y, Z)</th>
                  <th className="px-3 py-2.5">Arquivo .TRG</th>
                  <th className="px-3 py-2.5">Offset TRG</th>
                  <th className="px-3 py-2.5">Offset CD.WAD</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-white/5">
                {filtered.map((c) => (
                  <tr key={c.collectible_id} className="hover:bg-white/[0.03]">
                    <td className="px-4 py-2 font-sans font-semibold text-white">{c.level_name}</td>
                    <td className="px-3 py-2">
                      <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded bg-amber-500/10 border border-amber-500/25 text-amber-200 font-sans">
                        <Compass className="w-3 h-3 text-amber-400" />
                        {c.label}
                      </span>
                    </td>
                    <td className="px-3 py-2 text-cyan-300">
                      ({c.xyz_ps1.x}, {c.xyz_ps1.y}, {c.xyz_ps1.z})
                    </td>
                    <td className="px-3 py-2 text-slate-300">
                      ({c.xyz_meters.x_m}m, {c.xyz_meters.y_m}m, {c.xyz_meters.z_m}m)
                    </td>
                    <td className="px-3 py-2 text-slate-400">{c.source_file}</td>
                    <td className="px-3 py-2 text-emerald-300">{c.file_offset_hex}</td>
                    <td className="px-3 py-2 text-slate-500">{c.wad_offset_hex}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          <div className="px-4 py-2 bg-white/[0.02] border-t border-white/10 text-[11px] font-mono text-slate-400">
            Exibindo {filtered.length} de {items.length} coletáveis mapeados via `_TRG`
          </div>
        </div>
      </div>
    </section>
  );
}
