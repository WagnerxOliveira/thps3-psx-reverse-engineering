#!/usr/bin/env python3
"""
Phase 7 (Part A): Build & Populate the Organized Google Drive Master Vault
in account wagneroliveira2395@gmail.com using the official `gdrive` CLI.
Strictly private (owner-only, zero --type anyone public exposure).
"""
import hashlib
import json
import shutil
import subprocess
import time
import zipfile
from pathlib import Path

GDRIVE_BIN = shutil.which("gdrive") or "gdrive.cmd"


def run_gdrive(args: list[str], retries: int = 5) -> str:
    for attempt in range(retries):
        r = subprocess.run([GDRIVE_BIN, *args], capture_output=True, text=True)
        if r.returncode == 0:
            return r.stdout.strip()
        err = r.stderr or r.stdout
        if ("RATE_LIMIT_EXCEEDED" in err or "rateLimitExceeded" in err or "429" in err) and attempt < retries - 1:
            wait = 15 * (attempt + 1)
            print(f"  [RATE-LIMIT] Waiting {wait}s before retry {attempt+2}/{retries}...")
            time.sleep(wait)
            continue
        raise RuntimeError(f"gdrive {' '.join(args)} failed: {err}")
    raise RuntimeError("unreachable")


def extract_id(output: str) -> str:
    try:
        obj = json.loads(output)
        if isinstance(obj, dict) and "id" in obj:
            return obj["id"]
        if isinstance(obj, list) and obj and "id" in obj[0]:
            return obj[0]["id"]
    except Exception:
        pass
    import re
    m = re.search(r"(?:id|ID)\s*[:=]\s*[\"']?([a-zA-Z0-9_-]{15,})[\"']?", output)
    if m:
        return m.group(1)
    m2 = re.search(r"([a-zA-Z0-9_-]{28,})", output)
    if m2:
        return m2.group(1)
    raise RuntimeError(f"Could not extract Drive ID from output: {output}")


def get_or_create_folder(name: str, parent_id: str | None = None) -> str:
    q_args = ["readonly", "search", "--name-exact", name, "--type", "folder", "--json"]
    if parent_id:
        q_args += ["--parent-id", parent_id]
    out = run_gdrive(q_args)
    items = json.loads(out) if out.startswith("[") else []
    if items:
        return items[0]["id"]
    mk_args = ["mutate", "mkdir", name, "--json"]
    if parent_id:
        mk_args += ["--parent", parent_id]
    mk_out = run_gdrive(mk_args)
    return extract_id(mk_out)


def upload_if_missing(local_path: Path, parent_id: str, remote_name: str | None = None) -> dict:
    name = remote_name or local_path.name
    existing_out = run_gdrive(["readonly", "search", "--name-exact", name, "--parent-id", parent_id, "--json"])
    existing = json.loads(existing_out) if existing_out.startswith("[") else []
    if existing:
        fid = existing[0]["id"]
        print(f"  [EXISTS] {name} ({fid})")
        return {"name": name, "id": fid, "size_bytes": local_path.stat().st_size, "status": "existing"}
    up_out = run_gdrive(["mutate", "upload", str(local_path), "--parent", parent_id, "--json"])
    fid = extract_id(up_out)
    print(f"  [UPLOAD] {name} ({local_path.stat().st_size:,} B -> {fid})")
    return {"name": name, "id": fid, "size_bytes": local_path.stat().st_size, "status": "uploaded"}


def make_zip(zip_path: Path, pairs: list[tuple[Path, str]]):
    zip_path.parent.mkdir(parents=True, exist_ok=True)
    with zipfile.ZipFile(zip_path, "w", compression=zipfile.ZIP_DEFLATED, compresslevel=6) as zf:
        for src, arcname in pairs:
            if src.exists():
                zf.write(src, arcname)


def main():
    stage = Path("build/drive_stage")
    stage.mkdir(parents=True, exist_ok=True)

    # 1. Create SHA256SUMS.txt for original disc files
    orig_files = [
        p for p in sorted(Path(".").iterdir())
        if p.is_file() and p.suffix.lower() in (".ccd", ".sub", ".ecm")
    ]
    sha_lines = []
    for f in orig_files:
        h = hashlib.sha256()
        with f.open("rb") as fh:
            for chunk in iter(lambda: fh.read(4 * 1024 * 1024), b""):
                h.update(chunk)
        sha_lines.append(f"{h.hexdigest()}  {f.name}")
    sha_file = stage / "SHA256SUMS.txt"
    sha_file.write_text("\n".join(sha_lines) + "\n", encoding="utf-8")

    # 2. Build clean portable archives for bulk assets (535 MP3s, 3D GLB/OBJ/Blueprints, RE Data JSON/CSV)
    audio_zip = stage / "THPS3_PS1_All_535_Audio_MP3.zip"
    if not audio_zip.exists():
        pairs = [(p, str(p.relative_to("extracted/audio/web")).replace("\\", "/")) for p in sorted(Path("extracted/audio/web").rglob("*.mp3"))]
        make_zip(audio_zip, pairs)
        print(f"Packed {audio_zip.name}: {audio_zip.stat().st_size:,} bytes ({len(pairs)} mp3s)")

    geo_zip = stage / "THPS3_PS1_3D_GLB_OBJ_Blueprints.zip"
    if not geo_zip.exists():
        pairs = [(p, str(p.relative_to("extracted/geometry")).replace("\\", "/")) for p in sorted(Path("extracted/geometry").rglob("*")) if p.is_file()]
        make_zip(geo_zip, pairs)
        print(f"Packed {geo_zip.name}: {geo_zip.stat().st_size:,} bytes ({len(pairs)} files)")

    data_zip = stage / "THPS3_PS1_RE_Data_Catalogs.zip"
    if not data_zip.exists():
        pairs = [(p, p.name) for p in sorted(Path("data").iterdir()) if p.is_file()]
        make_zip(data_zip, pairs)
        print(f"Packed {data_zip.name}: {data_zip.stat().st_size:,} bytes ({len(pairs)} files)")

    saves_readme = stage / "README_CLOUD_SAVES.txt"
    saves_readme.write_text(
        "THPS3 PS1 (SLUS-01419) — Backup Vault de Save States (.state)\n"
        "Os saves rápidos do emulador web são sincronizados automaticamente no Google Cloud Firebase (Firestore + Storage)\n"
        "e podem ser exportados como .state e arquivados nesta pasta do Google Drive (wagneroliveira2395@gmail.com).\n",
        encoding="utf-8",
    )

    # 3. Create organized 6-folder hierarchy in Google Drive (wagneroliveira2395@gmail.com)
    root_id = get_or_create_folder("THPS3-PSX-SLUS01419-Vault")
    folders = {
        "01_disc_original_backup": get_or_create_folder("01_disc_original_backup", root_id),
        "02_audio_535_mp3_and_ost": get_or_create_folder("02_audio_535_mp3_and_ost", root_id),
        "03_videos_19_str_mp4": get_or_create_folder("03_videos_19_str_mp4", root_id),
        "04_geometry_3d_glb_obj_blueprints": get_or_create_folder("04_geometry_3d_glb_obj_blueprints", root_id),
        "05_reverse_engineering_docs_data": get_or_create_folder("05_reverse_engineering_docs_data", root_id),
        "06_cloud_saves_backup": get_or_create_folder("06_cloud_saves_backup", root_id),
    }

    uploaded = {k: [] for k in folders}

    print("\n=== [1/6] Uploading Original Disc Backup & Checksums ===")
    uploaded["01_disc_original_backup"].append(upload_if_missing(sha_file, folders["01_disc_original_backup"]))
    for f in orig_files:
        uploaded["01_disc_original_backup"].append(upload_if_missing(f, folders["01_disc_original_backup"]))

    print("\n=== [2/6] Uploading Audio Pack (535 MP3) + Individual 12 OST Tracks ===")
    uploaded["02_audio_535_mp3_and_ost"].append(upload_if_missing(audio_zip, folders["02_audio_535_mp3_and_ost"]))
    for mp3 in sorted(Path("extracted/audio/web/soundtrack").glob("*.mp3")):
        uploaded["02_audio_535_mp3_and_ost"].append(upload_if_missing(mp3, folders["02_audio_535_mp3_and_ost"]))

    print("\n=== [3/6] Uploading All 19 Decoded FMV .STR -> .MP4 Videos ===")
    for mp4 in sorted(Path("extracted/video/mp4").glob("*.mp4")):
        uploaded["03_videos_19_str_mp4"].append(upload_if_missing(mp4, folders["03_videos_19_str_mp4"]))

    print("\n=== [4/6] Uploading 3D Geometry (35 GLB + 15 OBJ + 15 Blueprints) ===")
    uploaded["04_geometry_3d_glb_obj_blueprints"].append(upload_if_missing(geo_zip, folders["04_geometry_3d_glb_obj_blueprints"]))

    print("\n=== [5/6] Uploading Reverse Engineering Docs, Sym/Cht & Catalogs ===")
    for doc_p in [
        Path("README.md"),
        Path("docs/MODDING_GUIDE.md"),
        Path("docs/MEMORY_MAP.md"),
        Path("docs/OFFSETS_MASTER.md"),
        Path("docs/GAME_HISTORY.md"),
        Path("data/SLUS_014.19.sym"),
        Path("data/SLUS_014.19.cht"),
        data_zip,
    ]:
        if doc_p.exists():
            uploaded["05_reverse_engineering_docs_data"].append(upload_if_missing(doc_p, folders["05_reverse_engineering_docs_data"]))

    print("\n=== [6/6] Initializing Cloud Saves Backup Folder ===")
    uploaded["06_cloud_saves_backup"].append(upload_if_missing(saves_readme, folders["06_cloud_saves_backup"]))

    manifest = {
        "account": "wagneroliveira2395@gmail.com",
        "vault_folder_name": "THPS3-PSX-SLUS01419-Vault",
        "vault_folder_id": root_id,
        "vault_url": f"https://drive.google.com/drive/folders/{root_id}",
        "privacy": "private_owner_only",
        "subfolders": {k: {"id": v, "url": f"https://drive.google.com/drive/folders/{v}", "file_count": len(uploaded[k])} for k, v in folders.items()},
        "files": uploaded,
    }
    Path("data/drive_vault_manifest.json").write_text(json.dumps(manifest, indent=2), encoding="utf-8")
    Path("docs/validation_reports/phase7_gdrive_report.json").write_text(
        json.dumps(
            {
                "gate": "Phase 7A Google Drive Master Vault",
                "account": "wagneroliveira2395@gmail.com",
                "vault_url": manifest["vault_url"],
                "total_uploaded_files": sum(len(v) for v in uploaded.values()),
                "total_uploaded_mb": round(sum(x["size_bytes"] for v in uploaded.values() for x in v) / (1024 * 1024), 2),
                "status": "OK",
            },
            indent=2,
        ),
        encoding="utf-8",
    )
    print("\n=== GOOGLE DRIVE MASTER VAULT COMPLETE! ===")
    print("Vault URL:", manifest["vault_url"])


if __name__ == "__main__":
    main()
