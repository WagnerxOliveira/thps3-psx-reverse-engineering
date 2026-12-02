"use client";

import React, { useMemo, useState } from "react";
import { Flame, Search, Sparkles, User as UserIcon } from "lucide-react";
import skatersData from "@/data/skaters.json";
import tricksData from "@/data/tricks.json";

interface TrickSlot {
  slot_offset_hex?: string | null;
  bytecode_offset_hex: string;
  flags_hex: string;
  combo: string;
  name: string;
  category: string;
  is_special: boolean;
  base_score: number;
  assigned_skaters?: string[];
  wad_offset_hex?: string;
}

interface SkaterRec {
  skater_id: number;
  slug: string;
  name: string;
  short_name: string;
  is_secret: boolean;
  is_custom_slot: boolean;
  style: string;
  stance: string;
  stats: Record<string, number>;
  stats_total: number;
  model_psx: string | null;
  model_alt_psx: string | null;
  decks: { slot: number; name: string; texture_bmp: string }[];
  bio: string;
  special_tricks: TrickSlot[];
  regular_tricks: TrickSlot[];
  ram_address_hex: string;
  file_offset_hex: string;
  stats_offset_hex: string;
  tricks_bin_offset_hex: string;
  raw_stats_hex: string;
}

const skaters = skatersData.skaters as SkaterRec[];
const allTricks = tricksData.tricks as TrickSlot[];

const STAT_KEYS: { key: string; label: string }[] = [
  { key: "air", label: "Air" },
  { key: "hangtime", label: "Hang" },
  { key: "ollie", label: "Ollie" },
  { key: "speed", label: "Speed" },
  { key: "spin", label: "Spin" },
  { key: "landing", label: "Land" },
  { key: "switch", label: "Switch" },
  { key: "rail_balance", label: "Rail" },
  { key: "lip_balance", label: "Lip" },
  { key: "manual", label: "Manual" },
];

function ComboBadges({ combo }: { combo: string }) {
  const parts = combo.split("+").map((p) => p.trim());
  return (
    <span className="inline-flex flex-wrap items-center gap-1">
      {parts.map((p, idx) => {
        const color =
          p === "△"
            ? "border-emerald-400/60 text-emerald-300 bg-emerald-500/10"
            : p === "○"
            ? "border-rose-400/60 text-rose-300 bg-rose-500/10"
            : p === "□"
            ? "border-fuchsia-400/60 text-fuchsia-300 bg-fuchsia-500/10"
            : p === "×"
            ? "border-sky-400/60 text-sky-300 bg-sky-500/10"
            : "border-white/20 text-slate-200 bg-white/5";
        return (
          <span
            key={idx}
            className={`px-1.5 py-0.5 rounded border text-[11px] font-mono leading-none ${color}`}
          >
            {p}
          </span>
        );
      })}
    </span>
  );
}

function StatsRadar({ stats }: { stats: Record<string, number> }) {
  const cx = 110;
  const cy = 110;
  const r = 74;
  const n = STAT_KEYS.length;

  const polyPoints = STAT_KEYS.map((s, i) => {
    const val = Math.min(10, Math.max(0, stats[s.key] || 0)) / 10;
    const ang = (Math.PI * 2 * i) / n - Math.PI / 2;
    return `${(cx + Math.cos(ang) * r * val).toFixed(1)},${(cy + Math.sin(ang) * r * val).toFixed(1)}`;
  }).join(" ");

  return (
    <svg viewBox="0 0 220 220" className="w-full max-w-[220px] mx-auto">
      {[0.25, 0.5, 0.75, 1].map((lv) => {
        const ring = STAT_KEYS.map((_, i) => {
          const ang = (Math.PI * 2 * i) / n - Math.PI / 2;
          return `${(cx + Math.cos(ang) * r * lv).toFixed(1)},${(cy + Math.sin(ang) * r * lv).toFixed(1)}`;
        }).join(" ");
        return <polygon key={lv} points={ring} fill="none" stroke="rgba(148,163,184,0.18)" strokeWidth="1" />;
      })}
      {STAT_KEYS.map((s, i) => {
        const ang = (Math.PI * 2 * i) / n - Math.PI / 2;
        const x2 = cx + Math.cos(ang) * r;
        const y2 = cy + Math.sin(ang) * r;
        const lx = cx + Math.cos(ang) * (r + 18);
        const ly = cy + Math.sin(ang) * (r + 18);
        return (
          <g key={s.key}>
            <line x1={cx} y1={cy} x2={x2} y2={y2} stroke="rgba(148,163,184,0.15)" strokeWidth="1" />
            <text
              x={lx}
              y={ly}
              textAnchor="middle"
              dominantBaseline="middle"
              className="fill-slate-400 text-[9px] font-mono"
            >
              {s.label}
            </text>
          </g>
        );
      })}
      <polygon
        points={polyPoints}
        fill="rgba(0, 229, 255, 0.25)"
        stroke="#00E5FF"
        strokeWidth="2"
      />
    </svg>
  );
}

export default function SkatersTricksExplorer() {
  const [selected, setSelected] = useState<SkaterRec>(skaters[0]);
  const [trickFilter, setTrickFilter] = useState<string>("special");
  const [trickQuery, setTrickQuery] = useState<string>("");

  const filteredMasterTricks = useMemo(() => {
    const q = trickQuery.trim().toLowerCase();
    return allTricks.filter((t) => {
      if (trickFilter === "special" && !t.is_special) return false;
      if (trickFilter !== "all" && trickFilter !== "special" && t.category !== trickFilter) return false;
      if (
        q &&
        !(
          t.name.toLowerCase().includes(q) ||
          t.combo.toLowerCase().includes(q) ||
          (t.assigned_skaters || []).join(" ").toLowerCase().includes(q) ||
          t.bytecode_offset_hex.toLowerCase().includes(q)
        )
      ) {
        return false;
      }
      return true;
    });
  }, [trickFilter, trickQuery]);

  return (
    <section id="skaters" className="py-12 border-t border-white/10">
      <div className="max-w-7xl mx-auto px-4 sm:px-6">
        <div className="mb-6">
          <span className="text-xs font-mono uppercase tracking-widest text-fuchsia-400">
            SLUS_014.19 @ 0x800B7A9C (340B/SKATER) + CD.WAD/tricks.bin (VM BYTECODE)
          </span>
          <h2 className="text-2xl sm:text-3xl font-bold text-white mt-1">
            Personagens ({skatersData.total_skaters}), Manobras ({tricksData.total_tricks}) &amp; Especiais ({allTricks.filter((t) => t.is_special).length})
          </h2>
          <p className="text-sm text-slate-400 mt-1">
            Todos os 13 profissionais, 3 slots Create-A-Skater e os 2 secretos exclusivos de PS1 (Officer Dick &amp; Wolverine), com atributos iniciais, decks, especiais e combos decodificados diretamente do bytecode.
          </p>
        </div>

        {/* SKATER PILL BAR */}
        <div className="flex flex-wrap gap-2 mb-6">
          {skaters.map((sk) => {
            const active = sk.skater_id === selected.skater_id;
            return (
              <button
                key={sk.skater_id}
                type="button"
                onClick={() => setSelected(sk)}
                className={`px-3 py-1.5 rounded-lg text-xs font-medium border transition cursor-pointer ${
                  active
                    ? "bg-fuchsia-500/20 border-fuchsia-400 text-white"
                    : sk.is_secret
                    ? "bg-amber-500/10 border-amber-500/30 text-amber-200 hover:bg-amber-500/20"
                    : "bg-white/5 border-white/10 text-slate-300 hover:bg-white/10"
                }`}
              >
                {sk.is_secret && <Sparkles className="w-3 h-3 inline mr-1 text-amber-400" />}
                {sk.name}
              </button>
            );
          })}
        </div>

        {/* SELECTED SKATER PROFILE CARD */}
        <div className="grid grid-cols-1 lg:grid-cols-3 gap-6 mb-10">
          {/* Left: Bio, Stats Radar, Binary Offsets */}
          <div className="rounded-2xl bg-[#0d131f] border border-white/10 p-5">
            <div className="flex items-center justify-between mb-2">
              <h3 className="text-xl font-bold text-white flex items-center gap-2">
                <UserIcon className="w-5 h-5 text-fuchsia-400" />
                {selected.name}
              </h3>
              <span className="px-2 py-0.5 rounded bg-cyan-500/15 border border-cyan-400/30 text-[11px] font-mono text-cyan-300">
                {selected.style} • {selected.stance}
              </span>
            </div>
            {selected.bio && <p className="text-xs text-slate-400 leading-relaxed mb-4">{selected.bio}</p>}

            <StatsRadar stats={selected.stats} />

            {/* Stat Bars */}
            <div className="grid grid-cols-2 gap-x-4 gap-y-1.5 mt-3 text-[11px] font-mono">
              {STAT_KEYS.map((s) => (
                <div key={s.key} className="flex items-center justify-between">
                  <span className="text-slate-400">{s.label}</span>
                  <span className="text-cyan-300 font-semibold">{selected.stats[s.key]}/10</span>
                </div>
              ))}
            </div>

            <div className="mt-4 pt-3 border-t border-white/10 text-[10px] font-mono text-slate-400 space-y-1">
              <div>RAM: <span className="text-emerald-300">{selected.ram_address_hex}</span> • EXE: {selected.file_offset_hex}</div>
              <div>Stats Offset: <span className="text-amber-300">{selected.stats_offset_hex}</span> ({selected.raw_stats_hex})</div>
              <div>Model: <span className="text-cyan-300">{selected.model_psx || "Custom"}</span> • tricks.bin: {selected.tricks_bin_offset_hex}</div>
            </div>
          </div>

          {/* Right 2 cols: Specials + Default Trick Loadout + Decks */}
          <div className="lg:col-span-2 space-y-5">
            {/* Specials */}
            <div className="rounded-2xl bg-[#0d131f] border border-amber-500/30 p-5">
              <h4 className="text-sm font-bold text-amber-300 flex items-center gap-2 mb-3">
                <Flame className="w-4 h-4" />
                Especiais de {selected.name} ({selected.special_tricks.length})
              </h4>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                {selected.special_tricks.map((sp, i) => (
                  <div
                    key={i}
                    className="p-3 rounded-xl bg-amber-500/5 border border-amber-500/20 flex items-center justify-between gap-2"
                  >
                    <div>
                      <div className="text-xs font-bold text-white">{sp.name}</div>
                      <div className="mt-1">
                        <ComboBadges combo={sp.combo} />
                      </div>
                    </div>
                    <div className="text-right font-mono shrink-0">
                      <div className="text-xs font-bold text-amber-300">
                        {sp.base_score > 0 ? `${sp.base_score} pts` : "Special"}
                      </div>
                      <div className="text-[10px] text-slate-500">{sp.bytecode_offset_hex}</div>
                    </div>
                  </div>
                ))}
              </div>
            </div>

            {/* Regular Tricks of Selected Skater */}
            <div className="rounded-2xl bg-[#0d131f] border border-white/10 p-5">
              <h4 className="text-sm font-bold text-white mb-3">
                Manobras Padrão de {selected.name} ({selected.regular_tricks.length})
              </h4>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 max-h-[260px] overflow-y-auto pr-1">
                {selected.regular_tricks.map((tr, i) => (
                  <div
                    key={i}
                    className="px-3 py-2 rounded-lg bg-white/[0.03] border border-white/5 flex items-center justify-between gap-2"
                  >
                    <div className="min-w-0">
                      <div className="text-xs font-medium text-slate-100 truncate">{tr.name}</div>
                      <div className="mt-1">
                        <ComboBadges combo={tr.combo} />
                      </div>
                    </div>
                    <div className="text-right font-mono shrink-0">
                      <div className="text-[11px] text-cyan-300">{tr.base_score > 0 ? `${tr.base_score}` : tr.category}</div>
                      <div className="text-[9px] text-slate-500">{tr.bytecode_offset_hex}</div>
                    </div>
                  </div>
                ))}
              </div>
            </div>

            {/* Decks */}
            {selected.decks.length > 0 && (
              <div className="rounded-2xl bg-[#0d131f] border border-white/10 p-4">
                <h4 className="text-xs font-mono uppercase text-slate-400 mb-2">
                  Decks / Pranchas ({selected.decks.length})
                </h4>
                <div className="flex flex-wrap gap-2">
                  {selected.decks.map((d) => (
                    <span
                      key={d.slot}
                      className="px-2.5 py-1 rounded-lg bg-white/5 border border-white/10 text-[11px] text-slate-200"
                    >
                      #{d.slot} {d.name}{" "}
                      <span className="font-mono text-slate-500">({d.texture_bmp})</span>
                    </span>
                  ))}
                </div>
              </div>
            )}
          </div>
        </div>

        {/* GLOBAL TRICKS & SPECIALS DATABASE (CD.WAD/tricks.bin) */}
        <div className="rounded-2xl bg-[#0d131f] border border-white/10 overflow-hidden">
          <div className="p-4 border-b border-white/10 flex flex-wrap items-center gap-2">
            <h3 className="text-sm font-bold text-white mr-2">Banco Mestre `tricks.bin`</h3>
            {[
              { id: "special", label: "Especiais (89)" },
              { id: "all", label: `Todas (${allTricks.length})` },
              { id: "flip", label: "Flips" },
              { id: "grab", label: "Grabs" },
              { id: "grind", label: "Grinds" },
              { id: "lip", label: "Lips" },
              { id: "manual", label: "Manuals" },
              { id: "revert", label: "Revert" },
            ].map((f) => (
              <button
                key={f.id}
                type="button"
                onClick={() => setTrickFilter(f.id)}
                className={`px-2.5 py-1 rounded-md text-xs font-mono border cursor-pointer ${
                  trickFilter === f.id
                    ? "bg-fuchsia-500/20 border-fuchsia-400 text-fuchsia-200"
                    : "bg-white/5 border-white/10 text-slate-300"
                }`}
              >
                {f.label}
              </button>
            ))}
            <div className="relative flex-1 min-w-[180px]">
              <Search className="w-3.5 h-3.5 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
              <input
                type="text"
                value={trickQuery}
                onChange={(e) => setTrickQuery(e.target.value)}
                placeholder="Buscar manobra, skatista ou offset..."
                className="w-full pl-8 pr-3 py-1 rounded-lg bg-black/40 border border-white/15 text-xs font-mono text-white"
              />
            </div>
          </div>
          <div className="max-h-[380px] overflow-auto">
            <table className="w-full text-left text-xs font-mono">
              <thead className="sticky top-0 bg-[#101828] text-slate-400 border-b border-white/10">
                <tr>
                  <th className="px-4 py-2">Manobra</th>
                  <th className="px-3 py-2">Categoria</th>
                  <th className="px-3 py-2">Combo PS1</th>
                  <th className="px-3 py-2 text-right">Pontos</th>
                  <th className="px-3 py-2">Skatistas</th>
                  <th className="px-3 py-2">tricks.bin</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-white/5">
                {filteredMasterTricks.map((t, idx) => (
                  <tr key={idx} className="hover:bg-white/[0.03]">
                    <td className="px-4 py-2 font-sans font-semibold text-white">
                      {t.is_special && <span className="text-amber-400 mr-1">★</span>}
                      {t.name}
                    </td>
                    <td className="px-3 py-2 text-slate-300">{t.category}</td>
                    <td className="px-3 py-2">
                      <ComboBadges combo={t.combo} />
                    </td>
                    <td className="px-3 py-2 text-right text-amber-300">
                      {t.base_score > 0 ? t.base_score.toLocaleString() : "—"}
                    </td>
                    <td className="px-3 py-2 font-sans text-slate-400 max-w-[260px] truncate">
                      {(t.assigned_skaters || []).join(", ")}
                    </td>
                    <td className="px-3 py-2 text-cyan-300">{t.bytecode_offset_hex}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      </div>
    </section>
  );
}
