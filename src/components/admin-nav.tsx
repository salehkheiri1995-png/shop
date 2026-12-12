"use client";

import { useState } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import {
  HomeIcon,
  BoxIcon,
  FolderIcon,
  TagIcon,
  CommentIcon,
  SettingsIcon,
  ChartIcon,
  UsersIcon,
  TicketIcon,
  MailIcon,
  PhotoIcon,
  BellIcon,
  ClipboardListIcon,
  WarehouseIcon,
  MenuIcon,
  XIcon,
  CartIcon,
  SlidersIcon,
} from "@/components/icons";
import { toFa } from "@/lib/format";

export type AdminBadges = {
  pendingOrders: number;
  lowStock: number;
  pendingReviews: number;
  openTickets: number;
  newMessages: number;
  unreadNotifications: number;
  pendingVendors: number;
  pendingPayouts: number;
};

const GROUPS = [
  {
    title: "عملیات روزانه",
    items: [
      { href: "/admin", label: "داشبورد", icon: HomeIcon, badge: null },
      { href: "/admin/orders", label: "سفارش‌ها", icon: CartIcon, badge: "pendingOrders" as const },
      { href: "/admin/tickets", label: "تیکت‌های پشتیبانی", icon: TicketIcon, badge: "openTickets" as const },
      { href: "/admin/messages", label: "پیام‌های تماس", icon: MailIcon, badge: "newMessages" as const },
    ],
  },
  {
    title: "کاتالوگ و انبار",
    items: [
      { href: "/admin/products", label: "محصولات", icon: BoxIcon, badge: null },
      { href: "/admin/inventory", label: "موجودی و قیمت سریع", icon: WarehouseIcon, badge: "lowStock" as const },
      { href: "/admin/categories", label: "دسته‌بندی‌ها", icon: FolderIcon, badge: null },
      { href: "/admin/reviews", label: "نظرات و پرسش‌ها", icon: CommentIcon, badge: "pendingReviews" as const },
    ],
  },
  {
    title: "مارکت‌پلیس و فروشندگان",
    items: [
      { href: "/admin/vendors", label: "فروشندگان و غرفه‌ها", icon: UsersIcon, badge: "pendingVendors" as const },
      { href: "/admin/payouts", label: "تسویه‌حساب فروشندگان", icon: TagIcon, badge: "pendingPayouts" as const },
    ],
  },
  {
    title: "بازاریابی و مشتریان",
    items: [
      { href: "/admin/users", label: "کاربران", icon: UsersIcon, badge: null },
      { href: "/admin/discounts", label: "کدهای تخفیف", icon: TagIcon, badge: null },
      { href: "/admin/appearance", label: "ظاهر و پوسته سایت", icon: SlidersIcon, badge: null },
      { href: "/admin/banners", label: "بنرهای صفحه اصلی", icon: PhotoIcon, badge: null },
      { href: "/admin/notifications", label: "اعلان و ارسال همگانی", icon: BellIcon, badge: "unreadNotifications" as const },
    ],
  },
  {
    title: "گزارش و سیستم",
    items: [
      { href: "/admin/reports", label: "گزارش‌های فروش", icon: ChartIcon, badge: null },
      { href: "/admin/audit-logs", label: "لاگ فعالیت‌ها", icon: ClipboardListIcon, badge: null },
      { href: "/admin/settings", label: "تنظیمات فروشگاه", icon: SettingsIcon, badge: null },
    ],
  },
];

function NavList({ badges, onNavigate }: { badges: AdminBadges; onNavigate?: () => void }) {
  const pathname = usePathname();

  return (
    <div className="space-y-4">
      {GROUPS.map((group) => (
        <div key={group.title}>
          <div className="px-3 mb-1.5 text-[11px] font-bold text-slate-400">{group.title}</div>
          <div className="space-y-0.5">
            {group.items.map((item) => {
              const active = item.href === "/admin" ? pathname === "/admin" : pathname.startsWith(item.href);
              const count = item.badge ? badges[item.badge] : 0;
              const badgeCls =
                item.badge === "lowStock"
                  ? "bg-red-500 text-white"
                  : item.badge === "openTickets" || item.badge === "newMessages"
                  ? "bg-emerald-600 text-white"
                  : "bg-amber-500 text-white";

              return (
                <Link
                  key={item.href}
                  href={item.href}
                  onClick={onNavigate}
                  className={`flex items-center gap-2.5 px-3 py-2 rounded-xl text-xs font-bold transition ${
                    active
                      ? "bg-indigo-600 text-white shadow-sm"
                      : "text-slate-600 hover:bg-slate-100 hover:text-slate-900"
                  }`}
                >
                  <item.icon className="w-4 h-4 shrink-0" />
                  <span className="truncate">{item.label}</span>
                  {count > 0 && (
                    <span
                      className={`mr-auto min-w-5 h-5 px-1.5 rounded-full text-[10px] font-black flex items-center justify-center ${
                        active ? "bg-white/20 text-white" : badgeCls
                      }`}
                    >
                      {toFa(count)}
                    </span>
                  )}
                </Link>
              );
            })}
          </div>
        </div>
      ))}
    </div>
  );
}

export default function AdminNav({ badges }: { badges: AdminBadges }) {
  const [mobileOpen, setMobileOpen] = useState(false);

  return (
    <>
      {/* دکمه منوی موبایل */}
      <div className="lg:hidden mb-3">
        <button
          type="button"
          onClick={() => setMobileOpen(true)}
          className="inline-flex items-center gap-2 bg-white border border-slate-200 px-4 py-2.5 rounded-xl text-xs font-bold text-slate-700 shadow-sm"
        >
          <MenuIcon className="w-4 h-4" />
          منوی مدیریت
        </button>
      </div>

      {/* کشوی موبایل */}
      {mobileOpen && (
        <div className="fixed inset-0 z-50 lg:hidden flex">
          <div className="fixed inset-0 bg-black/40" onClick={() => setMobileOpen(false)} />
          <div className="relative w-72 max-w-[85vw] bg-white h-full p-4 overflow-y-auto shadow-2xl animate-slide-in-right z-10">
            <div className="flex items-center justify-between pb-3 mb-3 border-b border-slate-100">
              <span className="font-black text-slate-900 text-sm">منوی پنل مدیریت</span>
              <button type="button" onClick={() => setMobileOpen(false)} className="p-1.5 rounded-lg hover:bg-slate-100">
                <XIcon className="w-5 h-5" />
              </button>
            </div>
            <NavList badges={badges} onNavigate={() => setMobileOpen(false)} />
          </div>
        </div>
      )}

      {/* سایدبار دسکتاپ */}
      <aside className="hidden lg:block w-60 shrink-0 sticky top-20">
        <div className="bg-white rounded-3xl border border-slate-200 p-3.5 shadow-xs">
          <NavList badges={badges} />
        </div>
      </aside>
    </>
  );
}
