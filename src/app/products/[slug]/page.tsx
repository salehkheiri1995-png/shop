import Link from "next/link";
import { notFound } from "next/navigation";
import type { Metadata } from "next";
import { db } from "@/lib/db";
import { toFa, toToman, formatDate } from "@/lib/format";
import { getSession } from "@/lib/auth";
import { getSettings, setting, getSafeBaseUrl } from "@/lib/settings";
import { effectivePrice } from "@/lib/price";
import { PUBLIC_VENDOR_PRODUCT_FILTER } from "@/lib/vendor";
import ProductGallery from "@/components/product-gallery";
import AddToCartButton from "@/components/add-to-cart-button";
import ReviewForm from "@/components/review-form";
import ProductCard from "@/components/product-card";
import WishlistButton from "@/components/wishlist-button";
import ShareButton from "@/components/share-button";
import JsonLd from "@/components/json-ld";
import ProductTabs from "@/components/product-tabs";
import ReviewBreakdown from "@/components/review-breakdown";
import ViewTracker from "@/components/view-tracker";
import RecentlyViewedRail from "@/components/recently-viewed-rail";
import { StarIcon, TruckIcon, ShieldIcon, ChevronIcon, CheckIcon, ClockIcon } from "@/components/icons";

export const dynamic = "force-dynamic";

export async function generateMetadata({
  params,
}: {
  params: Promise<{ slug: string }>;
}): Promise<Metadata> {
  const { slug: rawSlug } = await params;
  let slug = rawSlug;
  try {
    slug = decodeURIComponent(rawSlug);
  } catch {}
  const [product, s] = await Promise.all([
    db.product.findUnique({
      where: { slug },
      include: {
        images: { select: { url: true, alt: true }, orderBy: { sortOrder: "asc" }, take: 1 },
        category: { select: { name: true } },
        vendor: { select: { status: true } },
      },
    }),
    getSettings(),
  ]);
  if (!product || !product.active) return {};
  if (product.vendor && product.vendor.status !== "APPROVED") return {};
  const baseUrl = getSafeBaseUrl(s);
  const canonical = `${baseUrl}/products/${encodeURIComponent(product.slug)}`;
  const ogImg = product.images[0]?.url
    ? product.images[0].url.startsWith("http")
      ? product.images[0].url
      : `${baseUrl}${product.images[0].url}`
    : undefined;
  const desc = product.description?.slice(0, 160) || `خرید آنلاین ${product.name} با بهترین قیمت و ضمانت اصالت`;

  return {
    title: product.name,
    description: desc,
    alternates: { canonical },
    openGraph: {
      title: product.name,
      description: desc,
      url: canonical,
      type: "website",
      images: ogImg ? [{ url: ogImg, width: 800, height: 800, alt: product.images[0]?.alt || product.name }] : undefined,
    },
    twitter: {
      card: "summary_large_image",
      title: product.name,
      description: desc,
      images: ogImg ? [ogImg] : undefined,
    },
    keywords: [product.name, product.brand, product.category?.name].filter(Boolean).join("، "),
  };
}

export default async function ProductPage({
  params,
}: {
  params: Promise<{ slug: string }>;
}) {
  const { slug: rawSlug } = await params;
  let slug = rawSlug;
  try {
    slug = decodeURIComponent(rawSlug);
  } catch {}

  const product = await db.product.findUnique({
    where: { slug },
    include: {
      images: { orderBy: { sortOrder: "asc" } },
      category: { include: { parent: true } },
      vendor: {
        select: {
          id: true,
          name: true,
          slug: true,
          logo: true,
          city: true,
          accentColor: true,
          status: true,
          isVerified: true,
          shippingFee: true,
          freeShippingThreshold: true,
          shippingNote: true,
        },
      },
      reviews: {
        where: { status: "APPROVED" },
        include: { user: { select: { name: true } } },
        orderBy: { createdAt: "desc" },
      },
      questions: {
        where: { status: "APPROVED" },
        include: { user: { select: { name: true } } },
        orderBy: { createdAt: "desc" },
      },
    },
  });

  if (!product || !product.active) notFound();
  if (product.vendor && product.vendor.status !== "APPROVED") notFound();

  const [session, s] = await Promise.all([getSession(), getSettings()]);
  const storeName = setting(s, "store_name", "فروشگاه");
  const baseUrl = getSafeBaseUrl(s);
  const price = effectivePrice(product.price, product.salePrice);
  const hasSale = Boolean(product.salePrice && product.salePrice > 0 && product.salePrice < product.price);
  const avgRating =
    product.reviews.length > 0
      ? product.reviews.reduce((sum, r) => sum + r.rating, 0) / product.reviews.length
      : 0;

  const [related, purchased, isWishlisted] = await Promise.all([
    db.product.findMany({
      where: { active: true, categoryId: product.categoryId, id: { not: product.id }, ...PUBLIC_VENDOR_PRODUCT_FILTER },
      include: {
        images: { select: { url: true }, orderBy: { sortOrder: "asc" } },
        reviews: { where: { status: "APPROVED" }, select: { rating: true } },
        vendor: { select: { name: true, slug: true, isVerified: true } },
      },
      take: 4,
    }),
    session
      ? db.orderItem.findFirst({
          where: {
            productId: product.id,
            order: { userId: session.id, status: { in: ["PAID", "SHIPPED", "DELIVERED"] } },
          },
        })
      : Promise.resolve(null),
    session
      ? db.wishlistItem
          .findUnique({ where: { userId_productId: { userId: session.id, productId: product.id } } })
          .then(Boolean)
      : Promise.resolve(false),
  ]);

  const relatedWithAvg = related.map((p) => ({
    ...p,
    _avg: {
      rating: p.reviews.length > 0 ? p.reviews.reduce((sum, r) => sum + r.rating, 0) / p.reviews.length : null,
    },
    _count: { reviews: p.reviews.length },
  }));

  const specs = Array.isArray(product.specs)
    ? (product.specs as { label: string; value: string }[])
    : [];

  const savings = hasSale ? product.price - price : 0;
  const effectiveShippingFee = product.vendor
    ? Math.max(0, product.vendor.shippingFee)
    : Math.max(0, Number(setting(s, "shipping_fee", "45000")) || 0);
  const freeShippingMin = product.vendor
    ? Math.max(0, product.vendor.freeShippingThreshold)
    : Math.max(0, Number(setting(s, "free_shipping_min", "3000000")) || 0);
  const qualifiesFreeShipping =
    effectiveShippingFee === 0 || (freeShippingMin > 0 && price >= freeShippingMin);

  return (
    <div className="t-container py-6 pb-40 lg:pb-10">
      <ViewTracker productId={product.id} />
      <JsonLd
        data={{
          "@context": "https://schema.org",
          "@graph": [
            {
              "@type": "Product",
              name: product.name,
              sku: product.sku ?? undefined,
              description: product.description ?? undefined,
              image: product.images.map((i) => (i.url.startsWith("http") ? i.url : `${baseUrl}${i.url}`)),
              url: `${baseUrl}/products/${encodeURIComponent(product.slug)}`,
              offers: {
                "@type": "Offer",
                url: `${baseUrl}/products/${encodeURIComponent(product.slug)}`,
                priceCurrency: "IRR",
                price: price * 10,
                itemCondition: "https://schema.org/NewCondition",
                availability: product.stock > 0 ? "https://schema.org/InStock" : "https://schema.org/OutOfStock",
                priceValidUntil: new Date(Date.now() + 30 * 86_400_000).toISOString().slice(0, 10),
                seller: {
                  "@type": "Organization",
                  name: product.vendor?.name || storeName,
                },
              },
              brand: { "@type": "Brand", name: product.brand || storeName },
              aggregateRating:
                avgRating > 0
                  ? {
                      "@type": "AggregateRating",
                      ratingValue: avgRating.toFixed(1),
                      reviewCount: product.reviews.length,
                    }
                  : undefined,
              ...(product.reviews.length > 0
                ? {
                    review: product.reviews.slice(0, 5).map((r) => ({
                      "@type": "Review",
                      author: { "@type": "Person", name: r.user.name },
                      datePublished: r.createdAt.toISOString().slice(0, 10),
                      ...(r.comment ? { reviewBody: r.comment } : {}),
                      reviewRating: { "@type": "Rating", ratingValue: r.rating, bestRating: 5, worstRating: 1 },
                    })),
                  }
                : {}),
            },
            {
              "@type": "BreadcrumbList",
              itemListElement: [
                { "@type": "ListItem", position: 1, name: "خانه", item: baseUrl },
                { "@type": "ListItem", position: 2, name: "محصولات", item: `${baseUrl}/products` },
                ...(product.category?.parent
                  ? [
                      {
                        "@type": "ListItem",
                        position: 3,
                        name: product.category.parent.name,
                        item: `${baseUrl}/products?category=${encodeURIComponent(product.category.parent.slug)}`,
                      },
                      {
                        "@type": "ListItem",
                        position: 4,
                        name: product.category.name,
                        item: `${baseUrl}/products?category=${encodeURIComponent(product.category.slug)}`,
                      },
                      {
                        "@type": "ListItem",
                        position: 5,
                        name: product.name,
                        item: `${baseUrl}/products/${encodeURIComponent(product.slug)}`,
                      },
                    ]
                  : product.category
                  ? [
                      {
                        "@type": "ListItem",
                        position: 3,
                        name: product.category.name,
                        item: `${baseUrl}/products?category=${encodeURIComponent(product.category.slug)}`,
                      },
                      {
                        "@type": "ListItem",
                        position: 4,
                        name: product.name,
                        item: `${baseUrl}/products/${encodeURIComponent(product.slug)}`,
                      },
                    ]
                  : [
                      {
                        "@type": "ListItem",
                        position: 3,
                        name: product.name,
                        item: `${baseUrl}/products/${encodeURIComponent(product.slug)}`,
                      },
                    ]),
              ],
            },
            ...(product.questions.filter((q) => q.answer).length > 0
              ? [
                  {
                    "@type": "FAQPage",
                    mainEntity: product.questions
                      .filter((q) => q.answer)
                      .map((q) => ({
                        "@type": "Question",
                        name: q.question,
                        acceptedAnswer: { "@type": "Answer", text: q.answer },
                      })),
                  },
                ]
              : []),
          ],
        }}
      />

      {/* Breadcrumb */}
      <nav className="flex items-center gap-1.5 text-xs sm:text-sm t-muted mb-5 flex-wrap">
        <Link href="/" className="hover:text-[var(--brand)] transition">خانه</Link>
        <ChevronIcon className="w-3 h-3 rotate-180 opacity-60" />
        <Link href="/products" className="hover:text-[var(--brand)] transition">محصولات</Link>
        {product.category && (
          <>
            <ChevronIcon className="w-3 h-3 rotate-180 opacity-60" />
            <Link href={`/products?category=${product.category.slug}`} className="hover:text-[var(--brand)] transition">
              {product.category.name}
            </Link>
          </>
        )}
        <ChevronIcon className="w-3 h-3 rotate-180 opacity-60" />
        <span className="t-ink font-bold truncate max-w-[220px]">{product.name}</span>
      </nav>

      {/* Main product section */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-8 lg:gap-10 t-card p-5 sm:p-8">
        <ProductGallery images={product.images} name={product.name} />

        <div className="flex flex-col">
          <div className="flex items-center gap-2 flex-wrap mb-2">
            {product.category && (
              <Link
                href={`/products?category=${product.category.slug}`}
                className="text-xs t-accent-soft t-brand-text font-bold px-2.5 py-0.5 t-badge hover:opacity-80 transition"
              >
                {product.category.name}
              </Link>
            )}
            {product.brand && (
              <Link
                href={`/products?brand=${encodeURIComponent(product.brand)}`}
                className="text-xs t-surface-alt border t-border t-muted hover:text-[var(--ink)] font-bold px-2.5 py-0.5 t-badge transition"
              >
                برند: {product.brand}
              </Link>
            )}
            {product.sku && (
              <span className="text-[11px] t-muted font-mono mr-auto" dir="ltr">
                SKU: {product.sku}
              </span>
            )}
          </div>

          <h1 className="text-xl sm:text-2xl font-black t-ink mb-3 leading-8">{product.name}</h1>

          {product.vendor && (
            <Link
              href={`/stores/${product.vendor.slug}`}
              className="mb-4 p-3 rounded-2xl border t-border t-surface-alt hover:border-[var(--brand)] transition flex items-center justify-between gap-3"
            >
              <div className="flex items-center gap-2.5 min-w-0">
                <span
                  className="w-9 h-9 rounded-xl flex items-center justify-center font-black text-white text-sm shrink-0 overflow-hidden"
                  style={{ backgroundColor: product.vendor.accentColor || "var(--brand)" }}
                >
                  {product.vendor.name.charAt(0)}
                </span>
                <div className="min-w-0">
                  <div className="text-[11px] t-muted">فروشنده این کالا</div>
                  <div className="text-xs font-black t-ink flex items-center gap-1 truncate">
                    <span className="truncate">{product.vendor.name}</span>
                    {product.vendor.isVerified && (
                      <span className="w-3.5 h-3.5 rounded-full bg-emerald-600 text-white inline-flex items-center justify-center shrink-0">
                        <CheckIcon className="w-2.5 h-2.5" />
                      </span>
                    )}
                    {product.vendor.city && <span className="t-muted font-normal">• {product.vendor.city}</span>}
                  </div>
                </div>
              </div>
              <span className="text-xs font-black t-brand-text shrink-0">مشاهده فروشگاه ←</span>
            </Link>
          )}

          <div className="flex items-center gap-3 mb-4 flex-wrap">
            <div className="flex text-amber-400" dir="ltr">
              {[1, 2, 3, 4, 5].map((n) => (
                <StarIcon key={n} className={`w-4 h-4 ${n <= Math.round(avgRating) ? "fill-current" : "opacity-25"}`} />
              ))}
            </div>
            <span className="text-sm t-muted">
              {avgRating > 0 ? toFa(avgRating.toFixed(1)) : "بدون امتیاز"}
            </span>
            {product.reviews.length > 0 && (
              <a href="#reviews" className="text-sm t-brand-text font-bold hover:underline">
                ({toFa(product.reviews.length)} نظر)
              </a>
            )}
            <span className="t-muted opacity-40">|</span>
            <span className="text-xs sm:text-sm t-muted">{toFa(product.views)} بازدید</span>
          </div>

          <div className="t-surface-alt rounded-2xl p-5 mb-5 border t-border">
            <div className="flex items-end gap-3 mb-1 flex-wrap">
              <div className="text-2xl sm:text-3xl font-black t-brand-text">{toToman(price)}</div>
              {hasSale && <div className="text-base t-muted line-through mb-1">{toToman(product.price)}</div>}
            </div>
            {hasSale && (
              <div className="flex items-center gap-2 mb-3">
                <span className="bg-rose-600 text-white text-xs font-bold px-2 py-0.5 t-badge">
                  {toFa(Math.round(((product.price - price) / product.price) * 100))}٪ تخفیف
                </span>
                <span className="text-sm text-emerald-600 font-bold">صرفه‌جویی {toToman(savings)}</span>
              </div>
            )}

            <div className="flex items-center gap-4 text-sm flex-wrap">
              {product.stock > 0 ? (
                <>
                  <span className="flex items-center gap-1.5 text-emerald-600 font-bold">
                    <CheckIcon className="w-4 h-4" /> موجود در انبار
                  </span>
                  <span className="t-muted text-xs">({toFa(product.stock)} عدد آماده ارسال)</span>
                </>
              ) : (
                <span className="text-rose-600 font-bold">در حال حاضر ناموجود است</span>
              )}
            </div>

            {product.stock > 0 && product.stock <= product.lowStockThreshold && (
              <div className="flex items-center gap-1.5 text-xs text-amber-600 mt-2 font-bold">
                <ClockIcon className="w-3.5 h-3.5" />
                تنها {toFa(product.stock)} عدد در انبار باقی مانده
              </div>
            )}

            {product.stock > 0 && (
              <div className="mt-3 pt-3 border-t t-border space-y-1 text-xs">
                <div className="flex items-center gap-2">
                  <TruckIcon className="w-4 h-4 t-brand-text shrink-0" />
                  {qualifiesFreeShipping ? (
                    <span className="font-bold text-emerald-600">
                      این کالا شامل ارسال رایگان {product.vendor ? `از فروشگاه ${product.vendor.name}` : "به سراسر کشور"} است!
                    </span>
                  ) : (
                    <span className="t-muted">
                      هزینه ارسال{product.vendor ? ` (${product.vendor.name})` : ""}:{" "}
                      <strong className="t-ink font-bold">{toToman(effectiveShippingFee)}</strong>
                      {freeShippingMin > 0 && (
                        <>
                          {" "}— رایگان برای خرید بالای{" "}
                          <strong className="t-ink font-bold">{toToman(freeShippingMin)}</strong>
                        </>
                      )}
                    </span>
                  )}
                </div>
                {product.vendor?.shippingNote && (
                  <div className="text-[11px] t-muted pr-6">{product.vendor.shippingNote}</div>
                )}
              </div>
            )}
          </div>

          <AddToCartButton productId={product.id} stock={product.stock} showQuantity />

          <div className="flex items-center gap-2 mt-3">
            <WishlistButton productId={product.id} initialWished={isWishlisted} size="md" />
            <ShareButton name={product.name} />
          </div>

          <div className="grid grid-cols-2 gap-2.5 mt-5">
            <div className="flex items-center gap-2.5 t-surface-alt border t-border rounded-xl p-3 text-xs font-bold t-ink">
              <TruckIcon className="w-5 h-5 t-brand-text shrink-0" />
              <span>ارسال سریع به سراسر کشور</span>
            </div>
            <div className="flex items-center gap-2.5 t-surface-alt border t-border rounded-xl p-3 text-xs font-bold t-ink">
              <ShieldIcon className="w-5 h-5 t-brand-text shrink-0" />
              <span>ضمانت اصالت کالا</span>
            </div>
            <div className="flex items-center gap-2.5 t-surface-alt border t-border rounded-xl p-3 text-xs font-bold t-ink">
              <CheckIcon className="w-5 h-5 t-brand-text shrink-0" />
              <span>پرداخت امن و مطمئن</span>
            </div>
            <div className="flex items-center gap-2.5 t-surface-alt border t-border rounded-xl p-3 text-xs font-bold t-ink">
              <ClockIcon className="w-5 h-5 t-brand-text shrink-0" />
              <span>۷ روز ضمانت بازگشت</span>
            </div>
          </div>
        </div>
      </div>

      {/* Tabs: Description, Specs & Q&A */}
      <div className="mt-8 t-card p-5 sm:p-6">
        <ProductTabs
          description={product.description}
          specs={specs}
          productId={product.id}
          slug={product.slug}
          isLoggedIn={Boolean(session)}
          questions={product.questions.map((q) => ({
            id: q.id,
            question: q.question,
            answer: q.answer,
            userName: q.user.name,
            createdAt: q.createdAt.toISOString(),
          }))}
        />
      </div>

      {/* Reviews section */}
      <div id="reviews" className="mt-8 scroll-mt-24">
        <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
          <div className="lg:col-span-2 space-y-4">
            <h2 className="text-xl font-black t-ink">
              نظرات کاربران ({toFa(product.reviews.length)})
            </h2>

            {product.reviews.length > 0 && <ReviewBreakdown reviews={product.reviews} avgRating={avgRating} />}

            {product.reviews.length === 0 ? (
              <div className="t-card p-10 text-center">
                <div className="text-4xl mb-3">💬</div>
                <div className="t-muted text-sm">هنوز نظری ثبت نشده است.</div>
              </div>
            ) : (
              <div className="space-y-3">
                {product.reviews.map((r) => (
                  <div key={r.id} className="t-card p-5 space-y-3">
                    <div className="flex items-center justify-between">
                      <div className="flex items-center gap-3">
                        <div className="w-9 h-9 rounded-full t-accent-soft t-brand-text flex items-center justify-center text-sm font-bold">
                          {r.user.name.charAt(0)}
                        </div>
                        <div>
                          <div className="flex items-center gap-2">
                            <span className="font-bold t-ink text-sm">{r.user.name}</span>
                            {r.isVerifiedPurchase && (
                              <span className="px-2 py-0.5 rounded-full bg-emerald-500/15 text-emerald-700 text-[10px] font-bold">
                                خریدار تاییدشده ✓
                              </span>
                            )}
                          </div>
                          <div className="text-xs t-muted">{formatDate(r.createdAt)}</div>
                        </div>
                      </div>
                      <div className="flex text-amber-400" dir="ltr">
                        {[1, 2, 3, 4, 5].map((n) => (
                          <StarIcon key={n} className={`w-3.5 h-3.5 ${n <= r.rating ? "fill-current" : "opacity-25"}`} />
                        ))}
                      </div>
                    </div>
                    {r.comment && <p className="text-sm t-muted leading-7">{r.comment}</p>}
                    {r.adminReply && (
                      <div className="t-accent-soft border border-[var(--brand)]/20 rounded-xl p-3 text-xs t-ink">
                        <strong className="t-brand-text">پاسخ فروشگاه:</strong> {r.adminReply}
                      </div>
                    )}
                  </div>
                ))}
              </div>
            )}
          </div>

          <div>
            {session ? (
              purchased ? (
                <ReviewForm productId={product.id} />
              ) : (
                <div className="t-card p-5 text-sm t-muted leading-7 sticky top-24 text-center">
                  <div className="text-3xl mb-3">📝</div>
                  برای ثبت نظر، ابتدا باید این محصول را خریداری کرده باشید.
                </div>
              )
            ) : (
              <div className="t-card p-5 text-sm t-muted sticky top-24 text-center">
                برای ثبت نظر{" "}
                <Link href={`/account/login?next=${encodeURIComponent(`/products/${slug}`)}`} className="t-brand-text font-bold hover:underline">
                  وارد حساب
                </Link>{" "}
                خود شوید.
              </div>
            )}
          </div>
        </div>
      </div>

      {/* Related products */}
      {relatedWithAvg.length > 0 && (
        <div className="mt-10">
          <h2 className="text-xl font-black t-ink mb-4">محصولات مشابه</h2>
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-4">
            {relatedWithAvg.map((p) => (
              <ProductCard key={p.id} product={p} />
            ))}
          </div>
        </div>
      )}

      {/* Recently viewed */}
      <div className="mt-8">
        <RecentlyViewedRail />
      </div>

      {/* Mobile sticky add to cart — قرارگیری با فاصله امن بالای منوی شناور موبایل */}
      {product.stock > 0 && (
        <div className="fixed bottom-[86px] inset-x-3 t-surface/95 backdrop-blur-md border t-border rounded-2xl p-2.5 lg:hidden z-[42] shadow-[0_10px_30px_-8px_rgba(15,23,42,0.28)]">
          <div className="flex items-center gap-3">
            <div className="shrink-0 pr-1">
              <div className="text-sm font-black t-brand-text leading-tight">{toToman(price)}</div>
              {hasSale && (
                <div className="text-[10px] text-rose-600 font-bold">
                  {toFa(Math.round(((product.price - price) / product.price) * 100))}٪ تخفیف
                </div>
              )}
            </div>
            <div className="flex-1">
              <AddToCartButton productId={product.id} stock={product.stock} compact />
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
