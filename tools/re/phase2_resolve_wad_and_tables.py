#!/usr/bin/env python3
"""
Phase 2 Step 4:
1. Verify custom Shaba Games CD.HED hash (0x80054B44) and resolve real filenames of CD.WAD entries!
2. Dump the EXACT COMPILED.XA group offsets (0x800D6228), track lengths (0x800BB478), and song metadata table!
3. Locate & map the master level table, skater table, tricks.bin entry, and overlays in CD.WAD + SLUS_014.19!
"""
import json
import re
import struct
from pathlib import Path

RAM_BASE = 0x80010000
HDR_SIZE = 0x800
GP = 0x800D2CD0


def ram_to_file(addr: int) -> int:
    return addr - RAM_BASE + HDR_SIZE


def read_cstr(exe: bytes, ram_addr: int) -> str:
    if not (RAM_BASE <= ram_addr < RAM_BASE + len(exe) - HDR_SIZE):
        return ""
    off = ram_to_file(ram_addr)
    end = exe.find(b"\x00", off)
    if end == -1:
        end = off + 128
    return exe[off:end].decode("ascii", errors="replace")


def thps3_hed_hash(name: str) -> int:
    crc = 0xFFFFFFFF
    for ch in name.encode("latin1"):
        if 0x41 <= ch <= 0x5A:
            ch += 0x20
        idx = (ch ^ crc) & 0xFF
        for _ in range(8):
            crc = ((crc << 1) | (crc >> 31)) & 0xFFFFFFFF
            if idx & 1:
                crc ^= 0xEDB88320
            idx >>= 1
    return crc


def main():
    exe = Path("work/disc_core/SLUS_014.19").read_bytes()
    wad = Path("work/disc_core/CD.WAD").read_bytes()
    entries = json.loads(Path("work/wad_index_raw.json").read_text(encoding="utf-8"))
    by_hash = {e["hash"]: e for e in entries}

    # 1. Verify custom hash against SLUS_014.19 strings & generated candidates!
    raw_strings = [m.group().decode("ascii") for m in re.finditer(rb"[\x20-\x7e]{3,}", exe)]

    # Also harvest strings from TEXT_ASCII (.PSH headers!) and TRG files and overlay files in CD.WAD!
    extra_candidates = set()
    for e in entries:
        blob = wad[e["offset"] : e["offset"] + e["size"]]
        if e["kind"] == "TEXT_ASCII":
            # Look at #ifndef _FOO_PSH -> foo.psh, foo.psx, foo.trg, etc.
            m = re.search(rb"#ifndef\s+_([A-Za-z0-9_]+)_PSH", blob)
            if m:
                stem = m.group(1).decode("ascii", errors="ignore").lower()
                for ext in [".psh", ".psx", ".trg", ".bmp", ".vab", ".bin", ".pkr", ".anm", ".dat", ".sky", "_o.psx", "_t.psx", "_l.psx", "_g.psx", "_2.psx", "2.psx", "2.psh"]:
                    extra_candidates.add(stem + ext)
                # Also strip trailing digits
                stem2 = re.sub(r"\d+$", "", stem)
                for ext in [".psh", ".psx", ".trg", ".bmp", ".vab", ".bin", "2.psh", "2.psx"]:
                    extra_candidates.add(stem2 + ext)
        elif e["kind"] in ("BIN_0000023c", "BIN_fe00003c", "BIN_0000003c"):
            for sm in re.finditer(rb"[\x20-\x7e]{4,40}", blob):
                extra_candidates.add(sm.group().decode("ascii"))

    # Harvest all format-string patterns and base stems from SLUS_014.19
    candidates = set(raw_strings) | extra_candidates
    # Add common THPS3 PS1 level/file name patterns & prefixes/suffixes
    level_stems = [
        "foun", "foundry", "la", "losang", "rio", "burb", "suburb", "air", "airport",
        "skil", "skater", "cana", "canada", "toky", "tokyo", "down", "downh", "dwn2",
        "ship", "cruise", "park", "parked", "shop", "skateshop", "ware", "burn", "rosw",
        "foun2", "la2", "rio2", "burb2", "air2", "skil2", "cana2", "toky2", "down2", "ship2",
        "skate2", "skate2p", "skate2g", "tricks", "font", "menus", "ui", "frontend",
        "hawk", "bam", "caballer", "cab", "campbell", "camp", "glifberg", "glif", "koston", "kost",
        "lasek", "las", "mullen", "mul", "muska", "musk", "reynolds", "reyn", "rowley", "rowl",
        "steamer", "steam", "thomas", "thom", "darth", "maul", "wolv", "wolver", "officer", "dick",
        "carrera", "ollie", "demoness", "neversoft", "shaba", "cas", "create",
    ]
    prefixes = ["", "sk", "sk2", "lev", "lev2", "l_", "p_", "c_", "s_", "t_", "b_", "d_", "m_", "o_"]
    suffixes = [
        "", "_o", "_l", "_t", "_g", "_s", "_2", "_sky", "_lo", "_hi", "_bg", "_hud",
        "0", "1", "2", "3", "4", "5", "6", "7", "8", "9",
        "01", "02", "03", "04", "05", "06", "07", "08", "09", "10",
    ]
    exts = [".psx", ".psh", ".trg", ".vab", ".sfx", ".bmp", ".tim", ".bin", ".fnt", ".prk", ".dat", ".pal", ".sky", ".ovl", ".seq", ".kat", ".wad"]
    for st in level_stems:
        for p in prefixes[:6]:
            for su in suffixes[:12]:
                for ex in exts[:10]:
                    candidates.add(f"{p}{st}{su}{ex}")

    # Also strip leading slashes/extensions and combine printf stems
    more = set()
    for s in list(candidates):
        if "." in s and len(s) < 40:
            stem = s.rsplit(".", 1)[0]
            for ex in [".psx", ".psh", ".trg", ".vab", ".bmp", ".bin", ".fnt", ".prk", ".sfx"]:
                more.add(stem + ex)
            # Increment trailing digits (e.g. crpants0.bmp -> crpants1..9.bmp)
            m = re.match(r"^(.*?)(\d+)(\.[a-z0-9]+)$", s, re.I)
            if m:
                base, num, ext = m.groups()
                w = len(num)
                for n in range(0, 60):
                    more.add(f"{base}{n:0{w}d}{ext}")
                    more.add(f"{base}{n}{ext}")
    candidates |= more

    resolved = {}
    for c in candidates:
        h = thps3_hed_hash(c)
        if h in by_hash:
            resolved[h] = c

    print(f"=== CD.HED HASH CRACK RESULT ===")
    print(f"Matched {len(resolved)} / {len(entries)} CD.WAD filenames on first pass!")
    for e in entries:
        if e["hash"] in resolved:
            e["filename"] = resolved[e["hash"]]
    # Show resolved non-BMP files first!
    non_bmp_resolved = [e for e in entries if e.get("filename") and e["kind"] != "BMP"]
    print(f"\nResolved NON-BMP files ({len(non_bmp_resolved)}):")
    for e in non_bmp_resolved[:80]:
        print(f"  [{e['index']:4d}] {e['hash_hex']} {e['kind']:18s} {e['size']:8d} B | {e['filename']}")

    # 2. Dump COMPILED.XA group offsets & track table!
    print("\n=== COMPILED.XA EXACT TRACK TABLE ===")
    grp_off_ram = GP + 0x3558  # 0x800D6228
    grp_off_file = ram_to_file(grp_off_ram)
    grp_starts = struct.unpack_from("<4I", exe, grp_off_file)
    print(f"Group starts (in 8-sector chunks) at RAM 0x{grp_off_ram:08X}: {list(grp_starts)} -> sector offsets {[x*8 for x in grp_starts]}")

    len_off_file = ram_to_file(0x800BB478)
    tracks = []
    for g in range(4):
        lens = struct.unpack_from("<8I", exe, len_off_file + g * 32)
        for ch, ln in enumerate(lens):
            if ln != 0xFFFFFFFF and ln > 0:
                start_sec = grp_starts[g] * 8
                len_sec = ln * 8
                # Each channel gets 1 sector every 8 sectors! At 37.8kHz stereo 4-bit XA ADPCM:
                # 18.75 sectors/sec per channel (150 sectors/sec / 8 channels = 18.75 sectors/sec)!
                # Wait: 1 XA sector = 18 sound groups x 224 stereo samples = 4032 samples / 2 = 2016 stereo sample frames!
                # 2016 / 37800 = 0.0533333... sec/sector = 1 / 18.75 sec/sector EXACTLY!
                dur_sec = ln / 18.75
                tracks.append({
                    "track_index": len(tracks),
                    "group": g,
                    "channel": ch,
                    "start_chunk": grp_starts[g],
                    "length_chunks": ln,
                    "lba_rel_start": start_sec,
                    "lba_rel_end": start_sec + len_sec - 1,
                    "disc_lba_start": 41144 + start_sec,
                    "disc_lba_end": 41144 + start_sec + len_sec - 1,
                    "duration_sec": round(dur_sec, 2),
                })
    for t in tracks:
        print(
            f"  Track {t['track_index']:2d}: grp={t['group']} ch={t['channel']} "
            f"relLBA={t['lba_rel_start']:6d}..{t['lba_rel_end']:6d} "
            f"discLBA={t['disc_lba_start']:6d}..{t['disc_lba_end']:6d} "
            f"chunks={t['length_chunks']:4d} dur={t['duration_sec']:6.2f}s ({int(t['duration_sec']//60)}:{int(t['duration_sec']%60):02d})"
        )

    # Search for soundtrack song/artist strings in SLUS_014.19
    print("\n=== SONG / ARTIST STRINGS CHECK IN SLUS_014.19 ===")
    # Inspect pointers right around 0x800BB4F8!
    off_meta = ram_to_file(0x800BB4F8)
    for i in range(40):
        ptr = struct.unpack_from("<I", exe, off_meta + i * 4)[0]
        if RAM_BASE <= ptr < RAM_BASE + len(exe) - HDR_SIZE:
            s = read_cstr(exe, ptr)
            if s:
                print(f"  0x{0x800BB4F8 + i*4:08X} -> 0x{ptr:08X}: {s!r}")

    # Also search for known THPS3 PS1 soundtrack keywords (e.g. Ramones, Motorhead, CKY, AFI, Xzibit, KRS, Zebrahead, Alien Ant Farm, Bodyjar, Del, Red Hot, Adolescents, House of Pain, etc.)
    for kw in [b"Ramones", b"Motorhead", b"Mot\xf6rhead", b"CKY", b"AFI", b"Xzibit", b"KRS", b"Zebrahead", b"Alien", b"Bodyjar", b"Del ", b"Adolescents", b"Ace of", b"Blitzkrieg", b"96 Quite", b"Wish", b"Fight Like", b"Not The Same", b"Check", b"Amoeba", b"Hush", b"Paparazzi", b"Pulse", b"If You Must", b"I'm Destroying"]:
        idx = exe.lower().find(kw.lower())
        if idx != -1:
            s_start = exe.rfind(b"\x00", max(0, idx - 32), idx) + 1
            print(f"  Found song/artist kw {kw!r} at file 0x{s_start:06X} (RAM 0x{RAM_BASE + s_start - HDR_SIZE:08X}): {read_cstr(exe, RAM_BASE + s_start - HDR_SIZE)!r}")

    Path("work/wad_index_resolved.json").write_text(json.dumps(entries, indent=2), encoding="utf-8")
    Path("work/xa_tracks_raw.json").write_text(json.dumps(tracks, indent=2), encoding="utf-8")


if __name__ == "__main__":
    main()
