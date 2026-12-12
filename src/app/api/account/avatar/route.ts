import { NextResponse } from "next/server";
import { mkdirSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { requireUserApi } from "@/lib/auth";
import { optimizeImageToWebp } from "@/lib/image-optimizer";
import { assertSameOrigin, safeRemoveLocalUpload } from "@/lib/security";
import { checkRateLimit } from "@/lib/rate-limit";
import { db } from "@/lib/db";

export const dynamic = "force-dynamic";

const MAX_SIZE = 5 * 1024 * 1024;

export async function POST(req: Request) {
  if (!assertSameOrigin(req)) {
    return NextResponse.json({ error: "درخواست غیرمجاز" }, { status: 403 });
  }

  const user = await requireUserApi();
  if (!user) return NextResponse.json({ error: "لطفاً وارد حساب خود شوید" }, { status: 401 });

  if (!checkRateLimit("avatar-upload", user.id, 10, 60_000)) {
    return NextResponse.json({ error: "تعداد تلاش‌ها زیاد است؛ کمی صبر کنید" }, { status: 429 });
  }

  const form = await req.formData();
  const file = form.get("file");
  if (!(file instanceof File)) {
    return NextResponse.json({ error: "فایلی انتخاب نشده است" }, { status: 400 });
  }
  if (file.size > MAX_SIZE) {
    return NextResponse.json({ error: "حداکثر حجم تصویر ورودی ۵ مگابایت است" }, { status: 400 });
  }

  try {
    const rawBuf = Buffer.from(await file.arrayBuffer());
    const optimized = await optimizeImageToWebp(rawBuf, "avatar");

    const current = await db.user.findUnique({ where: { id: user.id }, select: { image: true } });
    const filename = `${user.id}-${Date.now()}.webp`;
    const dir = join(process.cwd(), "public", "uploads", "avatars");
    mkdirSync(dir, { recursive: true });
    writeFileSync(join(dir, filename), optimized.buffer);

    const url = `/uploads/avatars/${filename}`;
    await db.user.update({ where: { id: user.id }, data: { image: url } });

    if (current?.image && current.image.startsWith("/uploads/avatars/")) {
      safeRemoveLocalUpload(current.image);
    }

    return NextResponse.json({ url, format: "webp", sizeKb: Math.round((optimized.sizeBytes / 1024) * 10) / 10 });
  } catch (e) {
    console.error("[avatar-upload]", e);
    return NextResponse.json({ error: "فرمت یا ساختار تصویر معتبر نیست" }, { status: 400 });
  }
}

export async function DELETE(req: Request) {
  if (!assertSameOrigin(req)) {
    return NextResponse.json({ error: "درخواست غیرمجاز" }, { status: 403 });
  }

  const user = await requireUserApi();
  if (!user) return NextResponse.json({ error: "لطفاً وارد حساب خود شوید" }, { status: 401 });

  if (!checkRateLimit("avatar-upload", user.id, 10, 60_000)) {
    return NextResponse.json({ error: "تعداد تلاش‌ها زیاد است؛ کمی صبر کنید" }, { status: 429 });
  }

  const current = await db.user.findUnique({ where: { id: user.id }, select: { image: true } });
  await db.user.update({ where: { id: user.id }, data: { image: null } });

  if (current?.image && current.image.startsWith("/uploads/avatars/")) {
    safeRemoveLocalUpload(current.image);
  }

  return NextResponse.json({ ok: true });
}
