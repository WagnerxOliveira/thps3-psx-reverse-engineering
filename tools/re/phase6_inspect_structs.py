#!/usr/bin/env python3
"""
Phase 6 Step 1: Empirically inspect exact binary struct layouts for:
1. tricks.bin (all 7 sections loaded by SLUS_014.19 @ 0x80014368)
2. Skater Master Table in SLUS_014.19 (pointer xrefs to "Tony Hawk" / "Steve Caballero")
3. Gap Master Table in SLUS_014.19 (pointer xrefs to "[No Look Transfer]" / "[WELCOME TO SUBURBIA]")
4. Level Master Table in SLUS_014.19 (pointer xrefs to "Foundry" / "Rio De Janeiro")
5. _TRG format (aafoun_t.trg) — node count, node offsets, node types, XYZ coordinates, collectibles & gaps!
"""
import re
import struct
from pathlib import Path

RAM_BASE, HDR = 0x80010000, 0x800
exe = Path("work/disc_core/SLUS_014.19").read_bytes()


def file_to_ram(off: int) -> int:
    return RAM_BASE + off - HDR


def ram_to_file(addr: int) -> int:
    return addr - RAM_BASE + HDR


def read_cstr(addr: int) -> str:
    if not (RAM_BASE <= addr < RAM_BASE + len(exe) - HDR):
        return ""
    off = ram_to_file(addr)
    end = exe.find(b"\x00", off)
    return exe[off:end].decode("ascii", errors="replace") if end != -1 else ""


def find_ptr_in_exe(target_ram: int) -> list[int]:
    pat = struct.pack("<I", target_ram)
    out = []
    idx = exe.find(pat, HDR)
    while idx != -1:
        out.append(file_to_ram(idx))
        idx = exe.find(pat, idx + 4)
    return out


# 1. Find tables pointing to Skaters, Levels, and Gaps!
print("=== POINTER TABLE DISCOVERY IN SLUS_014.19 ===")
for label, ram in [
    ("Tony Hawk", 0x800D3EEC),
    ("Steve Caballero", 0x800D3FF4),
    ("Foundry", 0x800D51AC),
    ("Los Angeles", 0x800D5230),
    ("Rio De Janeiro", 0x800D5290),
    ("[No Look Transfer]", 0x800B4608),
    ("[WELCOME TO SUBURBIA]", 0x800B4804),
]:
    ptrs = find_ptr_in_exe(ram)
    print(f"  {label:24s} (0x{ram:08X}) -> referenced at {[hex(p) for p in ptrs]}")

# Dump stride between Tony Hawk & Steve Caballero table entries!
p_hawk = find_ptr_in_exe(0x800D3EEC)
p_cab = find_ptr_in_exe(0x800D3FF4)
if p_hawk and p_cab:
    print(f"  Skater struct stride candidates: {[c - h for h in p_hawk for c in p_cab if 0 < c - h < 0x1000]}")
    for h in p_hawk[:2]:
        foff = ram_to_file(h)
        print(f"  Context around 0x{h:08X} (-0x20..+0xC0):")
        for d in range(-0x20, 0xC0, 16):
            chunk = exe[foff + d : foff + d + 16]
            u32s = struct.unpack("<4I", chunk)
            strs = [read_cstr(x)[:20] for x in u32s]
            print(f"    0x{h+d:08X} ({d:+4d}): {chunk.hex(' ')} | strs={[s for s in strs if s]}")

p_foun = find_ptr_in_exe(0x800D51AC)
p_la = find_ptr_in_exe(0x800D5230)
if p_foun and p_la:
    print(f"\n  Level struct stride candidates: {[c - h for h in p_foun for c in p_la if 0 < c - h < 0x1000]}")
    h = p_foun[0]
    foff = ram_to_file(h)
    print(f"  Level[0] around 0x{h:08X} (-0x10..+0x90):")
    for d in range(-0x10, 0x90, 16):
        chunk = exe[foff + d : foff + d + 16]
        u32s = struct.unpack("<4I", chunk)
        strs = [read_cstr(x)[:24] for x in u32s]
        print(f"    0x{h+d:08X} ({d:+4d}): {chunk.hex(' ')} | strs={[s for s in strs if s]}")

p_g1 = find_ptr_in_exe(0x800B4608)
p_g2 = find_ptr_in_exe(0x800B461C)  # [Elevator Grind!!]
if p_g1 and p_g2:
    print(f"\n  Gap struct stride candidates: {[c - h for h in p_g1 for c in p_g2 if 0 < c - h < 0x200]}")
    h = p_g1[0]
    foff = ram_to_file(h)
    print(f"  Gap[0..3] around 0x{h:08X} (-0x10..+0x50):")
    for d in range(-0x10, 0x50, 16):
        chunk = exe[foff + d : foff + d + 16]
        print(f"    0x{h+d:08X}: {chunk.hex(' ')}")

# 2. Inspect tricks.bin strings & sections!
tb = Path("work/wad_files/tricks.bin").read_bytes()
print(f"\n=== tricks.bin ({len(tb)} B) STRINGS SAMPLE ===")
tstrs = [(m.start(), m.group().decode("ascii")) for m in re.finditer(rb"[\x20-\x7e]{4,}", tb)]
print(f"Total ASCII strings in tricks.bin: {len(tstrs)}")
for off, s in tstrs[:40]:
    print(f"  0x{off:04X}: {s}")
print("  ... last 20:")
for off, s in tstrs[-20:]:
    print(f"  0x{off:04X}: {s}")

# 3. Inspect aafoun_t.trg header & first 15 nodes!
trg = Path("work/wad_files/aafoun_t.trg").read_bytes()
magic, v_maj, v_min, num_nodes = struct.unpack_from("<4sHHI", trg, 0)
print(f"\n=== aafoun_t.trg ({len(trg)} B) ===")
print(f"  magic={magic} ver={v_maj}.{v_min} num_nodes={num_nodes}")
node_offs = struct.unpack_from(f"<{num_nodes}I", trg, 12)
from collections import Counter
node_types = Counter()
samples = {}
for ni, noff in enumerate(node_offs):
    ntype = struct.unpack_from("<H", trg, noff)[0]
    node_types[ntype] += 1
    if ntype not in samples:
        nxt = node_offs[ni + 1] if ni + 1 < num_nodes else len(trg)
        samples[ntype] = (ni, noff, trg[noff : min(noff + 48, nxt)])
print("  Node type distribution:", dict(sorted(node_types.items())))
for nt, (ni, noff, raw) in sorted(samples.items()):
    asc = "".join(chr(x) if 32 <= x < 127 else "." for x in raw)
    print(f"    type={nt:2d} (first at node {ni:4d} @ 0x{noff:04X}): {raw[:32].hex(' ')} | {asc[:32]}")
