import { requireSeller } from "@/lib/auth";
import { db } from "@/lib/db";
import SellerCategoryManager from "@/components/seller-category-manager";

export const dynamic = "force-dynamic";

export default async function SellerCategoriesPage() {
  const { vendor } = await requireSeller();

  if (vendor.status !== "APPROVED") {
    return (
      <div className="bg-white rounded-3xl border border-slate-200 p-8 text-center text-sm text-slate-600">
        تا زمان تایید فروشگاه شما توسط مدیر سایت، امکان ساخت یا ویرایش دسته‌بندی فعال نیست.
      </div>
    );
  }

  const [ownCategories, globalCategories] = await Promise.all([
    db.category.findMany({
      where: { vendorId: vendor.id },
      include: { _count: { select: { products: true, children: true } } },
      orderBy: [{ sortOrder: "asc" }, { name: "asc" }],
    }),
    db.category.findMany({
      where: { vendorId: null },
      include: { parent: { select: { name: true } } },
      orderBy: [{ sortOrder: "asc" }, { name: "asc" }],
    }),
  ]);

  const nodes = ownCategories.map((c) => ({
    id: c.id,
    name: c.name,
    slug: c.slug,
    image: c.image,
    parentId: c.parentId,
    sortOrder: c.sortOrder,
    productsCount: c._count.products,
    childrenCount: c._count.children,
  }));

  return (
    <div className="space-y-5">
      <div>
        <h1 className="text-xl font-black text-slate-900">
          دسته‌بندی‌های اختصاصی فروشگاه «{vendor.name}»
        </h1>
        <p className="text-xs text-slate-500 mt-0.5">
          برای نظم‌دهی به کالاهای غرفه خود، دسته‌بندی‌ها و زیرشاخه‌های اختصاصی بسازید. این دسته‌ها هم در فرم ثبت محصول و هم در صفحه فروشگاه شما نمایش داده می‌شوند.
        </p>
      </div>

      <SellerCategoryManager
        vendorSlug={vendor.slug}
        categories={nodes}
        globalCategories={globalCategories.map((c) => ({
          id: c.id,
          name: c.name,
          parentName: c.parent?.name ?? null,
        }))}
      />
    </div>
  );
}
