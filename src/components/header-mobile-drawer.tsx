"use client";

import { useEffect, useState } from "react";
import { createPortal } from "react-dom";
import Link from "next/link";
import {
  MenuIcon,
  XIcon,
  HomeIcon,
  GridIcon,
  BoxIcon,
  SparklesIcon,
  TruckIcon,
  PhoneIcon,
  UserIcon,
  SettingsIcon,
} from "@/components/icons";

type NavCategory = {
  id: string;
  name: string;
  slug: string;
  children: { id: string; name: string; slug: string }[];
};

export default function HeaderMobileDrawer({
  storeName,
  categories,
  isAdmin,
  isLoggedIn,
  hasVendor = false,
  vendorName,
}: {
  storeName: string;
  categories: NavCategory[];
  isAdmin: boolean;
  isLoggedIn: boolean;
  hasVendor?: boolean;
  vendorName?: string | null;
}) {
  const [open, setOpen] = useState(false);

  useEffect(() => {
    if (!open) return;
    const prev = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") setOpen(false);
    };
    window.addEventListener("keydown", onKey);
    return () => {
      document.body.style.overflow = prev;
      window.removeEventListener("keydown", onKey);
    };
  }, [open]);

  const drawerContent =
    open && typeof document !== "undefined"
      ? createPortal(
          <div className="fixed inset-0 z-[70] lg:hidden flex" dir="rtl">
            <div
              className="fixed inset-0 bg-black/50 backdrop-blur-xs"
              onClick={() => setOpen(false)}
            />
            <div className="relative w-80 max-w-[86vw] t-surface t-ink h-full flex flex-col shadow-2xl animate-slide-in-right z-10 border-l t-border">
              <div className="flex items-center justify-between px-5 py-4 border-b t-border shrink-0">
                <span className="font-black text-base t-ink truncate">{storeName}</span>
                <button
                  type="button"
                  onClick={() => setOpen(false)}
                  aria-label="بستن منو"
                  className="w-9 h-9 t-btn t-surface-alt flex items-center justify-center t-ink hover:opacity-80 transition"
                >
                  <XIcon className="w-5 h-5" />
                </button>
              </div>

              <div className="flex-1 overflow-y-auto p-4 space-y-5">
                <div className="space-y-1">
                  <Link
                    href="/"
                    onClick={() => setOpen(false)}
                    className="flex items-center gap-2.5 px-3.5 py-2.5 t-btn text-sm font-bold t-ink hover:bg-[var(--surface-alt)] transition"
                  >
                    <HomeIcon className="w-4 h-4 t-brand-text" />
                    صفحه اصلی
                  </Link>
                  <Link
                    href="/products"
                    onClick={() => setOpen(false)}
                    className="flex items-center gap-2.5 px-3.5 py-2.5 t-btn text-sm font-bold t-ink hover:bg-[var(--surface-alt)] transition"
                  >
                    <GridIcon className="w-4 h-4 t-brand-text" />
                    همه محصولات
                  </Link>
                  <Link
                    href="/stores"
                    onClick={() => setOpen(false)}
                    className="flex items-center gap-2.5 px-3.5 py-2.5 t-btn text-sm font-bold t-ink hover:bg-[var(--surface-alt)] transition"
                  >
                    <BoxIcon className="w-4 h-4 t-brand-text" />
                    فروشگاه‌ها و غرفه‌ها
                  </Link>
                  <Link
                    href="/track-order"
                    onClick={() => setOpen(false)}
                    className="flex items-center gap-2.5 px-3.5 py-2.5 t-btn text-sm font-bold t-ink hover:bg-[var(--surface-alt)] transition"
                  >
                    <TruckIcon className="w-4 h-4 t-brand-text" />
                    پیگیری سفارش
                  </Link>
                  <Link
                    href="/contact"
                    onClick={() => setOpen(false)}
                    className="flex items-center gap-2.5 px-3.5 py-2.5 t-btn text-sm font-bold t-ink hover:bg-[var(--surface-alt)] transition"
                  >
                    <PhoneIcon className="w-4 h-4 t-brand-text" />
                    تماس با ما
                  </Link>
                  <Link
                    href={isLoggedIn ? "/account" : "/account/login"}
                    onClick={() => setOpen(false)}
                    className="flex items-center gap-2.5 px-3.5 py-2.5 t-btn text-sm font-bold t-ink hover:bg-[var(--surface-alt)] transition"
                  >
                    <UserIcon className="w-4 h-4 t-brand-text" />
                    {isLoggedIn ? "حساب کاربری من" : "ورود / ثبت‌نام"}
                  </Link>

                  {/* دکمه اختصاصی فروشنده / ساخت فروشگاه */}
                  <Link
                    href={hasVendor ? "/seller" : "/seller/register"}
                    onClick={() => setOpen(false)}
                    className={`flex items-center gap-2.5 px-3.5 py-2.5 t-btn text-sm font-black mt-2 transition ${
                      hasVendor
                        ? "bg-emerald-600 text-white hover:bg-emerald-700"
                        : "t-accent-soft t-brand-text border border-[var(--brand)]/30"
                    }`}
                  >
                    <SparklesIcon className="w-4 h-4 shrink-0" />
                    <span className="truncate">
                      {hasVendor ? `پنل فروشنده (${vendorName || "غرفه من"})` : "فروشنده شوید (ساخت غرفه رایگان)"}
                    </span>
                  </Link>

                  {isAdmin && (
                    <Link
                      href="/admin"
                      onClick={() => setOpen(false)}
                      className="flex items-center gap-2.5 px-3.5 py-2.5 t-btn text-sm font-bold t-brand-bg mt-1.5 transition"
                    >
                      <SettingsIcon className="w-4 h-4" />
                      ورود به پنل مدیریت
                    </Link>
                  )}
                </div>

                {categories.length > 0 && (
                  <div className="border-t t-border pt-4 space-y-2">
                    <div className="text-xs font-black t-muted px-3">دسته‌بندی محصولات</div>
                    {categories.map((c) => (
                      <div key={c.id} className="space-y-1">
                        <Link
                          href={`/products?category=${c.slug}`}
                          onClick={() => setOpen(false)}
                          className="block px-3.5 py-2 t-btn text-sm font-bold t-ink hover:bg-[var(--surface-alt)] transition"
                        >
                          {c.name}
                        </Link>
                        {c.children.length > 0 && (
                          <div className="pr-5 space-y-0.5 border-r t-border mr-3">
                            {c.children.map((sub) => (
                              <Link
                                key={sub.id}
                                href={`/products?category=${sub.slug}`}
                                onClick={() => setOpen(false)}
                                className="block px-3 py-1.5 t-btn text-xs font-semibold t-muted hover:text-[var(--ink)] hover:bg-[var(--surface-alt)] transition"
                              >
                                {sub.name}
                              </Link>
                            ))}
                          </div>
                        )}
                      </div>
                    ))}
                  </div>
                )}
              </div>
            </div>
          </div>,
          document.body
        )
      : null;

  return (
    <>
      <button
        type="button"
        onClick={() => setOpen(true)}
        aria-label="باز کردن منو"
        className="lg:hidden w-10 h-10 flex items-center justify-center t-btn hover:opacity-75 shrink-0 transition"
      >
        <MenuIcon className="w-5 h-5" />
      </button>
      {drawerContent}
    </>
  );
}
