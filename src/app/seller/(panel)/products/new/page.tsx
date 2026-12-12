import { requireSeller } from "@/lib/auth";
import { db } from "@/lib/db";
import SellerProductForm from "@/components/seller-product-form";

export const dynamic = "force-dynamic";

export default async function SellerNewProductPage() {
  const { vendor } = await requireSeller();
  const categories = await db.category.findMany({
    where: { OR: [{ vendorId: null }, { vendorId: vendor.id }] },
    include: { parent: { select: { name: true } } },
    orderBy: [{ vendorId: "desc" }, { sortOrder: "asc" }, { name: "asc" }],
  });

  if (vendor.status !== "APPROVED") {
    return (
      <div className="bg-white rounded-3xl border border-slate-200 p-8 text-center text-sm text-slate-600">
        تا زمان تایید فروشگاه شما توسط مدیر کل، امکان افزودن محصول جدید فعال نیست.
      </div>
    );
  }

  return (
    <div className="space-y-5">
      <div>
        <h1 className="text-xl font-black text-slate-900">افزودن محصول جدید به فروشگاه «{vendor.name}»</h1>
        <p className="text-xs text-slate-500 mt-0.5">
          پس از ثبت، محصول بلافاصله در فروشگاه اختصاصی شما و همچنین در سایت اصلی نمایش داده می‌شود.
        </p>
      </div>
      <SellerProductForm
        vendorName={vendor.name}
        categories={categories.map((c) => ({
          id: c.id,
          name: c.name,
          parentName: c.parent?.name,
          isOwn: c.vendorId === vendor.id,
        }))}
      />
    </div>
  );
}
