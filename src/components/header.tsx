import { Suspense } from "react";
import Link from "next/link";
import Image from "next/image";
import { getSettings, setting } from "@/lib/settings";
import { resolveThemeConfig } from "@/lib/theme";
import { getCachedCategoriesTree } from "@/lib/public-cache";
import { getCartSession } from "@/lib/cart";
import { db } from "@/lib/db";
import { getCurrentUser } from "@/lib/auth";
import { toFa } from "@/lib/format";
import SearchBox from "@/components/search-box";
import HeaderMobileDrawer from "@/components/header-mobile-drawer";
import { CartIcon, UserIcon, MenuIcon, HeartIcon, BellIcon, TruckIcon, SettingsIcon, BoxIcon, PhoneIcon, SparklesIcon } from "@/components/icons";

export default async function Header() {
  const [settings, user, categories] = await Promise.all([
    getSettings(),
    getCurrentUser(),
    getCachedCategoriesTree(),
  ]);
  const storeName = setting(settings, "store_name", "فروشگاه");
  const storeTagline = setting(settings, "store_tagline", "");
  const storeLogo = setting(settings, "store_logo", "");
  const maintenanceMode = setting(settings, "maintenance_mode", "false") === "true";
  const cfg = resolveThemeConfig(settings);

  const cartSession = await getCartSession();
  const orFilters: { userId?: string; sessionId?: string }[] = [];
  if (user?.id) orFilters.push({ userId: user.id });
  if (cartSession) orFilters.push({ sessionId: cartSession });

  const [cartAgg, wishlistCount, unreadNotifications] = await Promise.all([
    orFilters.length > 0
      ? db.cartItem.aggregate({ _sum: { quantity: true }, where: { OR: orFilters } })
      : Promise.resolve(null),
    user ? db.wishlistItem.count({ where: { userId: user.id } }) : Promise.resolve(0),
    user ? db.notification.count({ where: { userId: user.id, read: false } }) : Promise.resolve(0),
  ]);

  const count = cartAgg?._sum.quantity ?? 0;

  const hasHeaderImg = Boolean(cfg.headerBgImage);
  const headerInkStyle = hasHeaderImg && !cfg.headerTextColor ? "#ffffff" : "var(--header-ink)";

  return (
    <header
      className="t-site-header border-b backdrop-blur-md"
      style={{
        backgroundColor: hasHeaderImg ? "#0f172a" : "color-mix(in srgb, var(--header-bg) 95%, transparent)",
        borderColor: hasHeaderImg ? "rgba(255,255,255,0.16)" : "var(--border-color)",
        color: headerInkStyle,
      }}
    >
      {maintenanceMode && (
        <div className="bg-amber-500 text-slate-950 text-xs font-bold text-center py-1.5 px-4 relative z-20">
          فروشگاه در حال به‌روزرسانی است — برخی سرویس‌ها ممکن است با تاخیر کوتاه پاسخ دهند.
        </div>
      )}

      {cfg.showAnnouncement && cfg.announcementText && (
        <div
          className="text-[11px] sm:text-xs font-medium text-center py-1.5 sm:py-2 px-3 sm:px-4 tracking-wide relative z-20 truncate"
          style={{ backgroundColor: "var(--announcement-bg)", color: "var(--announcement-fg)" }}
        >
          {cfg.announcementText}
        </div>
      )}

      <div className="relative">
        {hasHeaderImg && (
          <div className="absolute inset-0 overflow-hidden pointer-events-none">
            <Image
              src={cfg.headerBgImage}
              alt={storeName}
              fill
              priority
              sizes="100vw"
              className="object-cover"
            />
            <div
              className="absolute inset-0"
              style={{ backgroundColor: `rgba(0,0,0,${cfg.headerBgOverlay / 100})` }}
            />
          </div>
        )}

        <div className="t-container relative z-10">
          {/* ==========================================================
              نسخه موبایل اختصاصی (تمیز، خلوت + نوار جستجوی تمام‌عرض)
             ========================================================== */}
          <div className="md:hidden">
            <div className="flex items-center justify-between gap-2 h-14">
              <HeaderMobileDrawer
                storeName={storeName}
                categories={categories}
                isAdmin={user?.role === "ADMIN"}
                isLoggedIn={Boolean(user)}
                hasVendor={Boolean(user?.vendor)}
                vendorName={user?.vendor?.name}
              />

              <Link href="/" className="flex items-center gap-2 min-w-0">
                {storeLogo ? (
                  <div
                    className="relative w-8 h-8 overflow-hidden border shrink-0 flex items-center justify-center p-0.5"
                    style={{
                      borderColor: "var(--border-color)",
                      borderRadius: "var(--radius-btn)",
                      backgroundColor: "var(--surface)",
                    }}
                  >
                    <Image src={storeLogo} alt={storeName} fill sizes="32px" className="object-contain p-0.5" />
                  </div>
                ) : (
                  <span
                    className="w-8 h-8 flex items-center justify-center font-black text-sm shrink-0"
                    style={{
                      backgroundColor: "var(--brand)",
                      color: "var(--brand-fg)",
                      borderRadius: "var(--radius-btn)",
                    }}
                  >
                    {storeName.charAt(0)}
                  </span>
                )}
                <span className="font-black text-base tracking-tight truncate">{storeName}</span>
              </Link>

              <div className="flex items-center gap-1 shrink-0">
                {user?.vendor && (
                  <Link
                    href="/seller"
                    aria-label="پنل فروشنده"
                    title="پنل فروشنده"
                    className="h-8 px-2.5 flex items-center justify-center rounded-xl bg-emerald-600/15 text-emerald-700 text-[11px] font-black transition"
                  >
                    غرفه من
                  </Link>
                )}
                {user?.role === "ADMIN" && (
                  <Link
                    href="/admin"
                    aria-label="پنل مدیریت"
                    title="پنل مدیریت"
                    className="w-9 h-9 flex items-center justify-center t-accent-soft t-btn transition"
                  >
                    <SettingsIcon className="w-4 h-4" />
                  </Link>
                )}
                {user ? (
                  <Link
                    href="/account/notifications"
                    aria-label="اعلان‌ها"
                    className="relative w-9 h-9 flex items-center justify-center t-btn hover:opacity-75 transition"
                  >
                    <BellIcon className="w-5 h-5" />
                    {unreadNotifications > 0 && (
                      <span className="absolute top-1 left-1 min-w-4 h-4 px-1 rounded-full bg-amber-500 text-slate-950 text-[10px] font-black flex items-center justify-center">
                        {toFa(unreadNotifications)}
                      </span>
                    )}
                  </Link>
                ) : (
                  <Link
                    href="/account/login"
                    className="px-2.5 py-1.5 t-btn t-accent-soft text-xs font-bold"
                  >
                    ورود
                  </Link>
                )}
              </div>
            </div>

            {/* نوار جستجوی تمام‌عرض و راحت در موبایل (برای هر دو حالت هدر کلاسیک و وسط‌چین) */}
            {cfg.showHeaderSearch && (
              <div className="pb-2">
                <Suspense fallback={<div className="w-full h-11 t-surface-alt t-btn" />}>
                  <SearchBox className="w-full" />
                </Suspense>
              </div>
            )}
          </div>

          {/* نوار دسترسی سریع موبایل و تبلت (فروشگاه‌ها، فروشنده شوید، پیگیری سفارش، تماس با ما) */}
          <nav
            aria-label="لینک‌های سریع موبایل"
            className="lg:hidden flex items-center gap-1 sm:gap-2 overflow-x-auto no-scrollbar pb-2.5 pt-0.5 text-[10.5px] sm:text-xs font-bold"
          >
            <Link
              href="/stores"
              className="inline-flex items-center gap-1 px-2 sm:px-3 py-1.5 min-h-[32px] rounded-full border shrink-0 whitespace-nowrap transition active:scale-95"
              style={{
                backgroundColor: hasHeaderImg ? "rgba(255,255,255,0.14)" : "var(--surface-alt)",
                borderColor: hasHeaderImg ? "rgba(255,255,255,0.25)" : "var(--border-color)",
              }}
            >
              <BoxIcon className="w-3 h-3 sm:w-3.5 sm:h-3.5 shrink-0" />
              فروشگاه‌ها
            </Link>
            <Link
              href={user?.vendor ? "/seller" : "/seller/register"}
              className={`inline-flex items-center gap-1 px-2 sm:px-3 py-1.5 min-h-[32px] rounded-full shrink-0 whitespace-nowrap transition active:scale-95 ${
                user?.vendor
                  ? "bg-emerald-700 text-white"
                  : "t-brand-bg"
              }`}
            >
              <SparklesIcon className="w-3 h-3 sm:w-3.5 sm:h-3.5 shrink-0" />
              {user?.vendor ? "پنل فروشنده" : "فروشنده شوید"}
            </Link>
            <Link
              href="/track-order"
              className="inline-flex items-center gap-1 px-2 sm:px-3 py-1.5 min-h-[32px] rounded-full border shrink-0 whitespace-nowrap transition active:scale-95"
              style={{
                backgroundColor: hasHeaderImg ? "rgba(255,255,255,0.14)" : "var(--surface-alt)",
                borderColor: hasHeaderImg ? "rgba(255,255,255,0.25)" : "var(--border-color)",
              }}
            >
              <TruckIcon className="w-3 h-3 sm:w-3.5 sm:h-3.5 shrink-0" />
              پیگیری سفارش
            </Link>
            <Link
              href="/contact"
              className="inline-flex items-center gap-1 px-2 sm:px-3 py-1.5 min-h-[32px] rounded-full border shrink-0 whitespace-nowrap transition active:scale-95"
              style={{
                backgroundColor: hasHeaderImg ? "rgba(255,255,255,0.14)" : "var(--surface-alt)",
                borderColor: hasHeaderImg ? "rgba(255,255,255,0.25)" : "var(--border-color)",
              }}
            >
              <PhoneIcon className="w-3 h-3 sm:w-3.5 sm:h-3.5 shrink-0" />
              تماس با ما
            </Link>
          </nav>

          {/* ==========================================================
              نسخه تبلت و دسکتاپ (md به بالا)
             ========================================================== */}
          <div className="hidden md:block">
            {cfg.headerStyle === "centered" ? (
              <div className="flex items-center justify-between gap-3 t-header-bar">
                <div className="flex items-center gap-2 flex-1 min-w-0">
                  <HeaderMobileDrawer
                    storeName={storeName}
                    categories={categories}
                    isAdmin={user?.role === "ADMIN"}
                    isLoggedIn={Boolean(user)}
                    hasVendor={Boolean(user?.vendor)}
                    vendorName={user?.vendor?.name}
                  />
                  {cfg.showHeaderSearch && (
                    <div className="w-full max-w-xs">
                      <Suspense fallback={<div className="h-10 t-surface-alt t-btn" />}>
                        <SearchBox className="w-full" />
                      </Suspense>
                    </div>
                  )}
                </div>

                <Link href="/" className="flex items-center gap-2.5 shrink-0 justify-center">
                  {storeLogo ? (
                    <div
                      className="relative t-header-logo-box overflow-hidden border shrink-0 flex items-center justify-center p-1"
                      style={{
                        borderColor: "var(--border-color)",
                        borderRadius: "var(--radius-btn)",
                        backgroundColor: "var(--surface)",
                      }}
                    >
                      <Image src={storeLogo} alt={storeName} fill sizes="84px" className="object-contain p-0.5" />
                    </div>
                  ) : (
                    <span
                      className="t-header-logo-box flex items-center justify-center font-black text-base shrink-0"
                      style={{
                        backgroundColor: "var(--brand)",
                        color: "var(--brand-fg)",
                        borderRadius: "var(--radius-btn)",
                      }}
                    >
                      {storeName.charAt(0)}
                    </span>
                  )}
                  <div className="flex flex-col leading-tight text-right">
                    <span className="font-black t-store-name tracking-tight">{storeName}</span>
                    {storeTagline && (
                      <span className="text-[11px] opacity-90 line-clamp-1 max-w-[200px]">{storeTagline}</span>
                    )}
                  </div>
                </Link>

                <div className="flex items-center justify-end gap-1 flex-1 shrink-0">
                  {user?.role === "ADMIN" && (
                    <Link
                      href="/admin"
                      className="hidden lg:flex items-center gap-1.5 px-3 py-2 text-xs font-bold t-accent-soft t-btn transition hover:opacity-90"
                    >
                      مدیریت
                    </Link>
                  )}
                  <Link
                    href={user ? "/account" : "/account/login"}
                    className="flex items-center gap-1.5 px-2.5 py-2 t-btn text-sm font-bold hover:opacity-75 transition"
                    aria-label="حساب کاربری"
                  >
                    {user?.image ? (
                      <div className="relative w-6 h-6 rounded-full overflow-hidden border t-border">
                        <Image src={user.image} alt={user.name} fill className="object-cover" sizes="24px" />
                      </div>
                    ) : (
                      <UserIcon className="w-5 h-5" />
                    )}
                  </Link>
                  {user && (
                    <Link
                      href="/account/wishlist"
                      className="relative flex items-center p-2 t-btn hover:opacity-75 transition"
                      aria-label="علاقه‌مندی‌ها"
                    >
                      <HeartIcon className="w-5 h-5" />
                      {wishlistCount > 0 && (
                        <span className="absolute -top-0.5 -left-0.5 min-w-4 h-4 px-1 rounded-full bg-rose-600 text-white text-[10px] font-bold flex items-center justify-center">
                          {toFa(wishlistCount)}
                        </span>
                      )}
                    </Link>
                  )}
                  <Link
                    href="/cart"
                    className="relative flex items-center gap-1.5 px-3 py-2 t-btn text-xs font-bold border transition hover:opacity-90"
                    style={{ borderColor: hasHeaderImg ? "rgba(255,255,255,0.35)" : "var(--border-color)" }}
                    aria-label="سبد خرید"
                  >
                    <CartIcon className="w-4 h-4" />
                    {count > 0 && (
                      <span
                        className="min-w-5 h-5 px-1 rounded-full text-[11px] font-black flex items-center justify-center"
                        style={{ backgroundColor: "var(--brand)", color: "var(--brand-fg)" }}
                      >
                        {toFa(count)}
                      </span>
                    )}
                  </Link>
                </div>
              </div>
            ) : (
              <div className="flex items-center gap-3 t-header-bar">
                <HeaderMobileDrawer
                  storeName={storeName}
                  categories={categories}
                  isAdmin={user?.role === "ADMIN"}
                  isLoggedIn={Boolean(user)}
                  hasVendor={Boolean(user?.vendor)}
                  vendorName={user?.vendor?.name}
                />

                <Link href="/" className="flex items-center gap-2.5 shrink-0 group">
                  {storeLogo ? (
                    <div
                      className="relative t-header-logo-box overflow-hidden border shrink-0 flex items-center justify-center p-1"
                      style={{
                        borderColor: "var(--border-color)",
                        borderRadius: "var(--radius-btn)",
                        backgroundColor: "var(--surface)",
                      }}
                    >
                      <Image src={storeLogo} alt={storeName} fill sizes="84px" className="object-contain p-0.5" />
                    </div>
                  ) : (
                    <span
                      className="t-header-logo-box flex items-center justify-center font-black text-base shrink-0 transition"
                      style={{
                        backgroundColor: "var(--brand)",
                        color: "var(--brand-fg)",
                        borderRadius: "var(--radius-btn)",
                      }}
                    >
                      {storeName.charAt(0)}
                    </span>
                  )}
                  <div className="flex flex-col leading-tight">
                    <span className="font-black t-store-name tracking-tight">{storeName}</span>
                    {storeTagline && (
                      <span className="text-[11px] opacity-90 line-clamp-1 max-w-[190px]">{storeTagline}</span>
                    )}
                  </div>
                </Link>

                {cfg.showHeaderSearch && (
                  <Suspense fallback={<div className="flex-1 max-w-xl h-10 t-surface-alt t-btn" />}>
                    <SearchBox />
                  </Suspense>
                )}

                <div className="flex items-center gap-1 mr-auto shrink-0">
                  {user?.vendor && (
                    <Link
                      href="/seller"
                      className="hidden md:flex items-center gap-1.5 px-3 py-2 text-xs font-bold bg-emerald-700 text-white t-btn transition hover:opacity-90"
                    >
                      غرفه من
                    </Link>
                  )}

                  {user?.role === "ADMIN" && (
                    <Link
                      href="/admin"
                      className="flex items-center gap-1.5 px-3 py-2 text-xs font-bold t-accent-soft t-btn transition hover:opacity-90"
                    >
                      پنل مدیریت
                    </Link>
                  )}

                  <Link
                    href={user ? "/account" : "/account/login"}
                    className="flex items-center gap-1.5 px-2.5 py-2 t-btn text-sm font-bold hover:opacity-75 transition"
                  >
                    {user?.image ? (
                      <div className="relative w-6 h-6 rounded-full overflow-hidden border t-border">
                        <Image src={user.image} alt={user.name} fill className="object-cover" sizes="24px" />
                      </div>
                    ) : (
                      <UserIcon className="w-5 h-5" />
                    )}
                    <span className="hidden lg:inline text-xs font-bold">{user ? "حساب من" : "ورود / ثبت‌نام"}</span>
                  </Link>

                  {user && (
                    <Link
                      href="/account/notifications"
                      className="relative flex items-center p-2 t-btn hover:opacity-75 transition"
                      aria-label="اعلان‌ها"
                    >
                      <BellIcon className="w-5 h-5" />
                      {unreadNotifications > 0 && (
                        <span className="absolute -top-0.5 -left-0.5 min-w-4 h-4 px-1 rounded-full bg-amber-500 text-slate-950 text-[10px] font-black flex items-center justify-center">
                          {toFa(unreadNotifications)}
                        </span>
                      )}
                    </Link>
                  )}

                  {user && (
                    <Link
                      href="/account/wishlist"
                      className="relative flex items-center p-2 t-btn t-ink hover:opacity-75 transition"
                      aria-label="علاقه‌مندی‌ها"
                    >
                      <HeartIcon className="w-5 h-5" />
                      {wishlistCount > 0 && (
                        <span className="absolute -top-0.5 -left-0.5 min-w-4 h-4 px-1 rounded-full bg-rose-600 text-white text-[10px] font-bold flex items-center justify-center">
                          {toFa(wishlistCount)}
                        </span>
                      )}
                    </Link>
                  )}

                  <Link
                    href="/cart"
                    className="relative flex items-center gap-1.5 px-3 py-2 t-btn text-xs font-bold border transition hover:opacity-90"
                    style={{ borderColor: hasHeaderImg ? "rgba(255,255,255,0.35)" : "var(--border-color)" }}
                    aria-label="سبد خرید"
                  >
                    <CartIcon className="w-4 h-4" />
                    <span className="hidden lg:inline">سبد خرید</span>
                    {count > 0 && (
                      <span
                        className="min-w-5 h-5 px-1 rounded-full text-[11px] font-black flex items-center justify-center"
                        style={{ backgroundColor: "var(--brand)", color: "var(--brand-fg)" }}
                      >
                        {toFa(count)}
                      </span>
                    )}
                  </Link>
                </div>
              </div>
            )}
          </div>

          {/* منوی دسته‌بندی دسکتاپ */}
          {cfg.layoutMode !== "single" && cfg.showHeaderNav && (
            <nav
              aria-label="منوی اصلی دسکتاپ"
              className="t-header-nav hidden lg:flex items-center justify-between gap-2 h-11 text-xs border-t"
              style={{ borderColor: hasHeaderImg ? "rgba(255,255,255,0.2)" : "var(--border-color)" }}
            >
              <div className="flex items-center gap-1 flex-nowrap overflow-x-auto no-scrollbar min-w-0">
                <Link
                  href="/products"
                  className="flex items-center gap-1.5 px-3 py-1.5 min-h-[32px] t-btn font-bold whitespace-nowrap shrink-0 hover:opacity-80 transition"
                >
                  <MenuIcon className="w-3.5 h-3.5" />
                  همه محصولات
                </Link>
                {categories.map((c) => (
                  <div key={c.id} className="group relative shrink-0">
                    <Link
                      href={`/products?category=${c.slug}`}
                      className="px-3 py-1.5 min-h-[32px] t-btn font-semibold whitespace-nowrap opacity-90 hover:opacity-100 transition inline-flex items-center"
                    >
                      {c.name}
                    </Link>
                    {c.children.length > 0 && (
                      <div className="absolute right-0 top-full pt-1.5 hidden group-hover:block z-50">
                        <div
                          className="border shadow-lg py-2 min-w-52"
                          style={{
                            backgroundColor: "var(--surface)",
                            borderColor: "var(--border-color)",
                            borderRadius: "var(--radius-card)",
                          }}
                        >
                          {c.children.map((sub) => (
                            <Link
                              key={sub.id}
                              href={`/products?category=${sub.slug}`}
                              className="block px-4 py-2 text-xs font-semibold t-muted hover:text-[var(--ink)] hover:bg-[var(--surface-alt)] transition"
                            >
                              {sub.name}
                            </Link>
                          ))}
                        </div>
                      </div>
                    )}
                  </div>
                ))}
              </div>

              <div className="flex items-center gap-2 text-xs font-semibold opacity-95 shrink-0 whitespace-nowrap">
                <Link href="/stores" className="inline-flex items-center px-2 py-1.5 min-h-[32px] hover:opacity-80 font-bold transition">
                  فروشگاه‌ها
                </Link>
                <Link href={user?.vendor ? "/seller" : "/seller/register"} className="inline-flex items-center px-2 py-1.5 min-h-[32px] hover:opacity-80 transition">
                  {user?.vendor ? "پنل فروشنده" : "فروشنده شوید"}
                </Link>
                <Link href="/track-order" className="inline-flex items-center gap-1.5 px-2 py-1.5 min-h-[32px] hover:opacity-80 transition">
                  <TruckIcon className="w-3.5 h-3.5" />
                  پیگیری سفارش
                </Link>
                <Link href="/contact" className="inline-flex items-center px-2 py-1.5 min-h-[32px] hover:opacity-80 transition">
                  تماس با ما
                </Link>
              </div>
            </nav>
          )}
        </div>
      </div>
    </header>
  );
}
