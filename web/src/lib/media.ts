/**
 * Media URL resolver supporting:
 * 1. Production Cloud Firebase Storage (NEXT_PUBLIC_FIREBASE_STORAGE_BUCKET / NEXT_PUBLIC_MEDIA_BASE_URL)
 * 2. Vercel static CDN (/assets/glb, /assets/blueprints, /assets/posters, /downloads)
 * 3. Seamless local dev streaming (/api/media/...) directly from extracted/ during local testing!
 */

const MEDIA_BASE = (process.env.NEXT_PUBLIC_MEDIA_BASE_URL || "").replace(/\/+$/, "");
const FB_BUCKET = (process.env.NEXT_PUBLIC_FIREBASE_STORAGE_BUCKET || "").trim();

function firebaseDownloadUrl(objectPath: string): string {
  const encoded = encodeURIComponent(objectPath);
  return `https://firebasestorage.googleapis.com/v0/b/${FB_BUCKET}/o/${encoded}?alt=media`;
}

export function getAudioUrl(mp3RelPath: string | null | undefined): string {
  if (!mp3RelPath) return "";
  // mp3RelPath looks like "extracted/audio/web/soundtrack/ost_01_grp2_ch0.mp3"
  const sub = mp3RelPath.replace(/^extracted\/audio\/web\//, "");
  if (MEDIA_BASE) return `${MEDIA_BASE}/audio/${sub}`;
  if (FB_BUCKET) return firebaseDownloadUrl(`media/audio/${sub}`);
  return `/api/media/audio/web/${sub}`;
}

export function getVideoUrl(mp4RelPath: string): string {
  // mp4RelPath looks like "extracted/video/mp4/intro.mp4"
  const sub = mp4RelPath.replace(/^extracted\/video\/mp4\//, "");
  if (MEDIA_BASE) return `${MEDIA_BASE}/video/${sub}`;
  if (FB_BUCKET) return firebaseDownloadUrl(`media/video/${sub}`);
  return `/api/media/video/mp4/${sub}`;
}

export function getPosterUrl(posterRelPath: string): string {
  const fname = posterRelPath.split("/").pop() || "";
  return `/assets/posters/${fname}`;
}

export function getBlueprintUrl(bpRelPath: string): string {
  const fname = bpRelPath.split("/").pop() || "";
  return `/assets/blueprints/${fname}`;
}

export function getGlbUrl(glbRelPath: string): string {
  // glbRelPath looks like "extracted/geometry/glb/levels/foundry.glb"
  const sub = glbRelPath.replace(/^extracted\/geometry\/glb\//, "");
  return `/assets/glb/${sub}`;
}

/**
 * Reliable cross-origin download helper (fetches CORS-enabled Firebase Media CDN blob and triggers real file download).
 */
export async function downloadMediaFile(url: string, filename: string): Promise<void> {
  try {
    const res = await fetch(url, { mode: "cors" });
    if (!res.ok) throw new Error(`HTTP ${res.status}`);
    const blob = await res.blob();
    const objUrl = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = objUrl;
    a.download = filename;
    document.body.appendChild(a);
    a.click();
    a.remove();
    setTimeout(() => URL.revokeObjectURL(objUrl), 5000);
  } catch {
    window.open(url, "_blank", "noopener,noreferrer");
  }
}
