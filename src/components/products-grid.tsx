import Link from "next/link";
import { db } from "@/lib/db";
import { getSession } from "@/lib/auth";
import { getSettings } from "@/lib/settings";
import { resolveThemeConfig, gridClasses } from "@/lib/theme";
import { PUBLIC_VENDOR_PRODUCT_FILTER, effectiveVendorPriorityScore } from "@/lib/vendor";
import { toFa } from "@/lib/format";
import { cartItemPrice } from "@/lib/price";
import ProductCard from "@/components/product-card";
import { ChevronIcon, SearchIcon, ScaleIcon } from "@/components/icons";

export type SortKey = "newest" | "cheap" | "expensive" | "popular" | "discount" | "rating";

export async function ProductsGrid({
  category,
  q,
  brand,
  rating,
  sort = "newest",
  min,
  max,
  inStock = false,
  onSale = false,
  featured = false,
  page,
  view = "grid",
}: {
  category?: string;
  q?: string;
  brand?: string;
  rating?: string;
  sort?: SortKey;
  min?: string;
  max?: string;
  inStock?: boolean;
  onSale?: boolean;
  featured?: boolean;
  page?: string;
  view?: string;
}) {
  const perPage = 12;
  const currentPage = Math.max(1, Number(page) || 1);
  const minRaw = min ? Number(min) : NaN;
  const maxRaw = max ? Number(max) : NaN;
  const minPrice = Number.isFinite(minRaw) && minRaw >= 0 ? minRaw : undefined;
  const maxPrice = Number.isFinite(maxRaw) && maxRaw >= 0 ? maxRaw : undefined;
  const minRatingRaw = rating ? Number(rating) : NaN;
  const minRating = Number.isFinite(minRatingRaw) && minRatingRaw > 0 ? minRatingRaw : undefined;

  const categoryObj = category
    ? await db.category.findUnique({ where: { slug: category }, include: { parent: true } })
    : null;
  const categoryIds = categoryObj
    ? [categoryObj.id, ...(await db.category.findMany({ where: { parentId: categoryObj.id } })).map((c) => c.id)]
    : undefined;

  const andConditions: Record<string, unknown>[] = [PUBLIC_VENDOR_PRODUCT_FILTER];
  if (q) {
    andConditions.push({
      OR: [
        { name: { contains: q, mode: "insensitive" as const } },
        { brand: { contains: q, mode: "insensitive" as const } },
        { description: { contains: q, mode: "insensitive" as const } },
      ],
    });
  }

  const where: Record<string, unknown> = {
    active: true,
    AND: andConditions,
    ...(categoryIds ? { categoryId: { in: categoryIds } } : {}),
    ...(brand ? { brand: { equals: brand, mode: "insensitive" as const } } : {}),
    ...(inStock ? { stock: { gt: 0 } } : {}),
    ...(onSale ? { salePrice: { not: null } } : {}),
    ...(featured ? { featured: true } : {}),
    ...(minPrice !== undefined || maxPrice !== undefined
      ? {
          price: {
            ...(minPrice !== undefined ? { gte: minPrice } : {}),
            ...(maxPrice !== undefined ? { lte: maxPrice } : {}),
          },
        }
      : {}),
  };

  const orderBy =
    sort === "cheap"
      ? { price: "asc" as const }
      : sort === "expensive"
      ? { price: "desc" as const }
      : sort === "popular"
      ? { views: "desc" as const }
      : { createdAt: "desc" as const };

  const needsInMemorySortOrFilter =
    Boolean(minRating) || sort === "discount" || sort === "rating" || sort === "newest";

  const [session, settings] = await Promise.all([getSession(), getSettings()]);
  const themeCfg = resolveThemeConfig(settings);

  const includeConfig = {
    images: { select: { url: true }, orderBy: { sortOrder: "asc" as const } },
    reviews: { select: { rating: true }, where: { status: "APPROVED" } },
    category: { select: { name: true, slug: true } },
    vendor: {
      select: {
        name: true,
        slug: true,
        isVerified: true,
        isFeatured: true,
        priorityRank: true,
        featuredUntil: true,
      },
    },
  };

  const wishedPromise = session
    ? db.wishlistItem.findMany({ where: { userId: session.id }, select: { productId: true } })
    : Promise.resolve([]);

  let total = 0;
  let products: {
    id: string;
    name: string;
    slug: string;
    brand: string | null;
    description: string | null;
    specs: unknown;
    price: number;
    salePrice: number | null;
    stock: number;
    lowStockThreshold: number;
    featured: boolean;
    views: number;
    images: { url: string }[];
    category: { name: string; slug: string } | null;
    vendor: { name: string; slug: string; isVerified: boolean } | null;
    _avg: { rating: number | null };
    _count: { reviews: number };
  }[] = [];
  let wishedRows: { productId: string }[] = [];

  if (needsInMemorySortOrFilter) {
    const [allRows, wRows] = await Promise.all([
      db.product.findMany({
        where,
        include: includeConfig,
        orderBy,
      }),
      wishedPromise,
    ]);
    wishedRows = wRows;

    let enriched = allRows.map((p) => {
      const avg = p.reviews.length > 0 ? p.reviews.reduce((s, r) => s + r.rating, 0) / p.reviews.length : null;
      const finalPrice = cartItemPrice(p);
      const hasSale = Boolean(p.salePrice && p.salePrice > 0 && p.salePrice < p.price);
      const discountPct = hasSale ? ((p.price - finalPrice) / p.price) * 100 : 0;
      return {
        ...p,
        _avg: { rating: avg },
        _count: { reviews: p.reviews.length },
        _discountPct: discountPct,
      };
    });

    if (minRating !== undefined) {
      enriched = enriched.filter((p) => (p._avg.rating ?? 0) >= minRating);
    }

    if (sort === "discount") {
      enriched.sort((a, b) => b._discountPct - a._discountPct || b.views - a.views);
    } else if (sort === "rating") {
      enriched.sort(
        (a, b) =>
          (b._avg.rating ?? 0) - (a._avg.rating ?? 0) ||
          b._count.reviews - a._count.reviews ||
          b.views - a.views
      );
    } else if (sort === "newest") {
      enriched.sort((a, b) => {
        const scoreA = a.vendor ? effectiveVendorPriorityScore(a.vendor) : 0;
        const scoreB = b.vendor ? effectiveVendorPriorityScore(b.vendor) : 0;
        if (scoreB !== scoreA) return scoreB - scoreA;
        return b.createdAt.getTime() - a.createdAt.getTime();
      });
    }

    total = enriched.length;
    products = enriched.slice((currentPage - 1) * perPage, currentPage * perPage);
  } else {
    const [count, rawProducts, wRows] = await Promise.all([
      db.product.count({ where }),
      db.product.findMany({
        where,
        include: includeConfig,
        orderBy,
        skip: (currentPage - 1) * perPage,
        take: perPage,
      }),
      wishedPromise,
    ]);
    total = count;
    wishedRows = wRows;
    products = rawProducts.map((p) => ({
      ...p,
      _avg: {
        rating: p.reviews.length > 0 ? p.reviews.reduce((s, r) => s + r.rating, 0) / p.reviews.length : null,
      },
      _count: { reviews: p.reviews.length },
    }));
  }

  const wishedSet = new Set(wishedRows.map((w) => w.productId));
  const totalPages = Math.max(1, Math.ceil(total / perPage));
  const rangeStart = total === 0 ? 0 : (currentPage - 1) * perPage + 1;
  const rangeEnd = Math.min(total, currentPage * perPage);

  const param = (extra: Record<string, string>) => {
    const p = new URLSearchParams();
    if (category) p.set("category", category);
    if (q) p.set("q", q);
    if (brand) p.set("brand", brand);
    if (rating) p.set("rating", rating);
    if (sort && sort !== "newest") p.set("sort", sort);
    if (min) p.set("min", min);
    if (max) p.set("max", max);
    if (inStock) p.set("inStock", "1");
    if (onSale) p.set("onSale", "1");
    if (featured) p.set("featured", "1");
    if (view && view !== "grid") p.set("view", view);
    for (const [k, v] of Object.entries(extra)) p.set(k, v);
    return p.toString();
  };

  return (
    <div>
      <div className="flex flex-wrap items-center justify-between gap-2 text-xs t-muted mb-3.5 px-1">
        <div>
          {total > 0 ? (
            <>
              نمایش <strong className="t-ink font-extrabold">{toFa(rangeStart)}</strong> تا{" "}
              <strong className="t-ink font-extrabold">{toFa(rangeEnd)}</strong> از{" "}
              <strong className="t-ink font-extrabold">{toFa(total)}</strong> کالا
            </>
          ) : (
            <span>۰ کالا یافت شد</span>
          )}
        </div>
        {total > 1 && (
          <div className="hidden sm:inline-flex items-center gap-1.5 t-muted">
            <ScaleIcon className="w-3.5 h-3.5 t-brand-text" />
            <span>برای مقایسه کنار هم روی آیکون ترازو در کارت کالا کلیک کنید</span>
          </div>
        )}
      </div>

      {products.length === 0 ? (
        <div className="t-card p-10 sm:p-14 text-center flex flex-col items-center justify-center">
          <div className="w-14 h-14 rounded-2xl t-accent-soft t-brand-text flex items-center justify-center mb-4">
            <SearchIcon className="w-7 h-7" />
          </div>
          <h3 className="text-base sm:text-lg font-black t-ink mb-1.5">
            محصولی مطابق فیلترهای انتخابی پیدا نشد
          </h3>
          <p className="text-xs sm:text-sm t-muted max-w-md mb-5 leading-6">
            پیشنهاد می‌کنیم بخشی از فیلترها (مانند بازه قیمت، برند یا امتیاز) را بردارید یا عبارت جستجو را کوتاه‌تر کنید.
          </p>
          <div className="flex flex-wrap items-center justify-center gap-2.5">
            <Link
              href="/products"
              className="h-10 px-5 t-btn t-cta-primary text-xs font-extrabold inline-flex items-center justify-center"
            >
              نمایش همه محصولات
            </Link>
            {category && (
              <Link
                href={`/products?category=${encodeURIComponent(category)}`}
                className="h-10 px-5 t-btn border t-border t-surface t-ink text-xs font-bold inline-flex items-center justify-center hover:border-[var(--brand)] transition"
              >
                حذف فیلترهای این دسته
              </Link>
            )}
          </div>
        </div>
      ) : view === "list" ? (
        <div className="space-y-3.5">
          {products.map((p) => (
            <ProductCard
              key={p.id}
              product={p}
              viewMode="list"
              initialWished={wishedSet.has(p.id)}
              enableQuickView={true}
              enableCompare={true}
            />
          ))}
        </div>
      ) : (
        <div className={gridClasses(themeCfg)}>
          {products.map((p) => (
            <ProductCard
              key={p.id}
              product={p}
              viewMode="grid"
              aspect={themeCfg.cardAspect}
              showBrand={themeCfg.showCardBrand}
              showQuickAdd={themeCfg.showQuickAdd}
              imageInset={themeCfg.imageRadiusPx !== "0px"}
              initialWished={wishedSet.has(p.id)}
              enableQuickView={true}
              enableCompare={true}
            />
          ))}
        </div>
      )}

      {totalPages > 1 && (
        <nav aria-label="صفحه‌بندی محصولات" className="flex items-center justify-center gap-1.5 sm:gap-2 mt-8">
          {currentPage > 1 && (
            <Link
              href={`/products?${param({ page: String(currentPage - 1) })}`}
              aria-label="صفحه قبل"
              className="h-9 px-3 t-btn border t-border t-surface flex items-center gap-1 text-xs font-bold t-muted hover:text-[var(--ink)] hover:border-[var(--brand)] transition"
            >
              <ChevronIcon className="w-3.5 h-3.5" />
              <span className="hidden sm:inline">قبلی</span>
            </Link>
          )}

          {Array.from({ length: totalPages }, (_, i) => i + 1)
            .filter((n) => n === 1 || n === totalPages || Math.abs(n - currentPage) <= 1)
            .map((n, idx, arr) => (
              <span key={n} className="flex items-center gap-1.5 sm:gap-2">
                {idx > 0 && arr[idx - 1] !== n - 1 && <span className="t-muted text-xs px-1">…</span>}
                <Link
                  href={`/products?${param({ page: String(n) })}`}
                  aria-current={n === currentPage ? "page" : undefined}
                  className={`w-9 h-9 t-btn flex items-center justify-center text-xs sm:text-sm font-bold transition ${
                    n === currentPage
                      ? "t-brand-bg shadow-xs"
                      : "border t-border t-surface t-muted hover:text-[var(--ink)] hover:border-[var(--brand)]"
                  }`}
                >
                  {toFa(n)}
                </Link>
              </span>
            ))}

          {currentPage < totalPages && (
            <Link
              href={`/products?${param({ page: String(currentPage + 1) })}`}
              aria-label="صفحه بعد"
              className="h-9 px-3 t-btn border t-border t-surface flex items-center gap-1 text-xs font-bold t-muted hover:text-[var(--ink)] hover:border-[var(--brand)] transition"
            >
              <span className="hidden sm:inline">بعدی</span>
              <ChevronIcon className="w-3.5 h-3.5 rotate-180" />
            </Link>
          )}
        </nav>
      )}
    </div>
  );
}
