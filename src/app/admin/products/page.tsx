import Link from "next/link";
import { db } from "@/lib/db";
import { requireAdmin } from "@/lib/auth";
import { getSettings, setting } from "@/lib/settings";
import { toFa } from "@/lib/format";
import ProductFilters from "@/components/product-filters";
import AdminProductsTable from "@/components/admin-products-table";
import { PlusIcon, WarehouseIcon } from "@/components/icons";

export const dynamic = "force-dynamic";

const PER_PAGE = 15;

export default async function AdminProductsPage({
  searchParams,
}: {
  searchParams: Promise<{
    q?: string;
    category?: string;
    vendor?: string;
    status?: string;
    stock?: string;
    sort?: string;
    page?: string;
  }>;
}) {
  await requireAdmin();
  const sp = await searchParams;
  const q = sp.q?.trim() ?? "";
  const category = sp.category ?? "";
  const vendor = sp.vendor ?? "";
  const status = sp.status ?? "";
  const stock = sp.stock ?? "";
  const sort = sp.sort ?? "newest";
  const page = Math.max(1, Number(sp.page) || 1);

  const s = await getSettings();
  const lowThreshold = Math.max(1, Number(setting(s, "low_stock_threshold", "3")) || 3);

  const where: Record<string, unknown> = {};
  if (q) {
    where.OR = [
      { name: { contains: q, mode: "insensitive" } },
      { brand: { contains: q, mode: "insensitive" } },
      { sku: { contains: q, mode: "insensitive" } },
    ];
  }
  if (category) where.categoryId = category;
  if (vendor === "main") where.vendorId = null;
  else if (vendor) where.vendorId = vendor;
  if (status === "active") where.active = true;
  else if (status === "inactive") where.active = false;
  else if (status === "featured") where.featured = true;
  else if (status === "sale") where.salePrice = { not: null };

  if (stock === "out") where.stock = 0;
  else if (stock === "low") where.stock = { gt: 0, lte: lowThreshold };
  else if (stock === "in") where.stock = { gt: 0 };

  const orderBy =
    sort === "price_asc"
      ? { price: "asc" as const }
      : sort === "price_desc"
      ? { price: "desc" as const }
      : sort === "stock_asc"
      ? { stock: "asc" as const }
      : sort === "views"
      ? { views: "desc" as const }
      : { createdAt: "desc" as const };

  const [products, total, categories, vendors] = await Promise.all([
    db.product.findMany({
      where,
      include: {
        category: { select: { name: true } },
        vendor: { select: { id: true, name: true, slug: true } },
        images: { select: { url: true }, orderBy: { sortOrder: "asc" }, take: 1 },
      },
      orderBy,
      skip: (page - 1) * PER_PAGE,
      take: PER_PAGE,
    }),
    db.product.count({ where }),
    db.category.findMany({
      include: { parent: { select: { name: true } } },
      orderBy: [{ parentId: "asc" }, { name: "asc" }],
    }),
    db.vendor.findMany({
      select: { id: true, name: true },
      orderBy: { name: "asc" },
    }),
  ]);

  const pages = Math.max(1, Math.ceil(total / PER_PAGE));
  const catOptions = categories.map((c) => ({ id: c.id, name: c.name, parentName: c.parent?.name ?? null }));

  const pageUrl = (p: number) => {
    const params = new URLSearchParams();
    if (q) params.set("q", q);
    if (category) params.set("category", category);
    if (vendor) params.set("vendor", vendor);
    if (status) params.set("status", status);
    if (stock) params.set("stock", stock);
    if (sort && sort !== "newest") params.set("sort", sort);
    if (p > 1) params.set("page", String(p));
    const qs = params.toString();
    return qs ? `/admin/products?${qs}` : "/admin/products";
  };

  const rows = products.map((p) => ({
    id: p.id,
    name: p.name,
    slug: p.slug,
    sku: p.sku,
    price: p.price,
    salePrice: p.salePrice,
    stock: p.stock,
    lowStockThreshold: p.lowStockThreshold,
    active: p.active,
    featured: p.featured,
    views: p.views,
    categoryName: p.category?.name ?? null,
    vendorId: p.vendor?.id ?? null,
    vendorName: p.vendor?.name ?? null,
    image: p.images[0]?.url ?? null,
  }));

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-xl font-black text-slate-900">مدیریت محصولات ({toFa(total)})</h1>
          <p className="text-xs text-slate-500 mt-0.5">افزودن، ویرایش، کپی و عملیات دسته‌ای روی محصولات</p>
        </div>
        <div className="flex items-center gap-2">
          <Link
            href="/admin/inventory"
            className="inline-flex items-center gap-1.5 border border-slate-200 bg-white hover:bg-slate-50 text-slate-700 text-xs font-bold px-3.5 py-2.5 rounded-xl"
          >
            <WarehouseIcon className="w-4 h-4" />
            ویرایش سریع موجودی
          </Link>
          <Link
            href="/admin/products/new"
            className="inline-flex items-center gap-1.5 bg-indigo-600 hover:bg-indigo-700 text-white text-xs font-bold px-4 py-2.5 rounded-xl"
          >
            <PlusIcon className="w-4 h-4" />
            افزودن محصول
          </Link>
        </div>
      </div>

      <ProductFilters
        categories={catOptions}
        vendors={vendors}
        q={q}
        category={category}
        vendor={vendor}
        status={status}
        stock={stock}
        sort={sort}
      />

      {rows.length === 0 ? (
        <div className="bg-white rounded-3xl border border-slate-200 p-12 text-center text-sm text-slate-500">
          محصولی با این فیلتر یافت نشد.
        </div>
      ) : (
        <AdminProductsTable key={`${page}-${q}-${category}-${vendor}-${status}-${stock}-${sort}`} products={rows} />
      )}

      {pages > 1 && (
        <div className="flex items-center justify-center gap-2">
          {page > 1 && (
            <Link href={pageUrl(page - 1)} className="px-3.5 py-2 rounded-xl border border-slate-200 bg-white text-xs font-bold hover:bg-slate-50">
              قبلی
            </Link>
          )}
          <span className="text-xs font-bold text-slate-500 px-2">
            صفحه {toFa(page)} از {toFa(pages)}
          </span>
          {page < pages && (
            <Link href={pageUrl(page + 1)} className="px-3.5 py-2 rounded-xl border border-slate-200 bg-white text-xs font-bold hover:bg-slate-50">
              بعدی
            </Link>
          )}
        </div>
      )}
    </div>
  );
}
