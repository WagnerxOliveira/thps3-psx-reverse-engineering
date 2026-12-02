#!/usr/bin/env python3
"""
Phase 2 Step 2:
1. Parse CD.HED (1671 entries x 12 bytes + 4-byte 0 terminator) & unpack CD.WAD.
2. Classify every unpacked asset by magic bytes / binary structure.
3. Extract all ASCII strings from SLUS_014.19 (filenames, skaters, tricks, songs, levels, overlays).
4. Crack the exact CD.HED 32-bit filename hash function against SLUS_014.19 filename strings.
5. Check THPS.WAV content (RMS/peak) and COMPILED.XA silence boundaries per channel.
"""
import json
import re
import struct
import zlib
from collections import Counter
from pathlib import Path


def classify_blob(data: bytes) -> str:
    n = len(data)
    if n == 0:
        return "EMPTY"
    if data[:2] == b"BM":
        return "BMP"
    if data[:4] == b"\x04\x00\x02\x00" or data[:4] == b"\x06\x00\x02\x00" or data[:4] == b"\x03\x00\x02\x00":
        return f"PSX_MODEL_v{data[0]}_{data[2]}"
    if data[:4] == b"_TRG":
        return "TRG_SCRIPT"
    if data[:4] == b"\x10\x00\x00\x00" and n >= 20:
        bpp = struct.unpack("<I", data[4:8])[0]
        if bpp in (0, 1, 2, 3, 8, 9):
            return "TIM_IMAGE"
    if data[:4] == b"pBAV":
        return "VAB_HEADER"
    if data[:4] == b"VAGp":
        return "VAG_ADPCM"
    if data[:4] == b"SEQp":
        return "SEQ_MIDI"
    if data[:4] == b"RIFF":
        return "RIFF_WAV"
    if data[:4] == b"PKR3" or data[:4] == b"PKR2":
        return "PKR_ARCHIVE"
    if data[:8] == b"PS-X EXE":
        return "PSX_EXE"
    # Check if PSX model with other version header: uint16 ver, uint16 magic=0x0002, uint32 ptr_table_off
    if n >= 16:
        ver, magic, ptr_off = struct.unpack("<HHI", data[:8])
        if magic == 0x0002 and 8 <= ptr_off < n:
            return f"PSX_MODEL_v{ver:04x}_0002"
        # Check SPU ADPCM bank heuristic: 16-byte blocks where byte[1] (flags) is in {0..7}
        if n >= 64 and n % 16 == 0:
            flags_ok = all(data[i + 1] <= 7 for i in range(0, min(n, 512), 16))
            if flags_ok and any(data[i + 1] in (1, 3, 5, 7) for i in range(0, min(n, 4096), 16)):
                if data[:16] == b"\x00" * 16:
                    return "SPU_VB_ADPCM"
    # Check ASCII text
    printable = sum(1 for b in data[: min(n, 256)] if b in (9, 10, 13) or 32 <= b < 127)
    if n >= 8 and printable / min(n, 256) > 0.92:
        return "TEXT_ASCII"
    return f"BIN_{data[:4].hex()}"


def neversoft_crc32(s: str) -> int:
    """Neversoft/THPS CRC32 (often bitwise NOT of standard zlib.crc32 or raw CRC32)."""
    return zlib.crc32(s.encode("latin1")) & 0xFFFFFFFF


def neversoft_crc32_inv(s: str) -> int:
    return (zlib.crc32(s.encode("latin1")) ^ 0xFFFFFFFF) & 0xFFFFFFFF


def crc32_no_init_no_xor(data: bytes) -> int:
    # Standard IEEE poly 0xEDB88320 with init=0xFFFFFFFF and no final xor (= ~zlib.crc32)
    return (zlib.crc32(data) ^ 0xFFFFFFFF) & 0xFFFFFFFF


def crc32_zero_init(data: bytes) -> int:
    # Poly 0xEDB88320 with init=0, no final xor
    crc = 0
    for b in data:
        crc ^= b
        for _ in range(8):
            crc = (crc >> 1) ^ 0xEDB88320 if (crc & 1) else (crc >> 1)
    return crc & 0xFFFFFFFF


def main():
    hed = Path("work/disc_core/CD.HED").read_bytes()
    wad = Path("work/disc_core/CD.WAD").read_bytes()
    exe = Path("work/disc_core/SLUS_014.19").read_bytes()

    # Parse CD.HED
    entries = []
    pos = 0
    idx = 0
    while pos + 4 <= len(hed):
        hval = struct.unpack("<I", hed[pos : pos + 4])[0]
        if hval == 0 and pos + 4 == len(hed):
            break
        off, sz = struct.unpack("<II", hed[pos + 4 : pos + 12])
        entries.append({"index": idx, "hash": hval, "hash_hex": f"0x{hval:08X}", "offset": off, "size": sz})
        pos += 12
        idx += 1

    print(f"CD.HED parsed: {len(entries)} entries (pos={pos}/{len(hed)})")
    hash_set = {e["hash"] for e in entries}
    assert len(hash_set) == len(entries), "Duplicate hashes in CD.HED!"

    # Classify every entry
    out_dir = Path("work/wad_extracted")
    out_dir.mkdir(parents=True, exist_ok=True)
    kind_counts = Counter()
    max_end = 0
    for e in entries:
        blob = wad[e["offset"] : e["offset"] + e["size"]]
        assert len(blob) == e["size"], f"Truncated WAD entry {e['index']}"
        end_aligned = ((e["offset"] + e["size"] + 2047) // 2048) * 2048
        if end_aligned > max_end:
            max_end = end_aligned
        kind = classify_blob(blob)
        e["kind"] = kind
        e["magic_hex"] = blob[:16].hex()
        e["magic_ascii"] = "".join(chr(b) if 32 <= b < 127 else "." for b in blob[:16])
        kind_counts[kind] += 1

    print(f"CD.WAD coverage: max_end={max_end:,} vs actual len(wad)={len(wad):,}")
    print("\n=== CD.WAD ASSET CLASSIFICATION (TOP 30) ===")
    for k, v in kind_counts.most_common(30):
        print(f"  {k:28s}: {v:5d}")

    # Extract ASCII strings from SLUS_014.19
    strings = []
    for m in re.finditer(rb"[\x20-\x7e]{4,}", exe):
        strings.append((m.start(), m.group().decode("ascii")))
    print(f"\nSLUS_014.19 ASCII strings (>=4 chars): {len(strings)}")

    # Find filename-like strings
    file_like = [
        (off, s)
        for off, s in strings
        if re.search(r"\.(psx|trg|bmp|tim|vab|vb|vh|sfx|kat|bin|ovl|str|xa|wav|pkr|hed|wad|fnt|pal|tex|raw|dat|cfg|txt|pak|msh|skn|anm|cam|cam|seq|vag|sbs|sbh|mus)\b", s, re.I)
    ]
    print(f"Filename-like strings in SLUS_014.19: {len(file_like)}")
    for off, s in file_like[:50]:
        print(f"  0x{off:06X} (RAM 0x{0x80010000 + off - 0x800:08X}): {s}")

    # Try cracking CD.HED hash function with candidate filename strings!
    candidates = set()
    for _, s in strings:
        s_clean = s.strip()
        if len(s_clean) <= 64:
            candidates.add(s_clean)
            candidates.add(s_clean.lower())
            candidates.add(s_clean.upper())
            candidates.add(s_clean.replace("/", "\\").lower())
            candidates.add(s_clean.replace("\\", "/").lower())

    algos = {
        "zlib_crc32": lambda b: zlib.crc32(b) & 0xFFFFFFFF,
        "inv_crc32": lambda b: (zlib.crc32(b) ^ 0xFFFFFFFF) & 0xFFFFFFFF,
        "zero_init_crc32": crc32_zero_init,
        "adler32": lambda b: zlib.adler32(b) & 0xFFFFFFFF,
    }
    for aname, fn in algos.items():
        hits = []
        for c in candidates:
            h = fn(c.encode("latin1"))
            if h in hash_set:
                hits.append((c, f"0x{h:08X}"))
        print(f"Hash test [{aname:16s}]: {len(hits)} hits -> sample={hits[:12]}")

    # Check THPS.WAV RMS / non-zero bytes
    wav_data = Path("work/disc_core/THPS.WAV").read_bytes()[44:]
    samples = struct.unpack_from("<100000h", wav_data, 0)
    peak = max(abs(x) for x in samples)
    mid_off = (len(wav_data) // 2) & ~3
    samples_mid = struct.unpack_from("<100000h", wav_data, mid_off)
    peak_mid = max(abs(x) for x in samples_mid)
    print(f"\nTHPS.WAV check: first 100k samples peak={peak}, mid 100k samples peak={peak_mid}")

    # Save initial WAD index
    Path("work/wad_index_raw.json").write_text(json.dumps(entries, indent=2), encoding="utf-8")


if __name__ == "__main__":
    main()
