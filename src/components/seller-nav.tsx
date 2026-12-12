"use client";

import { useState } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import {
  HomeIcon,
  BoxIcon,
  PlusIcon,
  FolderIcon,
  CartIcon,
  CreditCardIcon,
  SettingsIcon,
  WarehouseIcon,
  StarIcon,
  MenuIcon,
  XIcon,
} from "@/components/icons";
import { toFa } from "@/lib/format";

export type SellerBadges = {
  pendingItems: number;
  lowStock: number;
  unansweredQuestions?: number;
};

const ITEMS = [
  { href: "/seller", label: "داشبورد فروشنده", icon: HomeIcon, badge: null },
  { href: "/seller/products", label: "محصولات فروشگاه من", icon: BoxIcon, badge: null },
  { href: "/seller/products/new", label: "افزودن محصول جدید", icon: PlusIcon, badge: null },
  { href: "/seller/categories", label: "دسته‌بندی‌های فروشگاه من", icon: FolderIcon, badge: null },
  { href: "/seller/inventory", label: "انبار و قیمت سریع", icon: WarehouseIcon, badge: "lowStock" as const },
  { href: "/seller/orders", label: "مرسوله‌ها و ارسال", icon: CartIcon, badge: "pendingItems" as const },
  { href: "/seller/reviews", label: "نظرات و پرسش‌ها", icon: StarIcon, badge: "unansweredQuestions" as const },
  { href: "/seller/payouts", label: "کیف‌پول و تسویه‌حساب", icon: CreditCardIcon, badge: null },
  { href: "/seller/store", label: "تنظیمات، ارسال و ظاهر غرفه", icon: SettingsIcon, badge: null },
];

function NavList({ badges, onNavigate }: { badges: SellerBadges; onNavigate?: () => void }) {
  const pathname = usePathname();
  return (
    <div className="space-y-1">
      {ITEMS.map((item) => {
        const active =
          item.href === "/seller"
            ? pathname === "/seller"
            : item.href === "/seller/products"
            ? pathname === "/seller/products" || pathname.includes("/edit")
            : pathname.startsWith(item.href);
        const count = item.badge ? (badges[item.badge] ?? 0) : 0;

        return (
          <Link
            key={item.href}
            href={item.href}
            onClick={onNavigate}
            className={`flex items-center gap-2.5 px-3 py-2.5 rounded-xl text-xs font-bold transition ${
              active
                ? "bg-emerald-600 text-white shadow-sm"
                : "text-slate-600 hover:bg-slate-100 hover:text-slate-900"
            }`}
          >
            <item.icon className="w-4 h-4 shrink-0" />
            <span className="truncate">{item.label}</span>
            {count > 0 && (
              <span
                className={`mr-auto min-w-5 h-5 px-1.5 rounded-full text-[10px] font-black flex items-center justify-center ${
                  active ? "bg-white/20 text-white" : "bg-amber-500 text-white"
                }`}
              >
                {toFa(count)}
              </span>
            )}
          </Link>
        );
      })}
    </div>
  );
}

export default function SellerNav({ badges }: { badges: SellerBadges }) {
  const [open, setOpen] = useState(false);

  return (
    <>
      <div className="lg:hidden mb-3">
        <button
          type="button"
          onClick={() => setOpen(true)}
          className="inline-flex items-center gap-2 bg-white border border-slate-200 px-4 py-2.5 rounded-xl text-xs font-bold text-slate-700 shadow-sm"
        >
          <MenuIcon className="w-4 h-4" />
          منوی پنل فروشنده
        </button>
      </div>

      {open && (
        <div className="fixed inset-0 z-50 lg:hidden flex">
          <div className="fixed inset-0 bg-black/40" onClick={() => setOpen(false)} />
          <div className="relative w-72 max-w-[85vw] bg-white h-full p-4 overflow-y-auto shadow-2xl z-10">
            <div className="flex items-center justify-between pb-3 mb-3 border-b border-slate-100">
              <span className="font-black text-slate-900 text-sm">پنل فروشندگان</span>
              <button type="button" onClick={() => setOpen(false)} className="p-1.5 rounded-lg hover:bg-slate-100">
                <XIcon className="w-5 h-5" />
              </button>
            </div>
            <NavList badges={badges} onNavigate={() => setOpen(false)} />
          </div>
        </div>
      )}

      <aside className="hidden lg:block w-60 shrink-0 sticky top-20">
        <div className="bg-white rounded-3xl border border-slate-200 p-3.5 shadow-xs">
          <NavList badges={badges} />
        </div>
      </aside>
    </>
  );
}
