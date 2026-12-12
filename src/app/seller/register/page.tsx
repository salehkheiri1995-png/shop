import Link from "next/link";
import type { Metadata } from "next";
import { getCurrentUser } from "@/lib/auth";
import { db } from "@/lib/db";
import { getSettings, setting, getSafeBaseUrl } from "@/lib/settings";
import { vendorStatusMeta } from "@/lib/vendor";
import VendorStoreForm from "@/components/vendor-store-form";
import { toFa } from "@/lib/format";

export const dynamic = "force-dynamic";

export async function generateMetadata(): Promise<Metadata> {
  const s = await getSettings();
  const storeName = setting(s, "store_name", "فروشگاه");
  const baseUrl = getSafeBaseUrl(s);
  const title = `ثبت‌نام فروشندگان و ایجاد فروشگاه اختصاصی`;
  const description = `فروشگاه اختصاصی خود را رایگان در ${storeName} بسازید و محصولاتتان را به هزاران خریدار عرضه کنید.`;
  return {
    title,
    description,
    alternates: { canonical: `${baseUrl}/seller/register` },
    openGraph: {
      siteName: storeName,
      locale: "fa_IR",
      title: `${title} | ${storeName}`,
      description,
      url: `${baseUrl}/seller/register`,
    },
    twitter: { card: "summary_large_image", title: `${title} | ${storeName}`, description },
  };
}

export default async function SellerRegisterPage() {
  const [user, s] = await Promise.all([getCurrentUser(), getSettings()]);
  const existingVendor = user
    ? await db.vendor.findUnique({ where: { userId: user.id } })
    : null;

  const storeName = setting(s, "store_name", "فروشگاه");
  const defaultCommission = Number(setting(s, "default_vendor_commission", "10")) || 10;

  if (existingVendor) {
    const st = vendorStatusMeta(existingVendor.status);
    return (
      <div className="max-w-2xl mx-auto px-4 py-14">
        <div className="t-card p-8 text-center space-y-4">
          <span className={`inline-block px-3 py-1 rounded-full text-xs font-black ${st.color}`}>
            {st.label}
          </span>
          <h1 className="text-2xl font-black t-ink">
            فروشگاه «{existingVendor.name}» برای حساب شما ثبت شده است
          </h1>
          <p className="text-sm t-muted leading-7">
            می‌توانید مستقیم وارد پنل فروشندگان شوید و محصولات، سفارش‌ها و ظاهر غرفه اختصاصی خودتان را مدیریت کنید.
          </p>
          <div className="flex flex-wrap items-center justify-center gap-3 pt-2">
            <Link
              href="/seller"
              className="t-brand-bg t-btn px-6 py-3 text-sm font-black transition"
            >
              ورود به پنل فروشنده ←
            </Link>
            {existingVendor.status === "APPROVED" && (
              <Link
                href={`/stores/${existingVendor.slug}`}
                className="border t-border t-ink t-btn px-5 py-3 text-sm font-bold hover:opacity-75 transition"
              >
                مشاهده فروشگاه اختصاصی من
              </Link>
            )}
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="max-w-4xl mx-auto px-4 py-10 space-y-6">
      <div className="t-card p-6 sm:p-8 space-y-3">
        <span className="inline-block text-xs font-bold px-3 py-1 t-accent-soft t-badge">
          فروشنده شوید در {storeName}
        </span>
        <h1 className="text-2xl sm:text-3xl font-black t-ink">
          فروشگاه اختصاصی خودتان را بسازید و به هزاران خریدار بفروشید
        </h1>
        <p className="text-sm t-muted leading-7">
          هر فروشنده در {storeName} یک صفحه فروشگاه مستقل با آدرس اختصاصی، لوگو و بنر خودش دارد و تمام محصولاتش به‌صورت خودکار در سایت اصلی و نتایج جستجو نمایش داده می‌شوند. کمیسیون پیش‌فرض مارکت‌پلیس فقط <strong>{toFa(defaultCommission)}٪</strong> از فروش موفق است.
        </p>
      </div>

      <div data-admin-shell="true" className="text-slate-900">
        <VendorStoreForm
          mode="register"
          isLoggedIn={Boolean(user)}
          defaultOwnerName={user?.name ?? ""}
          defaultPhone={user?.phone ?? ""}
        />
      </div>
    </div>
  );
}
