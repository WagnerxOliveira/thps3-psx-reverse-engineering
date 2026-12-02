#!/usr/bin/env python3
"""Inspect exact binary header & section layout of THPS3 PS1 .PSX v4_2 files (aafoun.psx, hawk2.psx)."""
import struct
from pathlib import Path

for name in ["hawk2.psx", "aafoun.psx", "aafoun_l.psx"]:
    b = Path("work/wad_files", name).read_bytes()
    ver, magic, meta_off, num_objs = struct.unpack_from("<HHII", b, 0)
    print(f"\n=== {name} ({len(b):,} bytes) ===")
    print(f"  ver=0x{ver:04X}, magic=0x{magic:04X}, meta_off=0x{meta_off:06X}, num_objs={num_objs}")
    # Inspect object entries (36 bytes each in THPS2 PSX v4!)
    obj_end = 12 + num_objs * 36
    print(f"  Object table: 0x0C .. 0x{obj_end:06X}")
    for i in range(min(num_objs, 4)):
        o = 12 + i * 36
        vals = struct.unpack_from("<iiiiiiHHII", b, o)
        # flags, x, y, z, unk1, unk2, mesh_idx, tx, ty, ptr...
        print(f"    obj[{i}]: flags=0x{vals[0]&0xFFFFFFFF:08X} pos=({vals[1]},{vals[2]},{vals[3]}) u1={vals[4]} u2={vals[5]} mesh_idx={vals[6]} unk={vals[7]} p1=0x{vals[8]:08X} p2=0x{vals[9]:08X}")
    # Right after objects: uint32 num_meshes + num_meshes * uint32 mesh_offsets!
    num_meshes = struct.unpack_from("<I", b, obj_end)[0]
    mesh_offs = struct.unpack_from(f"<{min(num_meshes, 8)}I", b, obj_end + 4)
    print(f"  num_meshes={num_meshes}, first mesh_offs={[hex(x) for x in mesh_offs]}")
    # Inspect first mesh header at mesh_offs[0]!
    if mesh_offs:
        m0 = mesh_offs[0]
        # THPS2 PSX mesh header: flags(u16?), nv(u16), nn(u16), nf(u16), radius(u32), xmin, xmax, ymin, ymax, zmin, zmax (6 int16)? Let's dump 32 bytes!
        print(f"  mesh[0] @ 0x{m0:06X}: {b[m0:m0+32].hex(' ')}")
        h_u16 = struct.unpack_from("<16H", b, m0)
        h_s16 = struct.unpack_from("<16h", b, m0)
        print(f"    as u16: {h_u16[:12]}")
        print(f"    as s16: {h_s16[4:12]}")
    # Inspect meta_off (tagged chunks + texture/CLUT section!)
    print(f"  meta @ 0x{meta_off:06X}: {b[meta_off:meta_off+64].hex(' ')}")
    print(f"  meta ascii: {''.join(chr(x) if 32<=x<127 else '.' for x in b[meta_off:meta_off+64])}")
