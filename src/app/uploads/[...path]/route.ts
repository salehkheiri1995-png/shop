import { NextResponse } from "next/server";
import { readFile, stat } from "node:fs/promises";
import { extname, join, resolve, sep } from "node:path";

export const dynamic = "force-dynamic";

const MIME_BY_EXT: Record<string, string> = {
  ".webp": "image/webp",
  ".png": "image/png",
  ".jpg": "image/jpeg",
  ".jpeg": "image/jpeg",
  ".gif": "image/gif",
  ".avif": "image/avif",
  ".svg": "image/svg+xml",
  ".woff2": "font/woff2",
  ".woff": "font/woff",
  ".ttf": "font/ttf",
  ".otf": "font/otf",
};

export async function GET(
  _req: Request,
  context: { params: Promise<{ path: string[] }> }
) {
  const { path: segments } = await context.params;
  if (!Array.isArray(segments) || segments.length === 0 || segments.length > 4) {
    return new NextResponse("Not Found", { status: 404 });
  }

  for (const seg of segments) {
    if (!seg || seg === "." || seg === ".." || seg.includes("/") || seg.includes("\\") || seg.startsWith(".")) {
      return new NextResponse("Not Found", { status: 404 });
    }
  }

  const uploadsRoot = resolve(process.cwd(), "public", "uploads");
  const targetPath = resolve(join(uploadsRoot, ...segments));
  if (!targetPath.startsWith(uploadsRoot + sep)) {
    return new NextResponse("Not Found", { status: 404 });
  }

  const ext = extname(targetPath).toLowerCase();
  const contentType = MIME_BY_EXT[ext];
  if (!contentType) {
    return new NextResponse("Not Found", { status: 404 });
  }

  try {
    const info = await stat(targetPath);
    if (!info.isFile()) {
      return new NextResponse("Not Found", { status: 404 });
    }
    const buf = await readFile(targetPath);
    const headers: Record<string, string> = {
      "Content-Type": contentType,
      "Content-Length": String(buf.length),
      "Cache-Control": "public, max-age=31536000, immutable",
      "X-Content-Type-Options": "nosniff",
    };
    if (ext === ".svg") {
      headers["Content-Security-Policy"] = "default-src 'none'; sandbox";
    }
    return new NextResponse(buf, { status: 200, headers });
  } catch {
    return new NextResponse("Not Found", { status: 404 });
  }
}
