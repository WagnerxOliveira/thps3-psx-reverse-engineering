#!/usr/bin/env python3
"""
Disassemble:
1. PC0 (0x800A480C) to get exact $gp value.
2. 0x80054D20..0x80054EC0 (CD.HED lookup + hash function!) and any helper it calls.
3. 0x8003965C..0x80039850 (XA_PlayTrack + soundtrack table pointer!).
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
    print("=== PC0 (0x800A480C) — $gp & BSS init ===")
    disasm(exe, 0x800A480C, 30)

    print("\n=== FileIO_FindInHed (0x80054D2C..0x80054EA4) ===")
    disasm(exe, 0x80054D2C, 94)

    print("\n=== Hash/Lookup helper check (0x800549F0..0x80054AC0) ===")
    disasm(exe, 0x800549F0, 52)

    print("\n=== XA_PlayTrack (0x8003965C..0x800397A0) ===")
    disasm(exe, 0x8003965C, 80)


if __name__ == "__main__":
    main()
