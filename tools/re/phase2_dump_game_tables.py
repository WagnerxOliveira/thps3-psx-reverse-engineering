#!/usr/bin/env python3
"""
Phase 2 / 6 Discovery:
Inspect SLUS_014.19 strings & pointer tables for:
- All levels (names, filenames, goals, overlays)
- All skaters (pros + secret skaters, stats, bios, special tricks, default tricks)
- All soundtrack songs (titles + artists)
- Cheats, menus, and global RAM addresses
"""
import json
import re
import struct
from pathlib import Path

RAM_BASE = 0x80010000
HDR_SIZE = 0x800


def file_to_ram(off: int) -> int:
    return RAM_BASE + off - HDR_SIZE


def ram_to_file(addr: int) -> int:
    return addr - RAM_BASE + HDR_SIZE


def main():
    exe = Path("work/disc_core/SLUS_014.19").read_bytes()
    # Dump all strings >= 3 chars with their RAM addresses into work/exe_strings.json for deep analysis
    strs = []
    for m in re.finditer(rb"[\x20-\x7e]{3,}", exe):
        off = m.start()
        if off < HDR_SIZE:
            continue
        strs.append({
            "file_off_hex": f"0x{off:06X}",
            "ram_hex": f"0x{file_to_ram(off):08X}",
            "text": m.group().decode("ascii"),
        })
    Path("work/exe_strings.json").write_text(json.dumps(strs, indent=2), encoding="utf-8")
    print(f"Saved {len(strs)} strings from SLUS_014.19 to work/exe_strings.json")

    # Show sections of interesting strings (skipping pure random ASCII noise inside .text!)
    # Notice data/rodata starts around file 0x0A5000+ (RAM 0x800B4800+)!
    rodata_strs = [s for s in strs if int(s["file_off_hex"], 16) >= 0x0A5000]
    print(f"Strings in .rodata/.data (>= file 0x0A5000): {len(rodata_strs)}")

    # Print notable clusters
    keywords = [
        "Foundry", "Canada", "Rio", "Suburbia", "Airport", "Skater Island", "Los Angeles", "Tokyo",
        "Cruise", "Downhill", "Warehouse", "Burnside", "Roswell",
        "Tony Hawk", "Bam Margera", "Steve Caballero", "Kareem", "Rune Glifberg", "Eric Koston",
        "Bucky Lasek", "Rodney Mullen", "Chad Muska", "Andrew Reynolds", "Geoff Rowley", "Elissa",
        "Jamie Thomas", "Darth Maul", "Wolverine", "Officer Dick", "Demoness", "Ollie", "Carrera",
        "900", "Christ Air", "McTwist", "Darkslide", "Casper", "Kickflip", "Heelflip", "Revert",
        "Ace of Spades", "Blitzkrieg", "96 Quite", "Ramones", "Motorhead", "AFI", "CKY", "Zebrahead",
    ]
    print("\n=== KEYWORD MATCHES IN SLUS_014.19 ===")
    for kw in keywords:
        matches = [s for s in rodata_strs if kw.lower() in s["text"].lower()]
        if matches:
            sample = [(m["ram_hex"], m["text"][:60]) for m in matches[:4]]
            print(f"  {kw:16s} ({len(matches):2d}): {sample}")


if __name__ == "__main__":
    main()
