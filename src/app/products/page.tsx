import Link from "next/link";
import Image from "next/image";
import type { Metadata } from "next";
import { db } from "@/lib/db";
import { getSettings, setting, getSafeBaseUrl } from "@/lib/settings";
import { toFa, toToman } from "@/lib/format";
import { cartItemPrice } from "@/lib/price";
import { PUBLIC_VENDOR_PRODUCT_FILTER } from "@/lib/vendor";
import { ProductsGrid, type SortKey } from "@/components/products-grid";
import ProductsSidebar, { type CatalogFilterState } from "@/components/products-sidebar";
import MobileFilterDrawer from "@/components/mobile-filter-drawer";
import ActiveFilters, { type ActiveFilterChip } from "@/components/active-filters";
import CatalogSearchBar from "@/components/catalog-search-bar";
import { CatalogCompareProvider } from "@/components/catalog-compare";
import RecentlyViewedRail from "@/components/recently-viewed-rail";
import {
  ChevronIcon,
  HomeIcon,
  GridIcon,
  ListIcon,
  SparklesIcon,
  FireIcon,
  TagIcon,
  TruckIcon,
  ShieldIcon,
  CreditCardIcon,
  PhoneIcon,
  FolderIcon,
} from "@/components/icons";

export const dynamic = "force-dynamic";

export async function generateMetadata({
  searchParams,
}: {
  searchParams: Promise<Record<string, string | undefined>>;
}): Promise<Metadata> {
  const sp = await searchParams;
  const s = await getSettings();
  const storeName = setting(s, "store_name", "فروشگاه");
  const baseUrl = getSafeBaseUrl(s);

  let title = "همه محصولات";
  let description = `مشاهده و خرید آنلاین تمام محصولات ${storeName} با ضمانت اصالت و ارسال سریع`;
  let canonical = `${baseUrl}/products`;

  if (sp.category) {
    const cat = await db.category.findUnique({ where: { slug: sp.category }, select: { name: true, slug: true } });
    if (cat) {
      title = `خرید ${cat.name}`;
      description = `بهترین قیمت و خرید آنلاین محصولات دسته‌بندی ${cat.name} در ${storeName}`;
      canonical = `${baseUrl}/products?category=${encodeURIComponent(cat.slug)}`;
    }
  } else if (sp.brand) {
    title = `محصولات برند ${sp.brand}`;
  } else if (sp.q) {
    title = `جستجو: ${sp.q}`;
  }

  const hasFilterNoise = Boolean(
    sp.q ||
      sp.brand ||
      sp.rating ||
      sp.min ||
      sp.max ||
      sp.sort ||
      sp.inStock ||
      sp.onSale ||
      sp.featured ||
      sp.view ||
      (sp.page && sp.page !== "1")
  );

  return {
    title,
    description,
    alternates: { canonical },
    robots: hasFilterNoise ? { index: false, follow: true } : { index: true, follow: true },
    openGraph: { title, description, url: canonical, type: "website" },
  };
}

const SORTS: { id: SortKey; label: string }[] = [
  { id: "newest", label: "جدیدترین" },
  { id: "popular", label: "پربازدیدترین" },
  { id: "discount", label: "بیشترین تخفیف" },
  { id: "rating", label: "بالاترین امتیاز" },
  { id: "cheap", label: "ارزان‌ترین" },
  { id: "expensive", label: "گران‌ترین" },
];

export default async function ProductsPage({
  searchParams,
}: {
  searchParams: Promise<Record<string, string | undefined>>;
}) {
  const sp = await searchParams;
  const category = sp.category;
  const q = sp.q;
  const brand = sp.brand;
  const rating = sp.rating;
  const rawSort = sp.sort ?? "newest";
  const sort: SortKey = SORTS.some((s) => s.id === rawSort) ? (rawSort as SortKey) : "newest";
  const min = sp.min;
  const max = sp.max;
  const view = sp.view === "list" ? "list" : "grid";
  const inStock = sp.inStock === "1";
  const onSale = sp.onSale === "1";
  const featured = sp.featured === "1";
  const currentPage = Math.max(1, Number(sp.page) || 1);

  const categories = await db.category.findMany({
    orderBy: [{ sortOrder: "asc" }, { name: "asc" }],
    include: {
      children: {
        orderBy: [{ sortOrder: "asc" }, { name: "asc" }],
        include: { products: { where: { active: true }, select: { id: true } } },
      },
      products: { where: { active: true }, select: { id: true } },
    },
  });

  const activeCategory = category ? categories.find((c) => c.slug === category) ?? null : null;
  const parentCategory = activeCategory?.parentId
    ? categories.find((c) => c.id === activeCategory.parentId) ?? null
    : null;

  const scopedCategoryIds = activeCategory
    ? [activeCategory.id, ...activeCategory.children.map((ch) => ch.id)]
    : undefined;

  const baseScopeWhere = {
    active: true,
    ...PUBLIC_VENDOR_PRODUCT_FILTER,
    ...(scopedCategoryIds ? { categoryId: { in: scopedCategoryIds } } : {}),
  };

  const showSpotlight =
    currentPage === 1 && !q && !brand && !min && !max && !rating && !onSale && !featured;

  const [scopedTotal, scopedInStock, scopedOnSale, priceAgg, brandRows, spotlightRaw] = await Promise.all([
    db.product.count({ where: baseScopeWhere }),
    db.product.count({ where: { ...baseScopeWhere, stock: { gt: 0 } } }),
    db.product.count({ where: { ...baseScopeWhere, salePrice: { not: null } } }),
    db.product.aggregate({
      where: baseScopeWhere,
      _min: { price: true },
      _max: { price: true },
    }),
    db.product.groupBy({
      by: ["brand"],
      where: { ...baseScopeWhere, brand: { not: null } },
      _count: { _all: true },
    }),
    showSpotlight
      ? db.product.findMany({
          where: {
            active: true,
            stock: { gt: 0 },
            ...(scopedCategoryIds ? { categoryId: { in: scopedCategoryIds } } : {}),
            AND: [
              PUBLIC_VENDOR_PRODUCT_FILTER,
              { OR: [{ salePrice: { not: null } }, { featured: true }] },
            ],
          },
          include: {
            images: { select: { url: true }, orderBy: { sortOrder: "asc" }, take: 1 },
          },
          orderBy: [{ featured: "desc" }, { views: "desc" }],
          take: 10,
        })
      : Promise.resolve([]),
  ]);

  const brands = brandRows
    .filter((b): b is { brand: string; _count: { _all: number } } => Boolean(b.brand && b.brand.trim()))
    .map((b) => ({ name: b.brand.trim(), count: b._count._all }))
    .sort((a, b) => b.count - a.count || a.name.localeCompare(b.name, "fa"));

  const spotlightProducts = spotlightRaw
    .map((p) => {
      const finalPrice = cartItemPrice(p);
      const hasSale = Boolean(p.salePrice && p.salePrice > 0 && p.salePrice < p.price);
      const discountPct = hasSale ? Math.round(((p.price - finalPrice) / p.price) * 100) : 0;
      return { ...p, finalPrice, hasSale, discountPct };
    })
    .sort((a, b) => b.discountPct - a.discountPct || Number(b.featured) - Number(a.featured))
    .slice(0, 6);

  const priceRange =
    priceAgg._min.price !== null && priceAgg._max.price !== null
      ? { min: priceAgg._min.price, max: priceAgg._max.price }
      : null;

  const filterState: CatalogFilterState = {
    category,
    q,
    brand,
    rating,
    min,
    max,
    inStock,
    onSale,
    featured,
    sort,
    view,
  };

  const link = (extra: Record<string, string | undefined>) => {
    const p = new URLSearchParams();
    const merged: Record<string, string | undefined> = {
      category,
      q,
      brand,
      rating,
      sort: sort !== "newest" ? sort : undefined,
      min,
      max,
      view: view !== "grid" ? view : undefined,
      inStock: inStock ? "1" : undefined,
      onSale: onSale ? "1" : undefined,
      featured: featured ? "1" : undefined,
      ...extra,
    };
    for (const [k, v] of Object.entries(merged)) {
      if (v) p.set(k, v);
    }
    const qs = p.toString();
    return qs ? `/products?${qs}` : "/products";
  };

  const activeFilters: ActiveFilterChip[] = [];
  if (q) activeFilters.push({ key: "q", label: "جستجو", value: q });
  if (category) {
    activeFilters.push({ key: "category", label: "دسته", value: activeCategory?.name ?? category });
  }
  if (brand) activeFilters.push({ key: "brand", label: "برند", value: brand });
  if (rating) activeFilters.push({ key: "rating", label: "امتیاز", value: `${toFa(rating)} ستاره به بالا` });
  if (min) activeFilters.push({ key: "min", label: "از قیمت", value: toToman(Number(min)) });
  if (max) activeFilters.push({ key: "max", label: "تا قیمت", value: toToman(Number(max)) });
  if (inStock) activeFilters.push({ key: "inStock", label: "موجودی", value: "فقط موجودها" });
  if (onSale) activeFilters.push({ key: "onSale", label: "فروش ویژه", value: "تخفیف‌دارها" });
  if (featured) activeFilters.push({ key: "featured", label: "برگزیده", value: "محصولات منتخب" });

  // دسته‌های نوار کاوشگر بالای صفحه
  const parentCategories = categories.filter((c) => !c.parentId);
  const stripCategories =
    activeCategory && activeCategory.children.length > 0
      ? activeCategory.children.map((ch) => ({
          id: ch.id,
          name: ch.name,
          slug: ch.slug,
          image: categories.find((c) => c.id === ch.id)?.image ?? null,
          count: ch.products.length,
        }))
      : parentCategory
      ? parentCategory.children.map((ch) => ({
          id: ch.id,
          name: ch.name,
          slug: ch.slug,
          image: categories.find((c) => c.id === ch.id)?.image ?? null,
          count: ch.products.length,
        }))
      : parentCategories.map((c) => ({
          id: c.id,
          name: c.name,
          slug: c.slug,
          image: c.image,
          count: c.products.length + c.children.reduce((s, ch) => s + ch.products.length, 0),
        }));

  const pageTitle = activeCategory
    ? activeCategory.name
    : brand
    ? `محصولات برند ${brand}`
    : q
    ? `نتایج جستجو برای «${q}»`
    : "فروشگاه و کاتالوگ محصولات";

  const pageSubtitle = activeCategory
    ? `مجموعه کامل کالاهای ${activeCategory.name} با امکان فیلتر پیشرفته، نمای سریع و مقایسه کنار هم`
    : "جدیدترین و پرفروش‌ترین کالاها با ضمانت اصالت، امکان مقایسه فنی و ارسال سریع به سراسر کشور";

  return (
    <CatalogCompareProvider>
      <div className="t-container py-5 sm:py-7 space-y-5">
        {/* مسیر راهنما (Breadcrumb) */}
        <nav aria-label="مسیر صفحه" className="flex items-center flex-wrap gap-1.5 text-xs sm:text-sm t-muted">
          <Link href="/" className="hover:text-[var(--brand)] flex items-center gap-1 transition">
            <HomeIcon className="w-4 h-4" />
            خانه
          </Link>
          <ChevronIcon className="w-3 h-3 rotate-180 opacity-60" />
          <Link
            href="/products"
            className={`transition ${
              !activeCategory ? "font-bold t-ink" : "hover:text-[var(--brand)]"
            }`}
          >
            محصولات
          </Link>
          {parentCategory && (
            <>
              <ChevronIcon className="w-3 h-3 rotate-180 opacity-60" />
              <Link
                href={`/products?category=${parentCategory.slug}`}
                className="hover:text-[var(--brand)] transition"
              >
                {parentCategory.name}
              </Link>
            </>
          )}
          {activeCategory && (
            <>
              <ChevronIcon className="w-3 h-3 rotate-180 opacity-60" />
              <span className="font-bold t-ink">{activeCategory.name}</span>
            </>
          )}
        </nav>

        {/* بنر ادیتوریال بالای صفحه محصولات */}
        <section className="t-card relative overflow-hidden p-5 sm:p-6">
          <div
            className="pointer-events-none absolute -top-24 -left-24 w-72 h-72 rounded-full opacity-15 blur-3xl"
            style={{ background: "var(--brand)" }}
          />
          <div
            className="pointer-events-none absolute -bottom-24 right-1/3 w-64 h-64 rounded-full opacity-10 blur-3xl"
            style={{ background: "var(--accent)" }}
          />

          <div className="relative grid grid-cols-1 lg:grid-cols-12 gap-5 items-center">
            <div className="lg:col-span-7 space-y-3">
              <div className="inline-flex items-center gap-1.5 text-[11px] font-extrabold t-accent-soft t-brand-text px-3 py-1 t-badge">
                <SparklesIcon className="w-3.5 h-3.5" />
                {activeCategory ? `دسته‌بندی ${activeCategory.name}` : "کاتالوگ هوشمند فروشگاه"}
              </div>
              <h1 className="t-section-title text-2xl sm:text-3xl font-black t-ink leading-tight">
                {pageTitle}
              </h1>
              <p className="text-xs sm:text-sm t-muted leading-6 max-w-2xl">{pageSubtitle}</p>

              <div className="pt-1 max-w-xl">
                <CatalogSearchBar
                  key={q ?? ""}
                  initialQuery={q ?? ""}
                  placeholder={
                    activeCategory
                      ? `جستجو در ${activeCategory.name}...`
                      : "جستجو در نام کالا، برند یا مشخصات..."
                  }
                />
              </div>
            </div>

            {/* آمار لحظه‌ای کاتالوگ */}
            <div className="lg:col-span-5 grid grid-cols-2 sm:grid-cols-4 lg:grid-cols-2 gap-2.5">
              <div className="t-surface-alt/90 border t-border rounded-2xl p-3.5">
                <div className="text-[11px] t-muted font-medium">کل کالاها</div>
                <div className="text-lg sm:text-xl font-black t-ink mt-0.5">{toFa(scopedTotal)}</div>
                <div className="text-[10px] t-muted mt-0.5">کالای فعال</div>
              </div>

              <Link
                href={link({ inStock: inStock ? undefined : "1" })}
                className="t-surface-alt/90 border t-border rounded-2xl p-3.5 hover:border-emerald-500/60 transition block"
              >
                <div className="text-[11px] t-muted font-medium">آماده ارسال</div>
                <div className="text-lg sm:text-xl font-black text-emerald-600 mt-0.5">
                  {toFa(scopedInStock)}
                </div>
                <div className="text-[10px] t-muted mt-0.5">موجود در انبار</div>
              </Link>

              <Link
                href={link({ onSale: "1", sort: "discount" })}
                className="t-surface-alt/90 border t-border rounded-2xl p-3.5 hover:border-rose-500/60 transition block"
              >
                <div className="text-[11px] t-muted font-medium">فروش ویژه</div>
                <div className="text-lg sm:text-xl font-black text-rose-600 mt-0.5">
                  {toFa(scopedOnSale)}
                </div>
                <div className="text-[10px] t-muted mt-0.5">کالای تخفیف‌دار</div>
              </Link>

              <div className="t-surface-alt/90 border t-border rounded-2xl p-3.5">
                <div className="text-[11px] t-muted font-medium">شروع قیمت از</div>
                <div className="text-sm sm:text-base font-black t-brand-text mt-1 truncate">
                  {priceRange ? toToman(priceRange.min) : "—"}
                </div>
                <div className="text-[10px] t-muted mt-0.5">تضمین قیمت</div>
              </div>
            </div>
          </div>
        </section>

        {/* نوار کاوشگر تصویری دسته‌بندی‌ها / زیردسته‌ها */}
        {stripCategories.length > 0 && (
          <section aria-label="کاوش دسته‌بندی‌ها" className="space-y-2.5">
            <div className="flex items-center justify-between px-1">
              <h2 className="text-xs sm:text-sm font-black t-ink flex items-center gap-1.5">
                <FolderIcon className="w-4 h-4 t-brand-text" />
                {activeCategory && activeCategory.children.length > 0
                  ? `زیردسته‌های ${activeCategory.name}`
                  : parentCategory
                  ? `زیردسته‌های ${parentCategory.name}`
                  : "دسته‌بندی‌های فروشگاه"}
              </h2>
              {activeCategory && (
                <Link
                  href={parentCategory ? `/products?category=${parentCategory.slug}` : "/products"}
                  className="text-xs font-bold t-brand-text hover:underline"
                >
                  {parentCategory ? `بازگشت به ${parentCategory.name}` : "مشاهده همه دسته‌ها"}
                </Link>
              )}
            </div>

            <div className="flex items-stretch gap-2.5 overflow-x-auto no-scrollbar pb-1">
              <Link
                href={
                  parentCategory
                    ? link({ category: parentCategory.slug })
                    : activeCategory && activeCategory.children.length > 0
                    ? link({ category: activeCategory.slug })
                    : link({ category: undefined })
                }
                className={`shrink-0 flex items-center gap-2.5 px-3.5 py-2.5 rounded-2xl border transition ${
                  !category || (activeCategory && activeCategory.children.length > 0)
                    ? "t-brand-bg border-transparent shadow-sm"
                    : "t-surface t-border t-ink hover:border-[var(--brand)]"
                }`}
              >
                <span className="w-8 h-8 rounded-xl bg-white/20 flex items-center justify-center text-xs font-black">
                  همه
                </span>
                <div className="text-right">
                  <div className="text-xs font-extrabold whitespace-nowrap">
                    {activeCategory && activeCategory.children.length > 0
                      ? `همه ${activeCategory.name}`
                      : parentCategory
                      ? `همه ${parentCategory.name}`
                      : "همه محصولات"}
                  </div>
                  <div className="text-[10px] opacity-80">{toFa(scopedTotal)} کالا</div>
                </div>
              </Link>

              {stripCategories.map((c) => {
                const isSelected = category === c.slug;
                return (
                  <Link
                    key={c.id}
                    href={link({ category: c.slug })}
                    className={`shrink-0 flex items-center gap-2.5 px-3 py-2 rounded-2xl border transition ${
                      isSelected
                        ? "t-accent-soft border-[var(--brand)] t-brand-text shadow-xs"
                        : "t-surface t-border t-ink hover:border-[var(--brand)]"
                    }`}
                  >
                    <div className="relative w-9 h-9 rounded-xl overflow-hidden t-surface-alt shrink-0 flex items-center justify-center">
                      {c.image ? (
                        <Image src={c.image} alt={c.name} fill sizes="36px" className="object-cover" />
                      ) : (
                        <TagIcon className="w-4 h-4 t-brand-text opacity-80" />
                      )}
                    </div>
                    <div className="text-right">
                      <div className="text-xs font-extrabold whitespace-nowrap">{c.name}</div>
                      <div className="text-[10px] t-muted">{toFa(c.count)} کالا</div>
                    </div>
                  </Link>
                );
              })}
            </div>
          </section>
        )}

        {/* ریل پیشنهادهای شگفت‌انگیز و منتخب */}
        {spotlightProducts.length > 0 && (
          <section className="t-card p-4 sm:p-5 overflow-hidden">
            <div className="flex items-center justify-between gap-3 mb-3.5">
              <div className="flex items-center gap-2">
                <span className="w-8 h-8 rounded-xl bg-rose-500/15 text-rose-600 flex items-center justify-center">
                  <FireIcon className="w-4 h-4" />
                </span>
                <div>
                  <h2 className="text-sm sm:text-base font-black t-ink">پیشنهادهای شگفت‌انگیز و منتخب</h2>
                  <p className="text-[11px] t-muted">بیشترین تخفیف‌ها و پرفروش‌ترین انتخاب‌های این بخش</p>
                </div>
              </div>
              <Link
                href={link({ onSale: "1", sort: "discount" })}
                className="text-xs font-bold t-brand-text hover:underline inline-flex items-center gap-1 shrink-0"
              >
                همه تخفیف‌ها
                <ChevronIcon className="w-3.5 h-3.5 rotate-180" />
              </Link>
            </div>

            <div className="flex gap-3 overflow-x-auto no-scrollbar pb-1">
              {spotlightProducts.map((p) => (
                <Link
                  key={p.id}
                  href={`/products/${p.slug}`}
                  className="group w-44 sm:w-52 shrink-0 t-surface border t-border rounded-2xl p-2.5 hover:border-[var(--brand)] hover:shadow-md transition flex flex-col"
                >
                  <div className="relative aspect-[4/3] rounded-xl overflow-hidden t-surface-alt mb-2.5">
                    {p.images[0]?.url ? (
                      <Image
                        src={p.images[0].url}
                        alt={p.name}
                        fill
                        sizes="208px"
                        className="object-cover group-hover:scale-105 transition duration-500"
                      />
                    ) : (
                      <div className="w-full h-full flex items-center justify-center t-muted text-xs">
                        بدون تصویر
                      </div>
                    )}
                    {p.hasSale ? (
                      <span className="absolute top-2 right-2 bg-rose-600 text-white text-[10px] font-black px-2 py-0.5 t-badge shadow-xs">
                        {toFa(p.discountPct)}٪ تخفیف
                      </span>
                    ) : (
                      <span className="absolute top-2 right-2 t-brand-bg text-[10px] font-bold px-2 py-0.5 t-badge">
                        منتخب
                      </span>
                    )}
                  </div>
                  {p.brand && <span className="text-[10px] t-muted truncate">{p.brand}</span>}
                  <h3 className="text-xs font-bold t-ink line-clamp-2 min-h-[2.25rem] mt-0.5 group-hover:opacity-75 transition">
                    {p.name}
                  </h3>
                  <div className="mt-auto pt-2 flex items-end justify-between gap-1">
                    <div>
                      {p.hasSale && (
                        <div className="text-[10px] t-muted line-through">{toToman(p.price)}</div>
                      )}
                      <div className="text-xs sm:text-sm font-black t-brand-text">
                        {toToman(p.finalPrice)}
                      </div>
                    </div>
                  </div>
                </Link>
              ))}
            </div>
          </section>
        )}

        {/* چیپ‌های فیلترهای فعال */}
        <ActiveFilters filters={activeFilters} state={filterState} />

        {/* بدنه اصلی: سایدبار + نوار ابزار + شبکه محصولات */}
        <div className="flex flex-col lg:flex-row gap-6 items-start">
          <aside className="hidden lg:block lg:w-72 shrink-0 w-full">
            <ProductsSidebar
              categories={categories}
              brands={brands}
              state={filterState}
              priceRange={priceRange}
              activeFilterCount={activeFilters.length}
            />
          </aside>

          <div className="flex-1 min-w-0 w-full">
            {/* نوار ابزار مرتب‌سازی و فیلترهای سریع */}
            <div className="t-card p-3 mb-4 space-y-2.5">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="flex flex-wrap items-center gap-1.5 sm:gap-2">
                  <MobileFilterDrawer
                    categories={categories}
                    brands={brands}
                    state={filterState}
                    priceRange={priceRange}
                    activeFilterCount={activeFilters.length}
                  />
                  <Link
                    href={link({ inStock: inStock ? undefined : "1" })}
                    className={`h-9 px-3 t-btn text-xs font-bold flex items-center border transition ${
                      inStock
                        ? "bg-emerald-600 text-white border-emerald-600 shadow-xs"
                        : "t-surface t-border t-muted hover:text-[var(--ink)] hover:border-[var(--brand)]"
                    }`}
                  >
                    فقط موجودها
                  </Link>
                  <Link
                    href={link({ onSale: onSale ? undefined : "1" })}
                    className={`h-9 px-3 t-btn text-xs font-bold flex items-center border transition ${
                      onSale
                        ? "bg-rose-600 text-white border-rose-600 shadow-xs"
                        : "t-surface t-border t-muted hover:text-[var(--ink)] hover:border-[var(--brand)]"
                    }`}
                  >
                    تخفیف‌دارها
                  </Link>
                  <Link
                    href={link({ featured: featured ? undefined : "1" })}
                    className={`h-9 px-3 t-btn text-xs font-bold hidden sm:flex items-center gap-1 border transition ${
                      featured
                        ? "t-brand-bg border-transparent shadow-xs"
                        : "t-surface t-border t-muted hover:text-[var(--ink)] hover:border-[var(--brand)]"
                    }`}
                  >
                    <SparklesIcon className="w-3.5 h-3.5" />
                    منتخب‌ها
                  </Link>
                </div>

                {/* تغییر نمای شبکه‌ای / لیستی */}
                <div className="flex items-center border t-border t-btn overflow-hidden t-surface">
                  <Link
                    href={link({ view: undefined })}
                    className={`w-9 h-9 flex items-center justify-center transition ${
                      view === "grid" ? "t-brand-bg" : "t-muted hover:text-[var(--ink)]"
                    }`}
                    aria-label="نمای شبکه‌ای"
                    title="نمای شبکه‌ای"
                  >
                    <GridIcon className="w-4 h-4" />
                  </Link>
                  <Link
                    href={link({ view: "list" })}
                    className={`w-9 h-9 flex items-center justify-center transition ${
                      view === "list" ? "t-brand-bg" : "t-muted hover:text-[var(--ink)]"
                    }`}
                    aria-label="نمای لیستی"
                    title="نمای لیستی"
                  >
                    <ListIcon className="w-4 h-4" />
                  </Link>
                </div>
              </div>

              {/* ردیف مرتب‌سازی */}
              <div className="flex items-center gap-2 pt-2 border-t t-border">
                <span className="text-[11px] font-bold t-muted shrink-0 hidden sm:inline">مرتب‌سازی:</span>
                <div className="flex items-center gap-1.5 overflow-x-auto no-scrollbar">
                  {SORTS.map((s) => {
                    const isActive = sort === s.id;
                    return (
                      <Link
                        key={s.id}
                        href={link({ sort: s.id === "newest" ? undefined : s.id })}
                        className={`h-8 px-3 t-btn text-xs font-bold flex items-center whitespace-nowrap transition ${
                          isActive
                            ? "t-brand-bg shadow-xs"
                            : "t-surface-alt t-muted hover:text-[var(--ink)]"
                        }`}
                      >
                        {s.label}
                      </Link>
                    );
                  })}
                </div>
              </div>
            </div>

            <ProductsGrid
              category={category}
              q={q}
              brand={brand}
              rating={rating}
              sort={sort}
              min={min}
              max={max}
              inStock={inStock}
              onSale={onSale}
              featured={featured}
              page={sp.page}
              view={view}
            />
          </div>
        </div>

        {/* بازدیدهای اخیر مشتری */}
        <RecentlyViewedRail />

        {/* نوار تضمین و خدمات خرید */}
        <section className="grid grid-cols-2 lg:grid-cols-4 gap-3 pt-2">
          <div className="t-card p-4 flex items-center gap-3">
            <span className="w-10 h-10 rounded-xl t-accent-soft t-brand-text flex items-center justify-center shrink-0">
              <ShieldIcon className="w-5 h-5" />
            </span>
            <div className="min-w-0">
              <div className="text-xs font-black t-ink truncate">ضمانت اصالت کالا</div>
              <div className="text-[11px] t-muted truncate">تضمین کیفیت و سلامت فیزیکی</div>
            </div>
          </div>
          <div className="t-card p-4 flex items-center gap-3">
            <span className="w-10 h-10 rounded-xl t-accent-soft t-brand-text flex items-center justify-center shrink-0">
              <TruckIcon className="w-5 h-5" />
            </span>
            <div className="min-w-0">
              <div className="text-xs font-black t-ink truncate">ارسال سریع سراسری</div>
              <div className="text-[11px] t-muted truncate">بسته‌بندی ایمن و رهگیری لحظه‌ای</div>
            </div>
          </div>
          <div className="t-card p-4 flex items-center gap-3">
            <span className="w-10 h-10 rounded-xl t-accent-soft t-brand-text flex items-center justify-center shrink-0">
              <CreditCardIcon className="w-5 h-5" />
            </span>
            <div className="min-w-0">
              <div className="text-xs font-black t-ink truncate">پرداخت امن آنلاین</div>
              <div className="text-[11px] t-muted truncate">درگاه معتبر بانکی و کارت‌به‌کارت</div>
            </div>
          </div>
          <div className="t-card p-4 flex items-center gap-3">
            <span className="w-10 h-10 rounded-xl t-accent-soft t-brand-text flex items-center justify-center shrink-0">
              <PhoneIcon className="w-5 h-5" />
            </span>
            <div className="min-w-0">
              <div className="text-xs font-black t-ink truncate">پشتیبانی و مشاوره</div>
              <div className="text-[11px] t-muted truncate">پاسخگویی سریع پیش و پس از خرید</div>
            </div>
          </div>
        </section>
      </div>
    </CatalogCompareProvider>
  );
}
