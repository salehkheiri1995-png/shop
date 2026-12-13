import Link from "next/link";
import Image from "next/image";
import type { Metadata } from "next";
import { db } from "@/lib/db";
import { getSettings, setting, getSafeBaseUrl } from "@/lib/settings";
import { resolveThemeConfig, gridClasses } from "@/lib/theme";
import { PUBLIC_VENDOR_PRODUCT_FILTER, effectiveVendorPriorityScore, isVendorPriorityActive } from "@/lib/vendor";
import { sanitizeHref } from "@/lib/security";
import { getCachedActiveBanners } from "@/lib/public-cache";
import { getSession } from "@/lib/auth";
import { toFa, toToman, formatDate } from "@/lib/format";
import { effectivePrice } from "@/lib/price";
import ProductCard from "@/components/product-card";
import JsonLd from "@/components/json-ld";
import { TruckIcon, ShieldIcon, PhoneIcon, CreditCardIcon, StarIcon, CheckIcon } from "@/components/icons";

export const dynamic = "force-dynamic";

export async function generateMetadata(): Promise<Metadata> {
  const s = await getSettings();
  const storeName = setting(s, "store_name", "فروشگاه");
  const storeTagline = setting(s, "store_tagline", "");
  const seoTitle = setting(s, "seo_title", "");
  const description =
    setting(s, "store_description", "") ||
    `خرید آنلاین از ${storeName} با ضمانت اصالت کالا و ارسال سریع به سراسر کشور`;
  const keywordsRaw = setting(s, "seo_keywords", "");
  const ogImage = setting(s, "og_image", "") || "/uploads/banners/hero-editorial.webp";
  const baseUrl = getSafeBaseUrl(s);

  const pageTitle =
    seoTitle || (storeTagline ? `${storeName} | ${storeTagline}` : `${storeName} | فروشگاه آنلاین`);

  return {
    title: { absolute: pageTitle },
    description,
    keywords: keywordsRaw
      ? keywordsRaw.split(/[،,]/).map((k) => k.trim()).filter(Boolean)
      : [storeName, "خرید آنلاین", "فروشگاه اینترنتی"],
    alternates: { canonical: baseUrl },
    openGraph: {
      title: pageTitle,
      description,
      url: baseUrl,
      siteName: storeName,
      type: "website",
      locale: "fa_IR",
      images: [{ url: ogImage, alt: storeName }],
    },
    twitter: {
      card: "summary_large_image",
      title: pageTitle,
      description,
      images: [ogImage],
    },
  };
}

function parseSpecs(raw: unknown): { label: string; value: string }[] {
  if (Array.isArray(raw)) {
    return raw.filter(
      (item): item is { label: string; value: string } =>
        Boolean(item && typeof item === "object" && "label" in item && "value" in item)
    );
  }
  if (raw && typeof raw === "object") {
    return Object.entries(raw as Record<string, unknown>)
      .filter(([, v]) => v !== null && v !== undefined && String(v).trim() !== "")
      .map(([label, value]) => ({ label, value: String(value) }));
  }
  return [];
}

export default async function HomePage() {
  const [settings, session] = await Promise.all([getSettings(), getSession()]);
  const storeName = setting(settings, "store_name", "فروشگاه");
  const storeTagline = setting(settings, "store_tagline", "");
  const storeDesc = setting(settings, "store_description", "");
  const storeLogo = setting(settings, "store_logo", "");
  const baseUrl = getSafeBaseUrl(settings);
  const cfg = resolveThemeConfig(settings);

  const perkIcons = [TruckIcon, ShieldIcon, CreditCardIcon, PhoneIcon];
  const perks = cfg.perks.map((p, i) => ({
    icon: perkIcons[i] ?? TruckIcon,
    title: p.title,
    desc: p.desc,
  }));

  // =========================================================================
  // چیدمان اختصاصی فروشگاه تک‌محصولی (Single-Product Landing Page)
  // =========================================================================
  if (cfg.layoutMode === "single") {
    const flagship =
      (cfg.featuredProductId
        ? await db.product.findFirst({
            where: { id: cfg.featuredProductId, active: true, ...PUBLIC_VENDOR_PRODUCT_FILTER },
            include: {
              images: { orderBy: { sortOrder: "asc" } },
              category: { select: { name: true, slug: true } },
              reviews: {
                where: { status: "APPROVED" },
                include: { user: { select: { name: true } } },
                orderBy: { createdAt: "desc" },
                take: 6,
              },
            },
          })
        : null) ??
      (await db.product.findFirst({
        where: { active: true, ...PUBLIC_VENDOR_PRODUCT_FILTER },
        include: {
          images: { orderBy: { sortOrder: "asc" } },
          category: { select: { name: true, slug: true } },
          reviews: {
            where: { status: "APPROVED" },
            include: { user: { select: { name: true } } },
            orderBy: { createdAt: "desc" },
            take: 6,
          },
        },
        orderBy: [{ featured: "desc" }, { createdAt: "desc" }],
      }));

    const [companionProducts, wishedRows] = await Promise.all([
      flagship
        ? db.product.findMany({
            where: { active: true, id: { not: flagship.id }, ...PUBLIC_VENDOR_PRODUCT_FILTER },
            include: {
              images: { select: { url: true }, orderBy: { sortOrder: "asc" } },
              reviews: { where: { status: "APPROVED" }, select: { rating: true } },
            },
            orderBy: { createdAt: "desc" },
            take: 4,
          })
        : Promise.resolve([]),
      session
        ? db.wishlistItem.findMany({ where: { userId: session.id }, select: { productId: true } })
        : Promise.resolve([]),
    ]);

    const wishedSet = new Set(wishedRows.map((w) => w.productId));

    if (flagship) {
      const [
        { default: ProductGallery },
        { default: AddToCartButton },
        { default: WishlistButton },
      ] = await Promise.all([
        import("@/components/product-gallery"),
        import("@/components/add-to-cart-button"),
        import("@/components/wishlist-button"),
      ]);
      const price = effectivePrice(flagship.price, flagship.salePrice);
      const hasSale = Boolean(flagship.salePrice && flagship.salePrice > 0 && flagship.salePrice < flagship.price);
      const discountPct = hasSale ? Math.round(((flagship.price - price) / flagship.price) * 100) : 0;
      const specs = parseSpecs(flagship.specs);
      const avgRating =
        flagship.reviews.length > 0
          ? flagship.reviews.reduce((sum, r) => sum + r.rating, 0) / flagship.reviews.length
          : 0;

      return (
        <div>
          <JsonLd
            data={{
              "@context": "https://schema.org",
              "@graph": [
                {
                  "@type": "Organization",
                  name: storeName,
                  url: baseUrl,
                  logo: storeLogo ? (storeLogo.startsWith("http") ? storeLogo : `${baseUrl}${storeLogo}`) : undefined,
                  email: setting(settings, "email") || undefined,
                  telephone: setting(settings, "phone") || undefined,
                },
                {
                  "@type": "Product",
                  name: flagship.name,
                  description: flagship.description ?? storeDesc,
                  image: flagship.images.map((i) => (i.url.startsWith("http") ? i.url : `${baseUrl}${i.url}`)),
                  url: `${baseUrl}/products/${encodeURIComponent(flagship.slug)}`,
                  offers: {
                    "@type": "Offer",
                    priceCurrency: "IRR",
                    price: price * 10,
                    availability: flagship.stock > 0 ? "https://schema.org/InStock" : "https://schema.org/OutOfStock",
                  },
                },
              ],
            }}
          />

          {/* بخش معرفی اصلی محصول شاخص */}
          <section className="max-w-7xl mx-auto px-4 pt-8 pb-12">
            <div className="t-card p-5 sm:p-8 lg:p-10 grid lg:grid-cols-12 gap-8 lg:gap-12 items-start">
              <div className="lg:col-span-6">
                <ProductGallery images={flagship.images} name={flagship.name} />
              </div>

              <div className="lg:col-span-6 flex flex-col justify-center space-y-6">
                <div className="space-y-2.5">
                  <div className="flex flex-wrap items-center gap-2 text-xs font-bold">
                    <span className="t-accent-soft px-3 py-1 t-badge">{storeName}</span>
                    {flagship.category && (
                      <Link href={`/products?category=${flagship.category.slug}`} className="t-muted hover:text-[var(--ink)]">
                        {flagship.category.name}
                      </Link>
                    )}
                    {flagship.brand && <span className="t-muted">• {flagship.brand}</span>}
                  </div>

                  <h1 className="text-2xl sm:text-3xl lg:text-4xl font-black t-ink leading-tight">
                    {flagship.name}
                  </h1>

                  {avgRating > 0 && (
                    <div className="flex items-center gap-2 pt-1">
                      <div className="flex text-amber-400" dir="ltr">
                        {[1, 2, 3, 4, 5].map((n) => (
                          <StarIcon key={n} className={`w-4 h-4 ${n <= Math.round(avgRating) ? "fill-current" : "opacity-25"}`} />
                        ))}
                      </div>
                      <span className="text-xs font-bold t-ink">{toFa(avgRating.toFixed(1))}</span>
                      <span className="text-xs t-muted">از {toFa(flagship.reviews.length)} دیدگاه خریداران</span>
                    </div>
                  )}
                </div>

                {flagship.description && (
                  <p className="text-sm sm:text-[15px] t-muted leading-8">{flagship.description}</p>
                )}

                {/* باکس قیمت و خرید مستقیم */}
                <div
                  className="p-5 t-surface-alt border space-y-4"
                  style={{ borderColor: "var(--border-color)", borderRadius: "var(--radius-card)" }}
                >
                  <div className="flex flex-wrap items-end justify-between gap-3">
                    <div>
                      {hasSale && (
                        <div className="flex items-center gap-2 mb-1">
                          <span className="text-sm t-muted line-through">{toToman(flagship.price)}</span>
                          <span className="bg-rose-600 text-white text-[11px] font-bold px-2 py-0.5 t-badge">
                            {toFa(discountPct)}٪ تخفیف ویژه
                          </span>
                        </div>
                      )}
                      <div className="text-2xl sm:text-3xl font-black t-ink">{toToman(price)}</div>
                    </div>

                    <div className="text-xs font-bold">
                      {flagship.stock > 0 ? (
                        <span className="inline-flex items-center gap-1.5 text-emerald-600">
                          <CheckIcon className="w-4 h-4" />
                          موجود و آماده ارسال ({toFa(flagship.stock)} عدد)
                        </span>
                      ) : (
                        <span className="text-rose-600">فعلاً ناموجود</span>
                      )}
                    </div>
                  </div>

                  <div className="flex items-center gap-2.5">
                    <AddToCartButton productId={flagship.id} stock={flagship.stock} showQuantity />
                    <WishlistButton productId={flagship.id} initialWished={wishedSet.has(flagship.id)} size="md" />
                  </div>

                  <div className="flex flex-wrap items-center justify-between gap-2 pt-2 border-t text-xs t-muted" style={{ borderColor: "var(--border-color)" }}>
                    <span>تضمین اصالت و سلامت فیزیکی کالا</span>
                    <Link href={`/products/${flagship.slug}`} className="font-bold t-brand-text hover:underline">
                      صفحه کامل مشخصات و پرسش و پاسخ ←
                    </Link>
                  </div>
                </div>

                {/* نکات کلیدی سریع از مشخصات */}
                {specs.length > 0 && (
                  <div className="grid grid-cols-2 sm:grid-cols-3 gap-2.5">
                    {specs.slice(0, 6).map((sp, i) => (
                      <div
                        key={i}
                        className="p-3 border t-surface"
                        style={{ borderColor: "var(--border-color)", borderRadius: "var(--radius-btn)" }}
                      >
                        <div className="text-[11px] t-muted">{sp.label}</div>
                        <div className="text-xs font-bold t-ink mt-1 truncate">{sp.value}</div>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            </div>
          </section>

          {/* نوار مزایا */}
          {cfg.showPerks && (
            <section className="max-w-7xl mx-auto px-4 pb-12">
              <div
                className="border-y py-6 grid grid-cols-2 lg:grid-cols-4 gap-6"
                style={{ borderColor: "var(--border-color)" }}
              >
                {perks.map((p) => (
                  <div key={p.title} className="flex items-center gap-3">
                    <span className="w-10 h-10 t-accent-soft t-btn flex items-center justify-center shrink-0">
                      <p.icon className="w-5 h-5" />
                    </span>
                    <div>
                      <div className="font-bold text-sm t-ink">{p.title}</div>
                      <div className="text-xs t-muted mt-0.5">{p.desc}</div>
                    </div>
                  </div>
                ))}
              </div>
            </section>
          )}

          {/* دیدگاه خریداران */}
          {flagship.reviews.length > 0 && (
            <section className="max-w-7xl mx-auto px-4 pb-12">
              <div className="flex items-center justify-between mb-5">
                <h2 className="text-xl font-black t-ink">تجربه خریداران {flagship.name}</h2>
                <Link href={`/products/${flagship.slug}#reviews`} className="text-xs font-bold t-brand-text hover:underline">
                  ثبت دیدگاه جدید ←
                </Link>
              </div>
              <div className="grid sm:grid-cols-2 lg:grid-cols-3 gap-4">
                {flagship.reviews.map((rev) => (
                  <div key={rev.id} className="t-card p-5 space-y-2.5">
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-sm font-bold t-ink">{rev.user.name}</span>
                      <div className="flex text-amber-400" dir="ltr">
                        {[1, 2, 3, 4, 5].map((n) => (
                          <StarIcon key={n} className={`w-3.5 h-3.5 ${n <= rev.rating ? "fill-current" : "opacity-20"}`} />
                        ))}
                      </div>
                    </div>
                    {rev.comment && <p className="text-xs t-muted leading-6">{rev.comment}</p>}
                    <div className="text-[11px] t-muted opacity-75">{formatDate(rev.createdAt)}</div>
                  </div>
                ))}
              </div>
            </section>
          )}

          {/* محصولات مکمل */}
          {companionProducts.length > 0 && cfg.showLatest && (
            <section className="max-w-7xl mx-auto px-4 pb-12">
              <div className="flex items-center justify-between mb-5">
                <h2 className="text-xl font-black t-ink">محصولات مکمل و پیشنهادی</h2>
                <Link href="/products" className="text-xs font-bold t-brand-text hover:underline">
                  مشاهده همه ←
                </Link>
              </div>
              <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-4 gap-4 sm:gap-5">
                {companionProducts.map((p) => (
                  <ProductCard
                    key={p.id}
                    product={{
                      ...p,
                      _avg: {
                        rating: p.reviews.length > 0 ? p.reviews.reduce((s, r) => s + r.rating, 0) / p.reviews.length : null,
                      },
                      _count: { reviews: p.reviews.length },
                    }}
                    aspect={cfg.cardAspect}
                    initialWished={wishedSet.has(p.id)}
                  />
                ))}
              </div>
            </section>
          )}
        </div>
      );
    }
  }

  // =========================================================================
  // واکشی داده‌های مشترک برای حالت‌های Multi / Fashion / Jewelry
  // =========================================================================
  const [featuredRaw, latestRaw, categories, banners, wishedRows, topVendors] = await Promise.all([
    db.product.findMany({
      where: { active: true, featured: true, ...PUBLIC_VENDOR_PRODUCT_FILTER },
      include: {
        images: { select: { url: true }, orderBy: { sortOrder: "asc" } },
        reviews: { where: { status: "APPROVED" }, select: { rating: true } },
        vendor: { select: { name: true, slug: true, isVerified: true } },
      },
      orderBy: { createdAt: "desc" },
      take: 8,
    }),
    db.product.findMany({
      where: { active: true, ...PUBLIC_VENDOR_PRODUCT_FILTER },
      include: {
        images: { select: { url: true }, orderBy: { sortOrder: "asc" } },
        reviews: { where: { status: "APPROVED" }, select: { rating: true } },
        vendor: { select: { name: true, slug: true, isVerified: true } },
      },
      orderBy: { createdAt: "desc" },
      take: 8,
    }),
    db.category.findMany({
      where: { parentId: null, vendorId: null },
      include: {
        children: {
          where: { vendorId: null },
          include: { products: { where: { active: true, ...PUBLIC_VENDOR_PRODUCT_FILTER }, select: { id: true } } },
        },
        products: { where: { active: true, ...PUBLIC_VENDOR_PRODUCT_FILTER }, select: { id: true } },
      },
      orderBy: [{ sortOrder: "asc" }, { name: "asc" }],
    }),
    getCachedActiveBanners(),
    session
      ? db.wishlistItem.findMany({ where: { userId: session.id }, select: { productId: true } })
      : Promise.resolve([]),
    db.vendor.findMany({
      where: { status: "APPROVED" },
      select: {
        id: true,
        name: true,
        slug: true,
        tagline: true,
        logo: true,
        accentColor: true,
        city: true,
        isVerified: true,
        isFeatured: true,
        priorityRank: true,
        featuredUntil: true,
        promotionLabel: true,
        _count: { select: { products: { where: { active: true } } } },
      },
      orderBy: [{ isFeatured: "desc" }, { priorityRank: "desc" }, { isVerified: "desc" }, { createdAt: "desc" }],
      take: 12,
    }),
  ]);

  const sortedTopVendors = [...topVendors]
    .sort((a, b) => effectiveVendorPriorityScore(b) - effectiveVendorPriorityScore(a))
    .slice(0, 6);

  const enrich = (rows: typeof featuredRaw) =>
    rows.map((p) => ({
      ...p,
      _avg: {
        rating: p.reviews.length > 0 ? p.reviews.reduce((s, r) => s + r.rating, 0) / p.reviews.length : null,
      },
      _count: { reviews: p.reviews.length },
    }));

  const featured = enrich(featuredRaw);
  const latest = enrich(latestRaw);
  const wishedSet = new Set(wishedRows.map((w) => w.productId));
  const heroBanner = banners.find((b) => b.position === "HERO");
  const bottomBanner = banners.find((b) => b.position === "BOTTOM");

  const heroImage = cfg.heroImageUrl || heroBanner?.imageUrl || "/uploads/banners/hero-editorial.webp";
  const bottomImage = cfg.bottomBannerImage || bottomBanner?.imageUrl || "/uploads/banners/promo-editorial.webp";
  const heroEyebrow = cfg.heroEyebrow || storeTagline || `فروشگاه رسمی ${storeName}`;
  const heroTitle =
    cfg.heroTitle ||
    heroBanner?.title ||
    (storeTagline ? `${storeName} — ${storeTagline}` : `کلکسیون برگزیده ${storeName}`);
  const heroSubtitle =
    cfg.heroSubtitle ||
    heroBanner?.subtitle ||
    storeDesc ||
    "انتخابی دقیق از محصولات اصیل با کیفیت تضمین‌شده، قیمت شفاف و ارسال سریع به سراسر کشور.";
  const heroCtaHref = sanitizeHref(cfg.heroButtonLink || heroBanner?.linkUrl, "/products");
  const heroCtaText = cfg.heroButtonText || heroBanner?.buttonText || "مشاهده کالکشن";
  const heroSecondaryText = cfg.heroSecondaryText || "تخفیف‌های فعال";
  const bottomTitle = cfg.bottomBannerTitle || bottomBanner?.title || "تجربه خرید مطمئن و مستقیم";
  const bottomSubtitle =
    cfg.bottomBannerSubtitle ||
    bottomBanner?.subtitle ||
    "تمامی سفارش‌ها با بسته‌بندی ایمن، گارانتی اصالت کالا و پیگیری لحظه‌ای ارسال می‌شوند. تیم پشتیبانی ما در کنار شماست.";
  const bottomBtnText = cfg.bottomBannerButton || bottomBanner?.buttonText || "شروع خرید";

  const isFashion = cfg.layoutMode === "fashion";
  const isJewelry = cfg.layoutMode === "jewelry";
  const isCatalog = cfg.layoutMode === "catalog";
  const isBrand = cfg.layoutMode === "brand";
  const productGridCls = gridClasses(cfg);
  const imgInset = cfg.imageRadiusPx !== "0px";

  return (
    <div className="flex flex-col">
      <JsonLd
        data={{
          "@context": "https://schema.org",
          "@graph": [
            {
              "@type": "WebSite",
              name: storeName,
              url: baseUrl,
              potentialAction: {
                "@type": "SearchAction",
                target: `${baseUrl}/products?q={search_term_string}`,
                "query-input": "required name=search_term_string",
              },
            },
            {
              "@type": "Organization",
              name: storeName,
              url: baseUrl,
              logo: storeLogo ? (storeLogo.startsWith("http") ? storeLogo : `${baseUrl}${storeLogo}`) : undefined,
              description: storeDesc || undefined,
              email: setting(settings, "email") || undefined,
              telephone: setting(settings, "phone") || undefined,
            },
            {
              "@type": "ItemList",
              name: `منتخب ${storeName}`,
              itemListElement: featured.map((p, idx) => ({
                "@type": "ListItem",
                position: idx + 1,
                url: `${baseUrl}/products/${encodeURIComponent(p.slug)}`,
                name: p.name,
              })),
            },
          ],
        }}
      />

      {/* ====================================================================
          HERO — ۶ چیدمان اختصاصی با کنترل کامل اندازه تصویر، جایگاه و دکمه‌ها
         ==================================================================== */}
      <div style={{ order: "var(--order-hero)" }}>
      {isCatalog ? (
        /* چیدمان کاتالوگ سریع و پرمحصول */
        <section className="t-container pt-5 pb-4 space-y-4">
          <div className="t-card p-5 sm:p-6 flex flex-wrap items-center justify-between gap-4">
            <div className="space-y-1 t-hero-content">
              <div className="text-[11px] font-bold t-brand-text">{storeName}</div>
              <h1 className="t-hero-title t-ink">{heroTitle}</h1>
              <p className="text-xs sm:text-sm t-muted max-w-2xl">{heroSubtitle}</p>
            </div>
            <div className="t-hero-actions shrink-0">
              <Link href="/products?onSale=1" className="t-cta-btn t-cta-primary">
                {heroCtaText || "پیشنهادهای تخفیف‌دار"}
              </Link>
              {cfg.showHeroSecondary && (
                <Link href="/products?sort=popular" className="t-cta-btn border t-border t-ink hover:opacity-75">
                  {heroSecondaryText || "پرفروش‌ترین‌ها"}
                </Link>
              )}
            </div>
          </div>
          {categories.length > 0 && (
            <div className="flex items-center gap-2 overflow-x-auto pb-1">
              <Link href="/products" className="t-brand-bg t-btn px-4 py-2 text-xs font-bold shrink-0">
                همه کالاها
              </Link>
              {categories.map((c) => (
                <Link
                  key={c.id}
                  href={`/products?category=${c.slug}`}
                  className="t-surface border t-border t-ink t-btn px-4 py-2 text-xs font-bold hover:border-[var(--brand)] transition shrink-0"
                >
                  {c.name}
                </Link>
              ))}
            </div>
          )}
        </section>
      ) : isBrand ? (
        /* چیدمان استوری‌محور و برند اختصاصی */
        <section className="t-container pt-6 pb-6 space-y-6">
          <div
            className="t-hero-media relative overflow-hidden border t-border flex items-end"
            style={{ borderRadius: "max(var(--radius-img), var(--radius-card))" }}
          >
            <Image
              src={heroImage}
              alt={heroTitle}
              fill
              priority
              fetchPriority="high"
              sizes="100vw"
              className="t-hero-img"
            />
            <div className="absolute inset-0 bg-gradient-to-t from-black/80 via-black/35 to-black/10" />
            <div className="relative p-7 sm:p-12 w-full max-w-2xl text-white space-y-4 t-hero-content">
              <div className="text-xs font-bold tracking-[0.18em] opacity-85">
                {heroEyebrow}
              </div>
              <h1 className="t-hero-title">{heroTitle}</h1>
              <p className="text-sm sm:text-base text-white/85 leading-8">{heroSubtitle}</p>
              <div className="t-hero-actions pt-2">
                <Link href={heroCtaHref} className="t-cta-btn t-cta-primary">
                  {heroCtaText}
                </Link>
                {cfg.showHeroSecondary && (
                  <Link
                    href="/about"
                    className="t-cta-btn bg-white/15 hover:bg-white/25 backdrop-blur-sm text-white border border-white/30"
                  >
                    {heroSecondaryText || `داستان ${storeName}`}
                  </Link>
                )}
              </div>
            </div>
          </div>

          <div className="t-card p-6 sm:p-8 grid md:grid-cols-12 gap-6 items-center">
            <div className="md:col-span-4">
              <div className="text-[11px] font-bold t-brand-text">اصالت و هویت برند</div>
              <h2 className="t-section-title t-ink mt-1">چرا {storeName}؟</h2>
            </div>
            <p className="md:col-span-8 text-sm sm:text-base t-muted leading-8">{cfg.brandStory}</p>
          </div>
        </section>
      ) : isJewelry ? (
        /* چیدمان گالری بدلیجات، طلا و اکسسوری لوکس */
        <section className="t-container pt-8 pb-6">
          <div
            className="t-card overflow-hidden p-6 sm:p-10 lg:p-14"
            style={{ backgroundColor: "var(--surface)" }}
          >
            <div className="max-w-2xl mx-auto text-center space-y-4 pb-8">
              <div className="text-[11px] font-bold tracking-[0.2em] t-brand-text uppercase">
                {heroEyebrow}
              </div>
              <h1 className="t-hero-title t-ink">
                {heroTitle}
              </h1>
              <p className="text-sm sm:text-base t-muted leading-8 max-w-xl mx-auto">
                {heroSubtitle}
              </p>
              <div className="t-hero-actions pt-2" style={{ justifyContent: cfg.heroBtnAlign === "start" ? "center" : undefined }}>
                <Link href={heroCtaHref} className="t-cta-btn t-cta-primary">
                  {heroCtaText}
                </Link>
                {cfg.showHeroSecondary && (
                  <Link
                    href="/products?onSale=1"
                    className="t-cta-btn border t-border t-ink hover:opacity-75"
                  >
                    {heroSecondaryText}
                  </Link>
                )}
              </div>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-12 gap-4 pt-2">
              <div
                className="md:col-span-8 t-hero-media relative overflow-hidden border t-border"
                style={{ borderRadius: "max(var(--radius-img), var(--radius-card))" }}
              >
                <Image
                  src={heroImage}
                  alt={heroTitle}
                  fill
                  priority
                  fetchPriority="high"
                  sizes="(max-width: 768px) 100vw, 66vw"
                  className="t-hero-img"
                />
              </div>
              <div
                className="md:col-span-4 relative min-h-[240px] md:min-h-0 overflow-hidden border t-border"
                style={{ borderRadius: "max(var(--radius-img), var(--radius-card))" }}
              >
                <Image
                  src={featured[0]?.images[0]?.url || bottomImage}
                  alt={featured[0]?.name || storeName}
                  fill
                  sizes="(max-width: 768px) 100vw, 33vw"
                  className="object-cover"
                />
                {featured[0] && (
                  <Link
                    href={`/products/${featured[0].slug}`}
                    className="absolute inset-x-3 bottom-3 p-3 backdrop-blur-md border text-right transition hover:opacity-95"
                    style={{
                      backgroundColor: "color-mix(in srgb, var(--surface) 90%, transparent)",
                      borderColor: "var(--border-color)",
                      borderRadius: "var(--radius-btn)",
                    }}
                  >
                    <div className="text-[10px] font-bold t-brand-text">انتخاب ویژه گالری</div>
                    <div className="text-xs font-bold t-ink truncate mt-0.5">{featured[0].name}</div>
                  </Link>
                )}
              </div>
            </div>
          </div>
        </section>
      ) : isFashion ? (
        /* چیدمان بوتیک پوشاک، کیف و کفش (Lookbook) */
        <section className="t-container pt-6 pb-6">
          <div className="t-hero-grid gap-5">
            <div
              className="t-hero-media relative overflow-hidden border t-border"
              style={{ borderRadius: "max(var(--radius-img), var(--radius-card))" }}
            >
              <Image
                src={heroImage}
                alt={heroTitle}
                fill
                priority
                fetchPriority="high"
                sizes="(max-width: 768px) 100vw, 58vw"
                className="t-hero-img"
              />
              <div className="absolute inset-0 bg-gradient-to-t from-black/65 via-black/15 to-transparent" />
              <div className="absolute bottom-6 right-6 left-6 text-white t-hero-content">
                <div className="text-xs font-bold tracking-widest opacity-85 mb-2">
                  {heroEyebrow}
                </div>
                <h1 className="t-hero-title max-w-lg">{heroTitle}</h1>
              </div>
            </div>

            <div className="t-card p-6 sm:p-8 flex flex-col justify-between gap-6 t-hero-content">
              <div className="space-y-4">
                <span className="inline-block text-[11px] font-bold px-3 py-1 t-accent-soft t-badge">
                  بوتیک آنلاین {storeName}
                </span>
                <p className="text-sm sm:text-base t-muted leading-8">{heroSubtitle}</p>
              </div>

              {featured.length >= 2 && (
                <div className="grid grid-cols-2 gap-3">
                  {featured.slice(0, 2).map((item) => (
                    <Link
                      key={item.id}
                      href={`/products/${item.slug}`}
                      className="group block overflow-hidden border t-border"
                      style={{ borderRadius: "var(--radius-btn)" }}
                    >
                      <div className="relative aspect-[4/5] t-surface-alt overflow-hidden">
                        {item.images[0]?.url && (
                          <Image
                            src={item.images[0].url}
                            alt={item.name}
                            fill
                            sizes="220px"
                            className="object-cover group-hover:scale-105 transition-transform duration-500"
                          />
                        )}
                      </div>
                      <div className="p-2.5 t-surface">
                        <div className="text-xs font-bold t-ink truncate">{item.name}</div>
                        <div className="text-[11px] font-bold t-brand-text mt-0.5">
                          {toToman(effectivePrice(item.price, item.salePrice))}
                        </div>
                      </div>
                    </Link>
                  ))}
                </div>
              )}

              <div className="t-hero-actions">
                <Link href={heroCtaHref} className="t-cta-btn t-cta-primary flex-1 text-center">
                  {heroCtaText}
                </Link>
                {cfg.showHeroSecondary && (
                  <Link
                    href="/products?sort=newest"
                    className="t-cta-btn border t-border t-ink hover:opacity-75"
                  >
                    {heroSecondaryText || "جدیدترین‌ها"}
                  </Link>
                )}
              </div>
            </div>
          </div>
        </section>
      ) : (
        /* چیدمان ادیتوریال مدرن فروشگاه چندمحصولی (Multi) */
        <section className="t-container pt-6 pb-6">
          <div className="t-card overflow-hidden t-hero-grid">
            <div className="t-hero-content p-7 sm:p-9 lg:p-12 justify-between gap-7">
              <div className="space-y-4">
                <div
                  className="inline-flex items-center gap-2 text-xs font-bold t-brand-text"
                  style={{
                    justifyContent:
                      cfg.heroTextAlign === "center"
                        ? "center"
                        : cfg.heroTextAlign === "left"
                        ? "flex-end"
                        : "flex-start",
                  }}
                >
                  <span
                    className="w-2 h-2 rounded-full"
                    style={{ backgroundColor: "var(--brand)" }}
                  />
                  <span>{heroEyebrow}</span>
                </div>

                <h1 className="t-hero-title t-ink tracking-tight">
                  {heroTitle}
                </h1>

                <p className="text-sm sm:text-base t-muted leading-8">
                  {heroSubtitle}
                </p>
              </div>

              <div className="space-y-6">
                <div className="t-hero-actions">
                  <Link href={heroCtaHref} className="t-cta-btn t-cta-primary">
                    {heroCtaText}
                  </Link>
                  {cfg.showHeroSecondary && (
                    <Link
                      href="/products?onSale=1"
                      className="t-cta-btn border t-border t-ink hover:opacity-75"
                    >
                      {heroSecondaryText}
                    </Link>
                  )}
                </div>

                <div
                  className="flex flex-wrap items-center gap-x-6 gap-y-2 pt-5 border-t text-xs t-muted"
                  style={{
                    borderColor: "var(--border-color)",
                    justifyContent:
                      cfg.heroTextAlign === "center"
                        ? "center"
                        : cfg.heroTextAlign === "left"
                        ? "flex-end"
                        : "flex-start",
                  }}
                >
                  <span>
                    <strong className="t-ink font-black">{toFa(categories.length)}</strong> دسته‌بندی تخصصی
                  </span>
                  <span>•</span>
                  <span>ضمانت اصالت و سلامت کالا</span>
                  <span>•</span>
                  <span>ارسال سریع سراسری</span>
                </div>
              </div>
            </div>

            <div className="t-hero-media relative t-surface-alt overflow-hidden">
              <Image
                src={heroImage}
                alt={heroTitle}
                fill
                priority
                fetchPriority="high"
                sizes="(max-width: 768px) 100vw, 55vw"
                className="t-hero-img"
              />
              {featured[0] && (
                <Link
                  href={`/products/${featured[0].slug}`}
                  className="hidden sm:flex items-center gap-3 absolute bottom-5 right-5 max-w-xs p-3 backdrop-blur-md border shadow-sm transition hover:scale-[1.01]"
                  style={{
                    backgroundColor: "color-mix(in srgb, var(--surface) 92%, transparent)",
                    borderColor: "var(--border-color)",
                    borderRadius: "var(--radius-btn)",
                  }}
                >
                  {featured[0].images[0]?.url && (
                    <div className="relative w-12 h-12 shrink-0 overflow-hidden rounded-lg">
                      <Image src={featured[0].images[0].url} alt={featured[0].name} fill sizes="48px" className="object-cover" />
                    </div>
                  )}
                  <div className="min-w-0">
                    <div className="text-[10px] font-bold t-brand-text">پرفروش این هفته</div>
                    <div className="text-xs font-bold t-ink truncate">{featured[0].name}</div>
                    <div className="text-xs font-black t-ink mt-0.5">
                      {toToman(effectivePrice(featured[0].price, featured[0].salePrice))}
                    </div>
                  </div>
                </Link>
              )}
            </div>
          </div>
        </section>
      )}
      </div>

      {/* ====================================================================
          نوار مزایا
         ==================================================================== */}
      {cfg.showPerks && (
        <section className="t-container t-section" style={{ order: "var(--order-perks)" }}>
          <div
            className="border-y py-5 grid grid-cols-2 lg:grid-cols-4 gap-5"
            style={{ borderColor: "var(--border-color)" }}
          >
            {perks.map((p) => (
              <div key={p.title} className="flex items-center gap-3">
                <span className="w-10 h-10 t-accent-soft t-btn flex items-center justify-center shrink-0">
                  <p.icon className="w-5 h-5" />
                </span>
                <div>
                  <div className="font-bold text-sm t-ink">{p.title}</div>
                  <div className="text-xs t-muted mt-0.5">{p.desc}</div>
                </div>
              </div>
            ))}
          </div>
        </section>
      )}

      {/* ====================================================================
          دسته‌بندی‌ها
         ==================================================================== */}
      {cfg.showCategories && categories.length > 0 && (
        <section className="t-container t-section" style={{ order: "var(--order-categories)" }}>
          <div className="flex items-end justify-between gap-4 mb-5">
            <div>
              <div className="text-[11px] font-bold t-brand-text mb-1">مرور بر اساس دسته</div>
              <h2 className="t-section-title t-ink">
                {cfg.categoriesTitle || "دسته‌بندی‌های فروشگاه"}
              </h2>
            </div>
            <Link href="/products" className="inline-flex items-center py-2 min-h-[36px] text-xs font-bold t-muted hover:text-[var(--ink)] transition">
              مشاهده کل فروشگاه ←
            </Link>
          </div>
          <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-3">
            {categories.map((c, idx) => {
              const totalProducts = c.products.length + c.children.reduce((sum, ch) => sum + ch.products.length, 0);
              return (
                <Link
                  key={c.id}
                  href={`/products?category=${c.slug}`}
                  className="t-card p-4 flex flex-col justify-between min-h-[96px] hover:border-[var(--brand)] transition group"
                >
                  <div className="flex items-center justify-between text-[11px] t-muted">
                    <span className="font-mono">0{toFa(idx + 1)}</span>
                    <span>{toFa(totalProducts)} کالا</span>
                  </div>
                  <div className="font-bold text-sm t-ink group-hover:text-[var(--accent-text)] transition mt-3">
                    {c.name}
                  </div>
                </Link>
              );
            })}
          </div>
        </section>
      )}

      {/* ====================================================================
          محصولات ویژه / منتخب
         ==================================================================== */}
      {cfg.showFeatured && featured.length > 0 && (
        <section className="t-container t-section" style={{ order: "var(--order-featured)" }}>
          <div className="flex items-end justify-between gap-4 mb-6">
            <div>
              <div className="text-[11px] font-bold t-brand-text mb-1">
                {isJewelry ? "ویترین گزینشی" : isFashion ? "منتخب استایل فصل" : "انتخاب تیم ما"}
              </div>
              <h2 className="t-section-title t-ink">
                {cfg.featuredTitle || (isJewelry ? "قطعات شاخص گالری" : isFashion ? "منتخب کالکشن" : "محصولات ویژه")}
              </h2>
            </div>
            <Link href="/products?featured=1" className="inline-flex items-center py-2 min-h-[36px] text-xs font-bold t-brand-text hover:underline">
              همه محصولات ویژه ←
            </Link>
          </div>
          <div className={productGridCls}>
            {featured.map((p) => (
              <ProductCard
                key={p.id}
                product={p}
                aspect={cfg.cardAspect}
                showBrand={cfg.showCardBrand}
                showQuickAdd={cfg.showQuickAdd}
                imageInset={imgInset}
                initialWished={wishedSet.has(p.id)}
              />
            ))}
          </div>
        </section>
      )}

      {/* ====================================================================
          جدیدترین محصولات
         ==================================================================== */}
      {cfg.showLatest && latest.length > 0 && (
        <section className="t-container t-section" style={{ order: "var(--order-latest)" }}>
          <div className="flex items-end justify-between gap-4 mb-6">
            <div>
              <div className="text-[11px] font-bold t-brand-text mb-1">تازه‌واردها</div>
              <h2 className="t-section-title t-ink">{cfg.latestTitle || "جدیدترین محصولات"}</h2>
            </div>
            <Link href="/products?sort=newest" className="inline-flex items-center py-2 min-h-[36px] text-xs font-bold t-brand-text hover:underline">
              همه جدیدترین‌ها ←
            </Link>
          </div>
          <div className={productGridCls}>
            {latest.map((p) => (
              <ProductCard
                key={p.id}
                product={p}
                aspect={cfg.cardAspect}
                showBrand={cfg.showCardBrand}
                showQuickAdd={cfg.showQuickAdd}
                imageInset={imgInset}
                initialWished={wishedSet.has(p.id)}
              />
            ))}
          </div>
        </section>
      )}

      {/* ====================================================================
          فروشگاه‌های برگزیده فروشندگان (مارکت‌پلیس)
         ==================================================================== */}
      {topVendors.length > 0 && (
        <section className="t-container t-section" style={{ order: "var(--order-latest)" }}>
          <div className="flex flex-wrap items-end justify-between gap-4 mb-5">
            <div>
              <div className="text-[11px] font-bold t-brand-text mb-1">غرفه‌های اختصاصی فروشندگان</div>
              <h2 className="t-section-title t-ink">فروشگاه‌های برگزیده</h2>
            </div>
            <div className="flex items-center gap-3 text-xs font-bold">
              <Link href="/seller/register" className="inline-flex items-center py-2 min-h-[36px] t-muted hover:text-[var(--ink)] transition">
                ثبت غرفه جدید
              </Link>
              <Link href="/stores" className="inline-flex items-center py-2 min-h-[36px] t-brand-text hover:underline">
                همه فروشگاه‌ها ←
              </Link>
            </div>
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
            {sortedTopVendors.map((v) => {
              const isPriority = isVendorPriorityActive(v);
              return (
              <Link
                key={v.id}
                href={`/stores/${v.slug}`}
                className={`t-card p-4 flex items-center gap-3.5 hover:border-[var(--brand)] transition group ${
                  isPriority ? "ring-1 ring-amber-400/70" : ""
                }`}
              >
                <div
                  className="relative w-12 h-12 rounded-2xl overflow-hidden shrink-0 flex items-center justify-center font-black text-white text-lg border t-border"
                  style={{ backgroundColor: v.logo ? "var(--surface)" : v.accentColor || "var(--brand)" }}
                >
                  {v.logo ? (
                    <Image src={v.logo} alt={v.name} fill sizes="48px" className="object-contain p-1" />
                  ) : (
                    v.name.charAt(0)
                  )}
                </div>
                <div className="min-w-0 flex-1">
                  <div className="flex items-center gap-1.5 flex-wrap">
                    <span className="font-black text-sm t-ink truncate group-hover:text-[var(--accent-text)] transition">
                      {v.name}
                    </span>
                    {v.isVerified && (
                      <span className="w-4 h-4 rounded-full bg-emerald-600 text-white flex items-center justify-center shrink-0">
                        <CheckIcon className="w-2.5 h-2.5" />
                      </span>
                    )}
                    {isPriority && (
                      <span className="px-1.5 py-0.5 rounded-full bg-amber-400 text-zinc-950 text-[10px] font-black shrink-0">
                        ★ {v.promotionLabel || "ویژه"}
                      </span>
                    )}
                  </div>
                  <div className="text-[11px] t-muted truncate mt-0.5">
                    {v.tagline || (v.city ? `فروشگاه اختصاصی در ${v.city}` : "فروشگاه اختصاصی")}
                  </div>
                </div>
                <span className="text-[11px] font-bold t-surface-alt px-2.5 py-1 t-badge t-muted shrink-0">
                  {toFa(v._count.products)} کالا
                </span>
              </Link>
              );
            })}
          </div>
        </section>
      )}

      {/* ====================================================================
          بنر ادیتوریال پایین صفحه با کنترل اندازه، زوم و جایگاه عکس و دکمه
         ==================================================================== */}
      {cfg.showBottomBanner && (
        <section className="t-container t-section" style={{ order: "var(--order-bottom)" }}>
          <div className="t-card overflow-hidden grid md:grid-cols-12 items-stretch">
            <div className="t-bottom-media md:col-span-6 relative t-surface-alt overflow-hidden">
              <Image
                src={bottomImage}
                alt={bottomBanner?.title || storeName}
                fill
                sizes="(max-width: 768px) 100vw, 50vw"
                className="object-cover t-bottom-img"
              />
            </div>
            <div className="t-bottom-content md:col-span-6 p-7 sm:p-10 flex flex-col justify-center gap-4">
              <div className="text-[11px] font-bold t-brand-text">{storeName}</div>
              <h2 className="t-section-title t-ink leading-snug">{bottomTitle}</h2>
              <p className="text-sm t-muted leading-7">{bottomSubtitle}</p>
              <div className="t-bottom-actions pt-2">
                <Link
                  href={bottomBanner?.linkUrl || "/products"}
                  className="t-cta-btn t-cta-primary"
                >
                  {bottomBtnText}
                </Link>
              </div>
            </div>
          </div>
        </section>
      )}
    </div>
  );
}
