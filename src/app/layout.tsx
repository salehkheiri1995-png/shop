import type { Metadata, Viewport } from "next";
import type { CSSProperties } from "react";
import localFont from "next/font/local";
import "./globals.css";
import Header from "@/components/header";
import Footer from "@/components/footer";
import LayoutChrome from "@/components/layout-chrome";
import MobileBottomNav from "@/components/mobile-bottom-nav";
import OptionalFontLoader from "@/components/optional-font-loader";
import { ToastProvider } from "@/components/toast-provider";

const vazirmatnFa = localFont({
  src: [
    { path: "./fonts/vazirmatn-arabic-400-normal.woff2", weight: "400", style: "normal" },
    { path: "./fonts/vazirmatn-arabic-500-normal.woff2", weight: "500", style: "normal" },
    { path: "./fonts/vazirmatn-arabic-700-normal.woff2", weight: "700", style: "normal" },
    { path: "./fonts/vazirmatn-arabic-800-normal.woff2", weight: "800", style: "normal" },
    { path: "./fonts/vazirmatn-arabic-900-normal.woff2", weight: "900", style: "normal" },
  ],
  variable: "--font-vazirmatn-fa",
  display: "swap",
  preload: true,
  adjustFontFallback: "Arial",
});

const vazirmatnLatin = localFont({
  src: [
    { path: "./fonts/vazirmatn-latin-400-normal.woff2", weight: "400", style: "normal" },
    { path: "./fonts/vazirmatn-latin-700-normal.woff2", weight: "700", style: "normal" },
  ],
  variable: "--font-vazirmatn-latin",
  display: "swap",
  preload: false,
  adjustFontFallback: false,
});
import { getSettings, setting, getSafeBaseUrl } from "@/lib/settings";
import { getCurrentUser } from "@/lib/auth";
import { getCartSession } from "@/lib/cart";
import { db } from "@/lib/db";
import {
  resolveThemeConfig,
  themeCssVariables,
  themeDataAttributes,
  fontFormatFromUrl,
  APPEARANCE_TEXT_KEYS,
  APPEARANCE_BOOL_KEYS,
} from "@/lib/theme";

export async function generateViewport(): Promise<Viewport> {
  const s = await getSettings();
  const cfg = resolveThemeConfig(s);
  return {
    width: "device-width",
    initialScale: 1,
    maximumScale: 5,
    themeColor: cfg.preset.vars.brand,
  };
}

export async function generateMetadata(): Promise<Metadata> {
  const s = await getSettings();
  const baseUrl = getSafeBaseUrl(s);
  const storeName = setting(s, "store_name", "فروشگاه");
  const storeTagline = setting(s, "store_tagline", "");
  const seoTitle = setting(s, "seo_title", "");
  const description =
    setting(s, "store_description", "") ||
    `خرید آنلاین از ${storeName} با ارسال سریع و ضمانت اصالت کالا`;
  const keywordsRaw = setting(s, "seo_keywords", "");
  const keywords = keywordsRaw
    ? keywordsRaw.split(/[،,]/).map((k) => k.trim()).filter(Boolean)
    : [storeName, "فروشگاه اینترنتی", "خرید آنلاین"];
  const ogImage = setting(s, "og_image", "") || "/uploads/banners/hero-editorial.webp";
  const storeLogo = setting(s, "store_logo", "");

  const defaultTitle = seoTitle || (storeTagline ? `${storeName} | ${storeTagline}` : storeName);

  return {
    title: {
      default: defaultTitle,
      template: `%s | ${storeName}`,
    },
    applicationName: storeName,
    description,
    keywords,
    metadataBase: new URL(baseUrl),
    ...(storeLogo ? { icons: { icon: storeLogo, apple: storeLogo } } : {}),
    openGraph: {
      type: "website",
      locale: "fa_IR",
      siteName: storeName,
      title: defaultTitle,
      description,
      images: [{ url: ogImage, alt: storeName }],
    },
    twitter: {
      card: "summary_large_image",
      title: defaultTitle,
      description,
      images: [ogImage],
    },
  };
}

export default async function RootLayout({ children }: { children: React.ReactNode }) {
  const [s, currentUser, cartSession] = await Promise.all([getSettings(), getCurrentUser(), getCartSession()]);
  const cfg = resolveThemeConfig(s);
  const cssVars = themeCssVariables(cfg);
  const dataAttrs = themeDataAttributes(cfg);
  const isAdmin = currentUser?.role === "ADMIN";

  const orFilters: { userId?: string; sessionId?: string }[] = [];
  if (currentUser?.id) orFilters.push({ userId: currentUser.id });
  if (cartSession) orFilters.push({ sessionId: cartSession });

  const [cartAgg, wishlistCount, unreadNotifications] = await Promise.all([
    orFilters.length > 0
      ? db.cartItem.aggregate({ _sum: { quantity: true }, where: { OR: orFilters } })
      : Promise.resolve(null),
    currentUser ? db.wishlistItem.count({ where: { userId: currentUser.id } }) : Promise.resolve(0),
    currentUser ? db.notification.count({ where: { userId: currentUser.id, read: false } }) : Promise.resolve(0),
  ]);
  const cartCount = cartAgg?._sum.quantity ?? 0;

  const appearanceSettings: Record<string, string> = {};
  let customizerNode: React.ReactNode = undefined;
  if (isAdmin) {
    for (const k of [...APPEARANCE_TEXT_KEYS, ...APPEARANCE_BOOL_KEYS]) {
      if (s[k] !== undefined) appearanceSettings[k] = s[k];
    }
    const LiveThemeCustomizer = (await import("@/components/live-theme-customizer")).default;
    customizerNode = <LiveThemeCustomizer initialSettings={appearanceSettings} />;
  }
  const customFontCss = cfg.customFontUrl
    ? `@font-face { font-family: "CustomStoreFont"; src: url("${cfg.customFontUrl}") format("${fontFormatFromUrl(cfg.customFontUrl)}"); font-weight: 100 900; font-style: normal; font-display: swap; }`
    : "";

  return (
    <html
      lang="fa"
      dir="rtl"
      className={`${vazirmatnFa.variable} ${vazirmatnLatin.variable}`}
      {...dataAttrs}
      style={cssVars as CSSProperties}
    >
      <body className="min-h-screen flex flex-col">
        <OptionalFontLoader bodyFont={cfg.bodyFont} headingFont={cfg.headingFont} loadAll={isAdmin} />
        {customFontCss && <style id="custom-store-font-css" dangerouslySetInnerHTML={{ __html: customFontCss }} />}
        <ToastProvider>
          <LayoutChrome
            header={<Header />}
            footer={<Footer />}
            mobileNav={
              <MobileBottomNav
                cartCount={cartCount}
                wishlistCount={wishlistCount}
                unreadNotifications={unreadNotifications}
                isLoggedIn={Boolean(currentUser)}
              />
            }
            customizer={customizerNode}
          >
            {children}
          </LayoutChrome>
        </ToastProvider>
      </body>
    </html>
  );
}
