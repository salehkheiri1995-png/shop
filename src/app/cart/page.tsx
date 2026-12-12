import type { Metadata } from "next";
import Link from "next/link";
import { cookies } from "next/headers";
import { getCart } from "@/lib/cart";
import { toFa, toToman } from "@/lib/format";
import { applyDiscount } from "@/lib/discount";
import { calculateMarketplaceShipping } from "@/lib/shipping";
import CartItems from "@/components/cart-items";
import CartCoupon from "@/components/cart-coupon";
import { CartIcon, TruckIcon, ShieldIcon, CheckIcon } from "@/components/icons";

export const dynamic = "force-dynamic";

export const metadata: Metadata = {
  title: "سبد خرید",
  robots: { index: false, follow: false },
};

export default async function CartPage() {
  const { items, subtotal, count } = await getCart();
  const store = await cookies();
  const couponCode = store.get("coupon_code")?.value ?? "";

  const coupon = couponCode ? await applyDiscount(couponCode, subtotal) : null;
  const discountAmount = coupon?.ok ? coupon.amount : 0;
  const couponError = coupon && !coupon.ok ? coupon.error : "";

  const shipping = await calculateMarketplaceShipping(items);
  const total = Math.max(0, subtotal - discountAmount + shipping.totalShipping);

  if (items.length === 0) {
    return (
      <div className="max-w-2xl mx-auto px-4 py-16 text-center">
        <div className="t-card p-10 sm:p-14 space-y-4">
          <span className="w-16 h-16 mx-auto t-btn t-accent-soft flex items-center justify-center">
            <CartIcon className="w-8 h-8" />
          </span>
          <h1 className="t-section-title t-ink">سبد خرید شما خالی است</h1>
          <p className="text-sm t-muted max-w-sm mx-auto">
            محصولات دلخواه خود را از فروشگاه‌ها انتخاب و به سبد خرید اضافه کنید.
          </p>
          <div className="flex flex-wrap items-center justify-center gap-3 pt-2">
            <Link href="/products" className="t-cta-btn t-cta-primary">
              مشاهده محصولات فروشگاه
            </Link>
            <Link href="/stores" className="border t-border t-ink t-btn px-5 py-3 text-sm font-bold hover:opacity-75 transition">
              مرور غرفه‌ها و فروشگاه‌ها
            </Link>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="t-container py-5 sm:py-8 space-y-5 sm:space-y-6">
      {/* نوار مراحل خرید */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div>
          <h1 className="t-section-title t-ink">
            سبد خرید{" "}
            <span className="text-sm sm:text-base font-bold t-muted">
              ({toFa(count)} کالا در {toFa(shipping.shipmentCount)} مرسوله)
            </span>
          </h1>
          {shipping.shipmentCount > 1 && (
            <p className="text-xs t-muted mt-1">
              کالاهای شما از <strong>{toFa(shipping.shipmentCount)} فروشگاه متفاوت</strong> انتخاب شده‌اند؛ هر فروشگاه مرسوله و هزینه ارسال مستقل خود را دارد.
            </p>
          )}
        </div>
        <div className="grid grid-cols-3 sm:flex items-center gap-1.5 sm:gap-2 text-[11px] sm:text-xs font-bold">
          <span className="px-2 sm:px-3 py-1.5 t-btn t-brand-bg text-center truncate">۱. سبد خرید</span>
          <span className="hidden sm:inline t-muted">←</span>
          <span className="px-2 sm:px-3 py-1.5 t-btn t-surface border t-border t-muted text-center truncate">۲. آدرس و تسویه</span>
          <span className="hidden sm:inline t-muted">←</span>
          <span className="px-2 sm:px-3 py-1.5 t-btn t-surface border t-border t-muted text-center truncate">۳. پرداخت</span>
        </div>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6 items-start">
        <div className="lg:col-span-2 space-y-5">
          {/* گروه‌بندی مرسوله‌ها بر اساس هر فروشگاه */}
          {shipping.groups.map((group, idx) => {
            const progress =
              group.freeThreshold > 0
                ? Math.min(100, Math.round((group.subtotal / group.freeThreshold) * 100))
                : 100;

            return (
              <div key={group.key} className="t-card overflow-hidden">
                <div className="p-4 sm:p-5 t-surface-alt border-b t-border space-y-2.5">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div className="flex items-center gap-2 text-xs sm:text-sm">
                      <span className="px-2.5 py-0.5 rounded-full t-brand-bg text-[11px] font-black">
                        مرسوله {toFa(idx + 1)}
                      </span>
                      <span className="t-muted">ارسال از:</span>
                      {group.vendorSlug ? (
                        <Link
                          href={`/stores/${group.vendorSlug}`}
                          className="font-black t-ink hover:text-[var(--brand)] inline-flex items-center gap-1 transition"
                        >
                          {group.vendorName}
                          {group.isVerified && (
                            <span className="w-4 h-4 rounded-full bg-emerald-600 text-white inline-flex items-center justify-center">
                              <CheckIcon className="w-2.5 h-2.5" />
                            </span>
                          )}
                        </Link>
                      ) : (
                        <strong className="t-ink">{group.vendorName}</strong>
                      )}
                      {group.vendorCity && <span className="text-[11px] t-muted">({group.vendorCity})</span>}
                    </div>

                    <div className="text-xs font-bold flex items-center gap-1.5">
                      <TruckIcon className="w-4 h-4 t-brand-text" />
                      {group.freeShipping ? (
                        <span className="text-emerald-600">ارسال رایگان ✓</span>
                      ) : (
                        <span className="t-ink">هزینه ارسال: {toToman(group.shippingFee)}</span>
                      )}
                    </div>
                  </div>

                  {group.shippingNote && (
                    <div className="text-[11px] t-muted">{group.shippingNote}</div>
                  )}

                  {group.freeThreshold > 0 && !group.freeShipping && (
                    <div className="space-y-1 pt-0.5">
                      <div className="flex items-center justify-between text-[11px] font-bold t-muted">
                        <span>
                          خرید <strong className="t-brand-text">{toToman(group.remainingForFree)}</strong> بیشتر از «{group.vendorName}» برای ارسال رایگان این مرسوله
                        </span>
                        <span>{toFa(progress)}٪</span>
                      </div>
                      <div className="h-1.5 t-surface rounded-full overflow-hidden">
                        <div
                          className="h-full rounded-full transition-all"
                          style={{ width: `${progress}%`, backgroundColor: "var(--brand)" }}
                        />
                      </div>
                    </div>
                  )}
                </div>

                <div className="p-3 sm:p-4">
                  <CartItems items={group.items} />
                </div>
              </div>
            );
          })}

          <CartCoupon initialCode={couponCode} discountAmount={discountAmount} error={couponError} />
        </div>

        <aside className="lg:sticky lg:top-24 h-fit">
          <div className="t-card p-5 sm:p-6 space-y-4">
            <h2 className="font-black t-ink text-base">خلاصه سفارش</h2>
            <div className="space-y-2.5 text-sm">
              <div className="flex items-center justify-between t-muted">
                <span>جمع کالاها ({toFa(count)})</span>
                <span className="font-bold t-ink">{toToman(subtotal)}</span>
              </div>
              {discountAmount > 0 && (
                <div className="flex items-center justify-between text-emerald-600 font-bold">
                  <span>تخفیف ({couponCode})</span>
                  <span>− {toToman(discountAmount)}</span>
                </div>
              )}

              {/* تفکیک هزینه ارسال هر فروشگاه */}
              <div className="pt-2 border-t t-border space-y-1.5">
                <div className="text-xs font-bold t-ink">
                  هزینه ارسال ({toFa(shipping.shipmentCount)} مرسوله):
                </div>
                {shipping.groups.map((g, i) => (
                  <div key={g.key} className="flex items-center justify-between text-xs t-muted pr-2">
                    <span className="truncate max-w-[170px]">
                      {toFa(i + 1)}. {g.vendorName}
                    </span>
                    {g.freeShipping ? (
                      <span className="font-bold text-emerald-600">رایگان</span>
                    ) : (
                      <span className="font-bold t-ink">{toToman(g.shippingFee)}</span>
                    )}
                  </div>
                ))}
                <div className="flex items-center justify-between text-xs font-black t-ink pt-1">
                  <span>جمع کل ارسال</span>
                  <span className={shipping.allFree ? "text-emerald-600" : ""}>
                    {shipping.allFree ? "رایگان" : toToman(shipping.totalShipping)}
                  </span>
                </div>
              </div>
            </div>

            <div className="border-t border-dashed t-border pt-4 flex items-center justify-between">
              <span className="font-black t-ink">مبلغ قابل پرداخت</span>
              <span className="text-xl font-black t-brand-text">{toToman(total)}</span>
            </div>

            <Link href="/checkout" className="w-full t-cta-btn t-cta-primary text-center">
              ادامه فرآیند خرید و انتخاب آدرس
            </Link>

            <div className="flex items-center justify-center gap-1.5 text-[11px] t-muted pt-1">
              <ShieldIcon className="w-3.5 h-3.5" />
              <span>پرداخت یکجا، ارسال مستقیم و مجزا از هر فروشگاه</span>
            </div>
          </div>
        </aside>
      </div>
    </div>
  );
}
