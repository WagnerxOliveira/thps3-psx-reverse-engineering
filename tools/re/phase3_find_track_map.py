#!/usr/bin/env python3
"""Find exact soundtrack playlist order & mapping in SLUS_014.19 and options.bin/options.pre."""
import struct
from pathlib import Path

exe = Path("work/disc_core/SLUS_014.19").read_bytes()
opt = Path("work/wad_files/options.bin").read_bytes()
opt_pre = Path("work/wad_files/options.pre").read_bytes()

# Parse options.pre (uint32 count, then entries: 16B name + uint32 size + payload aligned?)
n = struct.unpack_from("<I", opt_pre, 0)[0]
pos = 4
print(f"=== options.pre ({n} files) ===")
for i in range(n):
    # Find null-terminated name, 4-byte aligned, then uint32 size? Let's check!
    end = opt_pre.find(b"\x00", pos)
    nm = opt_pre[pos:end].decode("ascii", errors="replace")
    sz_off = (end + 4) & ~3
    sz = struct.unpack_from("<I", opt_pre, sz_off)[0]
    data_off = sz_off + 4
    print(f"  [{i:2d}] off=0x{pos:05X} sz={sz:6d} name={nm!r}")
    pos = (data_off + sz + 3) & ~3

# Check what tracks Group 0,1,2,3 correspond to by checking where 0x800D6360 and 0x800D5664 are referenced in SLUS_014.19
RAM_BASE, HDR = 0x80010000, 0x800
code = exe[HDR:]
for target in [0x800D6360, 0x800D5664, 0x800D6228, 0x800BB478]:
    lo = target & 0xFFFF
    hi = (target >> 16) + (1 if lo >= 0x8000 else 0)
    hits = []
    for off in range(0, len(code) - 4, 4):
        w = struct.unpack_from("<I", code, off)[0]
        if (w >> 26) == 0x0F and (w & 0xFFFF) == hi:
            rt = (w >> 16) & 0x1F
            for d in range(4, 32, 4):
                w2 = struct.unpack_from("<I", code, off + d)[0]
                if ((w2 >> 21) & 0x1F) == rt and (w2 & 0xFFFF) == lo:
                    hits.append(f"0x{RAM_BASE + off:08X}")
                    break
    print(f"Xrefs to 0x{target:08X}: {hits}")

# Also search options.bin for table of numbers 0..20 or song strings
# Remember options.bin is a MIPS overlay! Check strings in ALL .bin overlays for song names!
import re
for bf in sorted(Path("work/wad_files").glob("*.bin")):
    b = bf.read_bytes()
    for kw in [b"Ramones", b"Motorhead", b"Amoeba", b"Blitzkrieg", b"Soundtrack", b"Playlist", b"Music", b"Track"]:
        if kw.lower() in b.lower():
            m = [x.group().decode("ascii") for x in re.finditer(rb"[\x20-\x7e]{4,40}", b) if kw.lower() in x.group().lower()]
            print(f"  {bf.name}: {kw.decode()} -> {m[:5]}")
