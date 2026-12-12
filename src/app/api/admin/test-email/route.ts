import { NextResponse } from "next/server";
import { requireAdminApi } from "@/lib/auth";
import { sendEmail, escapeHtml } from "@/lib/email";
import { getSettings, setting } from "@/lib/settings";
import { assertSameOrigin } from "@/lib/security";
import { checkRateLimit } from "@/lib/rate-limit";

export const dynamic = "force-dynamic";

export async function POST(req: Request) {
  if (!assertSameOrigin(req)) {
    return NextResponse.json({ error: "درخواست غیرمجاز" }, { status: 403 });
  }

  const admin = await requireAdminApi();
  if (!admin) return NextResponse.json({ error: "دسترسی غیرمجاز" }, { status: 401 });

  if (!checkRateLimit("admin-test-email", admin.id, 5, 60_000)) {
    return NextResponse.json({ error: "تعداد درخواست تست ایمیل زیاد است؛ کمی صبر کنید" }, { status: 429 });
  }

  try {
    const body = await req.json().catch(() => ({}));
    const s = await getSettings();
    const targetEmail =
      (typeof body?.to === "string" && body.to.trim()) ||
      admin.email ||
      setting(s, "email", "");

    if (!targetEmail || !targetEmail.includes("@")) {
      return NextResponse.json({ error: "ایمیل گیرنده معتبر وارد نشده است" }, { status: 400 });
    }

    const storeName = escapeHtml(setting(s, "store_name", "فروشگاه"));
    const ok = await sendEmail(
      targetEmail,
      `تست ارسال ایمیل - ${storeName}`,
      `<div dir="rtl" style="font-family: Tahoma, Arial, sans-serif; max-width: 600px; margin: 0 auto; padding: 20px;">
        <div style="background: #f8fafc; border-radius: 16px; padding: 32px; border: 1px solid #e2e8f0;">
          <h2 style="color: #10b981; margin-bottom: 16px;">ایمیل تست با موفقیت ارسال شد ✅</h2>
          <p style="color: #475569; line-height: 1.8; font-size: 14px;">
            تنظیمات SMTP برای <strong>${storeName}</strong> به‌درستی کار می‌کند.
          </p>
          <p style="color: #94a3b8; font-size: 12px; margin-top: 16px;">
            ${new Date().toLocaleString("fa-IR", { timeZone: "Asia/Tehran" })}
          </p>
        </div>
      </div>`
    );

    if (ok) {
      return NextResponse.json({ ok: true, message: `ایمیل تست با موفقیت به ${targetEmail} ارسال شد` });
    }
    return NextResponse.json({ error: "تنظیمات SMTP کامل نیست (هاست، نام کاربری و رمز را ذخیره کنید)" }, { status: 400 });
  } catch (e) {
    console.error("[admin-test-email]", e);
    return NextResponse.json({ error: "خطا در اتصال به سرور ایمیل (تنظیمات SMTP را بررسی کنید)" }, { status: 500 });
  }
}
