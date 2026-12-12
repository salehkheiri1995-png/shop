import Link from "next/link";
import Image from "next/image";
import type { Metadata } from "next";
import { db } from "@/lib/db";
import { getSettings, setting, getSafeBaseUrl } from "@/lib/settings";
import { toFa } from "@/lib/format";
import { effectiveVendorPriorityScore, isVendorPriorityActive } from "@/lib/vendor";
import { CheckIcon, SearchIcon, StarIcon } from "@/components/icons";

export const dynamic = "force-dynamic";

export async function generateMetadata({
  searchParams,
}: {
  searchParams: Promise<{ q?: string }>;
}): Promise<Metadata> {
  const [{ q }, s] = await Promise.all([searchParams, getSettings()]);
  const storeName = setting(s, "store_name", "فروشگاه");
  const baseUrl = getSafeBaseUrl(s);
  const description = `مشاهده تمام فروشگاه‌ها و غرفه‌های اختصاصی فروشندگان تاییدشده در ${storeName}`;
  const canonical = `${baseUrl}/stores`;
  return {
    title: `فروشگاه‌ها و فروشندگان`,
    description,
    alternates: { canonical },
    robots: q ? { index: false, follow: true } : { index: true, follow: true },
    openGraph: {
      siteName: storeName,
      locale: "fa_IR",
      title: `فروشگاه‌ها و فروشندگان | ${storeName}`,
      description,
      url: canonical,
    },
    twitter: { card: "summary_large_image", title: `فروشگاه‌ها و فروشندگان | ${storeName}`, description },
  };
}

export default async function StoresDirectoryPage({
  searchParams,
}: {
  searchParams: Promise<{ q?: string }>;
}) {
  const { q: rawQ } = await searchParams;
  const q = rawQ?.trim() ?? "";

  const [s, vendors] = await Promise.all([
    getSettings(),
    db.vendor.findMany({
      where: {
        status: "APPROVED",
        ...(q
          ? {
              OR: [
                { name: { contains: q, mode: "insensitive" } },
                { tagline: { contains: q, mode: "insensitive" } },
                { city: { contains: q, mode: "insensitive" } },
              ],
            }
          : {}),
      },
      include: {
        products: {
          where: { active: true },
          select: {
            id: true,
            name: true,
            slug: true,
            images: { select: { url: true }, orderBy: { sortOrder: "asc" }, take: 1 },
            reviews: { where: { status: "APPROVED" }, select: { rating: true } },
          },
          orderBy: { createdAt: "desc" },
        },
      },
      orderBy: [{ isFeatured: "desc" }, { priorityRank: "desc" }, { isVerified: "desc" }, { createdAt: "desc" }],
    }),
  ]);

  const sortedVendors = [...vendors].sort(
    (a, b) => effectiveVendorPriorityScore(b) - effectiveVendorPriorityScore(a)
  );
  const storeName = setting(s, "store_name", "فروشگاه");

  return (
    <div className="max-w-7xl mx-auto px-4 py-8 space-y-6">
      {/* هدر دایرکتوری فروشگاه‌ها */}
      <section className="t-card p-6 sm:p-8 flex flex-col lg:flex-row lg:items-center justify-between gap-6">
        <div className="space-y-2 max-w-2xl">
          <div className="text-[11px] font-bold t-brand-text">مارکت‌پلیس {storeName}</div>
          <h1 className="text-2xl sm:text-3xl font-black t-ink">فروشگاه‌ها و غرفه‌های اختصاصی</h1>
          <p className="text-sm t-muted leading-7">
            هر فروشنده فروشگاه مستقل خودش را دارد و هم‌زمان تمام کالاهایشان با ضمانت اصالت در سایت اصلی قابل خرید هستند.
          </p>
        </div>

        <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-3 shrink-0">
          <form action="/stores" className="relative">
            <input
              name="q"
              defaultValue={q}
              placeholder="جستجوی فروشگاه یا شهر..."
              className="w-full sm:w-64 h-11 pr-10 pl-3 t-btn border t-border t-surface t-ink text-sm"
            />
            <SearchIcon className="w-4 h-4 t-muted absolute right-3 top-1/2 -translate-y-1/2" />
          </form>
          <Link
            href="/seller/register"
            className="h-11 px-5 t-btn t-brand-bg text-xs sm:text-sm font-black flex items-center justify-center transition whitespace-nowrap"
          >
            + فروشگاه خودتان را بسازید
          </Link>
        </div>
      </section>

      {/* شبکه کارت فروشگاه‌ها */}
      {sortedVendors.length === 0 ? (
        <div className="t-card p-12 text-center space-y-3">
          <div className="text-base font-black t-ink">
            {q ? `فروشگاهی با عبارت «${q}» یافت نشد` : "هنوز فروشگاهی ثبت نشده است"}
          </div>
          <Link href="/seller/register" className="inline-block t-brand-bg t-btn px-6 py-2.5 text-xs font-bold">
            اولین فروشنده شوید
          </Link>
        </div>
      ) : (
        <div className="grid sm:grid-cols-2 lg:grid-cols-3 gap-5">
          {sortedVendors.map((v) => {
            const allRatings = v.products.flatMap((p) => p.reviews.map((r) => r.rating));
            const avgRating =
              allRatings.length > 0 ? allRatings.reduce((a, b) => a + b, 0) / allRatings.length : 0;
            const previewProds = v.products.slice(0, 3);
            const isPriority = isVendorPriorityActive(v);

            return (
              <article
                key={v.id}
                className={`t-card overflow-hidden flex flex-col hover:shadow-lg transition ${
                  isPriority ? "ring-2 ring-amber-400/80" : ""
                }`}
              >
                {/* کاور اختصاصی غرفه */}
                <Link
                  href={`/stores/${v.slug}`}
                  className="relative h-28 block overflow-hidden"
                  style={{ backgroundColor: v.accentColor || "#18181b" }}
                >
                  {v.banner && (
                    <>
                      <Image src={v.banner} alt={v.name} fill sizes="420px" className="object-cover" />
                      <div className="absolute inset-0 bg-gradient-to-t from-black/55 via-black/15 to-transparent" />
                    </>
                  )}
                  {isPriority && (
                    <span className="absolute top-3 right-3 bg-amber-500 text-white text-[10px] font-black px-2.5 py-1 rounded-full shadow-sm">
                      ★ {v.promotionLabel || "غرفه برگزیده"}
                    </span>
                  )}
                  {v.city && (
                    <span className="absolute top-3 left-3 bg-black/45 backdrop-blur-sm text-white text-[10px] font-bold px-2.5 py-1 rounded-full">
                      {v.city}
                    </span>
                  )}
                </Link>

                <div className="p-5 flex-1 flex flex-col gap-4">
                  <div className="flex items-start gap-3 -mt-10 relative z-10">
                    <Link
                      href={`/stores/${v.slug}`}
                      className="relative w-14 h-14 rounded-2xl bg-white border-2 border-white shadow-md overflow-hidden flex items-center justify-center font-black text-lg text-slate-900 shrink-0"
                    >
                      {v.logo ? (
                        <Image src={v.logo} alt={v.name} fill sizes="56px" className="object-contain p-1" />
                      ) : (
                        v.name.charAt(0)
                      )}
                    </Link>
                    <div className="pt-6 min-w-0 flex-1">
                      <Link href={`/stores/${v.slug}`} className="flex items-center gap-1.5 group">
                        <h2 className="font-black text-base t-ink group-hover:opacity-75 truncate">{v.name}</h2>
                        {v.isVerified && (
                          <span
                            title="فروشگاه تاییدشده"
                            className="w-4 h-4 rounded-full bg-emerald-600 text-white flex items-center justify-center shrink-0"
                          >
                            <CheckIcon className="w-2.5 h-2.5" />
                          </span>
                        )}
                      </Link>
                      {v.tagline && <p className="text-xs t-muted line-clamp-1 mt-0.5">{v.tagline}</p>}
                    </div>
                  </div>

                  {/* پیش‌نمایش ۳ محصول این فروشگاه */}
                  {previewProds.length > 0 && (
                    <div className="grid grid-cols-3 gap-2">
                      {previewProds.map((p) => (
                        <Link
                          key={p.id}
                          href={`/products/${p.slug}`}
                          className="relative aspect-square rounded-xl overflow-hidden t-surface-alt border t-border block"
                        >
                          {p.images[0]?.url && (
                            <Image src={p.images[0].url} alt={p.name} fill sizes="120px" className="object-cover" />
                          )}
                        </Link>
                      ))}
                    </div>
                  )}

                  <div
                    className="mt-auto pt-3 border-t flex items-center justify-between text-xs"
                    style={{ borderColor: "var(--border-color)" }}
                  >
                    <div className="flex items-center gap-3 t-muted">
                      <span>
                        <strong className="t-ink">{toFa(v.products.length)}</strong> کالا
                      </span>
                      {avgRating > 0 && (
                        <span className="inline-flex items-center gap-1 text-amber-500 font-bold">
                          <StarIcon className="w-3.5 h-3.5 fill-current" />
                          {toFa(avgRating.toFixed(1))}
                        </span>
                      )}
                    </div>
                    <Link href={`/stores/${v.slug}`} className="font-black t-brand-text hover:underline">
                      ورود به فروشگاه ←
                    </Link>
                  </div>
                </div>
              </article>
            );
          })}
        </div>
      )}
    </div>
  );
}
