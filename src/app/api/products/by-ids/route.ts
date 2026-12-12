import { NextResponse } from "next/server";
import { db } from "@/lib/db";
import { PUBLIC_VENDOR_PRODUCT_FILTER } from "@/lib/vendor";

export const dynamic = "force-dynamic";

export async function GET(req: Request) {
  const { searchParams } = new URL(req.url);
  const raw = searchParams.get("ids") ?? "";
  const ids = raw
    .split(",")
    .map((s) => s.trim())
    .filter(Boolean)
    .slice(0, 8);

  if (ids.length === 0) return NextResponse.json({ products: [] });

  const products = await db.product.findMany({
    where: { id: { in: ids }, active: true, ...PUBLIC_VENDOR_PRODUCT_FILTER },
    select: {
      id: true,
      name: true,
      slug: true,
      price: true,
      salePrice: true,
      stock: true,
      images: { select: { url: true }, orderBy: { sortOrder: "asc" }, take: 1 },
    },
  });

  const byId = new Map(products.map((p) => [p.id, p]));
  const ordered = ids.map((id) => byId.get(id)).filter(Boolean);

  return NextResponse.json({ products: ordered });
}
