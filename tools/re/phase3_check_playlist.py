#!/usr/bin/env python3
"""Disassemble 0x80039814..0x80039950 (XA track selector) and check options.bin song table."""
import struct
from pathlib import Path
from capstone import Cs, CS_ARCH_MIPS, CS_MODE_MIPS32, CS_MODE_LITTLE_ENDIAN

exe = Path("work/disc_core/SLUS_014.19").read_bytes()
md = Cs(CS_ARCH_MIPS, CS_MODE_MIPS32 | CS_MODE_LITTLE_ENDIAN)
RAM_BASE, HDR = 0x80010000, 0x800
off = 0x80039814 - RAM_BASE + HDR
print("=== XA_NextTrack / Selector (0x80039814..0x80039940) ===")
for i in md.disasm(exe[off : off + 300], 0x80039814):
    print(f"  0x{i.address:08X}: {i.mnemonic:8s} {i.op_str}")

# Also search for "Amoeba" or "Ramones" or "Motorhead" or "Adolescents" or "Blitzkrieg" in options.bin / all .pre / .psx / .bmp names
import json
wad_idx = json.loads(Path("work/wad_index_resolved.json").read_text(encoding="utf-8"))
# Check all BMP files around s2bgd / music / options / track names
opt_pre = Path("work/wad_files/options.pre").read_bytes()
print(f"\noptions.pre size={len(opt_pre)}, first 64 bytes={opt_pre[:64].hex(' ')}")
# Notice .pre format! First uint32 = file count! Let's dump file list inside options.pre!
n = struct.unpack_from("<I", opt_pre, 0)[0]
print(f"options.pre count={n}")
pos = 4
for idx in range(min(n, 40)):
    # Check format of .pre entries
    sz = struct.unpack_from("<I", opt_pre, pos)[0]
    name_len = struct.unpack_from("<I", opt_pre, pos + 4)[0]
    if 1 <= name_len <= 64 and pos + 8 + name_len <= len(opt_pre):
        nm = opt_pre[pos + 8 : pos + 8 + name_len].rstrip(b"\x00").decode("ascii", errors="replace")
        print(f"  [{idx:2d}] sz={sz:7d} name={nm!r}")
        pos += 8 + name_len + sz
        pos = (pos + 3) & ~3
    else:
        print(f"  [{idx:2d}] stopped at pos=0x{pos:X}, head={opt_pre[pos:pos+32].hex(' ')}")
        break
