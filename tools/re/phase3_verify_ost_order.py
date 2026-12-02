#!/usr/bin/env python3
"""Verify exact song-index -> (group, channel) mapping in SLUS_014.19 / options.bin / options.pre!"""
import re
import struct
from pathlib import Path
from capstone import Cs, CS_ARCH_MIPS, CS_MODE_MIPS32, CS_MODE_LITTLE_ENDIAN

exe = Path("work/disc_core/SLUS_014.19").read_bytes()
opt = Path("work/wad_files/options.bin").read_bytes()

# Find xrefs to 0x8003965c (XA_PlayTrack) in SLUS_014.19!
RAM_BASE = 0x80010000
HDR = 0x800
target_jal = 0x0C000000 | ((0x8003965C & 0x0FFFFFFC) >> 2)
code = exe[HDR:]
print("=== CALLERS OF XA_PlayTrack (0x8003965C) ===")
md = Cs(CS_ARCH_MIPS, CS_MODE_MIPS32 | CS_MODE_LITTLE_ENDIAN)
for off in range(0, len(code), 4):
    if struct.unpack_from("<I", code, off)[0] == target_jal:
        ram = RAM_BASE + off
        print(f"  Caller at 0x{ram:08X}:")
        for insn in md.disasm(code[max(0, off - 40) : off + 24], ram - 40):
            print(f"    0x{insn.address:08X}: {insn.mnemonic:8s} {insn.op_str}")

# Also search options.bin & options.pre for track title strings or BMP names (e.g. boombox / track names!)
opt_pre = Path("work/wad_files/options.pre").read_bytes()
print("\n=== STRINGS IN options.pre (first 80) ===")
strs = [m.group().decode("ascii") for m in re.finditer(rb"[\x20-\x7e]{4,40}", opt_pre)]
for s in strs[:80]:
    print(" ", s)

# Check if song names appear as BMP textures in CD.WAD!
import json
wad_idx = json.loads(Path("work/wad_index_resolved.json").read_text(encoding="utf-8"))
print("\n=== SOUNDTRACK-RELATED FILENAMES IN CD.WAD ===")
for e in wad_idx:
    fn = e.get("filename", "")
    if any(k in fn.lower() for k in ["mus", "song", "trk", "trck", "xa", "boom", "cd", "snd", "audio"]):
        print(f"  [{e['index']:4d}] {e['hash_hex']} {e['kind']:16s} {e['size']:7d} B | {fn}")
