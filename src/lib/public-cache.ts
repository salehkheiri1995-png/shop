import { db } from "@/lib/db";

const TTL = 60_000; // 60 ثانیه کش حافظه برای کاهش شدید کوئری‌های تکراری

type CategoryTreeItem = {
  id: string;
  name: string;
  slug: string;
  children: { id: string; name: string; slug: string }[];
};

let catCache: { data: CategoryTreeItem[]; at: number } | null = null;
let bannerCache: {
  data: Awaited<ReturnType<typeof db.banner.findMany>>;
  at: number;
} | null = null;

export async function getCachedCategoriesTree(): Promise<CategoryTreeItem[]> {
  if (catCache && Date.now() - catCache.at < TTL) return catCache.data;
  const data = await db.category.findMany({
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
  });
  catCache = { data, at: Date.now() };
  return data;
}

export async function getCachedActiveBanners() {
  if (bannerCache && Date.now() - bannerCache.at < TTL) return bannerCache.data;
  const data = await db.banner.findMany({
    where: { active: true },
    orderBy: [{ sortOrder: "asc" }, { createdAt: "desc" }],
  });
  bannerCache = { data, at: Date.now() };
  return data;
}

export function clearPublicCache() {
  catCache = null;
  bannerCache = null;
}
