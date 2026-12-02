#!/usr/bin/env python3
"""Quick 1-second check of:
1. hawk2.psx texture/CLUT layout after meta_off
2. Full Gap table bounds & entries in SLUS_014.19
3. Full Skater table (all entries, 340B stride) & where stats/stance/bios/tricks live
4. Exact struct size of tricks.bin sections (0x00D0, 0x1926, 0x2EC0, 0x6BCC, 0x7B04, 0x7F04)
"""
import struct
from pathlib import Path

RAM_BASE, HDR = 0x80010000, 0x800
exe = Path("work/disc_core/SLUS_014.19").read_bytes()


def r2f(a): return a - RAM_BASE + HDR
def f2r(o): return RAM_BASE + o - HDR
def cstr(a):
    if not (RAM_BASE <= a < RAM_BASE + len(exe) - HDR):
        return ""
    o = r2f(a)
    e = exe.find(b"\x00", o)
    return exe[o:e].decode("ascii", errors="replace") if e != -1 else ""


# 1. hawk2.psx chunks after meta_off
b = Path("work/wad_files/hawk2.psx").read_bytes()
ver, magic, meta_off, num_objs = struct.unpack_from("<HHII", b, 0)
pos = meta_off
print(f"=== hawk2.psx meta_off=0x{meta_off:X} len=0x{len(b):X} ===")
for _ in range(10):
    tag = struct.unpack_from("<I", b, pos)[0]
    if tag == 0xFFFFFFFF:
        print(f"  END tag at 0x{pos:X}, next u32s={struct.unpack_from('<8I', b, pos+4)}")
        break
    clen = struct.unpack_from("<I", b, pos + 4)[0]
    print(f"  tag=0x{tag:08X} ({b[pos:pos+4]!r}) len=0x{clen:X} at 0x{pos:X}")
    pos += 8 + clen

# 2. Full Skater table (starts at 0x800B7A9C, stride 340)
print("\n=== ALL SKATER TABLE ENTRIES (0x800B7A9C, stride 340) ===")
base = 0x800B7A9C
for i in range(25):
    addr = base + i * 340
    o = r2f(addr)
    p_m1, p_l1, p_m2, p_l2, p_s1, p_sl1, u1, u2, p_name, p_short = struct.unpack_from("<10I", exe, o)
    nm = cstr(p_name)
    if not nm or not nm[0].isprintable():
        print(f"  [{i:2d}] END at 0x{addr:08X}")
        break
    # Check tail of 340-byte struct (bytes +280..+340: stats? face? bio? video? stance?)
    tail = exe[o + 272 : o + 340]
    tail_u32 = struct.unpack("<17I", tail)
    tail_strs = [(272 + j * 4, cstr(v)) for j, v in enumerate(tail_u32) if cstr(v)]
    print(f"  [{i:2d}] 0x{addr:08X}: name={nm!r:18s} short={cstr(p_short)!r:10s} model={cstr(p_m1)!r:10s} alt={cstr(p_m2)!r:10s} tail_strs={tail_strs[:4]}")
    if i == 0:
        print("    Tony Hawk bytes +260..+340 hex:")
        for d in range(260, 340, 16):
            print(f"      +{d:3d}: {exe[o+d:o+d+16].hex(' ')}")

# 3. Full Level table (starts at 0x800B9404, stride 372)
print("\n=== ALL LEVEL TABLE ENTRIES (0x800B9404, stride 372) ===")
lbase = 0x800B9404
for i in range(20):
    addr = lbase + i * 372
    o = r2f(addr)
    p0, p1, p2, u3, u4, p_trg = struct.unpack_from("<6I", exe, o)
    nm = cstr(p0)
    if not nm or not nm[0].isprintable():
        print(f"  [{i:2d}] END at 0x{addr:08X}")
        break
    s1, s2, s3 = struct.unpack_from("<3I", exe, o + 24)
    print(f"  [{i:2d}] 0x{addr:08X}: name={nm!r:18s} loc={cstr(p1)!r:16s} code={cstr(p2)!r:6s} trg={cstr(p_trg)!r:10s} scores=({s1},{s2},{s3})")

# 4. Scan FULL Gap Table around 0x800BD17C (walk backwards & forwards in 12-byte steps!)
print("\n=== GAP TABLE BOUNDS AROUND 0x800BD17C ===")
gstart = 0x800BD17C
while gstart >= 0x800BB000:
    prev = gstart - 12
    gid, pts, nptr, flg = struct.unpack_from("<HHII", exe, r2f(prev))
    if not cstr(nptr) and gid != 0xFFFE:
        break
    gstart = prev
print(f"  Gap table starts at 0x{gstart:08X}")
gcur = gstart
gcount = 0
lvl_breaks = 0
while gcur < 0x800D0000:
    gid, pts, nptr, flg = struct.unpack_from("<HHII", exe, r2f(gcur))
    nm = cstr(nptr)
    if gid == 0xFFFF or (not nm and gid == 0):
        print(f"  Gap table ends at 0x{gcur:08X} (gid=0x{gid:04X}, pts={pts}, nptr=0x{nptr:08X})")
        break
    if gid == 0xFFFE:
        lvl_breaks += 1
        print(f"    --- Separator @ 0x{gcur:08X}: flg=0x{flg:08X} nm={nm!r}")
    else:
        gcount += 1
        if gcount <= 8:
            print(f"    Gap[{gcount:3d}] @ 0x{gcur:08X}: id={gid:5d} (0x{gid:04X}) pts={pts:4d} flg=0x{flg:08X} name={nm!r}")
    gcur += 12
print(f"  TOTAL GAPS IN MASTER TABLE: {gcount} (separators={lvl_breaks})")

# 5. Inspect tricks.bin structure around sec[1] (0x2EC0), sec[2] (0x6BCC), sec[5] (0x1926), sec[6] (0x00D0)
tb = Path("work/wad_files/tricks.bin").read_bytes()
print("\n=== tricks.bin DETAILED STRUCTURE ===")
# Check sec[6] at 0x00D0: uint16 offsets? Look at 0x00AC: d2 00 4a 05 16 13 8a 0e ... (18 uint16 offsets into sec[6]!)
sec0_u16 = struct.unpack_from("<18H", tb, 0x00AC)
print("  sec[0] @ 0x00AC (first 18 u16):", [f"0x{x:04X}" for x in sec0_u16])
# Look at 0x00D2:
print("  bytes at 0x00D0..0x0120:", tb[0x00D0:0x0120].hex(" "))
print("  bytes at 0x1926..0x1976:", tb[0x1926:0x1976].hex(" "))
print("  bytes at 0x2EC0..0x2F20:", tb[0x2EC0:0x2F20].hex(" "))
# Check sec[2] (0x6BCC): array of uint16 offsets to trick records/strings!
sec2_u16 = struct.unpack_from("<24H", tb, 0x6BCC)
print("  sec[2] @ 0x6BCC (first 24 u16):", [f"0x{x:04X}" for x in sec2_u16])
for idx in range(10):
    o = sec2_u16[idx]
    if o < len(tb):
        print(f"    sec2[{idx}] -> 0x{o:04X}: {tb[o:o+36].hex(' ')} | {''.join(chr(c) if 32<=c<127 else '.' for c in tb[o:o+36])}")
