"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { SearchIcon } from "@/components/icons";

type CategoryOption = { id: string; name: string; parentName?: string | null };
type VendorOption = { id: string; name: string };

export default function ProductFilters({
  categories,
  vendors = [],
  q = "",
  category = "",
  vendor = "",
  status = "",
  stock = "",
  sort = "newest",
}: {
  categories: CategoryOption[];
  vendors?: VendorOption[];
  q?: string;
  category?: string;
  vendor?: string;
  status?: string;
  stock?: string;
  sort?: string;
}) {
  const router = useRouter();
  const [search, setSearch] = useState(q);

  const navigate = (next: {
    q?: string;
    category?: string;
    vendor?: string;
    status?: string;
    stock?: string;
    sort?: string;
  }) => {
    const params = new URLSearchParams();
    const qVal = (next.q !== undefined ? next.q : search).trim();
    const catVal = next.category !== undefined ? next.category : category;
    const venVal = next.vendor !== undefined ? next.vendor : vendor;
    const stVal = next.status !== undefined ? next.status : status;
    const skVal = next.stock !== undefined ? next.stock : stock;
    const sortVal = next.sort !== undefined ? next.sort : sort;

    if (qVal) params.set("q", qVal);
    if (catVal) params.set("category", catVal);
    if (venVal) params.set("vendor", venVal);
    if (stVal) params.set("status", stVal);
    if (skVal) params.set("stock", skVal);
    if (sortVal && sortVal !== "newest") params.set("sort", sortVal);

    const qs = params.toString();
    router.push(qs ? `/admin/products?${qs}` : "/admin/products");
  };

  const hasFilters = Boolean(q || category || vendor || status || stock || (sort && sort !== "newest"));

  return (
    <div className="bg-white rounded-2xl border border-slate-200 p-3.5 flex flex-wrap items-center gap-2.5">
      <form
        onSubmit={(e) => {
          e.preventDefault();
          navigate({ q: search });
        }}
        className="relative flex-1 min-w-[200px]"
      >
        <input
          value={search}
          onChange={(e) => setSearch(e.target.value)}
          placeholder="جستجوی نام، برند یا SKU..."
          className="w-full h-10 pr-9 pl-3 rounded-xl border border-slate-200 text-xs"
        />
        <SearchIcon className="w-4 h-4 text-slate-400 absolute right-3 top-1/2 -translate-y-1/2" />
      </form>

      <select
        value={category}
        onChange={(e) => navigate({ category: e.target.value })}
        className="h-10 px-3 rounded-xl border border-slate-200 text-xs bg-white"
      >
        <option value="">همه دسته‌بندی‌ها</option>
        {categories.map((c) => (
          <option key={c.id} value={c.id}>
            {c.parentName ? `${c.parentName} ← ${c.name}` : c.name}
          </option>
        ))}
      </select>

      <select
        value={vendor}
        onChange={(e) => navigate({ vendor: e.target.value })}
        className="h-10 px-3 rounded-xl border border-slate-200 text-xs bg-white"
      >
        <option value="">همه فروشگاه‌ها</option>
        <option value="main">فروشگاه اصلی (مادر)</option>
        {vendors.map((v) => (
          <option key={v.id} value={v.id}>
            فروشگاه {v.name}
          </option>
        ))}
      </select>

      <select
        value={status}
        onChange={(e) => navigate({ status: e.target.value })}
        className="h-10 px-3 rounded-xl border border-slate-200 text-xs bg-white"
      >
        <option value="">همه وضعیت‌ها</option>
        <option value="active">فعال</option>
        <option value="inactive">غیرفعال</option>
        <option value="featured">ویژه</option>
        <option value="sale">تخفیف‌دار</option>
      </select>

      <select
        value={stock}
        onChange={(e) => navigate({ stock: e.target.value })}
        className="h-10 px-3 rounded-xl border border-slate-200 text-xs bg-white"
      >
        <option value="">همه موجودی‌ها</option>
        <option value="in">موجود</option>
        <option value="low">موجودی کم</option>
        <option value="out">ناموجود</option>
      </select>

      <select
        value={sort}
        onChange={(e) => navigate({ sort: e.target.value })}
        className="h-10 px-3 rounded-xl border border-slate-200 text-xs bg-white"
      >
        <option value="newest">جدیدترین</option>
        <option value="price_asc">ارزان‌ترین</option>
        <option value="price_desc">گران‌ترین</option>
        <option value="stock_asc">کمترین موجودی</option>
        <option value="views">پربازدیدترین</option>
      </select>

      {hasFilters && (
        <button
          type="button"
          onClick={() => {
            setSearch("");
            router.push("/admin/products");
          }}
          className="h-10 px-3 rounded-xl border border-red-200 text-red-600 text-xs font-bold hover:bg-red-50"
        >
          پاک کردن
        </button>
      )}
    </div>
  );
}
