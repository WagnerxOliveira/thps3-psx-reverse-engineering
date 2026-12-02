"use client";

import React, { useMemo, useState } from "react";
import { Cpu, Copy, Check, Download, Search, Database } from "lucide-react";
import memData from "@/data/memory_map.json";
import offData from "@/data/offsets_master.json";

interface MemEntry {
  id: string;
  region: string;
  ram_address_hex: string;
  end_address_hex: string;
  size_bytes: number;
  data_type: string;
  name: string;
  source_file: string;
  file_offset_hex: string | null;
  verification_status: string;
  notes: string;
}

interface OffsetEntry {
  id: string;
  domain: string;
  category: string;
  name: string;
  source_file: string;
  lba: number;
  raw_disc_offset_hex: string;
  file_offset_hex: string;
  ram_address_hex: string | null;
  size_bytes: number;
  data_type: string;
  raw_sample_hex: string;
  decoded_example: string;
  verification_status: string;
  notes: string;
}

const memEntries = memData.entries as MemEntry[];
const offsetEntries = offData.offsets as OffsetEntry[];

export default function MemoryOffsetsExplorer() {
  const [tab, setTab] = useState<"memory" | "offsets">("memory");
  const [catFilter, setCatFilter] = useState<string>("all");
  const [query, setQuery] = useState<string>("");
  const [copiedKey, setCopiedKey] = useState<string | null>(null);

  const copyText = (val: string, key: string) => {
    navigator.clipboard?.writeText(val);
    setCopiedKey(key);
    setTimeout(() => setCopiedKey(null), 1500);
  };

  const filteredMem = useMemo(() => {
    const q = query.trim().toLowerCase();
    return memEntries.filter(
      (m) =>
        !q ||
        m.name.toLowerCase().includes(q) ||
        m.ram_address_hex.toLowerCase().includes(q) ||
        m.region.toLowerCase().includes(q) ||
        m.notes.toLowerCase().includes(q)
    );
  }, [query]);

  const filteredOff = useMemo(() => {
    const q = query.trim().toLowerCase();
    return offsetEntries.filter((o) => {
      if (catFilter !== "all" && o.category !== catFilter) return false;
      if (
        q &&
        !(
          o.name.toLowerCase().includes(q) ||
          o.source_file.toLowerCase().includes(q) ||
          o.file_offset_hex.toLowerCase().includes(q) ||
          (o.ram_address_hex || "").toLowerCase().includes(q) ||
          o.decoded_example.toLowerCase().includes(q)
        )
      ) {
        return false;
      }
      return true;
    });
  }, [catFilter, query]);

  return (
    <section id="memory" className="py-12 border-t border-white/10">
      <div className="max-w-7xl mx-auto px-4 sm:px-6">
        <div className="flex flex-wrap items-end justify-between gap-4 mb-6">
          <div>
            <span className="text-xs font-mono uppercase tracking-widest text-cyan-400">
              MIPS R3000A • 2 MiB RAM (0x80000000–0x801FFFFF) • $gp = 0x800D2CD0
            </span>
            <h2 className="text-2xl sm:text-3xl font-bold text-white mt-1">
              Mapa de Memória PS1 &amp; Tabela Mestre de Offsets ({offData.total_offsets})
            </h2>
            <p className="text-sm text-slate-400 mt-1">
              Todos os endereços de RAM, funções desassembladas, tabelas estáticas e offsets binários com prova hexadecimal direta de `SLUS_014.19`, `CD.HED`, `CD.WAD` e ISO9660/XA.
            </p>
          </div>

          <div className="flex flex-wrap gap-2">
            <a
              href="/downloads/SLUS_014.19.sym"
              download
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-cyan-500/15 hover:bg-cyan-500/25 border border-cyan-400/40 text-xs font-mono text-cyan-200 transition"
            >
              <Download className="w-3.5 h-3.5" />
              SLUS_014.19.sym (PCSX-Redux)
            </a>
            <a
              href="/downloads/SLUS_014.19.cht"
              download
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-amber-500/15 hover:bg-amber-500/25 border border-amber-400/40 text-xs font-mono text-amber-200 transition"
            >
              <Download className="w-3.5 h-3.5" />
              SLUS_014.19.cht (DuckStation)
            </a>
          </div>
        </div>

        {/* VISUAL 2 MiB PS1 RAM LAYOUT BAR */}
        <div className="rounded-2xl bg-[#0d131f] border border-white/10 p-4 mb-6">
          <div className="text-[11px] font-mono text-slate-400 mb-2">
            ARQUITETURA DE MEMÓRIA PRINCIPAL PS1 (2.097.152 BYTES)
          </div>
          <div className="grid grid-cols-12 h-8 rounded-lg overflow-hidden border border-white/10 text-[10px] font-mono font-bold">
            <div className="col-span-1 bg-slate-700 flex items-center justify-center text-white" title="0x80000000–0x8000FFFF BIOS Kernel (64 KB)">
              BIOS
            </div>
            <div className="col-span-4 bg-cyan-600/80 flex items-center justify-center text-slate-950" title="0x80010000–0x800D882F SLUS_014.19 .text + .rodata + .data (822 KB)">
              SLUS_014.19 (.text/.data)
            </div>
            <div className="col-span-1 bg-amber-500/80 flex items-center justify-center text-slate-950" title="0x800D8830–0x800E2823 .bss (40 KB)">
              .BSS
            </div>
            <div className="col-span-5 bg-emerald-600/70 flex items-center justify-center text-white" title="0x800E2824–0x801F7FFF Dynamic Heap (Levels, Overlays, Tricks, 1.11 MB)">
              HEAP DINÂMICO (FASES / OVERLAYS / TRICKS)
            </div>
            <div className="col-span-1 bg-rose-600/80 flex items-center justify-center text-white" title="0x801FFF00 Stack">
              STACK
            </div>
          </div>
          <div className="flex justify-between text-[10px] font-mono text-slate-500 mt-1.5">
            <span>0x80000000</span>
            <span>0x80010000</span>
            <span>$gp 0x800D2CD0</span>
            <span>0x800E2824</span>
            <span>0x801FFFFF</span>
          </div>
        </div>

        {/* TAB SWITCHER + SEARCH */}
        <div className="flex flex-wrap items-center gap-2 mb-4">
          <button
            type="button"
            onClick={() => setTab("memory")}
            className={`inline-flex items-center gap-1.5 px-4 py-2 rounded-lg text-xs font-mono border cursor-pointer ${
              tab === "memory"
                ? "bg-cyan-500/20 border-cyan-400 text-cyan-200"
                : "bg-white/5 border-white/10 text-slate-300"
            }`}
          >
            <Cpu className="w-3.5 h-3.5" />
            Mapa de Memória RAM ({memEntries.length})
          </button>
          <button
            type="button"
            onClick={() => setTab("offsets")}
            className={`inline-flex items-center gap-1.5 px-4 py-2 rounded-lg text-xs font-mono border cursor-pointer ${
              tab === "offsets"
                ? "bg-cyan-500/20 border-cyan-400 text-cyan-200"
                : "bg-white/5 border-white/10 text-slate-300"
            }`}
          >
            <Database className="w-3.5 h-3.5" />
            Offsets Mestres ({offsetEntries.length})
          </button>

          {tab === "offsets" && (
            <select
              value={catFilter}
              onChange={(e) => setCatFilter(e.target.value)}
              className="px-3 py-2 rounded-lg bg-[#0d131f] border border-white/15 text-xs font-mono text-white"
            >
              <option value="all">Todas Categorias</option>
              <option value="engine">Engine / Disco</option>
              <option value="level">Fases 3D</option>
              <option value="skater">Skatistas</option>
              <option value="audio">Áudio XA</option>
              <option value="video">Vídeos STR</option>
              <option value="gap">Gaps</option>
            </select>
          )}

          <div className="relative flex-1 min-w-[200px]">
            <Search className="w-3.5 h-3.5 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="Pesquisar endereço hex (0x800...), arquivo, símbolo ou função..."
              className="w-full pl-9 pr-3 py-2 rounded-lg bg-[#0d131f] border border-white/15 text-xs font-mono text-white"
            />
          </div>
        </div>

        {/* TABLE */}
        <div className="rounded-2xl bg-[#0d131f] border border-white/10 overflow-hidden">
          <div className="max-h-[480px] overflow-auto">
            {tab === "memory" ? (
              <table className="w-full text-left text-xs font-mono">
                <thead className="sticky top-0 bg-[#101828] text-slate-400 border-b border-white/10">
                  <tr>
                    <th className="px-4 py-2.5">RAM PS1</th>
                    <th className="px-3 py-2.5">Região</th>
                    <th className="px-3 py-2.5">Símbolo &amp; Evidência</th>
                    <th className="px-3 py-2.5">Tipo</th>
                    <th className="px-3 py-2.5">Offset EXE</th>
                    <th className="px-3 py-2.5">Status</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-white/5">
                  {filteredMem.map((m) => (
                    <tr key={m.id} className="hover:bg-white/[0.03]">
                      <td className="px-4 py-2.5 whitespace-nowrap">
                        <button
                          type="button"
                          onClick={() => copyText(m.ram_address_hex, m.id)}
                          className="inline-flex items-center gap-1.5 text-cyan-300 hover:text-cyan-200 cursor-pointer"
                          title="Copiar endereço"
                        >
                          {m.ram_address_hex}
                          {copiedKey === m.id ? (
                            <Check className="w-3 h-3 text-emerald-400" />
                          ) : (
                            <Copy className="w-3 h-3 opacity-50" />
                          )}
                        </button>
                      </td>
                      <td className="px-3 py-2.5 text-slate-400 whitespace-nowrap">{m.region}</td>
                      <td className="px-3 py-2.5 font-sans">
                        <div className="text-white font-semibold">{m.name}</div>
                        <div className="text-[11px] text-slate-400 mt-0.5">{m.notes}</div>
                      </td>
                      <td className="px-3 py-2.5 text-amber-300 whitespace-nowrap">{m.data_type}</td>
                      <td className="px-3 py-2.5 text-slate-400">{m.file_offset_hex || "—"}</td>
                      <td className="px-3 py-2.5">
                        <span
                          className={`px-2 py-0.5 rounded text-[10px] ${
                            m.verification_status === "static_pending_runtime"
                              ? "bg-amber-500/15 text-amber-300 border border-amber-500/30"
                              : "bg-emerald-500/15 text-emerald-300 border border-emerald-500/30"
                          }`}
                        >
                          {m.verification_status}
                        </span>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            ) : (
              <table className="w-full text-left text-xs font-mono">
                <thead className="sticky top-0 bg-[#101828] text-slate-400 border-b border-white/10">
                  <tr>
                    <th className="px-4 py-2.5">Cat.</th>
                    <th className="px-3 py-2.5">Fonte</th>
                    <th className="px-3 py-2.5">LBA</th>
                    <th className="px-3 py-2.5">Offset</th>
                    <th className="px-3 py-2.5">RAM</th>
                    <th className="px-3 py-2.5">Descrição &amp; Decodificado</th>
                    <th className="px-3 py-2.5">Hex Sample</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-white/5">
                  {filteredOff.slice(0, 200).map((o) => (
                    <tr key={o.id} className="hover:bg-white/[0.03]">
                      <td className="px-4 py-2 text-amber-300">{o.category}</td>
                      <td className="px-3 py-2 text-slate-300">{o.source_file}</td>
                      <td className="px-3 py-2 text-slate-400">{o.lba}</td>
                      <td className="px-3 py-2 text-cyan-300">{o.file_offset_hex}</td>
                      <td className="px-3 py-2 text-emerald-300">{o.ram_address_hex || "—"}</td>
                      <td className="px-3 py-2 font-sans">
                        <div className="text-white font-medium">{o.name}</div>
                        <div className="text-[11px] text-slate-400">{o.decoded_example}</div>
                      </td>
                      <td className="px-3 py-2 text-slate-500 max-w-[140px] truncate">{o.raw_sample_hex}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            )}
          </div>
        </div>
      </div>
    </section>
  );
}
