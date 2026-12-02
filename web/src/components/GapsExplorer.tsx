"use client";

import React, { useMemo, useState } from "react";
import { Search, Trophy } from "lucide-react";
import gapsData from "@/data/gaps.json";

interface GapRec {
  index: number;
  gap_id: number;
  gap_id_hex: string;
  level_id: string;
  level_name: string;
  name: string;
  points: number;
  category: string;
  flags_hex: string;
  trg_node_index: number | null;
  trg_offset_hex: string | null;
  ram_address_hex: string;
  file_offset_hex: string;
}

const gaps = gapsData.gaps as GapRec[];

export default function GapsExplorer() {
  const [levelFilter, setLevelFilter] = useState<string>("all");
  const [catFilter, setCatFilter] = useState<string>("all");
  const [query, setQuery] = useState<string>("");
  const [sortBy, setSortBy] = useState<"id" | "points_desc">("id");

  const levels = useMemo(() => {
    const map = new Map<string, { name: string; count: number }>();
    for (const g of gaps) {
      const cur = map.get(g.level_id) || { name: g.level_name, count: 0 };
      cur.count += 1;
      map.set(g.level_id, cur);
    }
    return Array.from(map.entries());
  }, []);

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    const list = gaps.filter((g) => {
      if (levelFilter !== "all" && g.level_id !== levelFilter) return false;
      if (catFilter !== "all" && g.category !== catFilter) return false;
      if (
        q &&
        !(
          g.name.toLowerCase().includes(q) ||
          g.level_name.toLowerCase().includes(q) ||
          String(g.gap_id).includes(q) ||
          g.ram_address_hex.toLowerCase().includes(q)
        )
      ) {
        return false;
      }
      return true;
    });
    if (sortBy === "points_desc") {
      return [...list].sort((a, b) => b.points - a.points);
    }
    return list;
  }, [levelFilter, catFilter, query, sortBy]);

  return (
    <section id="gaps" className="py-12 border-t border-white/10">
      <div className="max-w-7xl mx-auto px-4 sm:px-6">
        <div className="mb-6">
          <span className="text-xs font-mono uppercase tracking-widest text-emerald-400">
            SLUS_014.19 @ 0x800BD10C..0x800BDD83 • MAPEAMENTO 1:1 VIA LevelDef+0x78
          </span>
          <h2 className="text-2xl sm:text-3xl font-bold text-white mt-1">
            Todos os Gaps do Jogo ({gapsData.total_gaps})
          </h2>
          <p className="text-sm text-slate-400 mt-1">
            Catálogo completo dos 237 Gaps oficiais de carreira com ID, pontuação exata, categoria, flags e endereço exato em RAM/arquivo.
          </p>
        </div>

        {/* Filters */}
        <div className="flex flex-wrap items-center gap-2 mb-4">
          <select
            value={levelFilter}
            onChange={(e) => setLevelFilter(e.target.value)}
            className="px-3 py-1.5 rounded-lg bg-[#0d131f] border border-white/15 text-xs font-mono text-white"
          >
            <option value="all">Todas as Fases ({gaps.length})</option>
            {levels.map(([id, info]) => (
              <option key={id} value={id}>
                {info.name} ({info.count})
              </option>
            ))}
          </select>

          {["all", "Air", "Grind", "Manual", "Lip", "Other"].map((c) => (
            <button
              key={c}
              type="button"
              onClick={() => setCatFilter(c)}
              className={`px-3 py-1.5 rounded-lg text-xs font-mono border cursor-pointer ${
                catFilter === c
                  ? "bg-emerald-500/20 border-emerald-400 text-emerald-200"
                  : "bg-white/5 border-white/10 text-slate-300"
              }`}
            >
              {c === "all" ? "Todas Categorias" : c}
            </button>
          ))}

          <button
            type="button"
            onClick={() => setSortBy((s) => (s === "id" ? "points_desc" : "id"))}
            className="px-3 py-1.5 rounded-lg text-xs font-mono bg-white/5 border border-white/10 text-amber-300 cursor-pointer"
          >
            <Trophy className="w-3.5 h-3.5 inline mr-1" />
            Ordenar: {sortBy === "id" ? "ID" : "Maior Pontuação"}
          </button>

          <div className="relative flex-1 min-w-[200px]">
            <Search className="w-3.5 h-3.5 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="Buscar nome do gap, fase ou RAM..."
              className="w-full pl-9 pr-3 py-1.5 rounded-lg bg-[#0d131f] border border-white/15 text-xs font-mono text-white placeholder:text-slate-500 focus:outline-none focus:border-emerald-400"
            />
          </div>
        </div>

        <div className="rounded-2xl bg-[#0d131f] border border-white/10 overflow-hidden">
          <div className="max-h-[460px] overflow-auto">
            <table className="w-full text-left text-xs font-mono">
              <thead className="sticky top-0 bg-[#101828] text-slate-400 border-b border-white/10 z-10">
                <tr>
                  <th className="px-4 py-2.5">ID</th>
                  <th className="px-3 py-2.5">Fase</th>
                  <th className="px-3 py-2.5">Nome do Gap</th>
                  <th className="px-3 py-2.5">Tipo</th>
                  <th className="px-3 py-2.5 text-right">Pontos</th>
                  <th className="px-3 py-2.5">RAM PS1</th>
                  <th className="px-3 py-2.5">Offset EXE</th>
                  <th className="px-3 py-2.5">Flags</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-white/5">
                {filtered.map((g) => (
                  <tr key={g.index} className="hover:bg-white/[0.03]">
                    <td className="px-4 py-2 text-slate-400">{g.gap_id}</td>
                    <td className="px-3 py-2 text-cyan-300 font-sans">{g.level_name}</td>
                    <td className="px-3 py-2 text-white font-sans font-medium">{g.name}</td>
                    <td className="px-3 py-2">
                      <span className="px-2 py-0.5 rounded bg-white/5 border border-white/10 text-[10px] text-slate-200">
                        {g.category}
                      </span>
                    </td>
                    <td className="px-3 py-2 text-right text-amber-300 font-semibold">{g.points.toLocaleString()}</td>
                    <td className="px-3 py-2 text-emerald-300">{g.ram_address_hex}</td>
                    <td className="px-3 py-2 text-slate-400">{g.file_offset_hex}</td>
                    <td className="px-3 py-2 text-slate-500">{g.flags_hex}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          <div className="px-4 py-2 bg-white/[0.02] border-t border-white/10 text-[11px] font-mono text-slate-400">
            Exibindo {filtered.length} de {gaps.length} Gaps verificados
          </div>
        </div>
      </div>
    </section>
  );
}
