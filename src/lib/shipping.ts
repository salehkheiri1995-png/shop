import { getSettings, setting } from "@/lib/settings";
import { cartItemPrice } from "@/lib/price";

export async function shippingFee(subtotal: number) {
  const s = await getSettings();
  const fee = Math.max(0, Number(setting(s, "shipping_fee", "35000")) || 0);
  const threshold = Math.max(0, Number(setting(s, "free_shipping_threshold", "3000000")) || 0);
  const free = threshold > 0 && subtotal >= threshold;
  return { fee: free ? 0 : fee, free, threshold };
}

export type ShippableCartItem = {
  quantity: number;
  product: {
    price: number;
    salePrice: number | null;
    vendorId?: string | null;
    vendor?: {
      id: string;
      name: string;
      slug: string;
      city?: string | null;
      isVerified?: boolean;
      shippingFee: number;
      freeShippingThreshold: number;
      shippingNote?: string | null;
    } | null;
  };
};

export type ShipmentShippingGroup<T extends ShippableCartItem> = {
  key: string;
  vendorId: string | null;
  vendorName: string;
  vendorSlug: string | null;
  vendorCity: string | null;
  isVerified: boolean;
  subtotal: number;
  shippingFee: number;
  baseShippingFee: number;
  freeShipping: boolean;
  freeThreshold: number;
  remainingForFree: number;
  shippingNote: string | null;
  items: T[];
};

/**
 * محاسبه هوشمند و جداگانه هزینه ارسال برای هر فروشگاه در سبد خرید (مارکت‌پلیس چندمرسوله‌ای)
 */
export async function calculateMarketplaceShipping<T extends ShippableCartItem>(items: T[]) {
  const s = await getSettings();
  const mainStoreName = setting(s, "store_name", "فروشگاه اصلی");
  const mainFee = Math.max(0, Number(setting(s, "shipping_fee", "35000")) || 0);
  const mainThreshold = Math.max(0, Number(setting(s, "free_shipping_threshold", "3000000")) || 0);

  const map = new Map<string, ShipmentShippingGroup<T>>();

  for (const item of items) {
    const v = item.product.vendor ?? null;
    const key = v ? `vendor:${v.id}` : "main";
    const lineTotal = cartItemPrice(item.product) * item.quantity;

    const existing = map.get(key);
    if (existing) {
      existing.subtotal += lineTotal;
      existing.items.push(item);
    } else {
      map.set(key, {
        key,
        vendorId: v ? v.id : null,
        vendorName: v ? v.name : mainStoreName,
        vendorSlug: v ? v.slug : null,
        vendorCity: v?.city ?? null,
        isVerified: v ? Boolean(v.isVerified) : true,
        subtotal: lineTotal,
        shippingFee: 0,
        baseShippingFee: v ? Math.max(0, v.shippingFee) : mainFee,
        freeShipping: false,
        freeThreshold: v ? Math.max(0, v.freeShippingThreshold) : mainThreshold,
        remainingForFree: 0,
        shippingNote: v?.shippingNote ?? null,
        items: [item],
      });
    }
  }

  const groups = Array.from(map.values()).map((g) => {
    const freeShipping = g.baseShippingFee === 0 || (g.freeThreshold > 0 && g.subtotal >= g.freeThreshold);
    const computedFee = freeShipping ? 0 : g.baseShippingFee;
    const remainingForFree =
      !freeShipping && g.freeThreshold > 0 ? Math.max(0, g.freeThreshold - g.subtotal) : 0;
    return {
      ...g,
      shippingFee: computedFee,
      freeShipping,
      remainingForFree,
    };
  });

  const totalShipping = groups.reduce((sum, g) => sum + g.shippingFee, 0);
  const allFree = groups.length > 0 && totalShipping === 0;

  return {
    groups,
    totalShipping,
    allFree,
    shipmentCount: groups.length,
  };
}
