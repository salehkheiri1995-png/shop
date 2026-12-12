import { notFound } from "next/navigation";
import { requireSeller } from "@/lib/auth";
import { db } from "@/lib/db";
import SellerProductForm from "@/components/seller-product-form";
import type { SellerProductSpecInput } from "@/app/seller/actions";

export const dynamic = "force-dynamic";

export default async function SellerEditProductPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = await params;
  const { vendor } = await requireSeller();

  const [product, categories] = await Promise.all([
    db.product.findFirst({
      where: { id, vendorId: vendor.id },
      include: { images: { orderBy: { sortOrder: "asc" } } },
    }),
    db.category.findMany({
      where: { OR: [{ vendorId: null }, { vendorId: vendor.id }] },
      include: { parent: { select: { name: true } } },
      orderBy: [{ vendorId: "desc" }, { sortOrder: "asc" }, { name: "asc" }],
    }),
  ]);

  if (!product) notFound();

  const specs = Array.isArray(product.specs) ? (product.specs as SellerProductSpecInput[]) : [];

  return (
    <div className="space-y-5">
      <div>
        <h1 className="text-xl font-black text-slate-900">ویرایش محصول: {product.name}</h1>
      </div>
      <SellerProductForm
        vendorName={vendor.name}
        categories={categories.map((c) => ({
          id: c.id,
          name: c.name,
          parentName: c.parent?.name,
          isOwn: c.vendorId === vendor.id,
        }))}
        initial={{
          id: product.id,
          name: product.name,
          slug: product.slug,
          sku: product.sku,
          brand: product.brand,
          description: product.description,
          specs,
          price: product.price,
          salePrice: product.salePrice,
          stock: product.stock,
          lowStockThreshold: product.lowStockThreshold,
          categoryId: product.categoryId,
          active: product.active,
          images: product.images,
        }}
      />
    </div>
  );
}
