"use client";

import { useState, useTransition } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { saveSettings } from "@/app/admin/actions";
import { useToast } from "@/components/toast-provider";
import TestEmailButton from "@/components/test-email-button";

export default function AdminSettingsForm({
  settings,
  adminEmail,
  hasSmtpPass,
  hasGoogleSecret = false,
  hasSmsApiKey = false,
  envGoogleClientId = "",
}: {
  settings: Record<string, string>;
  adminEmail: string;
  hasSmtpPass: boolean;
  hasGoogleSecret?: boolean;
  hasSmsApiKey?: boolean;
  envGoogleClientId?: string;
}) {
  const router = useRouter();
  const { toast } = useToast();
  const [pending, start] = useTransition();

  const s = (k: string, fb = "") => settings[k] ?? fb;

  const [storeName, setStoreName] = useState(s("store_name", "فروشگاه"));
  const [storeTagline, setStoreTagline] = useState(s("store_tagline", ""));
  const [seoTitle, setSeoTitle] = useState(s("seo_title", ""));
  const [storeDesc, setStoreDesc] = useState(s("store_description", ""));
  const [storeUrl, setStoreUrl] = useState(s("store_url", "http://localhost:3000"));
  const [copiedUri, setCopiedUri] = useState(false);

  const googleRedirectUri = `${(storeUrl.trim() || "http://localhost:3000").replace(/\/+$/, "")}/api/auth/google/callback`;
  const effectiveGoogleId = s("google_client_id", "") || envGoogleClientId;
  const isGoogleReady = Boolean(effectiveGoogleId && hasGoogleSecret && s("google_auth_enabled", "true") !== "false");

  const copyRedirectUri = async () => {
    try {
      await navigator.clipboard.writeText(googleRedirectUri);
      setCopiedUri(true);
      toast("آدرس Redirect URI کپی شد", "success");
      setTimeout(() => setCopiedUri(false), 2000);
    } catch {
      toast("امکان کپی خودکار نبود؛ آدرس را دستی کپی کنید", "info");
    }
  };

  const handleSubmit = (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    const fd = new FormData(e.currentTarget);
    start(async () => {
      const res = await saveSettings(fd);
      if (res?.error) toast(res.error, "error");
      else {
        toast("تنظیمات برند، سئو و فروشگاه در کل سایت ذخیره شد", "success");
        router.refresh();
      }
    });
  };

  const previewTitle = seoTitle.trim() || (storeTagline.trim() ? `${storeName} | ${storeTagline}` : storeName || "فروشگاه");
  const previewDesc =
    storeDesc.trim() || `خرید آنلاین از ${storeName || "فروشگاه"} با ضمانت اصالت کالا و ارسال سریع به سراسر کشور.`;

  return (
    <form onSubmit={handleSubmit} className="space-y-6 max-w-4xl">
      {/* میانبر استودیو ظاهر و پوسته */}
      <div className="bg-slate-900 text-white rounded-3xl p-5 flex flex-wrap items-center justify-between gap-4">
        <div>
          <div className="text-sm font-black">پوسته، لوگو، نوع فروشگاه (تک‌محصولی، کیف و کفش، بدلیجات و ...)</div>
          <p className="text-xs text-slate-300 mt-1">
            برای تغییر پوسته رنگی، انتخاب چیدمان صفحه اول، آپلود لوگو و انتخاب محصول شاخص به استودیو ظاهر بروید.
          </p>
        </div>
        <Link
          href="/admin/appearance"
          className="bg-white text-slate-900 hover:bg-slate-100 text-xs font-black px-4 py-2.5 rounded-xl transition shrink-0"
        >
          باز کردن استودیو ظاهر و پوسته ←
        </Link>
      </div>

      {/* اطلاعات برند و تماس */}
      <div className="bg-white rounded-3xl border border-slate-200 p-6 space-y-4">
        <div>
          <h2 className="font-black text-slate-900 text-base">هویت برند، اطلاعات تماس و شبکه‌های اجتماعی</h2>
          <p className="text-xs text-slate-500 mt-1">
            با تغییر نام فروشگاه در اینجا، تمام بخش‌های سایت (هدر، فوتر، فاکتور، ایمیل‌ها، منیفست و عنوان صفحات گوگل) به‌صورت خودکار هماهنگ می‌شوند.
          </p>
        </div>
        <div className="grid sm:grid-cols-2 gap-4">
          <div>
            <label className="block text-xs font-bold text-slate-600 mb-1.5">نام فروشگاه (سراسری در کل سایت)</label>
            <input
              name="store_name"
              value={storeName}
              onChange={(e) => setStoreName(e.target.value)}
              placeholder="مثلاً: گالری مانا، بوتیک راد، کفش آرتا"
              className="w-full h-11 px-3.5 rounded-xl border border-slate-200 text-sm font-bold"
            />
          </div>
          <div>
            <label className="block text-xs font-bold text-slate-600 mb-1.5">شعار کوتاه برند (Tagline)</label>
            <input
              name="store_tagline"
              value={storeTagline}
              onChange={(e) => setStoreTagline(e.target.value)}
              placeholder="مثلاً: کلکسیون اختصاصی چرم و کفش دست‌دوز"
              className="w-full h-11 px-3.5 rounded-xl border border-slate-200 text-sm"
            />
          </div>
          <div>
            <label className="block text-xs font-bold text-slate-600 mb-1.5">آدرس اینترنتی سایت (دامنه اصلی برای سئو)</label>
            <input
              name="store_url"
              dir="ltr"
              value={storeUrl}
              onChange={(e) => setStoreUrl(e.target.value)}
              placeholder="https://yourdomain.ir"
              className="w-full h-11 px-3.5 rounded-xl border border-slate-200 text-sm text-left"
            />
          </div>
          <div>
            <label className="block text-xs font-bold text-slate-600 mb-1.5">تلفن پشتیبانی</label>
            <input name="phone" dir="ltr" defaultValue={s("phone")} className="w-full h-11 px-3.5 rounded-xl border border-slate-200 text-sm text-left" />
          </div>
          <div>
            <label className="block text-xs font-bold text-slate-600 mb-1.5">ایمیل عمومی پشتیبانی</label>
            <input name="email" dir="ltr" defaultValue={s("email")} className="w-full h-11 px-3.5 rounded-xl border border-slate-200 text-sm text-left" />
          </div>
          <div>
            <label className="block text-xs font-bold text-slate-600 mb-1.5">لینک اینستاگرام</label>
            <input name="instagram" dir="ltr" defaultValue={s("instagram")} placeholder="https://instagram.com/..." className="w-full h-11 px-3.5 rounded-xl border border-slate-200 text-sm text-left" />
          </div>
          <div>
            <label className="block text-xs font-bold text-slate-600 mb-1.5">لینک تلگرام</label>
            <input name="telegram" dir="ltr" defaultValue={s("telegram")} placeholder="https://t.me/..." className="w-full h-11 px-3.5 rounded-xl border border-slate-200 text-sm text-left" />
          </div>
          <div>
            <label className="block text-xs font-bold text-slate-600 mb-1.5">لینک واتساپ</label>
            <input name="whatsapp" dir="ltr" defaultValue={s("whatsapp")} placeholder="https://wa.me/98912..." className="w-full h-11 px-3.5 rounded-xl border border-slate-200 text-sm text-left" />
          </div>
          <div className="sm:col-span-2">
            <label className="block text-xs font-bold text-slate-600 mb-1.5">شناسه یا لینک اینماد (Enamad)</label>
            <input name="enamad_code" dir="ltr" defaultValue={s("enamad_code")} placeholder="کد عددی اینماد یا لینک کامل https://..." className="w-full h-11 px-3.5 rounded-xl border border-slate-200 text-sm text-left" />
          </div>
        </div>
        <div>
          <label className="block text-xs font-bold text-slate-600 mb-1.5">نشانی فیزیکی فروشگاه</label>
          <input name="address" defaultValue={s("address")} className="w-full h-11 px-3.5 rounded-xl border border-slate-200 text-sm" />
        </div>
      </div>

      {/* تنظیمات سئو و هماهنگی با گوگل */}
      <div className="bg-white rounded-3xl border border-slate-200 p-6 space-y-4">
        <div>
          <h2 className="font-black text-slate-900 text-base">سئو و نمایش نام فروشگاه در نتایج گوگل (SEO)</h2>
          <p className="text-xs text-slate-500 mt-1">
            اطلاعات این بخش مستقیماً در تگ‌های Title، Meta Description، OpenGraph و داده‌های ساختاریافته Schema.org قرار می‌گیرد.
          </p>
        </div>

        <div className="grid sm:grid-cols-2 gap-4">
          <div className="sm:col-span-2">
            <label className="block text-xs font-bold text-slate-600 mb-1.5">عنوان سئو صفحه اصلی (اختیاری — در صورت خالی بودن از نام فروشگاه + شعار ساخته می‌شود)</label>
            <input
              name="seo_title"
              value={seoTitle}
              onChange={(e) => setSeoTitle(e.target.value)}
              placeholder={`${storeName || "فروشگاه"} | خرید آنلاین با بهترین قیمت و ضمانت اصالت`}
              className="w-full h-11 px-3.5 rounded-xl border border-slate-200 text-sm"
            />
          </div>
          <div className="sm:col-span-2">
            <label className="block text-xs font-bold text-slate-600 mb-1.5">توضیحات متا سئو (Meta Description — پیشنهاد: ۱۲۰ تا ۱۶۰ کاراکتر)</label>
            <textarea
              name="store_description"
              rows={2}
              value={storeDesc}
              onChange={(e) => setStoreDesc(e.target.value)}
              placeholder="معرفی دقیق فروشگاه و محصولات اصلی برای نمایش زیر عنوان در نتایج جستجوی گوگل..."
              className="w-full rounded-xl border border-slate-200 p-3 text-sm"
            />
          </div>
          <div>
            <label className="block text-xs font-bold text-slate-600 mb-1.5">کلمات کلیدی سئو (با ویرگول جدا کنید)</label>
            <input
              name="seo_keywords"
              defaultValue={s("seo_keywords")}
              placeholder="خرید آنلاین، کیف و کفش چرم، بدلیجات، ارسال سریع"
              className="w-full h-11 px-3.5 rounded-xl border border-slate-200 text-sm"
            />
          </div>
          <div>
            <label className="block text-xs font-bold text-slate-600 mb-1.5">تصویر اشتراک‌گذاری شبکه‌های اجتماعی (OG Image URL)</label>
            <input
              name="og_image"
              dir="ltr"
              defaultValue={s("og_image")}
              placeholder="/uploads/banners/hero-editorial.webp"
              className="w-full h-11 px-3.5 rounded-xl border border-slate-200 text-sm text-left"
            />
          </div>
        </div>

        {/* پیش‌نمایش زنده نتیجه گوگل */}
        <div className="rounded-2xl border border-slate-200 bg-slate-50 p-4 space-y-1">
          <div className="text-[11px] font-bold text-slate-400">پیش‌نمایش نمایش فروشگاه شما در گوگل</div>
          <div className="text-xs text-slate-500 truncate" dir="ltr">
            {storeUrl || "https://yourdomain.ir"}
          </div>
          <div className="text-base font-bold text-blue-700 leading-snug">{previewTitle}</div>
          <p className="text-xs text-slate-600 leading-6 line-clamp-2">{previewDesc}</p>
        </div>
      </div>

      {/* ارسال، انبار و پرداخت امن */}
      <div id="payment" className="bg-white rounded-3xl border border-slate-200 p-6 space-y-5">
        <div>
          <h2 className="font-black text-slate-900 text-base">تنظیمات ارسال، انبار و دریافت پول (پرداخت واقعی)</h2>
          <p className="text-xs text-slate-500 mt-1">
            برای جلوگیری از ثبت سفارش بدون پرداخت واقعی، پرداخت در محل و پرداخت آزمایشی به‌صورت پیش‌فرض خاموش هستند.
          </p>
        </div>

        <div className="grid sm:grid-cols-2 lg:grid-cols-4 gap-4">
          <div>
            <label className="block text-xs font-bold text-slate-600 mb-1.5">هزینه ارسال ثابت (تومان)</label>
            <input name="shipping_fee" type="number" min={0} dir="ltr" defaultValue={s("shipping_fee", "35000")} className="w-full h-11 px-3.5 rounded-xl border border-slate-200 text-sm text-left" />
          </div>
          <div>
            <label className="block text-xs font-bold text-slate-600 mb-1.5">حداقل خرید ارسال رایگان</label>
            <input name="free_shipping_threshold" type="number" min={0} dir="ltr" defaultValue={s("free_shipping_threshold", "3000000")} className="w-full h-11 px-3.5 rounded-xl border border-slate-200 text-sm text-left" />
          </div>
          <div>
            <label className="block text-xs font-bold text-slate-600 mb-1.5">آستانه هشدار کمبود موجودی</label>
            <input name="low_stock_threshold" type="number" min={1} dir="ltr" defaultValue={s("low_stock_threshold", "3")} className="w-full h-11 px-3.5 rounded-xl border border-slate-200 text-sm text-left" />
          </div>
          <div>
            <label className="block text-xs font-bold text-slate-600 mb-1.5">لغو خودکار سفارش معلق (ساعت)</label>
            <input name="cod_cancel_hours" type="number" min={1} dir="ltr" defaultValue={s("cod_cancel_hours", "24")} className="w-full h-11 px-3.5 rounded-xl border border-slate-200 text-sm text-left" />
          </div>
        </div>

        {/* درگاه آنلاین زرین‌پال */}
        <div className="rounded-2xl border border-emerald-200 bg-emerald-50/50 p-4 space-y-3">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="font-black text-sm text-emerald-950">۱. درگاه آنلاین رسمی زرین‌پال (اتوماتیک و شاپرکی)</div>
            <span className="text-[11px] font-bold px-2.5 py-0.5 rounded-full bg-white border border-emerald-200 text-emerald-800">
              تایید خودکار سمت سرور
            </span>
          </div>
          <div>
            <label className="block text-xs font-bold text-slate-700 mb-1.5">کد درگاه (Merchant ID ۳۶ کاراکتری از پنل زرین‌پال)</label>
            <input
              name="zarinpal_merchant"
              dir="ltr"
              defaultValue={s("zarinpal_merchant")}
              placeholder="xxxxxxxx-xxxx-xxxx-xxxx-xxxxxxxxxxxx"
              className="w-full h-11 px-3.5 rounded-xl border border-slate-200 bg-white text-sm text-left font-mono"
            />
          </div>
          <label className="flex items-center gap-2 text-xs font-bold text-slate-700 cursor-pointer">
            <input type="checkbox" name="zarinpal_sandbox" defaultChecked={s("zarinpal_sandbox", "false") === "true"} className="w-4 h-4 rounded accent-emerald-600" />
            استفاده از محیط آزمایشی زرین‌پال (Sandbox — فقط برای تست پیش از فروش رسمی)
          </label>
        </div>

        {/* کارت‌به‌کارت با تایید دستی مدیر */}
        <div className="rounded-2xl border border-slate-200 bg-slate-50/70 p-4 space-y-3">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="font-black text-sm text-slate-900">۲. کارت‌به‌کارت با تایید دستی مدیریت (قابل استفاده قبل از گرفتن اینماد)</div>
            <label className="flex items-center gap-2 text-xs font-bold text-indigo-700 cursor-pointer">
              <input type="checkbox" name="card_to_card_enabled" defaultChecked={s("card_to_card_enabled", "false") === "true"} className="w-4 h-4 rounded accent-indigo-600" />
              فعال کردن کارت‌به‌کارت
            </label>
          </div>
          <p className="text-[11px] text-slate-500 leading-5">
            مشتری پول را به کارت شما واریز و کد پیگیری را ثبت می‌کند. سفارش هرگز خودکار تایید نمی‌شود؛ شما بعد از دریافت پیامک بانک، در صفحه سفارش وضعیت را به «پرداخت‌شده» تغییر می‌دهید.
          </p>
          <div className="grid sm:grid-cols-3 gap-3">
            <div>
              <label className="block text-xs font-bold text-slate-600 mb-1">شماره کارت ۱۶ رقمی</label>
              <input name="bank_card_number" dir="ltr" defaultValue={s("bank_card_number")} placeholder="6037991122334455" className="w-full h-10 px-3 rounded-xl border border-slate-200 bg-white text-sm text-left font-mono" />
            </div>
            <div>
              <label className="block text-xs font-bold text-slate-600 mb-1">نام صاحب کارت</label>
              <input name="bank_card_owner" defaultValue={s("bank_card_owner")} placeholder="مثلاً: محمد رضایی" className="w-full h-10 px-3 rounded-xl border border-slate-200 bg-white text-sm" />
            </div>
            <div>
              <label className="block text-xs font-bold text-slate-600 mb-1">نام بانک</label>
              <input name="bank_name" defaultValue={s("bank_name")} placeholder="مثلاً: بانک ملی / ملت" className="w-full h-10 px-3 rounded-xl border border-slate-200 bg-white text-sm" />
            </div>
          </div>
        </div>

        {/* تنظیمات مارکت‌پلیس و فروشندگان */}
        <div className="rounded-2xl border border-indigo-200 bg-indigo-50/40 p-4 space-y-3">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div>
              <div className="font-black text-sm text-indigo-950">تنظیمات مارکت‌پلیس و فروشندگان (چندفروشندگی)</div>
              <p className="text-[11px] text-slate-600 mt-0.5">
                کمیسیون پیش‌فرض، تعرفه ارسال اولیه و نحوه تایید فروشگاه‌های جدیدی که ثبت‌نام می‌کنند.
              </p>
            </div>
            <Link
              href="/admin/vendors"
              className="text-xs font-bold text-indigo-700 hover:underline shrink-0"
            >
              مدیریت فروشندگان ←
            </Link>
          </div>
          <div className="grid sm:grid-cols-2 gap-3">
            <div>
              <label className="block text-xs font-bold text-slate-700 mb-1">کمیسیون پیش‌فرض فروشندگان (درصد)</label>
              <input
                name="default_vendor_commission"
                type="number"
                min={0}
                max={50}
                dir="ltr"
                defaultValue={s("default_vendor_commission", "10")}
                className="w-full h-10 px-3 rounded-xl border border-slate-200 bg-white text-sm text-left"
              />
            </div>
            <div>
              <label className="block text-xs font-bold text-slate-700 mb-1">هزینه ارسال پیش‌فرض فروشگاه‌های جدید (تومان)</label>
              <input
                name="default_vendor_shipping_fee"
                type="number"
                min={0}
                dir="ltr"
                defaultValue={s("default_vendor_shipping_fee", "35000")}
                className="w-full h-10 px-3 rounded-xl border border-slate-200 bg-white text-sm text-left"
              />
            </div>
          </div>
          <label className="flex items-center gap-2 text-xs font-bold text-slate-700 cursor-pointer">
            <input
              type="checkbox"
              name="vendor_auto_approve"
              defaultChecked={s("vendor_auto_approve", "false") === "true"}
              className="w-4 h-4 rounded accent-indigo-600"
            />
            تایید خودکار فروشگاه‌های جدید بلافاصله پس از ثبت‌نام (اگر خاموش باشد، ابتدا باید توسط ادمین تایید شوند)
          </label>
        </div>

        {/* تنظیمات امنیتی و کنترل دسترسی */}
        <div className="flex flex-wrap gap-6 pt-1">
          <label className="flex items-center gap-2 text-xs font-bold text-slate-700 cursor-pointer">
            <input type="checkbox" name="cod_enabled" defaultChecked={s("cod_enabled", "false") === "true"} className="w-4 h-4 rounded accent-indigo-600" />
            فعال بودن پرداخت در محل (پیشنهاد: خاموش بماند)
          </label>
          <label className="flex items-center gap-2 text-xs font-bold text-amber-700 cursor-pointer">
            <input type="checkbox" name="allow_test_payment" defaultChecked={s("allow_test_payment", "false") === "true"} className="w-4 h-4 rounded accent-amber-600" />
            اجازه پرداخت آزمایشی لوکال (در سایت واقعی حتماً خاموش باشد!)
          </label>
          <label className="flex items-center gap-2 text-xs font-bold text-rose-700 cursor-pointer">
            <input type="checkbox" name="maintenance_mode" defaultChecked={s("maintenance_mode", "false") === "true"} className="w-4 h-4 rounded accent-rose-600" />
            نمایش بنر حالت بروزرسانی فروشگاه
          </label>
        </div>
      </div>

      {/* ورود و ثبت‌نام با شماره موبایل و پیامک یک‌بار مصرف (OTP) */}
      <div id="sms-otp" className="bg-white rounded-3xl border border-slate-200 p-6 space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <h2 className="font-black text-slate-900 text-base">ورود و ثبت‌نام با شماره موبایل و رمز یک‌بار مصرف (OTP)</h2>
            <p className="text-xs text-slate-500 mt-0.5">
              آماده اتصال به پنل‌های پیامکی ایرانی (کاوه‌نگار، ملی‌پیامک، SMS.ir و فرازاس‌ام‌اس/IPPanel) + حالت آزمایشی بدون نیاز به خرید پنل
            </p>
          </div>
          <span
            className={`text-[11px] font-bold px-3 py-1 rounded-full ${
              s("otp_login_enabled", "true") !== "false"
                ? hasSmsApiKey && s("otp_sandbox", "true") !== "true"
                  ? "bg-emerald-100 text-emerald-800"
                  : "bg-indigo-100 text-indigo-800"
                : "bg-slate-100 text-slate-500"
            }`}
          >
            {s("otp_login_enabled", "true") === "false"
              ? "غیرفعال"
              : s("otp_sandbox", "true") === "true"
              ? "فعال (حالت آزمایشی)"
              : hasSmsApiKey
              ? "فعال و متصل به پیامک ✓"
              : "در انتظار کلید API پیامک"}
          </span>
        </div>

        <div className="flex flex-wrap gap-6">
          <label className="flex items-center gap-2 text-xs font-bold text-slate-700 cursor-pointer">
            <input
              type="checkbox"
              name="otp_login_enabled"
              defaultChecked={s("otp_login_enabled", "true") !== "false"}
              className="w-4 h-4 rounded accent-indigo-600"
            />
            نمایش و فعال‌سازی ورود با شماره موبایل (کد تایید) در صفحه ورود
          </label>
          <label className="flex items-center gap-2 text-xs font-bold text-amber-700 cursor-pointer">
            <input
              type="checkbox"
              name="otp_sandbox"
              defaultChecked={s("otp_sandbox", "true") === "true"}
              className="w-4 h-4 rounded accent-amber-600"
            />
            حالت آزمایشی (Sandbox — نمایش کد تایید روی صفحه برای تست قبل از خرید پنل پیامک)
          </label>
        </div>

        <div className="grid sm:grid-cols-2 lg:grid-cols-4 gap-4">
          <div>
            <label className="block text-xs font-bold text-slate-600 mb-1.5">سرویس‌دهنده پیامک</label>
            <select
              name="sms_provider"
              defaultValue={s("sms_provider", "sandbox")}
              className="w-full h-11 px-3 rounded-xl border border-slate-200 bg-white text-sm font-bold"
            >
              <option value="sandbox">حالت آزمایشی (Sandbox)</option>
              <option value="kavenegar">کاوه‌نگار (Kavenegar)</option>
              <option value="smsir">اس‌ام‌اس دات آی‌آر (SMS.ir)</option>
              <option value="melipayamak">ملی‌پیامک (Melipayamak)</option>
              <option value="ippanel">فرازاس‌ام‌اس / IPPanel</option>
            </select>
          </div>
          <div>
            <label className="block text-xs font-bold text-slate-600 mb-1.5">
              کلید API پنل پیامک{" "}
              {hasSmsApiKey && <span className="text-emerald-600">(ثبت شده)</span>}
            </label>
            <input
              name="sms_api_key"
              type="password"
              dir="ltr"
              placeholder={hasSmsApiKey ? "••••••••••••" : "API Key"}
              className="w-full h-11 px-3.5 rounded-xl border border-slate-200 text-sm text-left font-mono"
            />
          </div>
          <div>
            <label className="block text-xs font-bold text-slate-600 mb-1.5">نام الگو / کد پترن (Pattern)</label>
            <input
              name="sms_template"
              dir="ltr"
              defaultValue={s("sms_template")}
              placeholder="verify یا 123456"
              className="w-full h-11 px-3.5 rounded-xl border border-slate-200 text-sm text-left font-mono"
            />
          </div>
          <div>
            <label className="block text-xs font-bold text-slate-600 mb-1.5">شماره خط ارسال‌کننده (اختیاری)</label>
            <input
              name="sms_sender"
              dir="ltr"
              defaultValue={s("sms_sender")}
              placeholder="+983000505"
              className="w-full h-11 px-3.5 rounded-xl border border-slate-200 text-sm text-left font-mono"
            />
          </div>
        </div>
      </div>

      {/* ورود و ثبت‌نام با جیمیل (Google OAuth 2.0 + PKCE) */}
      <div id="google-auth" className="bg-white rounded-3xl border border-slate-200 p-6 space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <h2 className="font-black text-slate-900 text-base">ورود و ثبت‌نام یک‌کلیکی با جیمیل (Google OAuth)</h2>
            <p className="text-xs text-slate-500 mt-0.5">
              مشتری‌ها بدون نیاز به رمز عبور و فقط با کلیک روی حساب جیمیل خود ثبت‌نام و وارد می‌شوند (مجهز به PKCE).
            </p>
          </div>
          <span
            className={`text-[11px] font-bold px-3 py-1 rounded-full ${
              isGoogleReady ? "bg-emerald-100 text-emerald-800" : "bg-amber-100 text-amber-800"
            }`}
          >
            {isGoogleReady ? "فعال و متصل ✓" : "در انتظار کلیدهای Google"}
          </span>
        </div>

        <label className="flex items-center gap-2 text-xs font-bold text-slate-700 cursor-pointer">
          <input
            type="checkbox"
            name="google_auth_enabled"
            defaultChecked={s("google_auth_enabled", "true") !== "false"}
            className="w-4 h-4 rounded accent-indigo-600"
          />
          فعال بودن دکمه «ورود / ثبت‌نام با جیمیل» در صفحات ورود و ثبت‌نام
        </label>

        <div className="grid sm:grid-cols-2 gap-4">
          <div>
            <label className="block text-xs font-bold text-slate-600 mb-1.5">Google Client ID</label>
            <input
              name="google_client_id"
              dir="ltr"
              defaultValue={effectiveGoogleId}
              placeholder="xxxxxxxxxx-xxxxxxxx.apps.googleusercontent.com"
              className="w-full h-11 px-3.5 rounded-xl border border-slate-200 text-sm text-left font-mono"
            />
          </div>
          <div>
            <label className="block text-xs font-bold text-slate-600 mb-1.5">
              Google Client Secret{" "}
              {hasGoogleSecret && <span className="text-emerald-600">(تنظیم شده — برای تغییر مقدار جدید وارد کنید)</span>}
            </label>
            <input
              name="google_client_secret"
              type="password"
              dir="ltr"
              placeholder={hasGoogleSecret ? "••••••••••••" : "GOCSPX-..."}
              className="w-full h-11 px-3.5 rounded-xl border border-slate-200 text-sm text-left font-mono"
            />
          </div>
        </div>

        <div className="rounded-2xl border border-slate-200 bg-slate-50 p-4 space-y-2">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <span className="text-xs font-black text-slate-700">
              آدرس بازگشت (Authorized Redirect URI) برای قرار دادن در Google Cloud:
            </span>
            <button
              type="button"
              onClick={copyRedirectUri}
              className="text-xs font-bold bg-slate-900 hover:bg-slate-800 text-white px-3 py-1.5 rounded-lg transition"
            >
              {copiedUri ? "کپی شد ✓" : "کپی آدرس"}
            </button>
          </div>
          <div className="text-xs font-mono bg-white border border-slate-200 rounded-xl px-3 py-2 text-slate-800 break-all" dir="ltr">
            {googleRedirectUri}
          </div>
          <p className="text-[11px] text-slate-500 leading-5">
            راهنما: در <strong>console.cloud.google.com</strong> وارد بخش <strong>APIs &amp; Services → Credentials → Create OAuth Client ID (Web application)</strong> شوید، آدرس بالا را در <strong>Authorized redirect URIs</strong> ثبت کنید و Client ID و Client Secret را اینجا ذخیره نمایید.
          </p>
        </div>
      </div>

      {/* تنظیمات SMTP */}
      <div className="bg-white rounded-3xl border border-slate-200 p-6 space-y-4">
        <h2 className="font-black text-slate-900 text-base">تنظیمات ارسال ایمیل (SMTP)</h2>
        <div className="grid sm:grid-cols-2 gap-4">
          <div>
            <label className="block text-xs font-bold text-slate-600 mb-1.5">SMTP Host</label>
            <input name="smtp_host" dir="ltr" defaultValue={s("smtp_host")} placeholder="smtp.gmail.com" className="w-full h-11 px-3.5 rounded-xl border border-slate-200 text-sm text-left" />
          </div>
          <div>
            <label className="block text-xs font-bold text-slate-600 mb-1.5">SMTP Port</label>
            <input name="smtp_port" dir="ltr" defaultValue={s("smtp_port", "465")} className="w-full h-11 px-3.5 rounded-xl border border-slate-200 text-sm text-left" />
          </div>
          <div>
            <label className="block text-xs font-bold text-slate-600 mb-1.5">SMTP User</label>
            <input name="smtp_user" dir="ltr" defaultValue={s("smtp_user")} className="w-full h-11 px-3.5 rounded-xl border border-slate-200 text-sm text-left" />
          </div>
          <div>
            <label className="block text-xs font-bold text-slate-600 mb-1.5">
              SMTP Password {hasSmtpPass && <span className="text-emerald-600">(تنظیم شده — برای تغییر مقدار جدید وارد کنید)</span>}
            </label>
            <input name="smtp_pass" type="password" dir="ltr" placeholder={hasSmtpPass ? "••••••••" : "App Password"} className="w-full h-11 px-3.5 rounded-xl border border-slate-200 text-sm text-left" />
          </div>
          <div className="sm:col-span-2">
            <label className="block text-xs font-bold text-slate-600 mb-1.5">ایمیل فرستنده (From)</label>
            <input name="store_email" dir="ltr" defaultValue={s("store_email", "noreply@shop.ir")} className="w-full h-11 px-3.5 rounded-xl border border-slate-200 text-sm text-left" />
          </div>
        </div>

        <TestEmailButton defaultEmail={adminEmail} />
      </div>

      <div className="flex justify-end">
        <button
          type="submit"
          disabled={pending}
          className="bg-indigo-600 hover:bg-indigo-700 disabled:opacity-50 text-white text-sm font-bold px-8 py-3 rounded-xl transition"
        >
          {pending ? "در حال ذخیره..." : "ذخیره تمام تنظیمات"}
        </button>
      </div>
    </form>
  );
}
