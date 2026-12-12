import { NextResponse } from "next/server";
import { mkdirSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { requireAdminApi } from "@/lib/auth";
import { assertSameOrigin } from "@/lib/security";
import { checkRateLimit } from "@/lib/rate-limit";

export const dynamic = "force-dynamic";

const MAX_FONT_SIZE = 3 * 1024 * 1024; // حداکثر ۳ مگابایت

function detectFontFormat(buf: Buffer, filename: string): { ext: string; format: string } | null {
  if (buf.length < 12) return null;
  const sig = buf.subarray(0, 4).toString("ascii");
  const lower = filename.toLowerCase();

  if (sig === "wOF2" && lower.endsWith(".woff2")) {
    return { ext: "woff2", format: "woff2" };
  }
  if (sig === "wOFF" && lower.endsWith(".woff")) {
    return { ext: "woff", format: "woff" };
  }
  if (sig === "OTTO" && lower.endsWith(".otf")) {
    const numTables = buf.readUInt16BE(4);
    if (numTables >= 4 && numTables <= 64) {
      return { ext: "otf", format: "opentype" };
    }
  }
  // TrueType sfnt header validation (magic 0x00010000 + valid table directory count)
  if (buf[0] === 0x00 && buf[1] === 0x01 && buf[2] === 0x00 && buf[3] === 0x00 && lower.endsWith(".ttf")) {
    const numTables = buf.readUInt16BE(4);
    if (numTables >= 4 && numTables <= 64) {
      return { ext: "ttf", format: "truetype" };
    }
  }
  return null;
}

export async function POST(req: Request) {
  if (!assertSameOrigin(req)) {
    return NextResponse.json({ error: "درخواست غیرمجاز" }, { status: 403 });
  }

  const admin = await requireAdminApi();
  if (!admin) return NextResponse.json({ error: "دسترسی غیرمجاز" }, { status: 401 });

  if (!checkRateLimit("admin-font-upload", admin.id, 15, 60_000)) {
    return NextResponse.json({ error: "تعداد درخواست‌ها زیاد است. کمی صبر کنید." }, { status: 429 });
  }

  const form = await req.formData();
  const file = form.get("file");

  if (!(file instanceof File)) {
    return NextResponse.json({ error: "فایل فونتی ارسال نشده است" }, { status: 400 });
  }
  if (file.size > MAX_FONT_SIZE) {
    return NextResponse.json({ error: "حجم فایل فونت حداکثر ۳ مگابایت است" }, { status: 400 });
  }

  const buf = Buffer.from(await file.arrayBuffer());
  const detected = detectFontFormat(buf, file.name);
  if (!detected) {
    return NextResponse.json(
      { error: "فرمت فونت معتبر نیست. فقط فایل‌های WOFF2، WOFF، TTF یا OTF پشتیبانی می‌شوند." },
      { status: 400 }
    );
  }

  const filename = `${Date.now()}-${crypto.randomUUID().slice(0, 8)}.${detected.ext}`;
  const dir = join(process.cwd(), "public", "uploads", "fonts");
  mkdirSync(dir, { recursive: true });
  writeFileSync(join(dir, filename), buf);

  const cleanLabel = file.name.replace(/\.[^/.]+$/, "").slice(0, 40) || "فونت اختصاصی";

  return NextResponse.json({
    url: `/uploads/fonts/${filename}`,
    format: detected.format,
    name: cleanLabel,
    sizeKb: Math.round((buf.length / 1024) * 10) / 10,
  });
}
