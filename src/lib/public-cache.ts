import { db } from "@/lib/db";
import { PUBLIC_VENDOR_PRODUCT_FILTER, effectiveVendorPriorityScore } from "@/lib/vendor";

const TTL = 60_000; // 60 ثانیه کش حافظه برای کاهش شدید کوئری‌های تکراری و TTFB

type CategoryTreeItem = {
  id: string;
  name: string;
  slug: string;
  children: { id: string; name: string; slug: string }[];
};

let catCache: { data: CategoryTreeItem[]; at: number } | null = null;
let catInFlight: Promise<CategoryTreeItem[]> | null = null;

let bannerCache: {
  data: Awaited<ReturnType<typeof db.banner.findMany>>;
  at: number;
} | null = null;
let bannerInFlight: Promise<Awaited<ReturnType<typeof db.banner.findMany>>> | null = null;

async function fetchHomeData() {
  const [featuredRaw, latestRaw, categories, banners, topVendors] = await Promise.all([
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

  return { featuredRaw, latestRaw, categories, banners, topVendors, sortedTopVendors };
}

type HomeDataPayload = Awaited<ReturnType<typeof fetchHomeData>>;
let homeCache: { data: HomeDataPayload; at: number } | null = null;
let homeInFlight: Promise<HomeDataPayload> | null = null;

export async function getCachedHomeData(): Promise<HomeDataPayload> {
  if (homeCache && Date.now() - homeCache.at < TTL) return homeCache.data;
  if (homeInFlight) return homeInFlight;
  homeInFlight = fetchHomeData()
    .then((data) => {
      homeCache = { data, at: Date.now() };
      return data;
    })
    .finally(() => {
      homeInFlight = null;
    });
  return homeInFlight;
}

export async function getCachedCategoriesTree(): Promise<CategoryTreeItem[]> {
  if (catCache && Date.now() - catCache.at < TTL) return catCache.data;
  if (catInFlight) return catInFlight;
  catInFlight = db.category
    .findMany({
      where: { parentId: null, vendorId: null },
      orderBy: [{ sortOrder: "asc" }, { name: "asc" }],
      select: {
        id: true,
        name: true,
        slug: true,
        children: {
          where: { vendorId: null },
          orderBy: [{ sortOrder: "asc" }, { name: "asc" }],
          select: { id: true, name: true, slug: true },
        },
      },
    })
    .then((data) => {
      catCache = { data, at: Date.now() };
      return data;
    })
    .finally(() => {
      catInFlight = null;
    });
  return catInFlight;
}

export async function getCachedActiveBanners() {
  if (bannerCache && Date.now() - bannerCache.at < TTL) return bannerCache.data;
  if (bannerInFlight) return bannerInFlight;
  bannerInFlight = db.banner
    .findMany({
      where: { active: true },
      orderBy: [{ sortOrder: "asc" }, { createdAt: "desc" }],
    })
    .then((data) => {
      bannerCache = { data, at: Date.now() };
      return data;
    })
    .finally(() => {
      bannerInFlight = null;
    });
  return bannerInFlight;
}

export function clearPublicCache() {
  catCache = null;
  bannerCache = null;
  homeCache = null;
}
