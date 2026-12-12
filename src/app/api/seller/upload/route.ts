import { NextResponse } from "next/server";
import { mkdirSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { requireSellerApi } from "@/lib/auth";
import { optimizeImageToWebp, type ImagePreset } from "@/lib/image-optimizer";
import { checkRateLimit } from "@/lib/rate-limit";
import { assertSameOrigin } from "@/lib/security";

export const dynamic = "force-dynamic";

const ALLOWED_SLOTS: Record<string, { folder: string; preset: ImagePreset }> = {
  product: { folder: "products", preset: "product" },
  category: { folder: "categories", preset: "category" },
  logo: { folder: "vendors", preset: "logo" },
  banner: { folder: "vendors", preset: "banner" },
};
const MAX_SIZE = 10 * 1024 * 1024;

export async function POST(req: Request) {
  if (!assertSameOrigin(req)) {
    return NextResponse.json({ error: "درخواست غیرمجاز" }, { status: 403 });
  }

  const ctx = await requireSellerApi();
  if (!ctx) return NextResponse.json({ error: "لطفاً ابتدا وارد حساب کاربری شوید" }, { status: 401 });

  // فقط فروشندگان ثبت‌شده یا ادمین اجازه آپلود دارند (کاربران عادی خریدار مسدود می‌شوند)
  if (!ctx.vendor && ctx.user.role !== "ADMIN") {
    return NextResponse.json({ error: "ابتدا فروشگاه خود را ثبت کنید تا امکان آپلود فعال شود" }, { status: 403 });
  }

  if (!checkRateLimit("seller-upload", ctx.user.id, 25, 60_000)) {
    return NextResponse.json({ error: "تعداد آپلودها زیاد است. لطفاً کمی صبر کنید." }, { status: 429 });
  }

  const form = await req.formData();
  const file = form.get("file");
  const slotRaw = String(form.get("slot") ?? "product").trim();
  const slot = slotRaw in ALLOWED_SLOTS ? slotRaw : "product";

  // آپلود عکس محصول یا دسته‌بندی فقط برای فروشنده تاییدشده یا ادمین
  if ((slot === "product" || slot === "category") && ctx.user.role !== "ADMIN" && ctx.vendor?.status !== "APPROVED") {
    return NextResponse.json(
      { error: "برای آپلود عکس محصول ابتدا باید فروشگاه شما توسط مدیر تایید شود" },
      { status: 403 }
    );
  }

  if (!(file instanceof File)) {
    return NextResponse.json({ error: "فایلی ارسال نشده است" }, { status: 400 });
  }
  if (file.size > MAX_SIZE) {
    return NextResponse.json({ error: "حجم فایل ورودی حداکثر ۱۰ مگابایت است" }, { status: 400 });
  }

  try {
    const cfg = ALLOWED_SLOTS[slot];
    const rawBuf = Buffer.from(await file.arrayBuffer());
    const optimized = await optimizeImageToWebp(rawBuf, cfg.preset);

    const filename = `${Date.now()}-${crypto.randomUUID().slice(0, 8)}.webp`;
    const dir = join(process.cwd(), "public", "uploads", cfg.folder);
    mkdirSync(dir, { recursive: true });
    writeFileSync(join(dir, filename), optimized.buffer);

    return NextResponse.json({
      url: `/uploads/${cfg.folder}/${filename}`,
      format: "webp",
      width: optimized.width,
      height: optimized.height,
      sizeKb: Math.round((optimized.sizeBytes / 1024) * 10) / 10,
    });
  } catch (e) {
    console.error("[seller-upload]", e);
    return NextResponse.json(
      { error: "فایل انتخابی تصویر معتبر نیست" },
      { status: 400 }
    );
  }
}
