import Link from "next/link";
import Image from "next/image";
import { notFound } from "next/navigation";
import type { Metadata } from "next";
import { db } from "@/lib/db";
import { getSession } from "@/lib/auth";
import { getSettings, setting, getSafeBaseUrl } from "@/lib/settings";
import { resolveThemeConfig, gridClasses } from "@/lib/theme";
import { toFa, toToman, formatDate } from "@/lib/format";
import ProductCard from "@/components/product-card";
import JsonLd from "@/components/json-ld";
import { CheckIcon, SearchIcon, StarIcon, PhoneIcon, TruckIcon } from "@/components/icons";

export const dynamic = "force-dynamic";

export async function generateMetadata({
  params,
  searchParams,
}: {
  params: Promise<{ slug: string }>;
  searchParams: Promise<{ q?: string; category?: string; sort?: string; onSale?: string }>;
}): Promise<Metadata> {
  const { slug: rawSlug } = await params;
  const sp = await searchParams;
  let slug = rawSlug;
  try {
    slug = decodeURIComponent(rawSlug);
  } catch {}

  const [vendor, s] = await Promise.all([
    db.vendor.findUnique({ where: { slug } }),
    getSettings(),
  ]);
  if (!vendor || vendor.status !== "APPROVED") return {};

  const storeName = setting(s, "store_name", "فروشگاه");
  const baseUrl = getSafeBaseUrl(s);
  const canonical = `${baseUrl}/stores/${encodeURIComponent(vendor.slug)}`;
  const desc = vendor.description || vendor.tagline || `خرید مستقیم از فروشگاه اختصاصی ${vendor.name} در ${storeName}`;
  const ogImg = vendor.banner || vendor.logo;
  const hasFilters = Boolean(sp.q || sp.category || sp.sort || sp.onSale);

  return {
    title: `فروشگاه ${vendor.name}`,
    description: desc,
    alternates: { canonical },
    robots: hasFilters ? { index: false, follow: true } : { index: true, follow: true },
    openGraph: {
      siteName: storeName,
      locale: "fa_IR",
      title: `فروشگاه ${vendor.name} | ${storeName}`,
      description: desc,
      url: canonical,
      images: ogImg ? [{ url: ogImg, alt: vendor.name }] : undefined,
    },
    twitter: {
      card: "summary_large_image",
      title: `فروشگاه ${vendor.name} | ${storeName}`,
      description: desc,
      images: ogImg ? [ogImg] : undefined,
    },
  };
}

export default async function DedicatedVendorStorePage({
  params,
  searchParams,
}: {
  params: Promise<{ slug: string }>;
  searchParams: Promise<{ q?: string; category?: string; sort?: string; onSale?: string }>;
}) {
  const { slug: rawSlug } = await params;
  const sp = await searchParams;
  let slug = rawSlug;
  try {
    slug = decodeURIComponent(rawSlug);
  } catch {}

  const [vendor, session, settings] = await Promise.all([
    db.vendor.findUnique({ where: { slug } }),
    getSession(),
    getSettings(),
  ]);

  if (!vendor || vendor.status !== "APPROVED") notFound();

  const q = sp.q?.trim() ?? "";
  const categorySlug = sp.category?.trim() ?? "";
  const sort = sp.sort ?? "newest";
  const onSale = sp.onSale === "1";

  const orderBy =
    sort === "cheap"
      ? { price: "asc" as const }
      : sort === "expensive"
      ? { price: "desc" as const }
      : sort === "popular"
      ? { views: "desc" as const }
      : { createdAt: "desc" as const };

  const [allVendorProducts, filteredProducts, wishedRows, ownCategories] = await Promise.all([
    db.product.findMany({
      where: { vendorId: vendor.id, active: true },
      select: {
        id: true,
        category: { select: { id: true, name: true, slug: true } },
        reviews: { where: { status: "APPROVED" }, select: { rating: true } },
      },
    }),
    db.product.findMany({
      where: {
        vendorId: vendor.id,
        active: true,
        ...(categorySlug ? { category: { slug: categorySlug } } : {}),
        ...(onSale ? { salePrice: { not: null } } : {}),
        ...(q
          ? {
              OR: [
                { name: { contains: q, mode: "insensitive" } },
                { brand: { contains: q, mode: "insensitive" } },
                { description: { contains: q, mode: "insensitive" } },
              ],
            }
          : {}),
      },
      include: {
        images: { select: { url: true }, orderBy: { sortOrder: "asc" } },
        reviews: { where: { status: "APPROVED" }, select: { rating: true } },
        vendor: { select: { name: true, slug: true, isVerified: true } },
      },
      orderBy,
    }),
    session
      ? db.wishlistItem.findMany({ where: { userId: session.id }, select: { productId: true } })
      : Promise.resolve([]),
    db.category.findMany({
      where: { vendorId: vendor.id },
      select: { id: true, name: true, slug: true },
      orderBy: [{ sortOrder: "asc" }, { name: "asc" }],
    }),
  ]);

  const wishedSet = new Set(wishedRows.map((w) => w.productId));
  const themeCfg = resolveThemeConfig(settings);
  const baseUrl = getSafeBaseUrl(settings);

  // دسته‌بندی‌های اختصاصی فروشنده + دسته‌بندی‌های کالاهای همین فروشنده
  const catMap = new Map<string, { name: string; slug: string; count: number }>();
  for (const oc of ownCategories) {
    catMap.set(oc.slug, { name: oc.name, slug: oc.slug, count: 0 });
  }
  const allRatings: number[] = [];
  for (const p of allVendorProducts) {
    if (p.category) {
      const prev = catMap.get(p.category.slug);
      catMap.set(p.category.slug, {
        name: p.category.name,
        slug: p.category.slug,
        count: (prev?.count ?? 0) + 1,
      });
    }
    for (const r of p.reviews) allRatings.push(r.rating);
  }
  const storeCategories = Array.from(catMap.values());
  const avgRating =
    allRatings.length > 0 ? allRatings.reduce((a, b) => a + b, 0) / allRatings.length : 0;

  const buildUrl = (extra: Record<string, string | undefined>) => {
    const p = new URLSearchParams();
    const merged: Record<string, string | undefined> = {
      q: q || undefined,
      category: categorySlug || undefined,
      sort: sort !== "newest" ? sort : undefined,
      onSale: onSale ? "1" : undefined,
      ...extra,
    };
    for (const [k, v] of Object.entries(merged)) {
      if (v) p.set(k, v);
    }
    const qs = p.toString();
    return qs ? `/stores/${vendor.slug}?${qs}` : `/stores/${vendor.slug}`;
  };

  return (
    <div className="max-w-7xl mx-auto px-4 py-6 space-y-6">
      <JsonLd
        data={{
          "@context": "https://schema.org",
          "@graph": [
            {
              "@type": "Store",
              name: vendor.name,
              description: vendor.description || vendor.tagline || undefined,
              url: `${baseUrl}/stores/${encodeURIComponent(vendor.slug)}`,
              image: vendor.banner || vendor.logo || undefined,
              telephone: vendor.phone || undefined,
              ...(vendor.city || vendor.address
                ? {
                    address: {
                      "@type": "PostalAddress",
                      addressLocality: vendor.city || undefined,
                      streetAddress: vendor.address || undefined,
                      addressCountry: "IR",
                    },
                  }
                : {}),
              ...(avgRating > 0
                ? {
                    aggregateRating: {
                      "@type": "AggregateRating",
                      ratingValue: avgRating.toFixed(1),
                      reviewCount: allRatings.length,
                    },
                  }
                : {}),
            },
            {
              "@type": "BreadcrumbList",
              itemListElement: [
                { "@type": "ListItem", position: 1, name: "خانه", item: baseUrl },
                { "@type": "ListItem", position: 2, name: "فروشگاه‌ها", item: `${baseUrl}/stores` },
                {
                  "@type": "ListItem",
                  position: 3,
                  name: vendor.name,
                  item: `${baseUrl}/stores/${encodeURIComponent(vendor.slug)}`,
                },
              ],
            },
          ],
        }}
      />

      {/* هدر اختصاصی فروشگاه فروشنده */}
      <section className="t-card overflow-hidden">
        <div
          className="relative min-h-[190px] sm:min-h-[240px] flex items-end p-6 sm:p-8"
          style={{ backgroundColor: vendor.accentColor || "#18181b" }}
        >
          {vendor.banner && (
            <>
              <Image
                src={vendor.banner}
                alt={vendor.name}
                fill
                priority
                sizes="100vw"
                className="object-cover"
              />
              <div className="absolute inset-0 bg-gradient-to-t from-black/80 via-black/35 to-black/10" />
            </>
          )}

          <div className="relative w-full flex flex-col sm:flex-row sm:items-end justify-between gap-4 text-white">
            <div className="flex items-center gap-4">
              <div className="relative w-18 h-18 sm:w-20 sm:h-20 rounded-2xl bg-white border-2 border-white shadow-lg overflow-hidden flex items-center justify-center text-slate-900 font-black text-2xl shrink-0">
                {vendor.logo ? (
                  <Image src={vendor.logo} alt={vendor.name} fill sizes="80px" className="object-contain p-1.5" />
                ) : (
                  vendor.name.charAt(0)
                )}
              </div>
              <div className="space-y-1">
                <div className="flex flex-wrap items-center gap-2">
                  <h1 className="text-2xl sm:text-3xl font-black">{vendor.name}</h1>
                  {vendor.isVerified && (
                    <span className="inline-flex items-center gap-1 bg-emerald-500 text-white text-[11px] font-bold px-2.5 py-0.5 rounded-full">
                      <CheckIcon className="w-3 h-3" /> فروشنده تاییدشده
                    </span>
                  )}
                </div>
                {vendor.tagline && <p className="text-xs sm:text-sm text-white/85">{vendor.tagline}</p>}
                <div className="flex flex-wrap items-center gap-3 text-[11px] text-white/75 pt-1">
                  <span>{toFa(allVendorProducts.length)} محصول فعال</span>
                  {vendor.city && <span>• شهر: {vendor.city}</span>}
                  <span>• عضویت از {formatDate(vendor.createdAt)}</span>
                  {avgRating > 0 && (
                    <span className="inline-flex items-center gap-1 text-amber-300 font-bold">
                      • <StarIcon className="w-3.5 h-3.5 fill-current" /> {toFa(avgRating.toFixed(1))} ({toFa(allRatings.length)} نظر)
                    </span>
                  )}
                </div>
              </div>
            </div>

            <div className="flex flex-wrap items-center gap-2">
              {vendor.phone && (
                <a
                  href={`tel:${vendor.phone}`}
                  className="inline-flex items-center gap-1.5 bg-white/15 hover:bg-white/25 backdrop-blur-sm border border-white/25 text-white text-xs font-bold px-3.5 py-2 rounded-xl transition"
                >
                  <PhoneIcon className="w-3.5 h-3.5" />
                  <span dir="ltr">{vendor.phone}</span>
                </a>
              )}
              <Link
                href="/stores"
                className="bg-white/15 hover:bg-white/25 backdrop-blur-sm border border-white/25 text-white text-xs font-bold px-3.5 py-2 rounded-xl transition"
              >
                همه فروشگاه‌ها
              </Link>
            </div>
          </div>
        </div>

        {vendor.description && (
          <div className="p-5 sm:p-6 border-t t-border text-xs sm:text-sm t-muted leading-7">
            {vendor.description}
          </div>
        )}

        <div className="px-5 sm:px-6 py-3.5 border-t t-border t-surface-alt flex flex-wrap items-center justify-between gap-3 text-xs">
          <div className="flex flex-wrap items-center gap-3">
            <span className="inline-flex items-center gap-1.5 font-bold t-ink">
              <TruckIcon className="w-4 h-4 t-brand-text" />
              هزینه ارسال اختصاصی:{" "}
              <strong className={vendor.shippingFee === 0 ? "text-emerald-600" : "t-brand-text"}>
                {vendor.shippingFee === 0 ? "رایگان" : toToman(vendor.shippingFee)}
              </strong>
            </span>
            {vendor.shippingFee > 0 && vendor.freeShippingThreshold > 0 && (
              <span className="t-muted">
                • ارسال رایگان برای خریدهای بالای{" "}
                <strong className="t-ink">{toToman(vendor.freeShippingThreshold)}</strong> از این فروشگاه
              </span>
            )}
          </div>
          {vendor.shippingNote && <span className="t-muted">{vendor.shippingNote}</span>}
        </div>
      </section>

      {/* جستجو و فیلتر اختصاصی داخل همین فروشگاه */}
      <section className="t-card p-4 space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <form action={`/stores/${vendor.slug}`} className="relative flex-1 min-w-[220px] max-w-md">
            {categorySlug && <input type="hidden" name="category" value={categorySlug} />}
            <input
              name="q"
              defaultValue={q}
              placeholder={`جستجو در کالاهای فروشگاه ${vendor.name}...`}
              className="w-full h-10 pr-9 pl-3 t-btn border t-border t-surface-alt t-ink text-xs"
            />
            <SearchIcon className="w-4 h-4 t-muted absolute right-3 top-1/2 -translate-y-1/2" />
          </form>

          <div className="flex flex-wrap items-center gap-1.5 text-xs">
            {[
              { id: "newest", label: "جدیدترین" },
              { id: "popular", label: "پربازدیدترین" },
              { id: "cheap", label: "ارزان‌ترین" },
              { id: "expensive", label: "گران‌ترین" },
            ].map((sOpt) => (
              <Link
                key={sOpt.id}
                href={buildUrl({ sort: sOpt.id === "newest" ? undefined : sOpt.id })}
                className={`px-3 py-2 t-btn font-bold transition ${
                  sort === sOpt.id ? "t-brand-bg" : "t-surface-alt t-muted hover:text-[var(--ink)]"
                }`}
              >
                {sOpt.label}
              </Link>
            ))}
            <Link
              href={buildUrl({ onSale: onSale ? undefined : "1" })}
              className={`px-3 py-2 t-btn font-bold border transition ${
                onSale ? "bg-rose-600 text-white border-rose-600" : "t-border t-muted hover:text-[var(--ink)]"
              }`}
            >
              تخفیف‌دارها
            </Link>
          </div>
        </div>

        {storeCategories.length > 0 && (
          <div className="flex items-center gap-2 overflow-x-auto pb-1 pt-1 border-t t-border">
            <Link
              href={buildUrl({ category: undefined })}
              className={`px-3.5 py-1.5 t-btn text-xs font-bold shrink-0 ${
                !categorySlug ? "t-brand-bg" : "t-surface-alt t-muted hover:text-[var(--ink)]"
              }`}
            >
              همه کالاها ({toFa(allVendorProducts.length)})
            </Link>
            {storeCategories.map((c) => (
              <Link
                key={c.slug}
                href={buildUrl({ category: c.slug })}
                className={`px-3.5 py-1.5 t-btn text-xs font-bold shrink-0 ${
                  categorySlug === c.slug ? "t-brand-bg" : "t-surface-alt t-muted hover:text-[var(--ink)]"
                }`}
              >
                {c.name} ({toFa(c.count)})
              </Link>
            ))}
          </div>
        )}
      </section>

      {/* محصولات اختصاصی همین فروشگاه */}
      {filteredProducts.length === 0 ? (
        <div className="t-card p-12 text-center space-y-2">
          <div className="text-sm font-black t-ink">محصولی در این بخش یافت نشد</div>
          <Link href={`/stores/${vendor.slug}`} className="text-xs font-bold t-brand-text hover:underline">
            پاک کردن فیلترها
          </Link>
        </div>
      ) : (
        <div className={gridClasses(themeCfg)}>
          {filteredProducts.map((p) => (
            <ProductCard
              key={p.id}
              product={{
                ...p,
                _avg: {
                  rating:
                    p.reviews.length > 0
                      ? p.reviews.reduce((sum, r) => sum + r.rating, 0) / p.reviews.length
                      : null,
                },
                _count: { reviews: p.reviews.length },
              }}
              aspect={themeCfg.cardAspect}
              showBrand={themeCfg.showCardBrand}
              showQuickAdd={themeCfg.showQuickAdd}
              imageInset={themeCfg.imageRadius !== "none"}
              initialWished={wishedSet.has(p.id)}
            />
          ))}
        </div>
      )}
    </div>
  );
}
