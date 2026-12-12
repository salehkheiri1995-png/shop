import { NextResponse } from "next/server";
import { db } from "@/lib/db";
import { PUBLIC_VENDOR_PRODUCT_FILTER } from "@/lib/vendor";
import { checkRateLimit, getClientIp } from "@/lib/rate-limit";

export const dynamic = "force-dynamic";

export async function GET(req: Request) {
  const ip = getClientIp(req);
  if (!checkRateLimit("search", ip, 60, 60_000)) {
    return NextResponse.json({ error: "تعداد درخواست‌ها زیاد است" }, { status: 429 });
  }

  const { searchParams } = new URL(req.url);
  const q = searchParams.get("q")?.trim().slice(0, 80) ?? "";
  if (q.length < 2) {
    return NextResponse.json({ products: [], categories: [] });
  }

  const [products, categories] = await Promise.all([
    db.product.findMany({
      where: {
        active: true,
        AND: [
          PUBLIC_VENDOR_PRODUCT_FILTER,
          {
            OR: [
              { name: { contains: q, mode: "insensitive" } },
              { brand: { contains: q, mode: "insensitive" } },
              { description: { contains: q, mode: "insensitive" } },
            ],
          },
        ],
      },
      select: {
        id: true,
        name: true,
        slug: true,
        price: true,
        salePrice: true,
        stock: true,
        images: { select: { url: true }, orderBy: { sortOrder: "asc" }, take: 1 },
      },
      orderBy: [{ featured: "desc" }, { views: "desc" }],
      take: 6,
    }),
    db.category.findMany({
      where: { name: { contains: q, mode: "insensitive" } },
      select: { id: true, name: true, slug: true },
      take: 4,
    }),
  ]);

  return NextResponse.json(
    { products, categories },
    { headers: { "Cache-Control": "private, max-age=15" } }
  );
}
