import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { cookies } from "next/headers";
import { getCart, cartItemPrice } from "@/lib/cart";
import { getCurrentUser } from "@/lib/auth";
import { db } from "@/lib/db";
import { applyDiscount } from "@/lib/discount";
import { calculateMarketplaceShipping } from "@/lib/shipping";
import { getSettings, setting } from "@/lib/settings";
import CheckoutForm, { type SavedAddress } from "@/components/checkout-form";
import { toFa } from "@/lib/format";

export const dynamic = "force-dynamic";

export const metadata: Metadata = {
  title: "تکمیل خرید و تسویه‌حساب",
  robots: { index: false, follow: false },
};

function stripLocationPrefix(fullAddress: string, province?: string | null, city?: string | null): string {
  let clean = fullAddress.trim();
  const prefixes = [
    province && city ? `${province}، ${city}،` : "",
    province && city ? `${province}, ${city},` : "",
    province ? `${province}،` : "",
    city ? `${city}،` : "",
  ].filter(Boolean);

  for (const pre of prefixes) {
    if (clean.startsWith(pre)) {
      clean = clean.slice(pre.length).trim();
    }
  }
  return clean;
}

export default async function CheckoutPage() {
  const [{ items, subtotal }, user, s] = await Promise.all([getCart(), getCurrentUser(), getSettings()]);
  if (!user) redirect("/account/login?next=/checkout");
  if (items.length === 0) redirect("/cart");

  const store = await cookies();
  const couponCode = store.get("coupon_code")?.value ?? "";
  const coupon = couponCode ? await applyDiscount(couponCode, subtotal) : null;
  const initialDiscount = coupon?.ok ? coupon.amount : 0;
  const initialDescription = coupon?.ok ? coupon.description : "";
  const shipping = await calculateMarketplaceShipping(items);
  const codEnabled = setting(s, "cod_enabled", "false") === "true";

  // واکشی هم‌زمان آدرس‌های دفترچه آدرس + آدرس‌های استفاده‌شده در خریدهای قبلی مشتری
  const [savedAddresses, previousOrders] = await Promise.all([
    db.address.findMany({
      where: { userId: user.id },
      orderBy: [{ isDefault: "desc" }, { createdAt: "desc" }],
    }),
    db.order.findMany({
      where: { userId: user.id, address: { not: null } },
      select: {
        id: true,
        orderNumber: true,
        customerName: true,
        customerPhone: true,
        province: true,
        city: true,
        address: true,
        postalCode: true,
      },
      orderBy: { createdAt: "desc" },
      take: 20,
    }),
  ]);

  const normKey = (prov: string, city: string, addr: string) =>
    `${prov}|${city}|${addr}`.replace(/\s+/g, " ").trim().toLowerCase();

  const seen = new Set<string>();
  const combinedAddresses: SavedAddress[] = [];

  for (const a of savedAddresses) {
    const key = normKey(a.province, a.city, a.address);
    seen.add(key);
    combinedAddresses.push({
      id: a.id,
      title: a.title,
      receiverName: a.receiverName,
      receiverPhone: a.receiverPhone,
      province: a.province,
      city: a.city,
      address: a.address,
      postalCode: a.postalCode,
      isDefault: a.isDefault,
      source: "saved",
    });
  }

  for (const o of previousOrders) {
    if (!o.address) continue;
    const prov = o.province ?? "";
    const city = o.city ?? "";
    const street = stripLocationPrefix(o.address, prov, city);
    if (!street) continue;
    const key = normKey(prov, city, street);
    if (seen.has(key)) continue;
    seen.add(key);
    combinedAddresses.push({
      id: `order:${o.id}`,
      title: `آدرس سفارش #${toFa(o.orderNumber)}`,
      receiverName: o.customerName,
      receiverPhone: o.customerPhone,
      province: prov,
      city,
      address: street,
      postalCode: o.postalCode,
      isDefault: false,
      source: "previous_order",
    });
  }

  const summaryItems = items.map((item) => ({
    id: item.id,
    name: item.product.name,
    slug: item.product.slug,
    quantity: item.quantity,
    price: cartItemPrice(item.product),
    vendorName: item.product.vendor?.name ?? null,
  }));

  const shipmentSummaries = shipping.groups.map((g) => ({
    key: g.key,
    vendorName: g.vendorName,
    vendorSlug: g.vendorSlug,
    vendorCity: g.vendorCity,
    subtotal: g.subtotal,
    shippingFee: g.shippingFee,
    freeShipping: g.freeShipping,
    shippingNote: g.shippingNote,
    itemsCount: g.items.reduce((sum, it) => sum + it.quantity, 0),
    items: g.items.map((it) => ({
      id: it.id,
      name: it.product.name,
      slug: it.product.slug,
      quantity: it.quantity,
      price: cartItemPrice(it.product),
    })),
  }));

  const safeUserEmail = user.email.endsWith("@phone.local") ? "" : user.email;

  return (
    <div className="t-container py-5 sm:py-8 space-y-5 sm:space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <h1 className="t-section-title t-ink">تسویه حساب و انتخاب آدرس</h1>
        <div className="grid grid-cols-3 sm:flex items-center gap-1.5 sm:gap-2 text-[11px] sm:text-xs font-bold">
          <span className="px-2 sm:px-3 py-1.5 t-btn t-accent-soft text-center truncate">۱. سبد خرید ✓</span>
          <span className="hidden sm:inline t-muted">←</span>
          <span className="px-2 sm:px-3 py-1.5 t-btn t-brand-bg text-center truncate">۲. آدرس و تسویه</span>
          <span className="hidden sm:inline t-muted">←</span>
          <span className="px-2 sm:px-3 py-1.5 t-btn t-surface border t-border t-muted text-center truncate">۳. پرداخت</span>
        </div>
      </div>

      <CheckoutForm
        subtotal={subtotal}
        items={summaryItems}
        user={{ name: user.name, email: safeUserEmail, phone: user.phone }}
        addresses={combinedAddresses}
        initialCode={couponCode}
        initialDiscount={initialDiscount}
        initialDescription={initialDescription}
        shippingFee={shipping.totalShipping}
        freeShipping={shipping.allFree}
        freeThreshold={0}
        shipments={shipmentSummaries}
        codEnabled={codEnabled}
      />
    </div>
  );
}
