import Link from "next/link";
import Image from "next/image";
import type { Metadata } from "next";
import { requireUser, getCurrentUser } from "@/lib/auth";
import { db } from "@/lib/db";
import { logoutUser } from "@/app/actions";
import AccountNav from "@/components/account-nav";
import { LogoutIcon, SettingsIcon, BoxIcon, SparklesIcon, TruckIcon, PhoneIcon } from "@/components/icons";

export const metadata: Metadata = {
  title: "حساب کاربری",
  robots: { index: false, follow: false },
};

export const dynamic = "force-dynamic";

export default async function AccountLayout({ children }: { children: React.ReactNode }) {
  const session = await requireUser("/account");
  const [user, wishlistCount, unread, pendingOrders, openTickets] = await Promise.all([
    getCurrentUser(),
    db.wishlistItem.count({ where: { userId: session.id } }),
    db.notification.count({ where: { userId: session.id, read: false } }),
    db.order.count({ where: { userId: session.id, status: "PENDING" } }),
    db.supportTicket.count({ where: { userId: session.id, status: { in: ["OPEN", "ANSWERED"] } } }),
  ]);

  const initial = user?.name?.trim().charAt(0) ?? "ک";
  const displayIdentity =
    user?.email && !user.email.endsWith("@phone.local") ? user.email : user?.phone ?? user?.email ?? "";

  return (
    <div className="t-container py-4 sm:py-8">
      <div className="grid lg:grid-cols-12 gap-4 sm:gap-6 items-start">
        <aside className="lg:col-span-3 lg:sticky lg:top-24 min-w-0">
          <div className="t-card p-3 sm:p-4 space-y-3 sm:space-y-4">
            {/* اطلاعات کاربر + اکشن‌های سریع موبایل در یک ردیف جمع‌وجور */}
            <div className="flex items-center justify-between gap-2.5 pb-3 border-b t-border">
              <div className="flex items-center gap-2.5 sm:gap-3 min-w-0">
                {user?.image ? (
                  <div className="relative w-10 h-10 sm:w-12 sm:h-12 t-btn overflow-hidden border t-border shrink-0">
                    <Image src={user.image} alt={user.name} fill className="object-cover" sizes="48px" />
                  </div>
                ) : (
                  <div className="w-10 h-10 sm:w-12 sm:h-12 t-btn t-brand-bg font-black text-base sm:text-lg flex items-center justify-center shrink-0">
                    {initial}
                  </div>
                )}
                <div className="min-w-0">
                  <div className="font-black t-ink text-sm truncate">{user?.name}</div>
                  <div className="text-[11px] sm:text-xs t-muted truncate" dir="ltr">
                    {displayIdentity}
                  </div>
                </div>
              </div>

              {/* دکمه‌های جمع‌وجور ادمین و خروج در موبایل */}
              <div className="flex lg:hidden items-center gap-1.5 shrink-0">
                {user?.role === "ADMIN" && (
                  <Link
                    href="/admin"
                    aria-label="پنل مدیریت"
                    title="پنل مدیریت"
                    className="h-10 px-3 rounded-xl text-xs font-bold t-brand-bg flex items-center gap-1 transition"
                  >
                    <SettingsIcon className="w-4 h-4" />
                    مدیریت
                  </Link>
                )}
                <form action={logoutUser}>
                  <button
                    type="submit"
                    aria-label="خروج از حساب"
                    title="خروج از حساب"
                    className="w-10 h-10 rounded-xl border border-rose-500/25 bg-rose-500/10 text-rose-600 flex items-center justify-center transition hover:bg-rose-500/20"
                  >
                    <LogoutIcon className="w-4 h-4" />
                  </button>
                </form>
              </div>
            </div>

            <AccountNav
              wishlistCount={wishlistCount}
              unread={unread}
              pendingOrders={pendingOrders}
              openTickets={openTickets}
            />

            {/* بخش فروشندگان و میانبرهای اصلی سایت (قابل مشاهده در موبایل و دسکتاپ داخل پنل کاربری) */}
            <div className="pt-3 border-t t-border space-y-2">
              <Link
                href={user?.vendor ? "/seller" : "/seller/register"}
                className={`w-full flex items-center justify-center gap-2 px-3.5 py-2.5 rounded-xl text-xs font-black transition ${
                  user?.vendor
                    ? "bg-emerald-600 hover:bg-emerald-700 text-white"
                    : "t-accent-soft t-brand-text border border-[var(--brand)]/30 hover:opacity-90"
                }`}
              >
                <SparklesIcon className="w-4 h-4 shrink-0" />
                <span>
                  {user?.vendor ? `پنل فروشنده (${user.vendor.name})` : "فروشنده شوید (ساخت غرفه رایگان)"}
                </span>
              </Link>

              <div className="grid grid-cols-3 gap-1.5 text-[11px] font-bold">
                <Link
                  href="/stores"
                  className="flex flex-col items-center justify-center gap-1 py-2 px-1 rounded-xl border t-border t-surface-alt t-ink hover:border-[var(--brand)] transition text-center"
                >
                  <BoxIcon className="w-4 h-4 t-brand-text" />
                  <span className="truncate max-w-full">فروشگاه‌ها</span>
                </Link>
                <Link
                  href="/track-order"
                  className="flex flex-col items-center justify-center gap-1 py-2 px-1 rounded-xl border t-border t-surface-alt t-ink hover:border-[var(--brand)] transition text-center"
                >
                  <TruckIcon className="w-4 h-4 t-brand-text" />
                  <span className="truncate max-w-full">پیگیری سفارش</span>
                </Link>
                <Link
                  href="/contact"
                  className="flex flex-col items-center justify-center gap-1 py-2 px-1 rounded-xl border t-border t-surface-alt t-ink hover:border-[var(--brand)] transition text-center"
                >
                  <PhoneIcon className="w-4 h-4 t-brand-text" />
                  <span className="truncate max-w-full">تماس با ما</span>
                </Link>
              </div>
            </div>

            {/* دکمه‌های کامل ادمین و خروج فقط در دسکتاپ */}
            <div className="hidden lg:block pt-3 border-t t-border space-y-1.5">
              {user?.role === "ADMIN" && (
                <Link
                  href="/admin"
                  className="flex items-center gap-2.5 px-3.5 py-2.5 t-btn text-sm font-bold t-brand-bg transition"
                >
                  <SettingsIcon className="w-4 h-4" />
                  ورود به پنل مدیریت
                </Link>
              )}
              <form action={logoutUser}>
                <button
                  type="submit"
                  className="w-full flex items-center gap-2.5 px-3.5 py-2.5 t-btn text-sm font-bold text-rose-600 hover:bg-rose-500/10 transition"
                >
                  <LogoutIcon className="w-4 h-4" />
                  خروج از حساب
                </button>
              </form>
            </div>
          </div>
        </aside>

        <div className="lg:col-span-9 min-w-0">{children}</div>
      </div>
    </div>
  );
}
