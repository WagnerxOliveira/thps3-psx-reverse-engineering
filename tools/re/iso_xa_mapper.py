#!/usr/bin/env python3
"""
Phase 1: Raw Mode 2/2352 ISO9660 + CD-ROM XA Disc Mapper & CloneCD .sub LibCrypt Auditor.
Reads work/SLUS-01419.img directly at 2352 bytes/sector without stripping XA subheaders.
"""
import csv
import hashlib
import json
import os
import struct
from pathlib import Path

SECTOR_SIZE = 2352
USER_DATA_OFFSET_M2F1 = 24
USER_DATA_SIZE_M2F1 = 2048


def read_sector_raw(fh, lba: int) -> bytes:
    fh.seek(lba * SECTOR_SIZE)
    return fh.read(SECTOR_SIZE)


def read_sector_m2f1(fh, lba: int) -> bytes:
    sec = read_sector_raw(fh, lba)
    return sec[USER_DATA_OFFSET_M2F1 : USER_DATA_OFFSET_M2F1 + USER_DATA_SIZE_M2F1]


def parse_xa_system_use(su: bytes) -> dict:
    # CD-ROM XA directory record System Use Extension (14 bytes ending or containing 'XA')
    idx = su.find(b"XA")
    if idx < 0 or idx < 6:
        return {"has_xa": False}
    base = idx - 6
    if base + 14 > len(su):
        return {"has_xa": False}
    gid, uid, attrs = struct.unpack(">HHH", su[base : base + 6])
    file_num = su[base + 8]
    return {
        "has_xa": True,
        "xa_gid": gid,
        "xa_uid": uid,
        "xa_attrs_hex": f"0x{attrs:04x}",
        "is_mode2_form1": bool(attrs & 0x0800),
        "is_mode2_form2": bool(attrs & 0x1000),
        "is_interleaved": bool(attrs & 0x2000),
        "is_cdda": bool(attrs & 0x4000),
        "is_dir": bool(attrs & 0x8000),
        "xa_file_num": file_num,
    }


def parse_directory(fh, lba: int, size: int, path_prefix: str, out_files: list):
    n_sectors = (size + USER_DATA_SIZE_M2F1 - 1) // USER_DATA_SIZE_M2F1
    for s in range(n_sectors):
        buf = read_sector_m2f1(fh, lba + s)
        off = 0
        while off < USER_DATA_SIZE_M2F1:
            rec_len = buf[off]
            if rec_len == 0:
                break
            rec = buf[off : off + rec_len]
            off += rec_len
            ext_lba = struct.unpack("<I", rec[2:6])[0]
            data_len = struct.unpack("<I", rec[10:14])[0]
            flags = rec[25]
            name_len = rec[32]
            raw_name = rec[33 : 33 + name_len]
            if raw_name in (b"\x00", b"\x01"):
                continue
            name = raw_name.decode("ascii", errors="replace")
            clean_name = name.split(";")[0]
            su_off = 33 + name_len + (1 if (name_len % 2 == 0) else 0)
            xa_info = parse_xa_system_use(rec[su_off:])
            full_path = f"{path_prefix}/{clean_name}" if path_prefix else clean_name
            is_dir = bool(flags & 0x02)
            sectors_used = (data_len + USER_DATA_SIZE_M2F1 - 1) // USER_DATA_SIZE_M2F1
            entry = {
                "path": full_path,
                "iso_name": name,
                "is_dir": is_dir,
                "lba_start": ext_lba,
                "lba_end": ext_lba + max(sectors_used, 1) - 1,
                "sector_count": sectors_used,
                "size_iso_bytes": data_len,
                "raw_disc_offset_hex": f"0x{ext_lba * SECTOR_SIZE:08X}",
                "raw_disc_size_bytes": sectors_used * SECTOR_SIZE,
                "iso_flags_hex": f"0x{flags:02x}",
                **xa_info,
            }
            out_files.append(entry)
            if is_dir:
                parse_directory(fh, ext_lba, data_len, full_path, out_files)


def inspect_file_sectors(fh, entry: dict) -> dict:
    """Sample actual sector submodes & magic bytes for each file."""
    lba0 = entry["lba_start"]
    cnt = entry["sector_count"]
    form1_cnt = 0
    form2_cnt = 0
    video_cnt = 0
    audio_cnt = 0
    data_cnt = 0
    xa_channels = set()
    first_magic = b""

    # Inspect all sectors for small files or full scan for accurate XA/STR accounting
    for i in range(cnt):
        sec = read_sector_raw(fh, lba0 + i)
        sub_file = sec[16]
        sub_chan = sec[17]
        sub_mode = sec[18]
        sub_cod = sec[19]
        is_f2 = bool(sub_mode & 0x20)
        if is_f2:
            form2_cnt += 1
        else:
            form1_cnt += 1
        if sub_mode & 0x02:
            video_cnt += 1
        if sub_mode & 0x04:
            audio_cnt += 1
            xa_channels.add((sub_file, sub_chan, sub_cod))
        if sub_mode & 0x08:
            data_cnt += 1
        if i == 0:
            first_magic = sec[24:40]

    # Compute SHA-256 of Form 1 payload (or raw sectors for Form 2 / mixed)
    h = hashlib.sha256()
    if form2_cnt == 0 and entry["size_iso_bytes"] > 0:
        rem = entry["size_iso_bytes"]
        for i in range(cnt):
            chunk = read_sector_m2f1(fh, lba0 + i)
            take = min(rem, USER_DATA_SIZE_M2F1)
            h.update(chunk[:take])
            rem -= take
        hash_scope = "mode2_form1_payload"
    else:
        fh.seek(lba0 * SECTOR_SIZE)
        rem = cnt * SECTOR_SIZE
        while rem > 0:
            chunk = fh.read(min(rem, 1024 * 1024))
            h.update(chunk)
            rem -= len(chunk)
        hash_scope = "raw_2352_sectors"

    return {
        "actual_form1_sectors": form1_cnt,
        "actual_form2_sectors": form2_cnt,
        "xa_video_sectors": video_cnt,
        "xa_audio_sectors": audio_cnt,
        "xa_data_sectors": data_cnt,
        "xa_audio_streams": [
            {"file": f, "channel": c, "coding_hex": f"0x{cod:02x}"}
            for (f, c, cod) in sorted(xa_channels)
        ],
        "first_16_bytes_hex": first_magic.hex(),
        "first_16_bytes_ascii": "".join(chr(b) if 32 <= b < 127 else "." for b in first_magic),
        "sha256": h.hexdigest(),
        "hash_scope": hash_scope,
    }


def crc16_subq(data10: bytes) -> int:
    crc = 0
    for b in data10:
        crc ^= b << 8
        for _ in range(8):
            if crc & 0x8000:
                crc = ((crc << 1) ^ 0x1021) & 0xFFFF
            else:
                crc = (crc << 1) & 0xFFFF
    return crc ^ 0xFFFF


def audit_subchannel_libcrypt(sub_path: Path, total_sectors: int) -> dict:
    """De-interleave Q subchannel from CloneCD .sub (96 bytes/sector) and check CRC16 anomalies."""
    bad_crc_sectors = []
    libcrypt_window_bad = []
    data = sub_path.read_bytes()
    assert len(data) == total_sectors * 96, f"SUB size mismatch: {len(data)}"
    # In CloneCD .sub, 96 bytes = 12 bytes P, 12 bytes Q, 12 bytes R..W (non-interleaved channel blocks!)
    for lba in range(total_sectors):
        q = data[lba * 96 + 12 : lba * 96 + 24]
        expected_crc = struct.unpack(">H", q[10:12])[0]
        calc_crc = crc16_subq(q[:10])
        if calc_crc != expected_crc:
            bad_crc_sectors.append(lba)
            if 13955 <= lba <= 45000:
                libcrypt_window_bad.append(lba)
    return {
        "sub_file": sub_path.name,
        "total_sectors": total_sectors,
        "bad_q_crc_count": len(bad_crc_sectors),
        "bad_q_crc_sample": bad_crc_sectors[:20],
        "libcrypt_window_bad_count": len(libcrypt_window_bad),
        "libcrypt_detected": len(libcrypt_window_bad) >= 8,
    }


def main():
    img_path = Path("work/SLUS-01419.img")
    total_size = img_path.stat().st_size
    total_sectors = total_size // SECTOR_SIZE
    assert total_size == 706037472 and total_sectors == 300186

    sub_files = list(Path(".").glob("*.sub"))
    assert len(sub_files) == 1
    sub_report = audit_subchannel_libcrypt(sub_files[0], total_sectors)

    with img_path.open("rb") as fh:
        # Check License sector (LBA 4) & PVD (LBA 16)
        lic = read_sector_m2f1(fh, 4)
        lic_str = lic[:96].decode("ascii", errors="replace").strip("\x00 ")

        pvd = read_sector_m2f1(fh, 16)
        assert pvd[0] == 1 and pvd[1:6] == b"CD001", "Invalid ISO9660 PVD"
        sys_id = pvd[8:40].decode("ascii", errors="replace").strip()
        vol_id = pvd[40:72].decode("ascii", errors="replace").strip()
        vol_space_size = struct.unpack("<I", pvd[80:84])[0]
        xa_sig = pvd[1024:1032].decode("ascii", errors="replace")
        root_rec = pvd[156:190]
        root_lba = struct.unpack("<I", root_rec[2:6])[0]
        root_size = struct.unpack("<I", root_rec[10:14])[0]

        entries = []
        parse_directory(fh, root_lba, root_size, "", entries)

        # Inspect every file entry
        files_only = []
        dirs_only = []
        sector_owner = [None] * total_sectors
        for s in range(0, 16):
            sector_owner[s] = "SYSTEM_AREA_LICENSE"
        sector_owner[16] = "ISO9660_PVD"
        sector_owner[17] = "ISO9660_VDST"
        for s in range(18, root_lba + (root_size + 2047) // 2048):
            if sector_owner[s] is None:
                sector_owner[s] = "ISO9660_TABLES_ROOTDIR"

        for e in entries:
            if e["is_dir"]:
                dirs_only.append(e)
                for s in range(e["lba_start"], e["lba_start"] + max(e["sector_count"], 1)):
                    if s < total_sectors and sector_owner[s] is None:
                        sector_owner[s] = f"DIR:{e['path']}"
            else:
                details = inspect_file_sectors(fh, e)
                e.update(details)
                files_only.append(e)
                for s in range(e["lba_start"], e["lba_start"] + e["sector_count"]):
                    if s < total_sectors:
                        sector_owner[s] = e["path"]

        # Extract SYSTEM.CNF text for verification
        sys_cnf_text = ""
        for f in files_only:
            if f["path"].upper() == "SYSTEM.CNF":
                raw = read_sector_m2f1(fh, f["lba_start"])[: f["size_iso_bytes"]]
                sys_cnf_text = raw.decode("ascii", errors="replace").strip()

        # Identify contiguous unmapped gaps (padding / hidden data?)
        unmapped_ranges = []
        i = 0
        while i < total_sectors:
            if sector_owner[i] is None:
                start = i
                while i < total_sectors and sector_owner[i] is None:
                    i += 1
                end = i - 1
                # Check if gap is zeroed or contains non-zero data!
                non_zero_count = 0
                first_nonzero_lba = None
                first_nonzero_hex = ""
                for s in range(start, min(end + 1, start + 64)):
                    sec = read_sector_raw(fh, s)
                    payload = sec[24:2072]
                    if any(payload):
                        non_zero_count += 1
                        if first_nonzero_lba is None:
                            first_nonzero_lba = s
                            first_nonzero_hex = payload[:32].hex()
                unmapped_ranges.append(
                    {
                        "lba_start": start,
                        "lba_end": end,
                        "sector_count": end - start + 1,
                        "raw_offset_hex": f"0x{start * SECTOR_SIZE:08X}",
                        "sampled_nonzero_sectors": non_zero_count,
                        "first_nonzero_lba": first_nonzero_lba,
                        "first_nonzero_head_hex": first_nonzero_hex,
                    }
                )
            else:
                i += 1

    files_only.sort(key=lambda x: x["lba_start"])

    disc_map = {
        "disc_id": "SLUS-01419",
        "volume_id": vol_id,
        "system_id": sys_id,
        "xa_signature": xa_sig,
        "license_string": lic_str,
        "system_cnf": sys_cnf_text,
        "iso_volume_space_sectors": vol_space_size,
        "actual_disc_sectors": total_sectors,
        "actual_disc_bytes": total_size,
        "root_dir_lba": root_lba,
        "root_dir_size": root_size,
        "directory_count": len(dirs_only),
        "file_count": len(files_only),
        "directories": dirs_only,
        "files": files_only,
        "unmapped_sector_ranges": unmapped_ranges,
        "subchannel_libcrypt_audit": sub_report,
    }

    Path("data/disc_map.json").write_text(json.dumps(disc_map, indent=2), encoding="utf-8")

    with Path("data/disc_map.csv").open("w", newline="", encoding="utf-8") as cf:
        w = csv.writer(cf)
        w.writerow(
            [
                "path",
                "lba_start",
                "lba_end",
                "sector_count",
                "size_iso_bytes",
                "raw_disc_offset_hex",
                "actual_form1_sectors",
                "actual_form2_sectors",
                "xa_video_sectors",
                "xa_audio_sectors",
                "xa_audio_streams_count",
                "first_16_bytes_ascii",
                "sha256",
            ]
        )
        for f in files_only:
            w.writerow(
                [
                    f["path"],
                    f["lba_start"],
                    f["lba_end"],
                    f["sector_count"],
                    f["size_iso_bytes"],
                    f["raw_disc_offset_hex"],
                    f["actual_form1_sectors"],
                    f["actual_form2_sectors"],
                    f["xa_video_sectors"],
                    f["xa_audio_sectors"],
                    len(f["xa_audio_streams"]),
                    f["first_16_bytes_ascii"],
                    f["sha256"],
                ]
            )

    summary = {
        "volume_id": vol_id,
        "system_cnf": sys_cnf_text,
        "license_string": lic_str,
        "file_count": len(files_only),
        "directory_count": len(dirs_only),
        "unmapped_ranges_count": len(unmapped_ranges),
        "unmapped_total_sectors": sum(r["sector_count"] for r in unmapped_ranges),
        "libcrypt_detected": sub_report["libcrypt_detected"],
        "bad_q_crc_count": sub_report["bad_q_crc_count"],
    }
    Path("docs/validation_reports/phase1_iso_xa_report.json").write_text(
        json.dumps(summary, indent=2), encoding="utf-8"
    )
    print(json.dumps(summary, indent=2))
    print("\n--- COMPLETE DISC FILE LISTING ---")
    for f in files_only:
        print(
            f"LBA {f['lba_start']:6d}..{f['lba_end']:6d} ({f['sector_count']:6d} sec) | "
            f"F1:{f['actual_form1_sectors']:6d} F2:{f['actual_form2_sectors']:6d} "
            f"V:{f['xa_video_sectors']:5d} A:{f['xa_audio_sectors']:5d} | "
            f"{f['size_iso_bytes']:10d} B | {f['path']} | magic={f['first_16_bytes_ascii']!r}"
        )
    print("\n--- UNMAPPED SECTOR RANGES ---")
    for r in unmapped_ranges:
        print(r)


if __name__ == "__main__":
    main()
