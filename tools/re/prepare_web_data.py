#!/usr/bin/env python3
"""
Prepare clean, compact TypeScript-ready JSON datasets & static public assets for the Next.js Web App (`web/`).
- Copies structured JSON catalogs into `web/src/data/`
- Copies lightweight blueprints (.png), video posters (.jpg), 3D .glb models (14.68 MB), and debugger .sym/.cht into `web/public/`
  so 3D WebGL inspection works with zero latency on Vercel CDN, while large MP3/MP4 media stream from Cloud Firebase Storage
  (with seamless local dev fallback via `/api/media/[...path]`).
"""
import json
import shutil
from pathlib import Path

web_data = Path("web/src/data")
web_data.mkdir(parents=True, exist_ok=True)

# 1. Copy clean JSON catalogs
json_files = [
    "disc_map.json",
    "audio_catalog.json",
    "video_catalog.json",
    "levels_geometry.json",
    "models_3d_catalog.json",
    "skaters.json",
    "tricks.json",
    "specials.json",
    "gaps.json",
    "collectibles.json",
    "premade_parks.json",
    "memory_map.json",
    "offsets_master.json",
    "game_history.json",
]
for jf in json_files:
    src = Path("data") / jf
    data = json.loads(src.read_text(encoding="utf-8"))
    # Minify slightly for fast Next.js bundling
    (web_data / jf).write_text(json.dumps(data, separators=(",", ":")), encoding="utf-8")

# Create a compact summary stats JSON for the Hero telemetry bar
audio_cat = json.loads(Path("data/audio_catalog.json").read_text(encoding="utf-8"))
video_cat = json.loads(Path("data/video_catalog.json").read_text(encoding="utf-8"))
levels_cat = json.loads(Path("data/levels_geometry.json").read_text(encoding="utf-8"))
models_cat = json.loads(Path("data/models_3d_catalog.json").read_text(encoding="utf-8"))
skaters_cat = json.loads(Path("data/skaters.json").read_text(encoding="utf-8"))
tricks_cat = json.loads(Path("data/tricks.json").read_text(encoding="utf-8"))
specials_cat = json.loads(Path("data/specials.json").read_text(encoding="utf-8"))
gaps_cat = json.loads(Path("data/gaps.json").read_text(encoding="utf-8"))
col_cat = json.loads(Path("data/collectibles.json").read_text(encoding="utf-8"))
mem_cat = json.loads(Path("data/memory_map.json").read_text(encoding="utf-8"))
off_cat = json.loads(Path("data/offsets_master.json").read_text(encoding="utf-8"))

summary = {
    "disc_id": "SLUS-01419",
    "disc_bytes": 706037472,
    "disc_sectors": 300186,
    "wad_assets": 1671,
    "audio_total": audio_cat["total_playable_audio_files"],
    "audio_soundtrack": audio_cat["soundtrack_xa_count"],
    "audio_ambience": audio_cat["ambience_xa_count"],
    "audio_sfx": audio_cat["sfx_vab_count"] + audio_cat["ui_vab_count"],
    "videos_total": video_cat["total_videos"],
    "levels_total": levels_cat["total_levels"],
    "models_3d_total": models_cat["total_models"],
    "skaters_total": skaters_cat["total_skaters"],
    "tricks_total": tricks_cat["total_tricks"],
    "specials_total": specials_cat["total_specials"],
    "gaps_total": gaps_cat["total_gaps"],
    "collectibles_total": col_cat["total_collectibles"],
    "memory_entries": mem_cat["total_entries"],
    "master_offsets": off_cat["total_offsets"],
}
(web_data / "summary.json").write_text(json.dumps(summary, indent=2), encoding="utf-8")

# 2. Copy static lightweight assets to web/public/
pub = Path("web/public")
(pub / "downloads").mkdir(parents=True, exist_ok=True)
shutil.copy2("data/SLUS_014.19.sym", pub / "downloads/SLUS_014.19.sym")
shutil.copy2("data/SLUS_014.19.cht", pub / "downloads/SLUS_014.19.cht")

# Blueprints (~0.5 MB)
bp_dst = pub / "assets/blueprints"
bp_dst.mkdir(parents=True, exist_ok=True)
for p in Path("extracted/geometry/blueprints").glob("*.png"):
    shutil.copy2(p, bp_dst / p.name)

# Video Posters (~0.3 MB)
vp_dst = pub / "assets/posters"
vp_dst.mkdir(parents=True, exist_ok=True)
for p in Path("extracted/video/posters").glob("*.jpg"):
    shutil.copy2(p, vp_dst / p.name)

# 3D GLB Models (14.68 MB total — fast direct CDN load on Vercel!)
for sub in ["levels", "skaters", "props"]:
    dst = pub / "assets/glb" / sub
    dst.mkdir(parents=True, exist_ok=True)
    for p in (Path("extracted/geometry/glb") / sub).glob("*.glb"):
        shutil.copy2(p, dst / p.name)

print("Prepared web/src/data/ and web/public/assets/ successfully!")
print(json.dumps(summary, indent=2))
