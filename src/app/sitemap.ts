import { getSettings, getSafeBaseUrl } from "@/lib/settings";
import { db } from "@/lib/db";
import { PUBLIC_VENDOR_PRODUCT_FILTER } from "@/lib/vendor";
import type { MetadataRoute } from "next";

export const dynamic = "force-dynamic";

export default async function sitemap(): Promise<MetadataRoute.Sitemap> {
  let baseUrl = "http://localhost:3000";
  let products: { slug: string; updatedAt: Date }[] = [];
  let categories: { slug: string }[] = [];
  let vendors: { slug: string; updatedAt: Date }[] = [];

  try {
    const s = await getSettings();
    baseUrl = getSafeBaseUrl(s);

    [products, categories, vendors] = await Promise.all([
      db.product.findMany({
        where: { active: true, ...PUBLIC_VENDOR_PRODUCT_FILTER },
        select: { slug: true, updatedAt: true },
        orderBy: { updatedAt: "desc" },
      }),
      db.category.findMany({
        where: { vendorId: null },
        select: { slug: true },
        orderBy: { name: "asc" },
      }),
      db.vendor.findMany({
        where: { status: "APPROVED" },
        select: { slug: true, updatedAt: true },
        orderBy: { updatedAt: "desc" },
      }),
    ]);
  } catch {
    // fallback
  }

  const now = new Date();
  const staticPages: MetadataRoute.Sitemap = [
    { url: baseUrl, lastModified: now, changeFrequency: "daily", priority: 1 },
    { url: `${baseUrl}/products`, lastModified: now, changeFrequency: "daily", priority: 0.9 },
    { url: `${baseUrl}/stores`, lastModified: now, changeFrequency: "daily", priority: 0.9 },
    { url: `${baseUrl}/seller/register`, lastModified: now, changeFrequency: "monthly", priority: 0.6 },
    { url: `${baseUrl}/contact`, lastModified: now, changeFrequency: "monthly", priority: 0.5 },
    { url: `${baseUrl}/about`, lastModified: now, changeFrequency: "monthly", priority: 0.4 },
    { url: `${baseUrl}/terms`, lastModified: now, changeFrequency: "monthly", priority: 0.3 },
    { url: `${baseUrl}/privacy`, lastModified: now, changeFrequency: "monthly", priority: 0.3 },
  ];

  const storePages: MetadataRoute.Sitemap = vendors.map((v) => ({
    url: `${baseUrl}/stores/${encodeURIComponent(v.slug)}`,
    lastModified: v.updatedAt,
    changeFrequency: "weekly" as const,
    priority: 0.85,
  }));

  const productPages: MetadataRoute.Sitemap = products.map((p) => ({
    url: `${baseUrl}/products/${encodeURIComponent(p.slug)}`,
    lastModified: p.updatedAt,
    changeFrequency: "weekly" as const,
    priority: 0.8,
  }));

  const categoryPages: MetadataRoute.Sitemap = categories.map((c) => ({
    url: `${baseUrl}/products?category=${encodeURIComponent(c.slug)}`,
    lastModified: now,
    changeFrequency: "weekly" as const,
    priority: 0.7,
  }));

  return [...staticPages, ...storePages, ...productPages, ...categoryPages];
}
