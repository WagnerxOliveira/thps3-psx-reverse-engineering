#!/usr/bin/env python3
"""
Phase 2 Step 3:
1. Disassemble SLUS_014.19 around CD.HED / CD.WAD / hash routines using Capstone (MIPS R3000A).
2. Inspect the 76 TEXT_ASCII files, 14 TRG_SCRIPT files, 50 BIN_254e0000 files, VABs, and overlays in CD.WAD.
3. Inspect THPS.WAV raw bytes & spectral content.
"""
import json
import struct
from pathlib import Path
from capstone import Cs, CS_ARCH_MIPS, CS_MODE_MIPS32, CS_MODE_LITTLE_ENDIAN

RAM_BASE = 0x80010000
HDR_SIZE = 0x800


def file_to_ram(off: int) -> int:
    return RAM_BASE + off - HDR_SIZE


def ram_to_file(addr: int) -> int:
    return addr - RAM_BASE + HDR_SIZE


def find_mips_xrefs(exe: bytes, target_ram: int) -> list[int]:
    """Find MIPS lui + addiu/ori/lw pairs referencing target_ram."""
    hi = (target_ram >> 16) & 0xFFFF
    lo = target_ram & 0xFFFF
    hi_signed = (hi + 1) & 0xFFFF if lo >= 0x8000 else hi
    code = exe[HDR_SIZE:]
    hits = []
    # Scan for LUI rt, hi or hi_signed followed within 12 insns by addiu/ori with lo
    for off in range(0, len(code) - 4, 4):
        w = struct.unpack_from("<I", code, off)[0]
        if (w >> 26) == 0x0F:  # lui
            imm = w & 0xFFFF
            if imm in (hi, hi_signed):
                rt = (w >> 16) & 0x1F
                for d in range(4, 48, 4):
                    if off + d >= len(code):
                        break
                    w2 = struct.unpack_from("<I", code, off + d)[0]
                    op2 = w2 >> 26
                    rs2 = (w2 >> 21) & 0x1F
                    imm2 = w2 & 0xFFFF
                    if rs2 == rt and imm2 == lo and op2 in (0x09, 0x0D, 0x20, 0x23, 0x24, 0x25, 0x21):
                        hits.append(RAM_BASE + off)
                        break
    return hits


def disasm_range(exe: bytes, ram_start: int, count: int = 80):
    md = Cs(CS_ARCH_MIPS, CS_MODE_MIPS32 | CS_MODE_LITTLE_ENDIAN)
    foff = ram_to_file(ram_start)
    chunk = exe[foff : foff + count * 4]
    for insn in md.disasm(chunk, ram_start):
        print(f"  0x{insn.address:08X}: {insn.mnemonic:8s} {insn.op_str}")


def main():
    exe = Path("work/disc_core/SLUS_014.19").read_bytes()
    wad = Path("work/disc_core/CD.WAD").read_bytes()
    entries = json.loads(Path("work/wad_index_raw.json").read_text(encoding="utf-8"))

    # 1. Search key strings in SLUS_014.19
    for needle in [b"CD.HED", b"CD.WAD", b"tricks.bin", b"COMPILED.XA", b"skate2.vab", b"THPS.WAV"]:
        idx = exe.find(needle)
        while idx != -1:
            ram = file_to_ram(idx)
            ctx = exe[max(0, idx - 4) : idx + 32].split(b"\x00")[0]
            xrefs = find_mips_xrefs(exe, ram)
            # Also try exact start of null-terminated string
            s_start = exe.rfind(b"\x00", max(0, idx - 16), idx) + 1
            s_ram = file_to_ram(s_start)
            if s_ram != ram:
                xrefs += find_mips_xrefs(exe, s_ram)
            print(f"String {needle!r} at file 0x{idx:06X} (str_start RAM 0x{s_ram:08X}) text={exe[s_start:s_start+32].split(b'\\x00')[0]!r} xrefs={[hex(x) for x in xrefs]}")
            idx = exe.find(needle, idx + 1)

    # Disassemble xrefs to CD.HED and tricks.bin
    for needle in [b"CD.HED", b"tricks.bin"]:
        idx = exe.find(needle)
        if idx != -1:
            s_start = exe.rfind(b"\x00", max(0, idx - 16), idx) + 1
            s_ram = file_to_ram(s_start)
            xrefs = find_mips_xrefs(exe, s_ram)
            for xr in xrefs[:2]:
                print(f"\n=== DISASM around xref 0x{xr:08X} for {needle!r} ===")
                disasm_range(exe, xr - 0x40, 70)

    # Check if CRC32 lookup table exists in SLUS_014.19 (e.g., 0x77073096, 0xEE0E612C or 0x04C11DB7)
    for pat_name, pat in [
        ("CRC32_LE_EDB88320", struct.pack("<I", 0x77073096)),
        ("CRC32_POLY_EDB88320", struct.pack("<I", 0xEDB88320)),
        ("CRC32_POLY_04C11DB7", struct.pack("<I", 0x04C11DB7)),
        ("CRC32_BE_TABLE_1", struct.pack("<I", 0x04C11DB7)),
    ]:
        pos = exe.find(pat)
        if pos != -1:
            print(f"Found {pat_name} at file 0x{pos:06X} (RAM 0x{file_to_ram(pos):08X})")

    # 2. Sample TEXT_ASCII, TRG_SCRIPT, BIN_254e0000, VAB_HEADER, overlays
    print("\n=== SAMPLE TEXT_ASCII FILES IN CD.WAD (first 15) ===")
    txt_entries = [e for e in entries if e["kind"] == "TEXT_ASCII"]
    for e in txt_entries[:15]:
        blob = wad[e["offset"] : e["offset"] + e["size"]]
        preview = blob[:140].decode("ascii", errors="replace").replace("\r", "\\r").replace("\n", "\\n")
        print(f"  [{e['index']:4d}] {e['hash_hex']} sz={e['size']:6d} | {preview}")

    print("\n=== ALL 14 TRG_SCRIPT FILES IN CD.WAD ===")
    for e in entries:
        if e["kind"] == "TRG_SCRIPT":
            blob = wad[e["offset"] : e["offset"] + e["size"]]
            # Look for printable strings inside TRG (gap names!)
            strs = [m.group().decode("ascii") for m in __import__("re").finditer(rb"[\x20-\x7e]{5,}", blob)]
            print(f"  [{e['index']:4d}] {e['hash_hex']} off=0x{e['offset']:07X} sz={e['size']:6d} | strs({len(strs)}): {strs[:6]}")

    print("\n=== SAMPLE BIN_254e0000 FILES IN CD.WAD (first 8) ===")
    for e in [x for x in entries if x["kind"] == "BIN_254e0000"][:8]:
        blob = wad[e["offset"] : e["offset"] + e["size"]]
        print(f"  [{e['index']:4d}] {e['hash_hex']} sz={e['size']:7d} head={blob[:32].hex()}")

    print("\n=== ALL 15 VAB_HEADER FILES IN CD.WAD ===")
    for e in entries:
        if e["kind"] == "VAB_HEADER":
            blob = wad[e["offset"] : e["offset"] + e["size"]]
            ver, vab_id, fsize, _, nprog, ntone, nvag, mvol = struct.unpack_from("<IIIHHHHB", blob, 4)
            print(f"  [{e['index']:4d}] {e['hash_hex']} off=0x{e['offset']:07X} sz={e['size']:7d} | ver={ver} id={vab_id} fsz={fsize} progs={nprog} tones={ntone} vags={nvag}")

    # 3. Inspect THPS.WAV unique sample values
    wav_raw = Path("work/disc_core/THPS.WAV").read_bytes()[44:]
    uniq = set(wav_raw[:65536])
    print(f"\n=== THPS.WAV UNIQUE BYTES IN FIRST 64KB: {sorted(uniq)[:20]} (total unique={len(uniq)}) ===")
    print("First 64 bytes of PCM data:", wav_raw[:64].hex())


if __name__ == "__main__":
    main()
