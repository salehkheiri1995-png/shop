import { db } from "@/lib/db";
import { requireAdmin } from "@/lib/auth";
import { getSettings } from "@/lib/settings";
import { APPEARANCE_TEXT_KEYS, APPEARANCE_BOOL_KEYS, isSafeFontUrl } from "@/lib/theme";
import AdminAppearanceClient from "@/components/admin-appearance-client";

export const dynamic = "force-dynamic";

export default async function AdminAppearancePage() {
  await requireAdmin();
  const [settings, products] = await Promise.all([
    getSettings(),
    db.product.findMany({
      where: { active: true },
      select: {
        id: true,
        name: true,
        brand: true,
        price: true,
        salePrice: true,
        images: { select: { url: true }, orderBy: { sortOrder: "asc" }, take: 1 },
      },
      orderBy: [{ featured: "desc" }, { createdAt: "desc" }],
      take: 60,
    }),
  ]);

  const appearanceSettings: Record<string, string> = {};
  for (const k of [...APPEARANCE_TEXT_KEYS, ...APPEARANCE_BOOL_KEYS]) {
    if (settings[k] !== undefined) {
      if (k === "custom_font_url" && !isSafeFontUrl(settings[k])) continue;
      appearanceSettings[k] = settings[k];
    }
  }

  const mapped = products.map((p) => ({
    id: p.id,
    name: p.name,
    brand: p.brand,
    price: p.salePrice && p.salePrice > 0 && p.salePrice < p.price ? p.salePrice : p.price,
    imageUrl: p.images[0]?.url ?? "",
  }));

  return <AdminAppearanceClient settings={appearanceSettings} products={mapped} />;
}
