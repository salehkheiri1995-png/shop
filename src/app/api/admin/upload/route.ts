import { NextResponse } from "next/server";
import { mkdirSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { requireAdminApi } from "@/lib/auth";
import { optimizeImageToWebp, type ImagePreset } from "@/lib/image-optimizer";
import { assertSameOrigin } from "@/lib/security";
import { checkRateLimit } from "@/lib/rate-limit";

export const dynamic = "force-dynamic";

const ALLOWED_FOLDERS: Record<string, ImagePreset> = {
  products: "product",
  categories: "category",
  banners: "banner",
  branding: "logo",
};
const MAX_SIZE = 10 * 1024 * 1024; // حداکثر ۱۰ مگابایت ورودی، سپس به WebP سبک تبدیل می‌شود

export async function POST(req: Request) {
  if (!assertSameOrigin(req)) {
    return NextResponse.json({ error: "درخواست غیرمجاز" }, { status: 403 });
  }

  const admin = await requireAdminApi();
  if (!admin) return NextResponse.json({ error: "دسترسی غیرمجاز" }, { status: 401 });

  if (!checkRateLimit("admin-upload", admin.id, 30, 60_000)) {
    return NextResponse.json({ error: "تعداد درخواست‌ها زیاد است. لطفاً کمی صبر کنید." }, { status: 429 });
  }

  const form = await req.formData();
  const file = form.get("file");
  const folderRaw = String(form.get("folder") ?? "products").trim();
  const folder = folderRaw in ALLOWED_FOLDERS ? folderRaw : "products";
  const preset = ALLOWED_FOLDERS[folder];

  if (!(file instanceof File)) {
    return NextResponse.json({ error: "فایلی ارسال نشده است" }, { status: 400 });
  }
  if (file.size > MAX_SIZE) {
    return NextResponse.json({ error: "حجم فایل ورودی حداکثر ۱۰ مگابایت است" }, { status: 400 });
  }

  try {
    const rawBuf = Buffer.from(await file.arrayBuffer());
    const optimized = await optimizeImageToWebp(rawBuf, preset);

    const filename = `${Date.now()}-${crypto.randomUUID().slice(0, 8)}.webp`;
    const dir = join(process.cwd(), "public", "uploads", folder);
    mkdirSync(dir, { recursive: true });
    writeFileSync(join(dir, filename), optimized.buffer);

    return NextResponse.json({
      url: `/uploads/${folder}/${filename}`,
      format: "webp",
      width: optimized.width,
      height: optimized.height,
      sizeKb: Math.round((optimized.sizeBytes / 1024) * 10) / 10,
    });
  } catch (e) {
    console.error("[admin-upload]", e);
    return NextResponse.json(
      { error: "فایل انتخابی تصویر معتبر نیست" },
      { status: 400 }
    );
  }
}
