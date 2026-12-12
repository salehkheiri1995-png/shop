import Link from "next/link";
import type { Metadata } from "next";
import { requireAdmin } from "@/lib/auth";

export const metadata: Metadata = {
  title: "پنل مدیریت",
  robots: { index: false, follow: false },
};
import { db } from "@/lib/db";
import { getSettings, setting } from "@/lib/settings";
import { logoutUser } from "@/app/actions";
import AdminNav from "@/components/admin-nav";
import { BellIcon, ExternalLinkIcon, LogoutIcon } from "@/components/icons";
import { toFa } from "@/lib/format";

export const dynamic = "force-dynamic";

export default async function AdminLayout({ children }: { children: React.ReactNode }) {
  const admin = await requireAdmin();
  const s = await getSettings();
  const lowThreshold = Math.max(1, Number(setting(s, "low_stock_threshold", "3")) || 3);

  const [
    pendingOrders,
    lowStock,
    pendingReviews,
    pendingQuestions,
    openTickets,
    newMessages,
    unreadNotifications,
    pendingVendors,
    pendingPayouts,
  ] = await Promise.all([
    db.order.count({ where: { status: { in: ["PENDING", "PAID"] } } }),
    db.product.count({ where: { active: true, stock: { lte: lowThreshold } } }),
    db.review.count({ where: { status: "PENDING" } }),
    db.productQuestion.count({ where: { status: "PENDING" } }),
    db.supportTicket.count({ where: { status: "OPEN" } }),
    db.contactMessage.count({ where: { status: "NEW" } }),
    db.notification.count({ where: { userId: admin.id, read: false } }),
    db.vendor.count({ where: { status: "PENDING" } }),
    db.vendorPayout.count({ where: { status: "PENDING" } }),
  ]);

  const badges = {
    pendingOrders,
    lowStock,
    pendingReviews: pendingReviews + pendingQuestions,
    openTickets,
    newMessages,
    unreadNotifications,
    pendingVendors,
    pendingPayouts,
  };

  const storeName = setting(s, "store_name", "فروشگاه");
  const storeLogo = setting(s, "store_logo", "");

  return (
    <div data-admin-shell="true" className="min-h-screen bg-slate-100 text-slate-900 flex flex-col">
      <header className="bg-slate-900 text-white sticky top-0 z-40 border-b border-slate-800 no-print">
        <div className="max-w-[1440px] mx-auto px-4 h-14 flex items-center justify-between gap-4">
          <div className="flex items-center gap-3 min-w-0">
            <Link href="/admin" className="flex items-center gap-2.5 font-black text-sm sm:text-base truncate">
              {storeLogo ? (
                // eslint-disable-next-line @next/next/no-img-element
                <img src={storeLogo} alt={storeName} className="w-8 h-8 rounded-xl bg-white object-contain p-0.5 shrink-0" />
              ) : (
                <span className="w-8 h-8 rounded-xl bg-indigo-600 flex items-center justify-center text-xs font-black shrink-0">
                  {storeName.slice(0, 1)}
                </span>
              )}
              <span className="truncate">پنل مدیریت {storeName}</span>
            </Link>
          </div>

          <div className="flex items-center gap-2 sm:gap-3 text-xs">
            <Link
              href="/admin/notifications"
              title="اعلان‌های مدیریت"
              className="relative p-2 rounded-xl text-slate-300 hover:bg-slate-800 hover:text-white transition"
            >
              <BellIcon className="w-5 h-5" />
              {unreadNotifications > 0 && (
                <span className="absolute -top-0.5 -right-0.5 min-w-4 h-4 px-1 rounded-full bg-amber-500 text-slate-950 text-[10px] font-black flex items-center justify-center">
                  {toFa(unreadNotifications)}
                </span>
              )}
            </Link>

            <Link
              href="/"
              className="inline-flex items-center gap-1.5 bg-slate-800 hover:bg-slate-700 text-slate-200 font-bold px-3 py-1.5 rounded-xl transition"
            >
              <ExternalLinkIcon className="w-3.5 h-3.5" />
              <span className="hidden sm:inline">مشاهده فروشگاه</span>
            </Link>

            <span className="hidden md:inline text-slate-400 font-medium px-2 border-r border-slate-700">
              {admin.name}
            </span>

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
        <div className="no-print w-full lg:w-auto">
          <AdminNav badges={badges} />
        </div>
        <main className="flex-1 min-w-0 w-full">{children}</main>
      </div>
    </div>
  );
}
