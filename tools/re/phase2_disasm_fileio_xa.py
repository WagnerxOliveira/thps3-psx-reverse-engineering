#!/usr/bin/env python3
"""
Disassemble 0x80054bcc (FileIO_LoadFromWad) and its callees to recover the EXACT CD.HED hash algorithm,
and disassemble 0x8003954c (COMPILED.XA loader) to locate the exact XA soundtrack/channel offset table!
"""
import struct
from pathlib import Path
from capstone import Cs, CS_ARCH_MIPS, CS_MODE_MIPS32, CS_MODE_LITTLE_ENDIAN

RAM_BASE = 0x80010000
HDR_SIZE = 0x800


def ram_to_file(addr: int) -> int:
    return addr - RAM_BASE + HDR_SIZE


def disasm(exe: bytes, start_ram: int, count: int):
    md = Cs(CS_ARCH_MIPS, CS_MODE_MIPS32 | CS_MODE_LITTLE_ENDIAN)
    off = ram_to_file(start_ram)
    for insn in md.disasm(exe[off : off + count * 4], start_ram):
        print(f"  0x{insn.address:08X}: {insn.mnemonic:8s} {insn.op_str}")


def main():
    exe = Path("work/disc_core/SLUS_014.19").read_bytes()

    print("=== 0x80054BCC (FileIO_LoadFromWad) ===")
    disasm(exe, 0x80054BCC, 90)

    print("\n=== 0x80039500 (around COMPILED.XA xref 0x8003954c) ===")
    disasm(exe, 0x80039500, 90)

    # Also check ALL THPS.WAV peak across the ENTIRE 32MB file!
    wav = Path("work/disc_core/THPS.WAV").read_bytes()[44:]
    import numpy as np
    arr = np.frombuffer(wav, dtype=np.int16)
    print(f"\n=== THPS.WAV FULL 32MB ANALYSIS ===")
    print(f"Total int16 samples: {len(arr):,}, min={arr.min()}, max={arr.max()}, rms={np.sqrt(np.mean(arr.astype(np.float64)**2)):.3f}")
    # Check max abs per 1-second chunk
    chunks = arr[: (len(arr) // 88200) * 88200].reshape(-1, 88200)
    peaks = np.max(np.abs(chunks), axis=1)
    loud_secs = np.where(peaks > 512)[0]
    print(f"Seconds with peak > 512 (out of {len(peaks)}s): count={len(loud_secs)} first10={loud_secs[:10].tolist()} max_peak={peaks.max()}")


if __name__ == "__main__":
    main()
