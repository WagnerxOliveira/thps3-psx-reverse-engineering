#!/usr/bin/env python3
"""Quick 2-second inspect of exact tricks.bin bytecode & full Gap table start + all Skater entries."""
import struct
from pathlib import Path

RAM_BASE, HDR = 0x80010000, 0x800
exe = Path("work/disc_core/SLUS_014.19").read_bytes()
tb = Path("work/wad_files/tricks.bin").read_bytes()

def r2f(a): return a - RAM_BASE + HDR
def cstr(a):
    if not (RAM_BASE <= a < RAM_BASE + len(exe) - HDR):
        return ""
    o = r2f(a)
    e = exe.find(b"\x00", o)
    return exe[o:e].decode("ascii", errors="replace") if e != -1 else ""

# 1. All Skaters (0x800B7A9C, stride 340)
print("=== ALL SKATERS (0x800B7A9C, stride=340) ===")
for i in range(22):
    a = 0x800B7A9C + i * 340
    o = r2f(a)
    p_m1, p_l1, p_m2, p_l2, p_s1, p_sl1, u1, u2, p_name, p_short = struct.unpack_from("<10I", exe, o)
    nm = cstr(p_name)
    if not nm or not nm[0].isprintable():
        break
    stats = list(exe[o + 296 : o + 306])
    b306, b307 = exe[o + 306], exe[o + 307]
    face = cstr(struct.unpack_from("<I", exe, o + 308)[0])
    bio_ptr = struct.unpack_from("<I", exe, o + 312)[0]
    stance_u32 = struct.unpack_from("<I", exe, o + 316)[0]
    spec_u16_0, spec_u16_1 = struct.unpack_from("<HH", exe, o + 320)
    print(f"  [{i:2d}] 0x{a:08X} | {nm:18s} | model={cstr(p_m1):8s} | stats={stats} b306={b306} b307={b307} u316={stance_u32} u320=({spec_u16_0},{spec_u16_1}) face={face}")

# 2. Walk backwards from 0x800BD16C by 12 bytes to find true start of Gap Master Table!
print("\n=== FULL GAP MASTER TABLE SCAN (12B stride, aligned to 0x800BD16C) ===")
g = 0x800BD16C
while g >= 0x800BA000:
    prev = g - 12
    gid, pts, nptr, flg = struct.unpack_from("<HHII", exe, r2f(prev))
    nm = cstr(nptr)
    if gid != 0xFFFE and (not nm or len(nm) < 2 or not all(32 <= ord(c) < 127 for c in nm)):
        break
    g = prev
print(f"True Gap Table start: 0x{g:08X}")
cur = g
cnt = 0
seps = 0
while cur < 0x800BE500:
    gid, pts, nptr, flg = struct.unpack_from("<HHII", exe, r2f(cur))
    nm = cstr(nptr)
    if gid == 0xFFFF or (gid == 0 and nptr == 0):
        print(f"True Gap Table end:   0x{cur:08X} (gid=0x{gid:04X})")
        break
    if gid == 0xFFFE:
        seps += 1
        print(f"  [SEP #{seps}] 0x{cur:08X}: pts={pts} flg=0x{flg:08X} nm={nm!r}")
    else:
        cnt += 1
        if cnt <= 6 or cnt >= 390:
            print(f"  [GAP {cnt:3d}] 0x{cur:08X}: id=0x{gid:04X} ({gid:5d}) pts={pts:4d} flg=0x{flg:08X} name={nm!r}")
    cur += 12
print(f"Total Gaps: {cnt}, Separators: {seps}")

# 3. Inspect tricks.bin bytecode records pointed by Tony Hawk's list (0x00D2) & Specials (0x1926)!
print("\n=== tricks.bin TRICK BYTECODE EXAMPLES ===")
for label, off in [("Hawk_0 (0x4581)", 0x4581), ("Hawk_1 (0x444E)", 0x444E), ("Manual (0x7545)", 0x7545), ("Spec_0 (0x622B)", 0x622B), ("Spec_1 (0x5807)", 0x5807), ("Spec_3 (0x2A7A)", 0x2A7A), ("Spec_4 (0x2CE1)", 0x2CE1)]:
    chunk = tb[off : off + 64]
    asc = "".join(chr(c) if 32 <= c < 127 else "." for c in chunk)
    print(f"  {label:18s}: {chunk[:32].hex(' ')} | {asc}")

# Also inspect 0x00D2 (Tony Hawk) up to 0x0256 (next skater?) to see the exact entry format!
print("\n=== tricks.bin SKATER 0 (0x00D2..0x0190) ===")
p = 0x00D2
for i in range(15):
    klen = struct.unpack_from("<H", tb, p)[0]
    if klen == 0 or klen > 6:
        print(f"  0x{p:04X}: END/MARKER klen={klen}, next={tb[p:p+16].hex(' ')}")
        p += 2
        continue
    keys = struct.unpack_from(f"<{klen}H", tb, p + 2)
    t_off, t_flg = struct.unpack_from("<HH", tb, p + 2 + klen * 2)
    # Find printable name near t_off
    s_chunk = tb[t_off : t_off + 64]
    import re
    ms = re.findall(rb"[\x20-\x7e]{3,}", s_chunk)
    print(f"  [{i:2d}] @ 0x{p:04X}: keys={keys} -> target=0x{t_off:04X} flg=0x{t_flg:04X} | strs={[m.decode() for m in ms[:2]]}")
    p += 2 + klen * 2 + 4
