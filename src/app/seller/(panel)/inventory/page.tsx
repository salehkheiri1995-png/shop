import Link from "next/link";
import { requireSeller } from "@/lib/auth";
import { db } from "@/lib/db";
import { toFa } from "@/lib/format";
import SellerInventoryRow from "@/components/seller-inventory-row";

export const dynamic = "force-dynamic";

export default async function SellerInventoryPage() {
  const { vendor } = await requireSeller();

  const products = await db.product.findMany({
    where: { vendorId: vendor.id },
    include: {
      images: { select: { url: true }, orderBy: { sortOrder: "asc" }, take: 1 },
    },
    orderBy: [{ stock: "asc" }, { updatedAt: "desc" }],
  });

  const outCount = products.filter((p) => p.stock === 0).length;
  const lowCount = products.filter((p) => p.stock > 0 && p.stock <= p.lowStockThreshold).length;

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-xl font-black text-slate-900">
            مدیریت سریع انبار و قیمت ({toFa(products.length)} کالا)
          </h1>
          <p className="text-xs text-slate-500 mt-0.5">
            موجودی، قیمت اصلی، قیمت تخفیف و فعال‌بودن کالاهای فروشگاه «{vendor.name}» را یکجا و سریع ویرایش کنید.
            {outCount > 0 ? ` • ${toFa(outCount)} ناموجود` : ""}
            {lowCount > 0 ? ` • ${toFa(lowCount)} رو به اتمام` : ""}
          </p>
        </div>
        <Link
          href="/seller/products/new"
          className="bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-bold px-4 py-2.5 rounded-xl"
        >
          + افزودن محصول جدید
        </Link>
      </div>

      {products.length === 0 ? (
        <div className="bg-white rounded-3xl border border-slate-200 p-12 text-center text-xs text-slate-500">
          هنوز هیچ محصولی در فروشگاه شما ثبت نشده است.
        </div>
      ) : (
        <div className="bg-white rounded-3xl border border-slate-200 overflow-x-auto">
          <table className="w-full text-xs">
            <thead>
              <tr className="border-b border-slate-100 bg-slate-50/70 text-slate-500">
                <th className="p-3.5 text-right">محصول</th>
                <th className="p-3.5 text-right">قیمت اصلی (تومان)</th>
                <th className="p-3.5 text-right">قیمت تخفیف (تومان)</th>
                <th className="p-3.5 text-center">موجودی</th>
                <th className="p-3.5 text-center">فعال</th>
                <th className="p-3.5 text-left">ذخیره</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {products.map((p) => (
                <SellerInventoryRow
                  key={p.id}
                  product={{
                    id: p.id,
                    name: p.name,
                    slug: p.slug,
                    sku: p.sku,
                    price: p.price,
                    salePrice: p.salePrice,
                    stock: p.stock,
                    lowStockThreshold: p.lowStockThreshold,
                    active: p.active,
                    image: p.images[0]?.url ?? null,
                  }}
                />
              ))}
            </tbody>
          </table>
        </div>
      )}
    </div>
  );
}
