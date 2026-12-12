import Link from "next/link";
import Image from "next/image";
import { requireSeller } from "@/lib/auth";
import { db } from "@/lib/db";
import { toFa, toToman } from "@/lib/format";
import SellerProductActions from "@/components/seller-product-actions";

export const dynamic = "force-dynamic";

export default async function SellerProductsPage() {
  const { vendor } = await requireSeller();
  const products = await db.product.findMany({
    where: { vendorId: vendor.id },
    include: {
      images: { select: { url: true }, orderBy: { sortOrder: "asc" }, take: 1 },
      category: { select: { name: true } },
    },
    orderBy: { createdAt: "desc" },
  });

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-xl font-black text-slate-900">محصولات فروشگاه «{vendor.name}»</h1>
          <p className="text-xs text-slate-500 mt-0.5">
            {toFa(products.length)} محصول ثبت شده — همه محصولات فعال در فروشگاه اختصاصی شما و سایت اصلی نمایش داده می‌شوند
          </p>
        </div>
        {vendor.status === "APPROVED" && (
          <Link
            href="/seller/products/new"
            className="bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-black px-4 py-2.5 rounded-xl transition"
          >
            + افزودن محصول جدید
          </Link>
        )}
      </div>

      {products.length === 0 ? (
        <div className="bg-white rounded-3xl border border-slate-200 p-12 text-center space-y-3">
          <div className="text-sm font-black text-slate-800">هنوز هیچ محصولی ثبت نکرده‌اید</div>
          <p className="text-xs text-slate-500">
            اولین محصول فروشگاه خودتان را اضافه کنید تا هم در غرفه اختصاصی و هم در ویترین اصلی سایت نمایش داده شود.
          </p>
          {vendor.status === "APPROVED" && (
            <Link
              href="/seller/products/new"
              className="inline-block bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-bold px-5 py-2.5 rounded-xl"
            >
              ثبت اولین محصول
            </Link>
          )}
        </div>
      ) : (
        <div className="bg-white rounded-3xl border border-slate-200 overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full text-xs">
              <thead>
                <tr className="bg-slate-50 border-b border-slate-200 text-slate-500">
                  <th className="p-3.5 text-right">محصول</th>
                  <th className="p-3.5 text-right">دسته</th>
                  <th className="p-3.5 text-left">قیمت</th>
                  <th className="p-3.5 text-center">موجودی</th>
                  <th className="p-3.5 text-center">وضعیت</th>
                  <th className="p-3.5 text-left">عملیات</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {products.map((p) => (
                  <tr key={p.id} className="hover:bg-slate-50/70">
                    <td className="p-3.5">
                      <div className="flex items-center gap-3">
                        <div className="relative w-12 h-12 rounded-xl bg-slate-100 overflow-hidden shrink-0">
                          {p.images[0]?.url && (
                            <Image src={p.images[0].url} alt={p.name} fill sizes="48px" className="object-cover" />
                          )}
                        </div>
                        <div className="min-w-0">
                          <Link href={`/products/${p.slug}`} className="font-bold text-slate-900 hover:text-emerald-700 line-clamp-1">
                            {p.name}
                          </Link>
                          <div className="text-[10px] text-slate-400 mt-0.5">{toFa(p.views)} بازدید</div>
                        </div>
                      </div>
                    </td>
                    <td className="p-3.5 text-slate-600">{p.category?.name ?? "—"}</td>
                    <td className="p-3.5 text-left font-bold text-slate-900">
                      {p.salePrice && p.salePrice < p.price ? (
                        <div>
                          <div className="text-[10px] text-slate-400 line-through">{toToman(p.price)}</div>
                          <div className="text-emerald-700">{toToman(p.salePrice)}</div>
                        </div>
                      ) : (
                        toToman(p.price)
                      )}
                    </td>
                    <td className="p-3.5 text-center">
                      <span
                        className={`px-2 py-0.5 rounded-full font-bold ${
                          p.stock <= 0
                            ? "bg-rose-100 text-rose-700"
                            : p.stock <= p.lowStockThreshold
                            ? "bg-amber-100 text-amber-800"
                            : "bg-slate-100 text-slate-700"
                        }`}
                      >
                        {toFa(p.stock)}
                      </span>
                    </td>
                    <td className="p-3.5 text-center">
                      <span
                        className={`px-2.5 py-0.5 rounded-full text-[10px] font-bold ${
                          p.active ? "bg-emerald-100 text-emerald-800" : "bg-slate-200 text-slate-600"
                        }`}
                      >
                        {p.active ? "منتشر شده" : "مخفی"}
                      </span>
                    </td>
                    <td className="p-3.5 text-left">
                      <SellerProductActions productId={p.id} active={p.active} />
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}
    </div>
  );
}
