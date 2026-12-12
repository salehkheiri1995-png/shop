import Link from "next/link";
import type { Metadata } from "next";
import { requireSeller } from "@/lib/auth";
import { db } from "@/lib/db";
import { logoutUser } from "@/app/actions";
import { vendorStatusMeta } from "@/lib/vendor";
import SellerNav from "@/components/seller-nav";
import { ExternalLinkIcon, LogoutIcon } from "@/components/icons";

export const metadata: Metadata = {
  title: "پنل فروشندگان",
  robots: { index: false, follow: false },
};

export const dynamic = "force-dynamic";

export default async function SellerLayout({ children }: { children: React.ReactNode }) {
  const { user, vendor } = await requireSeller();

  const [pendingShipments, pendingLegacyItems, lowStock, unansweredQuestions] = await Promise.all([
    db.orderShipment.count({
      where: {
        vendorId: vendor.id,
        status: { in: ["PENDING", "PREPARING"] },
        order: { status: { in: ["PAID", "SHIPPED"] } },
      },
    }),
    db.orderItem.count({
      where: {
        vendorId: vendor.id,
        shipmentId: null,
        fulfillmentStatus: { in: ["PENDING", "PREPARING"] },
        order: { status: { in: ["PAID", "SHIPPED"] } },
      },
    }),
    db.product.count({
      where: { vendorId: vendor.id, active: true, stock: { lte: 3 } },
    }),
    db.productQuestion.count({
      where: { product: { vendorId: vendor.id }, answer: null },
    }),
  ]);
  const pendingItems = pendingShipments + pendingLegacyItems;

  const statusInfo = vendorStatusMeta(vendor.status);

  return (
    <div data-admin-shell="true" className="min-h-screen bg-slate-100 text-slate-900 flex flex-col">
      <header className="bg-slate-900 text-white sticky top-0 z-40 border-b border-slate-800">
        <div className="max-w-[1440px] mx-auto px-4 h-14 flex items-center justify-between gap-4">
          <div className="flex items-center gap-3 min-w-0">
            <Link href="/seller" className="flex items-center gap-2.5 font-black text-sm sm:text-base truncate">
              {vendor.logo ? (
                // eslint-disable-next-line @next/next/no-img-element
                <img src={vendor.logo} alt={vendor.name} className="w-8 h-8 rounded-xl bg-white object-contain p-0.5 shrink-0" />
              ) : (
                <span
                  className="w-8 h-8 rounded-xl flex items-center justify-center text-xs font-black shrink-0 text-white"
                  style={{ backgroundColor: vendor.accentColor || "#059669" }}
                >
                  {vendor.name.charAt(0)}
                </span>
              )}
              <span className="truncate">پنل فروشنده: {vendor.name}</span>
            </Link>
            <span className={`hidden sm:inline-block px-2.5 py-0.5 rounded-full text-[10px] font-black ${statusInfo.color}`}>
              {statusInfo.label}
            </span>
          </div>

          <div className="flex items-center gap-2 text-xs">
            {vendor.status === "APPROVED" && (
              <Link
                href={`/stores/${vendor.slug}`}
                className="inline-flex items-center gap-1.5 bg-emerald-600 hover:bg-emerald-700 text-white font-bold px-3 py-1.5 rounded-xl transition"
              >
                <ExternalLinkIcon className="w-3.5 h-3.5" />
                <span className="hidden sm:inline">مشاهده فروشگاه من</span>
              </Link>
            )}
            <Link
              href="/"
              className="inline-flex items-center gap-1.5 bg-slate-800 hover:bg-slate-700 text-slate-200 font-bold px-3 py-1.5 rounded-xl transition"
            >
              سایت اصلی
            </Link>
            {user.role === "ADMIN" && (
              <Link
                href="/admin"
                className="hidden md:inline-flex items-center bg-indigo-600 hover:bg-indigo-700 text-white font-bold px-3 py-1.5 rounded-xl transition"
              >
                پنل مدیر کل
              </Link>
            )}
            <form action={logoutUser}>
              <button
                type="submit"
                className="inline-flex items-center gap-1 text-slate-300 hover:text-rose-400 font-bold px-2 py-1.5 rounded-xl transition"
              >
                <LogoutIcon className="w-4 h-4" />
                <span className="hidden sm:inline">خروج</span>
              </button>
            </form>
          </div>
        </div>
      </header>

      <div className="max-w-[1440px] w-full mx-auto px-4 py-6 flex flex-col lg:flex-row gap-6 items-start flex-1">
        <div className="w-full lg:w-auto">
          <SellerNav badges={{ pendingItems, lowStock, unansweredQuestions }} />
        </div>
        <main className="flex-1 min-w-0 w-full space-y-5">
          {vendor.status !== "APPROVED" && (
            <div className="bg-amber-50 border border-amber-200 text-amber-900 rounded-2xl p-4 text-xs leading-6">
              <strong className="font-black">وضعیت فروشگاه شما: {statusInfo.label}</strong>
              {vendor.status === "PENDING" && (
                <p className="mt-1">
                  درخواست فروشگاه شما ثبت شده و در صف بررسی مدیر سایت است. پس از تایید، امکان درج محصول و نمایش فروشگاه در سایت اصلی فعال می‌شود.
                </p>
              )}
              {vendor.status === "SUSPENDED" && (
                <p className="mt-1">
                  فروشگاه شما موقتاً توسط مدیریت معلق شده است. {vendor.rejectionReason ? `دلیل: ${vendor.rejectionReason}` : ""}
                </p>
              )}
              {vendor.status === "REJECTED" && (
                <p className="mt-1">
                  درخواست شما رد شده است. {vendor.rejectionReason ? `دلیل: ${vendor.rejectionReason}` : "لطفاً اطلاعات فروشگاه را اصلاح کرده و با پشتیبانی تماس بگیرید."}
                </p>
              )}
            </div>
          )}
          {children}
        </main>
      </div>
    </div>
  );
}
