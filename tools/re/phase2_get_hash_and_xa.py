#!/usr/bin/env python3
"""
Disassemble:
1. 0x80054B44..0x80054BCC -> EXACT CD.HED filename hash function!
2. 0x800A4870..0x800A48F0 -> EXACT $gp register initialization!
3. Dump COMPILED.XA track groups, channel lengths at 0x800BB478, and song/artist strings!
"""
import struct
from pathlib import Path
from capstone import Cs, CS_ARCH_MIPS, CS_MODE_MIPS32, CS_MODE_LITTLE_ENDIAN

RAM_BASE = 0x80010000
HDR_SIZE = 0x800


def disasm(exe: bytes, start_ram: int, count: int):
    md = Cs(CS_ARCH_MIPS, CS_MODE_MIPS32 | CS_MODE_LITTLE_ENDIAN)
    off = start_ram - RAM_BASE + HDR_SIZE
    for insn in md.disasm(exe[off : off + count * 4], start_ram):
        print(f"  0x{insn.address:08X}: {insn.mnemonic:8s} {insn.op_str}")


def main():
    exe = Path("work/disc_core/SLUS_014.19").read_bytes()

    print("=== EXACT CD.HED HASH FUNCTION (0x80054B44..0x80054BCC) ===")
    disasm(exe, 0x80054B44, 34)

    print("\n=== PC0 CONTINUATION (0x800A4870..0x800A48F0) -> $gp ===")
    disasm(exe, 0x800A4870, 32)

    # Also check what is at 0x800BB478 (COMPILED.XA track lengths per group x 8 channels)
    print("\n=== COMPILED.XA LENGTH TABLE AT 0x800BB478 ===")
    off = 0x800BB478 - RAM_BASE + HDR_SIZE
    for g in range(6):
        vals = struct.unpack_from("<8I", exe, off + g * 32)
        print(f"  Group {g}: {list(vals)} (max*8={max(vals)*8})")


if __name__ == "__main__":
    main()
