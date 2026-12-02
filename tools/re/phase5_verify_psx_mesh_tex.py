#!/usr/bin/env python3
"""Verify exact byte-for-byte vertex, normal, face, and texture structures inside hawk2.psx, aafoun.psx & aafoun_l.psx."""
import struct
from pathlib import Path

def dump_mesh0(fname):
    b = Path("work/wad_files", fname).read_bytes()
    ver, magic, meta_off, num_objs = struct.unpack_from("<HHII", b, 0)
    obj_end = 12 + num_objs * 36
    num_meshes = struct.unpack_from("<I", b, obj_end)[0]
    m0, m1 = struct.unpack_from("<II", b, obj_end + 4)
    print(f"\n=== {fname}: mesh[0] 0x{m0:X}..0x{m1:X} (len={m1-m0}) ===")
    unk, nv, nn, nf, rad, xmax, xmin, ymax, ymin, zmax, zmin, tail = struct.unpack_from("<HHHHIhhhhhhI", b, m0)
    print(f"  header(28B): unk={unk} nv={nv} nn={nn} nf={nf} rad=0x{rad:X} bbox=X[{xmin},{xmax}] Y[{ymin},{ymax}] Z[{zmin},{zmax}] tail=0x{tail:08X}")
    pos = m0 + 28
    # Vertices: nv * 8 bytes (x, y, z, pad int16)!
    print("  first 4 verts (8B each):")
    for i in range(min(nv, 4)):
        vx, vy, vz, vp = struct.unpack_from("<hhhh", b, pos + i * 8)
        print(f"    v[{i}] = ({vx}, {vy}, {vz}) pad={vp}")
    pos += nv * 8
    # Normals: nn * 8 bytes (nx, ny, nz, pad int16)!
    print(f"  normals start at 0x{pos:X}, first 3 normals (8B each):")
    for i in range(min(nn, 3)):
        nx, ny, nz, npad = struct.unpack_from("<hhhh", b, pos + i * 8)
        print(f"    n[{i}] = ({nx}, {ny}, {nz}) pad={npad}")
    pos += nn * 8
    # Faces start at pos! Dump first 8 faces by reading flags (u16) + length (u16)!
    print(f"  faces start at 0x{pos:X} (remaining={m1 - pos} bytes for {nf} faces):")
    for i in range(nf):
        if pos + 4 > m1:
            print(f"    [!] OVERFLOW at face {i}")
            break
        flags, flen = struct.unpack_from("<HH", b, pos)
        if flen == 0 or pos + flen > m1:
            print(f"    [!] BAD flen={flen} at face {i}, pos=0x{pos:X}, raw={b[pos:pos+16].hex(' ')}")
            break
        if i < 6:
            print(f"    f[{i:2d}] off=0x{pos:X} flags=0x{flags:04X} len={flen:2d} | {b[pos+4:pos+flen].hex(' ')}")
        pos += flen
    print(f"  faces ended at 0x{pos:X} vs m1=0x{m1:X} (diff={m1 - pos})")

dump_mesh0("hawk2.psx")
dump_mesh0("aafoun.psx")

# Also inspect aafoun_l.psx texture section!
b = Path("work/wad_files/aafoun_l.psx").read_bytes()
pos = 0x10
# Tagged chunks until 0xFFFFFFFF
while True:
    tag = struct.unpack_from("<I", b, pos)[0]
    pos += 4
    if tag == 0xFFFFFFFF:
        break
    clen = struct.unpack_from("<I", b, pos)[0]
    pos += 4 + clen
num_tex_names = struct.unpack_from("<I", b, pos)[0]
pos += 4
tex_hashes = struct.unpack_from(f"<{num_tex_names}I", b, pos)
pos += num_tex_names * 4
num_pal4 = struct.unpack_from("<I", b, pos)[0]
pos += 4
print(f"\n=== aafoun_l.psx TEXTURES ===")
print(f"  num_tex_names={num_tex_names}, num_pal4={num_pal4} (at 0x{pos-4:X})")
# Each 4-bit palette = 4B pal_id + 16*2B = 36 bytes!
pos += num_pal4 * 36
num_pal8 = struct.unpack_from("<I", b, pos)[0]
pos += 4
print(f"  num_pal8={num_pal8} (at 0x{pos-4:X})")
pos += num_pal8 * (4 + 512)
num_pal16 = struct.unpack_from("<I", b, pos)[0]
pos += 4
print(f"  num_tex_entries(after pal8)={num_pal16} (at 0x{pos-4:X})")
print(f"  next 48 bytes: {b[pos:pos+48].hex(' ')}")
# Check if offsets table of num_pal16 uint32s!
tex_offs = struct.unpack_from(f"<{min(num_pal16, 6)}I", b, pos)
print(f"  first tex_offs: {[hex(x) for x in tex_offs]}")
if tex_offs and tex_offs[0] < len(b):
    t0 = tex_offs[0]
    print(f"  tex[0] @ 0x{t0:X}: {b[t0:t0+32].hex(' ')}")
    print(f"  tex[0] as <IIIIHHHH: {struct.unpack_from('<IIIIHHHH', b, t0)}")
