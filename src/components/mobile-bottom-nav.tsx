"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { HomeIcon, GridIcon, BoxIcon, CartIcon, UserIcon } from "@/components/icons";
import { toFa } from "@/lib/format";

export default function MobileBottomNav({
  cartCount = 0,
  wishlistCount = 0,
  unreadNotifications = 0,
  isLoggedIn = false,
}: {
  cartCount?: number;
  wishlistCount?: number;
  unreadNotifications?: number;
  isLoggedIn?: boolean;
}) {
  const pathname = usePathname();

  const items = [
    {
      href: "/",
      label: "خانه",
      icon: HomeIcon,
      active: pathname === "/",
      badge: 0,
      dot: false,
    },
    {
      href: "/products",
      label: "محصولات",
      icon: GridIcon,
      active: pathname.startsWith("/products"),
      badge: 0,
      dot: false,
    },
    {
      href: "/stores",
      label: "فروشگاه‌ها",
      icon: BoxIcon,
      active: pathname.startsWith("/stores"),
      badge: 0,
      dot: false,
    },
    {
      href: "/cart",
      label: "سبد خرید",
      icon: CartIcon,
      active: pathname.startsWith("/cart") || pathname.startsWith("/checkout"),
      badge: cartCount,
      dot: false,
    },
    {
      href: isLoggedIn ? "/account" : "/account/login",
      label: isLoggedIn ? "حساب من" : "ورود",
      icon: UserIcon,
      active: pathname.startsWith("/account"),
      badge: wishlistCount > 0 && !unreadNotifications ? 0 : 0,
      dot: unreadNotifications > 0,
    },
  ];

  return (
    <nav
      aria-label="منوی سریع موبایل"
      className="md:hidden fixed bottom-3 inset-x-3 z-40 no-print safe-bottom"
    >
      <div
        className="grid grid-cols-5 items-center gap-0.5 px-1.5 py-1.5 border shadow-[0_12px_32px_-8px_rgba(15,23,42,0.28)] backdrop-blur-xl"
        style={{
          backgroundColor: "color-mix(in srgb, var(--surface) 92%, transparent)",
          borderColor: "var(--border-color)",
          borderRadius: "20px",
        }}
      >
        {items.map((item) => {
          const Icon = item.icon;
          return (
            <Link
              key={item.label}
              href={item.href}
              className={`relative flex flex-col items-center justify-center gap-0.5 min-h-[52px] rounded-2xl transition-all active:scale-95 ${
                item.active ? "t-accent-soft t-brand-text" : "t-muted hover:text-[var(--ink)]"
              }`}
            >
              <span className="relative flex items-center justify-center">
                <Icon className="w-[21px] h-[21px]" />
                {item.badge > 0 && (
                  <span
                    className="absolute -top-1.5 -left-2.5 min-w-[18px] h-[18px] px-1 rounded-full text-[10px] font-black flex items-center justify-center shadow-xs"
                    style={{ backgroundColor: "var(--brand)", color: "var(--brand-fg)" }}
                  >
                    {toFa(item.badge > 99 ? 99 : item.badge)}
                  </span>
                )}
                {item.dot && (
                  <span className="absolute -top-0.5 -left-1 w-2 h-2 rounded-full bg-amber-500 ring-2 ring-[var(--surface)]" />
                )}
              </span>
              <span className={`text-[10px] leading-tight truncate max-w-full px-0.5 ${item.active ? "font-black" : "font-bold"}`}>
                {item.label}
              </span>
            </Link>
          );
        })}
      </div>
    </nav>
  );
}
