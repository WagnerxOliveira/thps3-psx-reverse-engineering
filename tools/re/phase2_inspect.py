#!/usr/bin/env python3
"""
Phase 2 Step 1: Extract Form 1 core files (SLUS_014.19, CD.HED, CD.WAD, SYSTEM.CNF, THPS.WAV)
from work/SLUS-01419.img and forensically inspect:
- PS-X EXE header of SLUS_014.19
- CD.HED binary structure & CD.WAD internal files
- .sub Q-channel CRC verification (confirming LibCrypt vs raw drive read)
- COMPILED.XA interleaved channel layout
- THPS.WAV RIFF header
"""
import json
import struct
from pathlib import Path

SECTOR_SIZE = 2352


def extract_form1(img_fh, lba_start: int, size_bytes: int, out_path: Path):
    out_path.parent.mkdir(parents=True, exist_ok=True)
    rem = size_bytes
    lba = lba_start
    with out_path.open("wb") as out:
        while rem > 0:
            img_fh.seek(lba * SECTOR_SIZE + 24)
            take = min(rem, 2048)
            out.write(img_fh.read(take))
            rem -= take
            lba += 1


def main():
    disc_map = json.loads(Path("data/disc_map.json").read_text(encoding="utf-8"))
    by_path = {f["path"]: f for f in disc_map["files"]}

    out_dir = Path("work/disc_core")
    out_dir.mkdir(parents=True, exist_ok=True)

    with Path("work/SLUS-01419.img").open("rb") as fh:
        for fname in ["SYSTEM.CNF", "SLUS_014.19", "CD.HED", "CD.WAD", "THPS.WAV"]:
            info = by_path[fname]
            extract_form1(fh, info["lba_start"], info["size_iso_bytes"], out_dir / fname)
            print(f"Extracted {fname}: {info['size_iso_bytes']:,} bytes")

    # 1. Inspect SLUS_014.19 PS-X EXE Header
    exe = (out_dir / "SLUS_014.19").read_bytes()
    magic = exe[0:8].decode("ascii", errors="replace")
    pc0, gp0, t_addr, t_size, d_addr, d_size, b_addr, b_size, s_addr, s_size = struct.unpack(
        "<10I", exe[0x10:0x38]
    )
    marker = exe[0x4C:0xB0].split(b"\x00")[0].decode("ascii", errors="replace")
    print("\n=== PS-X EXE HEADER (SLUS_014.19) ===")
    print(f"Magic:   {magic!r}")
    print(f"PC0:     0x{pc0:08X}")
    print(f"GP0:     0x{gp0:08X}")
    print(f"t_addr:  0x{t_addr:08X}  t_size: 0x{t_size:08X} ({t_size:,} B, end=0x{t_addr+t_size:08X})")
    print(f"d_addr:  0x{d_addr:08X}  d_size: 0x{d_size:08X}")
    print(f"b_addr:  0x{b_addr:08X}  b_size: 0x{b_size:08X}")
    print(f"s_addr:  0x{s_addr:08X}  s_size: 0x{s_size:08X}")
    print(f"Marker:  {marker!r}")
    print(f"File sz: {len(exe):,} (header 2048 + t_size = {2048 + t_size:,})")

    # 2. Inspect CD.HED raw structure
    hed = (out_dir / "CD.HED").read_bytes()
    print(f"\n=== CD.HED INSPECTION ({len(hed)} bytes) ===")
    print("First 128 bytes hex:")
    for off in range(0, 128, 16):
        chunk = hed[off : off + 16]
        asc = "".join(chr(b) if 32 <= b < 127 else "." for b in chunk)
        print(f"  0x{off:04X}: {chunk.hex(' ')}  |{asc}|")
    print("Last 64 bytes hex:")
    for off in range(len(hed) - 64, len(hed), 16):
        chunk = hed[off : off + 16]
        asc = "".join(chr(b) if 32 <= b < 127 else "." for b in chunk)
        print(f"  0x{off:04X}: {chunk.hex(' ')}  |{asc}|")

    # Check if CD.HED is 12-byte entries or 16-byte or variable string-based
    print(f"len(hed) % 12 = {len(hed) % 12}, len(hed) % 16 = {len(hed) % 16}, len(hed) % 8 = {len(hed) % 8}")
    print("As uint32 tuples (first 16 uint32s):")
    u32s = struct.unpack("<16I", hed[:64])
    for i in range(0, 16, 4):
        print(f"  [{i//4}] " + " ".join(f"0x{x:08X} ({x})" for x in u32s[i : i + 4]))

    # Check strings in CD.HED
    printable_runs = []
    cur = bytearray()
    for b in hed:
        if 32 <= b < 127:
            cur.append(b)
        else:
            if len(cur) >= 6:
                printable_runs.append(cur.decode("ascii"))
            cur = bytearray()
    print(f"Printable runs >= 6 chars in CD.HED: {len(printable_runs)} sample={printable_runs[:15]}")

    # 3. Inspect THPS.WAV header
    wav = (out_dir / "THPS.WAV").read_bytes()[:64]
    print(f"\n=== THPS.WAV HEADER ===")
    print(f"RIFF: {wav[0:4]} size={struct.unpack('<I', wav[4:8])[0]:,} WAVE={wav[8:12]}")
    print(f"fmt : {wav[12:16]} fmt_sz={struct.unpack('<I', wav[16:20])[0]}")
    audio_fmt, nch, sr, br, ba, bps = struct.unpack("<HHIIHH", wav[20:36])
    print(f"fmt={audio_fmt} ch={nch} sr={sr}Hz byte_rate={br} block_align={ba} bits={bps}")
    print(f"data chunk tag={wav[36:40]} data_sz={struct.unpack('<I', wav[40:44])[0]:,}")

    # 4. Inspect COMPILED.XA streams summary from disc_map
    xa_info = by_path["COMPILED.XA"]
    print(f"\n=== COMPILED.XA SUMMARY ===")
    print(f"LBA {xa_info['lba_start']}..{xa_info['lba_end']} ({xa_info['sector_count']} sectors)")
    print(f"Audio streams detected: {len(xa_info['xa_audio_streams'])}")
    for st in xa_info["xa_audio_streams"]:
        print(" ", st)

    # 5. Inspect .sub Q-channel bad sectors closely
    sub_file = list(Path(".").glob("*.sub"))[0]
    sub_data = sub_file.read_bytes()
    bad_sample = disc_map["subchannel_libcrypt_audit"]["bad_q_crc_sample"]
    print("\n=== .SUB Q-CHANNEL SAMPLE OF BAD CRC SECTORS ===")
    for lba in bad_sample[:10]:
        q = sub_data[lba * 96 + 12 : lba * 96 + 24]
        print(f"  LBA {lba:6d}: Q={q.hex(' ')}")


if __name__ == "__main__":
    main()
