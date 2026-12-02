#!/usr/bin/env python3
"""
Quick forensic search for:
1. Soundtrack song titles/artists across ALL CD.WAD files + SLUS_014.19
2. Structure of .sfx files (e.g. skate2.sfx, foun.sfx)
3. Exact contents of options.pre / mainmenu.pre / tricks.bin header
"""
import json
import re
import struct
from pathlib import Path

wad = Path("work/disc_core/CD.WAD").read_bytes()
exe = Path("work/disc_core/SLUS_014.19").read_bytes()
entries = json.loads(Path("work/wad_index_resolved.json").read_text(encoding="utf-8"))

# 1. Search for song keywords across ALL WAD files
kws = [b"Ramones", b"Motorhead", b"Ace of", b"Blitzkrieg", b"96 Quite", b"CKY", b"AFI", b"Bodyjar", b"Xzibit", b"KRS", b"Zebrahead", b"Red Hot", b"Rollins", b"Adolescents", b"Amoeba", b"Wish", b"Fight Like", b"Not The Same", b"Paparazzi", b"Pulse", b"If You Must", b"House of Pain", b"Next Episode", b"Hush", b"Check", b"Boombox", b"SOUNDTRACK", b"PLAYLIST"]
print("=== SOUNDTRACK KEYWORD SEARCH ACROSS ALL CD.WAD + EXE ===")
for kw in kws:
    hits = []
    if kw.lower() in exe.lower():
        hits.append("SLUS_014.19")
    for e in entries:
        blob = wad[e["offset"] : e["offset"] + e["size"]]
        if kw.lower() in blob.lower():
            hits.append(e.get("filename") or f"unk_{e['index']}")
    if hits:
        print(f"  {kw.decode():16s} -> {hits[:8]}")

# 2. Inspect skate2.sfx and foun.sfx
for name in ["skate2.sfx", "foun.sfx"]:
    e = next(x for x in entries if x.get("filename") == name)
    blob = wad[e["offset"] : e["offset"] + e["size"]]
    print(f"\n=== {name} ({len(blob)} bytes, %16={len(blob)%16}, %20={len(blob)%20}) ===")
    for off in range(0, min(96, len(blob)), 16):
        print(f"  0x{off:04X}: {blob[off:off+16].hex(' ')}")

# 3. Inspect tricks.bin header!
e = next(x for x in entries if x.get("filename") == "tricks.bin")
tb = wad[e["offset"] : e["offset"] + e["size"]]
offs = struct.unpack_from("<7H", tb, 0)
print(f"\n=== tricks.bin ({len(tb)} bytes) 7 int16 offsets ===")
print("  offsets:", [f"0x{x:04X} ({x})" for x in offs])
for i, o in enumerate(offs):
    nxt = offs[i + 1] if i + 1 < len(offs) else len(tb)
    chunk = tb[o : min(o + 48, nxt)]
    asc = "".join(chr(b) if 32 <= b < 127 else "." for b in chunk)
    print(f"  sec[{i}] 0x{o:04X}..0x{nxt:04X} (len={nxt-o:5d}): {chunk[:24].hex(' ')} | {asc[:32]}")
