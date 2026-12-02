import { NextRequest, NextResponse } from "next/server";
import fs from "node:fs";
import path from "node:path";

const MIME: Record<string, string> = {
  ".mp3": "audio/mpeg",
  ".wav": "audio/wav",
  ".mp4": "video/mp4",
  ".jpg": "image/jpeg",
  ".png": "image/png",
  ".glb": "model/gltf-binary",
};

/**
 * Local development / self-hosted fallback media server supporting HTTP Range requests (206 Partial Content)
 * for streaming extracted/audio/web and extracted/video/mp4 cleanly without copying 200 MB into web/public.
 */
export async function GET(
  req: NextRequest,
  context: { params: Promise<{ path: string[] }> }
) {
  const { path: segments } = await context.params;
  if (!segments || segments.length === 0) {
    return NextResponse.json({ error: "Missing path" }, { status: 400 });
  }
  const safeSegments = segments.filter((s) => s && s !== "." && s !== ".." && !s.includes("\\"));
  const baseDir = path.resolve(process.cwd(), "..", "extracted");
  const target = path.resolve(baseDir, ...safeSegments);
  if (!target.startsWith(baseDir) || !fs.existsSync(target) || fs.statSync(target).isDirectory()) {
    return NextResponse.json({ error: "Media file not found locally; configure Firebase Storage." }, { status: 404 });
  }

  const stat = fs.statSync(target);
  const ext = path.extname(target).toLowerCase();
  const contentType = MIME[ext] || "application/octet-stream";
  const range = req.headers.get("range");

  if (range) {
    const match = range.match(/bytes=(\d*)-(\d*)/);
    const start = match && match[1] ? parseInt(match[1], 10) : 0;
    const end = match && match[2] ? Math.min(parseInt(match[2], 10), stat.size - 1) : stat.size - 1;
    const chunkSize = end - start + 1;
    const buf = Buffer.allocUnsafe(chunkSize);
    const fd = fs.openSync(target, "r");
    try {
      fs.readSync(fd, buf, 0, chunkSize, start);
    } finally {
      fs.closeSync(fd);
    }
    return new NextResponse(buf, {
      status: 206,
      headers: {
        "Content-Range": `bytes ${start}-${end}/${stat.size}`,
        "Accept-Ranges": "bytes",
        "Content-Length": String(chunkSize),
        "Content-Type": contentType,
        "Cache-Control": "public, max-age=3600",
      },
    });
  }

  const data = fs.readFileSync(target);
  return new NextResponse(data, {
    status: 200,
    headers: {
      "Content-Length": String(stat.size),
      "Accept-Ranges": "bytes",
      "Content-Type": contentType,
      "Cache-Control": "public, max-age=3600",
    },
  });
}
