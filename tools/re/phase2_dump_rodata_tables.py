#!/usr/bin/env python3
"""Inspect structured .rodata/.data tables in SLUS_014.19: Skaters, Levels, Cheats, Gaps."""
import json
from pathlib import Path

strs = json.loads(Path("work/exe_strings.json").read_text(encoding="utf-8"))
print("=== 0x800D3E00 .. 0x800D5700 (SKATERS & LEVELS) ===")
for s in strs:
    a = int(s["ram_hex"], 16)
    if 0x800D3E00 <= a <= 0x800D5700:
        print(f"  {s['ram_hex']} ({s['file_off_hex']}): {s['text']}")

print("\n=== ALL BRACKETED GAP STRINGS [...] IN SLUS_014.19 ===")
gaps = [s for s in strs if s["text"].startswith("[") and s["text"].endswith("]") and len(s["text"]) >= 4]
print(f"Total bracketed strings: {len(gaps)}")
for g in gaps[:60]:
    print(f"  {g['ram_hex']} ({g['file_off_hex']}): {g['text']}")
