#!/usr/bin/env python3
"""Generate docs/MEMORY_MAP.md, docs/OFFSETS_MASTER.md, and docs/GAME_HISTORY.md directly from verified JSON catalogs."""
import json
from pathlib import Path

mem = json.loads(Path("data/memory_map.json").read_text(encoding="utf-8"))
offs = json.loads(Path("data/offsets_master.json").read_text(encoding="utf-8"))
hist = json.loads(Path("data/game_history.json").read_text(encoding="utf-8"))

# 1. MEMORY_MAP.md
lines = [
    "# Mapa Completo de Memória PS1 (`0x80000000–0x801FFFFF`) — THPS3 (`SLUS-01419`)",
    "",
    f"Total de regiões e símbolos verificados: **{mem['total_entries']}** (`$gp = 0x800D2CD0`, `t_addr = 0x80010000`, `PC0 = 0x800A480C`).",
    "Exportações prontas para debuggers: [`data/SLUS_014.19.sym`](../data/SLUS_014.19.sym) (PCSX-Redux / NO$PSX) e [`data/SLUS_014.19.cht`](../data/SLUS_014.19.cht) (DuckStation).",
    "",
    "| Endereço RAM | Fim | Tamanho | Região | Tipo | Nome / Descrição | Status |",
    "| --- | --- | ---: | --- | --- | --- | --- |",
]
for e in mem["entries"]:
    lines.append(
        f"| `{e['ram_address_hex']}` | `{e['end_address_hex']}` | {e['size_bytes']:,} B | {e['region']} | `{e['data_type']}` | **{e['name']}** — {e['notes']} | `{e['verification_status']}` |"
    )
Path("docs/MEMORY_MAP.md").write_text("\n".join(lines) + "\n", encoding="utf-8")

# 2. OFFSETS_MASTER.md
olines = [
    "# Mapa Mestre de Offsets — THPS3 PS1 (`SLUS-01419`)",
    "",
    f"Índice unificado com **{offs['total_offsets']} offsets binários verificados** abrangendo disco ISO9660/XA, `CD.WAD`, `SLUS_014.19`, fases 3D, skatistas, áudios XA, vídeos STR e todos os 237 Gaps.",
    "Versão completa em máquina: [`data/offsets_master.json`](../data/offsets_master.json).",
    "",
    "| Categoria | Arquivo Fonte | LBA | Offset Arquivo | RAM PS1 | Tamanho | Nome | Exemplo Decodificado |",
    "| --- | --- | ---: | --- | --- | ---: | --- | --- |",
]
for o in offs["offsets"]:
    ram_s = f"`{o['ram_address_hex']}`" if o.get("ram_address_hex") else "—"
    olines.append(
        f"| `{o['category']}` | `{o['source_file']}` | {o['lba']} | `{o['file_offset_hex']}` | {ram_s} | {o['size_bytes']:,} | {o['name']} | {o['decoded_example']} |"
    )
Path("docs/OFFSETS_MASTER.md").write_text("\n".join(olines) + "\n", encoding="utf-8")

# 3. GAME_HISTORY.md
hlines = [
    f"# História Completa — {hist['title']} (`{hist['disc_id']}`)",
    "",
    f"> {hist['tagline']}",
    "",
    f"- **Lançamento (NTSC-U):** {hist['release_date_na']}",
    f"- **Publicadora:** {hist['publisher']}",
    f"- **Desenvolvedora (PS1):** {hist['developer_ps1']} *(engine base original: {hist['original_engine_creator']})*",
    f"- **Plataforma:** {hist['platform']}",
    "",
]
for ch in hist["chapters"]:
    hlines += [
        f"## {ch['year']} — {ch['title']}",
        "",
        ch["summary"],
        "",
        f"> **Evidência Técnica (`SLUS-01419`):** {ch['technical_note']}",
        "",
    ]
hlines += [
    "## Comparativo Técnico: PS1 (`SLUS-01419`) vs. PS2 / GameCube / Xbox",
    "",
    "| Aspecto | PlayStation 1 (Shaba Games) | PS2 / GC / Xbox (Neversoft) |",
    "| --- | --- | --- |",
]
for row in hist["version_comparison"]:
    hlines.append(f"| **{row['aspect']}** | {row['ps1']} | {row['ps2_gc_xbox']} |")
Path("docs/GAME_HISTORY.md").write_text("\n".join(hlines) + "\n", encoding="utf-8")
print("Generated docs/MEMORY_MAP.md, docs/OFFSETS_MASTER.md, docs/GAME_HISTORY.md cleanly!")
