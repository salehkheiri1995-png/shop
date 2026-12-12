"use client";

import { useState, useTransition } from "react";
import Image from "next/image";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { registerVendor, updateVendorProfile } from "@/app/seller/actions";
import { useToast } from "@/components/toast-provider";
import { UploadIcon } from "@/components/icons";

type VendorFormInitial = {
  name: string;
  slug: string;
  tagline?: string | null;
  description?: string | null;
  city?: string | null;
  phone?: string | null;
  address?: string | null;
  instagram?: string | null;
  telegram?: string | null;
  whatsapp?: string | null;
  iban?: string | null;
  bankAccountName?: string | null;
  accentColor?: string;
  logo?: string | null;
  banner?: string | null;
  shippingFee?: number;
  freeShippingThreshold?: number;
  shippingNote?: string | null;
};

export default function VendorStoreForm({
  mode,
  initial,
  isLoggedIn = true,
  defaultOwnerName = "",
  defaultPhone = "",
}: {
  mode: "register" | "edit";
  initial?: VendorFormInitial;
  isLoggedIn?: boolean;
  defaultOwnerName?: string;
  defaultPhone?: string;
}) {
  const router = useRouter();
  const { toast } = useToast();
  const [pending, start] = useTransition();
  const [uploading, setUploading] = useState<"logo" | "banner" | null>(null);
  const [error, setError] = useState("");

  const [name, setName] = useState(initial?.name ?? "");
  const [slug, setSlug] = useState(initial?.slug ?? "");
  const [logo, setLogo] = useState(initial?.logo ?? "");
  const [banner, setBanner] = useState(initial?.banner ?? "");
  const [accentColor, setAccentColor] = useState(initial?.accentColor || "#18181b");

  const handleUpload = async (file: File, slot: "logo" | "banner") => {
    setUploading(slot);
    try {
      const fd = new FormData();
      fd.append("file", file);
      fd.append("slot", slot);
      const res = await fetch("/api/seller/upload", { method: "POST", body: fd });
      const data = await res.json();
      if (!res.ok) toast(data.error ?? "خطا در آپلود تصویر", "error");
      else {
        if (slot === "logo") setLogo(data.url);
        else setBanner(data.url);
        toast("تصویر با فرمت سبک WebP ذخیره شد", "success");
      }
    } finally {
      setUploading(null);
    }
  };

  const handleSubmit = (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    setError("");
    const fd = new FormData(e.currentTarget);
    fd.set("logo", logo);
    fd.set("banner", banner);
    fd.set("accentColor", accentColor);

    start(async () => {
      const res = mode === "register" ? await registerVendor(fd) : await updateVendorProfile(fd);
      if (res?.error) {
        setError(res.error);
        toast(res.error, "error");
        return;
      }
      if (mode === "register") {
        toast("فروشگاه شما با موفقیت ثبت شد!", "success");
        router.push("/seller");
        router.refresh();
      } else {
        toast("اطلاعات و ظاهر فروشگاه اختصاصی شما ذخیره شد", "success");
        router.refresh();
      }
    });
  };

  return (
    <form onSubmit={handleSubmit} className="space-y-6">
      {error && (
        <div className="bg-rose-50 border border-rose-200 text-rose-800 rounded-2xl p-4 text-xs font-bold">
          {error}
        </div>
      )}

      {/* اطلاعات حساب کاربری جدید برای کاربران مهمان */}
      {mode === "register" && !isLoggedIn && (
        <div className="bg-white rounded-3xl border border-slate-200 p-6 space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div>
              <h2 className="font-black text-slate-900 text-base">۱. مشخصات حساب فروشنده (ثبت‌نام یک‌مرحله‌ای)</h2>
              <p className="text-xs text-slate-500 mt-0.5">
                با تکمیل این بخش، هم حساب کاربری شما و هم فروشگاه اختصاصی‌تان هم‌زمان ساخته می‌شود.
              </p>
            </div>
            <Link
              href="/account/login?next=/seller/register"
              className="text-xs font-bold text-indigo-600 hover:underline"
            >
              قبلاً حساب دارید؟ وارد شوید ←
            </Link>
          </div>
          <div className="grid sm:grid-cols-2 gap-4">
            <div>
              <label className="block text-xs font-bold text-slate-600 mb-1.5">نام و نام خانوادگی شما *</label>
              <input
                name="ownerName"
                required
                minLength={2}
                placeholder="مثلاً: علی احمدی"
                className="w-full h-11 px-3.5 rounded-xl border border-slate-200 text-sm font-bold"
              />
            </div>
            <div>
              <label className="block text-xs font-bold text-slate-600 mb-1.5">شماره موبایل *</label>
              <input
                name="ownerPhone"
                required
                dir="ltr"
                placeholder="09121234567"
                className="w-full h-11 px-3.5 rounded-xl border border-slate-200 text-sm text-left"
              />
            </div>
            <div>
              <label className="block text-xs font-bold text-slate-600 mb-1.5">ایمیل / جیمیل *</label>
              <input
                name="ownerEmail"
                type="email"
                required
                dir="ltr"
                placeholder="seller@gmail.com"
                className="w-full h-11 px-3.5 rounded-xl border border-slate-200 text-sm text-left"
              />
            </div>
            <div>
              <label className="block text-xs font-bold text-slate-600 mb-1.5">رمز عبور (حداقل ۶ کاراکتر) *</label>
              <input
                name="ownerPassword"
                type="password"
                required
                minLength={6}
                dir="ltr"
                placeholder="••••••••"
                className="w-full h-11 px-3.5 rounded-xl border border-slate-200 text-sm text-left"
              />
            </div>
          </div>
        </div>
      )}

      {/* پیش‌نمایش کارت هدر فروشگاه */}
      <div className="bg-white rounded-3xl border border-slate-200 overflow-hidden">
        <div
          className="relative h-36 sm:h-44 flex items-end p-5"
          style={{ backgroundColor: accentColor }}
        >
          {banner && (
            <>
              <Image src={banner} alt="بنر فروشگاه" fill sizes="900px" className="object-cover" />
              <div className="absolute inset-0 bg-gradient-to-t from-black/70 via-black/25 to-transparent" />
            </>
          )}
          <div className="relative flex items-center gap-3.5 text-white">
            <div className="relative w-16 h-16 rounded-2xl bg-white border-2 border-white/80 overflow-hidden flex items-center justify-center text-slate-900 font-black text-xl shrink-0 shadow">
              {logo ? (
                <Image src={logo} alt="لوگو" fill sizes="64px" className="object-contain p-1" />
              ) : (
                (name || "ف").charAt(0)
              )}
            </div>
            <div>
              <div className="text-lg font-black">{name || "نام فروشگاه اختصاصی شما"}</div>
              <div className="text-xs opacity-85 font-mono" dir="ltr">
                /stores/{slug || "my-store"}
              </div>
            </div>
          </div>
        </div>

        <div className="p-5 flex flex-wrap items-center gap-3 bg-slate-50 border-t border-slate-200">
          {isLoggedIn ? (
            <>
              <label className="inline-flex items-center gap-1.5 bg-slate-900 hover:bg-slate-800 text-white text-xs font-bold px-3.5 py-2 rounded-xl cursor-pointer transition">
                <UploadIcon className="w-4 h-4" />
                {uploading === "logo" ? "در حال آپلود..." : "آپلود لوگو"}
                <input
                  type="file"
                  accept="image/*"
                  disabled={Boolean(uploading)}
                  onChange={(e) => {
                    const f = e.target.files?.[0];
                    if (f) handleUpload(f, "logo");
                    e.target.value = "";
                  }}
                  className="hidden"
                />
              </label>
              <label className="inline-flex items-center gap-1.5 bg-white hover:bg-slate-100 text-slate-800 border border-slate-200 text-xs font-bold px-3.5 py-2 rounded-xl cursor-pointer transition">
                <UploadIcon className="w-4 h-4" />
                {uploading === "banner" ? "در حال آپلود..." : "آپلود بنر کاور فروشگاه"}
                <input
                  type="file"
                  accept="image/*"
                  disabled={Boolean(uploading)}
                  onChange={(e) => {
                    const f = e.target.files?.[0];
                    if (f) handleUpload(f, "banner");
                    e.target.value = "";
                  }}
                  className="hidden"
                />
              </label>
            </>
          ) : (
            <span className="text-xs text-slate-500">
              پس از ثبت‌نام می‌توانید از داخل پنل فروشنده، لوگو و بنر اختصاصی غرفه را آپلود کنید.
            </span>
          )}
          <div className="flex items-center gap-2 mr-auto">
            <span className="text-xs font-bold text-slate-600">رنگ برند فروشگاه:</span>
            <input
              type="color"
              value={accentColor}
              onChange={(e) => setAccentColor(e.target.value)}
              className="w-8 h-8 rounded-lg cursor-pointer border border-slate-200 bg-transparent"
            />
          </div>
        </div>
      </div>

      {/* مشخصات فروشگاه */}
      <div className="bg-white rounded-3xl border border-slate-200 p-6 space-y-4">
        <h2 className="font-black text-slate-900 text-base">اطلاعات و هویت فروشگاه</h2>
        <div className="grid sm:grid-cols-2 gap-4">
          <div>
            <label className="block text-xs font-bold text-slate-600 mb-1.5">نام فروشگاه *</label>
            <input
              name="name"
              required
              minLength={2}
              value={name}
              onChange={(e) => setName(e.target.value)}
              placeholder="مثلاً: گالری چرم رادین"
              className="w-full h-11 px-3.5 rounded-xl border border-slate-200 text-sm font-bold"
            />
          </div>
          <div>
            <label className="block text-xs font-bold text-slate-600 mb-1.5">آدرس یکتای فروشگاه (انگلیسی پیشنهاد می‌شود) *</label>
            <input
              name="slug"
              required
              minLength={2}
              dir="ltr"
              value={slug}
              onChange={(e) => setSlug(e.target.value)}
              placeholder="radin-leather"
              className="w-full h-11 px-3.5 rounded-xl border border-slate-200 text-sm text-left font-mono"
            />
          </div>
          <div>
            <label className="block text-xs font-bold text-slate-600 mb-1.5">شعار کوتاه فروشگاه</label>
            <input
              name="tagline"
              defaultValue={initial?.tagline ?? ""}
              placeholder="مثلاً: تولید و عرضه مستقیم کیف و کفش چرم طبیعی"
              className="w-full h-11 px-3.5 rounded-xl border border-slate-200 text-sm"
            />
          </div>
          <div>
            <label className="block text-xs font-bold text-slate-600 mb-1.5">شهر</label>
            <input
              name="city"
              defaultValue={initial?.city ?? ""}
              placeholder="تهران، اصفهان، مشهد..."
              className="w-full h-11 px-3.5 rounded-xl border border-slate-200 text-sm"
            />
          </div>
          <div>
            <label className="block text-xs font-bold text-slate-600 mb-1.5">تلفن تماس فروشگاه</label>
            <input
              name="phone"
              dir="ltr"
              defaultValue={initial?.phone ?? defaultPhone}
              placeholder="09121234567"
              className="w-full h-11 px-3.5 rounded-xl border border-slate-200 text-sm text-left"
            />
          </div>
          <div>
            <label className="block text-xs font-bold text-slate-600 mb-1.5">اینستاگرام (اختیاری)</label>
            <input
              name="instagram"
              dir="ltr"
              defaultValue={initial?.instagram ?? ""}
              placeholder="https://instagram.com/..."
              className="w-full h-11 px-3.5 rounded-xl border border-slate-200 text-sm text-left"
            />
          </div>
          <div className="sm:col-span-2">
            <label className="block text-xs font-bold text-slate-600 mb-1.5">درباره فروشگاه و محصولات شما</label>
            <textarea
              name="description"
              rows={3}
              defaultValue={initial?.description ?? ""}
              placeholder="معرفی کوتاه درباره سابقه، کیفیت محصولات و شرایط ارسال فروشگاه شما..."
              className="w-full rounded-xl border border-slate-200 p-3 text-sm"
            />
          </div>
          <div className="sm:col-span-2">
            <label className="block text-xs font-bold text-slate-600 mb-1.5">نشانی (اختیاری)</label>
            <input
              name="address"
              defaultValue={initial?.address ?? ""}
              className="w-full h-11 px-3.5 rounded-xl border border-slate-200 text-sm"
            />
          </div>
        </div>
      </div>

      {/* تنظیمات ارسال اختصاصی فروشگاه */}
      <div className="bg-white rounded-3xl border border-slate-200 p-6 space-y-4">
        <div>
          <h2 className="font-black text-slate-900 text-base">تنظیمات ارسال اختصاصی فروشگاه شما</h2>
          <p className="text-xs text-slate-500 mt-0.5">
            وقتی مشتری از فروشگاه شما خرید می‌کند، هزینه ارسال مرسوله شما به‌صورت مستقل با همین تعرفه محاسبه و به درآمد شما اضافه می‌شود.
          </p>
        </div>
        <div className="grid sm:grid-cols-2 gap-4">
          <div>
            <label className="block text-xs font-bold text-slate-600 mb-1.5">هزینه ارسال ثابت هر مرسوله (تومان — ۰ برای ارسال رایگان)</label>
            <input
              name="shippingFee"
              type="number"
              min={0}
              dir="ltr"
              defaultValue={initial?.shippingFee ?? 35000}
              className="w-full h-11 px-3.5 rounded-xl border border-slate-200 text-sm text-left font-bold"
            />
          </div>
          <div>
            <label className="block text-xs font-bold text-slate-600 mb-1.5">حداقل خرید برای ارسال رایگان از فروشگاه شما (۰ = غیرفعال)</label>
            <input
              name="freeShippingThreshold"
              type="number"
              min={0}
              dir="ltr"
              defaultValue={initial?.freeShippingThreshold ?? 2000000}
              className="w-full h-11 px-3.5 rounded-xl border border-slate-200 text-sm text-left font-bold"
            />
          </div>
          <div className="sm:col-span-2">
            <label className="block text-xs font-bold text-slate-600 mb-1.5">توضیح و زمان‌بندی ارسال (نمایش در صفحه محصول و سبد خرید)</label>
            <input
              name="shippingNote"
              defaultValue={initial?.shippingNote ?? ""}
              placeholder="مثلاً: ارسال با پست پیشتاز و تیپاکس ظرف ۲۴ ساعت کاری"
              className="w-full h-11 px-3.5 rounded-xl border border-slate-200 text-sm"
            />
          </div>
        </div>
      </div>

      {/* اطلاعات تسویه‌حساب بانکی */}
      <div className="bg-white rounded-3xl border border-slate-200 p-6 space-y-4">
        <div>
          <h2 className="font-black text-slate-900 text-base">اطلاعات بانکی برای واریز درآمد فروش</h2>
          <p className="text-xs text-slate-500 mt-0.5">
            درآمد فروش کالاهای شما (پس از کسر کمیسیون سایت) به این شماره شبا/کارت واریز می‌شود.
          </p>
        </div>
        <div className="grid sm:grid-cols-2 gap-4">
          <div>
            <label className="block text-xs font-bold text-slate-600 mb-1.5">شماره شبا (IR...) یا شماره کارت ۱۶ رقمی</label>
            <input
              name="iban"
              dir="ltr"
              defaultValue={initial?.iban ?? ""}
              placeholder="IR000000000000000000000000"
              className="w-full h-11 px-3.5 rounded-xl border border-slate-200 text-sm text-left font-mono"
            />
          </div>
          <div>
            <label className="block text-xs font-bold text-slate-600 mb-1.5">نام و نام خانوادگی صاحب حساب</label>
            <input
              name="bankAccountName"
              defaultValue={initial?.bankAccountName ?? defaultOwnerName}
              className="w-full h-11 px-3.5 rounded-xl border border-slate-200 text-sm"
            />
          </div>
        </div>
      </div>

      <div className="flex justify-end">
        <button
          type="submit"
          disabled={pending || Boolean(uploading)}
          className="bg-indigo-600 hover:bg-indigo-700 disabled:opacity-50 text-white text-sm font-black px-8 py-3.5 rounded-2xl shadow-sm transition"
        >
          {pending
            ? "در حال ذخیره..."
            : mode === "register"
            ? "ثبت درخواست و ایجاد فروشگاه اختصاصی"
            : "ذخیره تغییرات فروشگاه"}
        </button>
      </div>
    </form>
  );
}
