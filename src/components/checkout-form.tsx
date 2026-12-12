"use client";

import { useState, useTransition } from "react";
import Link from "next/link";
import { createOrder, checkDiscount, clearCartCoupon } from "@/app/actions";
import { toFa, toToman } from "@/lib/format";
import { TagIcon, CartIcon, MapPinIcon, CheckIcon, PlusIcon, ShieldIcon } from "@/components/icons";
import ProvinceCityFields from "@/components/province-city-fields";

export type SavedAddress = {
  id: string;
  title: string;
  receiverName: string;
  receiverPhone: string;
  province: string;
  city: string;
  address: string;
  postalCode: string | null;
  isDefault: boolean;
  source?: "saved" | "previous_order";
};

type SummaryItem = {
  id: string;
  name: string;
  slug: string;
  quantity: number;
  price: number;
  vendorName?: string | null;
};

export type CheckoutShipmentSummary = {
  key: string;
  vendorName: string;
  vendorSlug: string | null;
  vendorCity: string | null;
  subtotal: number;
  shippingFee: number;
  freeShipping: boolean;
  shippingNote: string | null;
  itemsCount: number;
  items: SummaryItem[];
};

export default function CheckoutForm({
  subtotal,
  items,
  user,
  addresses = [],
  initialCode = "",
  initialDiscount = 0,
  initialDescription = "",
  shippingFee = 0,
  freeShipping = false,
  freeThreshold = 0,
  shipments = [],
  codEnabled = true,
}: {
  subtotal: number;
  items: SummaryItem[];
  user: { name?: string; email?: string; phone?: string | null } | null;
  addresses?: SavedAddress[];
  initialCode?: string;
  initialDiscount?: number;
  initialDescription?: string;
  shippingFee?: number;
  freeShipping?: boolean;
  freeThreshold?: number;
  shipments?: CheckoutShipmentSummary[];
  codEnabled?: boolean;
}) {
  const defaultAddr = addresses.find((a) => a.isDefault) ?? addresses[0] ?? null;

  const [pending, startTransition] = useTransition();
  const [error, setError] = useState("");
  const [selectedAddressId, setSelectedAddressId] = useState<string>(defaultAddr?.id ?? "NEW");
  const [saveAddress, setSaveAddress] = useState(true);
  const [addressTitle, setAddressTitle] = useState("");
  const [discountCode, setDiscountCode] = useState(initialCode);
  const [discount, setDiscount] = useState<{
    ok: boolean;
    amount: number;
    description?: string;
    error?: string;
  }>(
    initialDiscount > 0
      ? { ok: true, amount: initialDiscount, description: initialDescription || "کد تخفیف" }
      : { ok: true, amount: 0 }
  );
  const [paymentMethod, setPaymentMethod] = useState<"online" | "cod">("online");
  const [form, setForm] = useState({
    name: defaultAddr?.receiverName ?? user?.name ?? "",
    phone: defaultAddr?.receiverPhone ?? user?.phone ?? "",
    email: user?.email ?? "",
    province: defaultAddr?.province ?? "",
    city: defaultAddr?.city ?? "",
    postalCode: defaultAddr?.postalCode ?? "",
    address: defaultAddr?.address ?? "",
    note: "",
  });

  function selectAddress(addrId: string) {
    setSelectedAddressId(addrId);
    if (addrId === "NEW") {
      setForm((f) => ({
        ...f,
        name: user?.name ?? "",
        phone: user?.phone ?? "",
        province: "",
        city: "",
        postalCode: "",
        address: "",
      }));
      setSaveAddress(true);
      return;
    }
    const addr = addresses.find((a) => a.id === addrId);
    if (!addr) return;
    setForm((f) => ({
      ...f,
      name: addr.receiverName,
      phone: addr.receiverPhone,
      province: addr.province,
      city: addr.city,
      postalCode: addr.postalCode ?? "",
      address: addr.address,
    }));
    // اگر از خرید قبلی انتخاب شده و هنوز در دفترچه نیست، پیشنهاد ذخیره روشن بماند
    setSaveAddress(addr.source === "previous_order");
  }

  function setField(k: keyof typeof form, v: string) {
    setForm((f) => ({ ...f, [k]: v }));
  }

  async function applyCode() {
    if (!discountCode.trim()) return;
    const res = await checkDiscount(discountCode.trim(), subtotal);
    if (res.ok) setDiscount({ ok: true, amount: res.amount, description: res.description });
    else setDiscount({ ok: false, amount: 0, error: res.error });
  }

  async function removeCode() {
    setDiscountCode("");
    setDiscount({ ok: true, amount: 0 });
    await clearCartCoupon();
  }

  function handle(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    setError("");
    startTransition(async () => {
      const cleanStreet = form.address.trim();
      const fullAddress = [form.province, form.city, cleanStreet].filter(Boolean).join("، ");
      const res = await createOrder({
        name: form.name,
        phone: form.phone,
        email: form.email,
        province: form.province,
        city: form.city,
        postalCode: form.postalCode,
        address: fullAddress,
        streetAddress: cleanStreet,
        addressTitle: addressTitle.trim() || undefined,
        saveAddress,
        note: form.note,
        discountCode: discount.ok && discount.amount > 0 ? discountCode : "",
        paymentMethod,
      });
      if (res?.error) setError(res.error);
    });
  }

  const discountAmount = discount.ok ? discount.amount : 0;
  const total = Math.max(0, subtotal - discountAmount + shippingFee);
  const inputCls = "w-full h-11 t-btn border t-border t-surface t-ink px-3.5 text-sm transition";
  const selectedObj = addresses.find((a) => a.id === selectedAddressId);
  const showSaveCheckbox = selectedAddressId === "NEW" || selectedObj?.source === "previous_order";

  return (
    <div className="grid grid-cols-1 lg:grid-cols-3 gap-6 items-start">
      <form onSubmit={handle} className="lg:col-span-2 space-y-6">
        {/* انتخاب سریع از آدرس‌های ذخیره‌شده و خریدهای قبلی */}
        {addresses.length > 0 && (
          <div className="t-card p-5 space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div>
                <h2 className="font-black t-ink text-base flex items-center gap-2">
                  <MapPinIcon className="w-5 h-5 t-brand-text" />
                  آدرس‌های قبلی و ذخیره‌شده شما
                </h2>
                <p className="text-xs t-muted mt-0.5">
                  یکی از آدرس‌های قبلی خود را انتخاب کنید یا آدرس جدیدی وارد نمایید
                </p>
              </div>
              <Link href="/account/addresses" className="text-xs font-bold t-brand-text hover:underline">
                مدیریت دفترچه آدرس ←
              </Link>
            </div>

            <div className="grid sm:grid-cols-2 gap-3">
              {addresses.map((a) => {
                const active = selectedAddressId === a.id;
                return (
                  <button
                    key={a.id}
                    type="button"
                    onClick={() => selectAddress(a.id)}
                    className={`text-right p-4 t-btn border-2 transition flex flex-col justify-between gap-2 ${
                      active ? "t-accent-soft" : "t-surface t-border hover:opacity-90"
                    }`}
                    style={active ? { borderColor: "var(--brand)" } : undefined}
                  >
                    <div className="flex items-center justify-between gap-2 w-full">
                      <div className="flex items-center gap-1.5 min-w-0">
                        <span
                          className={`w-5 h-5 rounded-full flex items-center justify-center shrink-0 border ${
                            active ? "t-brand-bg border-transparent" : "t-border"
                          }`}
                        >
                          {active && <CheckIcon className="w-3 h-3" />}
                        </span>
                        <span className="font-black text-xs sm:text-sm t-ink truncate">{a.title}</span>
                      </div>
                      {a.isDefault ? (
                        <span className="px-2 py-0.5 t-badge t-brand-bg text-[10px] font-bold shrink-0">
                          پیش‌فرض
                        </span>
                      ) : a.source === "previous_order" ? (
                        <span className="px-2 py-0.5 t-badge t-surface-alt t-muted border t-border text-[10px] font-bold shrink-0">
                          خرید قبلی
                        </span>
                      ) : null}
                    </div>
                    <p className="text-xs t-muted leading-5 line-clamp-2">
                      {[a.province, a.city].filter(Boolean).join("، ")} — {a.address}
                    </p>
                    <div className="text-[11px] t-muted flex flex-wrap gap-x-3 gap-y-0.5">
                      <span className="font-bold t-ink">{a.receiverName}</span>
                      <span dir="ltr">{a.receiverPhone}</span>
                    </div>
                  </button>
                );
              })}

              {/* دکمه وارد کردن آدرس جدید */}
              <button
                type="button"
                onClick={() => selectAddress("NEW")}
                className={`p-4 t-btn border-2 border-dashed transition flex flex-col items-center justify-center gap-2 min-h-[112px] ${
                  selectedAddressId === "NEW"
                    ? "t-accent-soft"
                    : "t-surface t-border t-muted hover:text-[var(--ink)]"
                }`}
                style={selectedAddressId === "NEW" ? { borderColor: "var(--brand)" } : undefined}
              >
                <span className="w-9 h-9 rounded-full t-surface-alt border t-border flex items-center justify-center">
                  <PlusIcon className="w-4 h-4" />
                </span>
                <span className="text-xs font-black t-ink">وارد کردن آدرس جدید</span>
              </button>
            </div>
          </div>
        )}

        {/* فرم اطلاعات گیرنده و آدرس تحویل */}
        <div className="t-card p-5 sm:p-6 space-y-4">
          <div className="flex items-center justify-between gap-2">
            <h2 className="font-black t-ink text-base">اطلاعات گیرنده و نشانی تحویل</h2>
            {selectedObj && (
              <span className="text-[11px] font-bold t-brand-text">
                انتخاب‌شده: {selectedObj.title}
              </span>
            )}
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label className="block text-xs font-bold t-muted mb-1.5">نام و نام خانوادگی گیرنده *</label>
              <input
                name="name"
                value={form.name}
                onChange={(e) => setField("name", e.target.value)}
                required
                minLength={3}
                className={inputCls}
              />
            </div>
            <div>
              <label className="block text-xs font-bold t-muted mb-1.5">شماره موبایل گیرنده *</label>
              <input
                name="phone"
                value={form.phone}
                onChange={(e) => setField("phone", e.target.value)}
                required
                className={`${inputCls} text-left font-mono`}
                placeholder="09121234567"
                dir="ltr"
              />
            </div>
            <div>
              <label className="block text-xs font-bold t-muted mb-1.5">ایمیل (اختیاری برای ارسال رسید)</label>
              <input
                name="email"
                value={form.email}
                onChange={(e) => setField("email", e.target.value)}
                type="email"
                className={`${inputCls} text-left`}
                dir="ltr"
                placeholder="name@example.com"
              />
            </div>
            <div>
              <label className="block text-xs font-bold t-muted mb-1.5">کد پستی (۱۰ رقمی)</label>
              <input
                name="postalCode"
                value={form.postalCode}
                onChange={(e) => setField("postalCode", e.target.value)}
                maxLength={10}
                className={`${inputCls} text-left font-mono`}
                dir="ltr"
                placeholder="1969814175"
              />
            </div>
            <ProvinceCityFields
              province={form.province}
              city={form.city}
              onChange={(province, city) => setForm((f) => ({ ...f, province, city }))}
            />
            <div className="sm:col-span-2">
              <label className="block text-xs font-bold t-muted mb-1.5">آدرس دقیق پستی *</label>
              <textarea
                name="address"
                required
                minLength={5}
                value={form.address}
                onChange={(e) => setField("address", e.target.value)}
                rows={2}
                className={`${inputCls} h-auto py-2.5 resize-none`}
                placeholder="خیابان، کوچه، پلاک، واحد"
              />
            </div>

            {showSaveCheckbox && (
              <div className="sm:col-span-2 p-3.5 t-surface-alt border t-border t-btn space-y-2.5">
                <label className="flex items-center gap-2 text-xs font-bold t-ink cursor-pointer">
                  <input
                    type="checkbox"
                    checked={saveAddress}
                    onChange={(e) => setSaveAddress(e.target.checked)}
                    className="w-4 h-4 rounded accent-[var(--brand)]"
                  />
                  <span>ذخیره این آدرس در دفترچه آدرس‌ها برای انتخاب سریع در خریدهای بعدی</span>
                </label>
                {saveAddress && (
                  <input
                    value={addressTitle}
                    onChange={(e) => setAddressTitle(e.target.value)}
                    placeholder="عنوان دلخواه آدرس (مثلاً: خانه، محل کار — اختیاری)"
                    className="w-full h-9 t-btn border t-border t-surface t-ink px-3 text-xs"
                  />
                )}
              </div>
            )}

            <div className="sm:col-span-2">
              <label className="block text-xs font-bold t-muted mb-1.5">توضیحات تکمیلی سفارش (اختیاری)</label>
              <input
                name="note"
                value={form.note}
                onChange={(e) => setField("note", e.target.value)}
                className={inputCls}
                placeholder="مثلاً: تحویل بعد از ساعت ۶ عصر یا تماس پیش از ارسال"
              />
            </div>
          </div>
        </div>

        {/* کد تخفیف */}
        <div className="t-card p-5">
          <h2 className="font-black t-ink text-sm mb-3 flex items-center gap-2">
            <TagIcon className="w-4 h-4 t-brand-text" /> کد تخفیف
          </h2>
          <div className="flex gap-2">
            <input
              value={discountCode}
              onChange={(e) => setDiscountCode(e.target.value.toUpperCase())}
              className={`${inputCls} font-mono uppercase text-left`}
              dir="ltr"
              placeholder="WELCOME10"
            />
            <button
              type="button"
              onClick={applyCode}
              className="h-11 px-5 t-btn t-brand-bg text-sm font-bold transition shrink-0"
            >
              اعمال
            </button>
            {discountAmount > 0 && (
              <button
                type="button"
                onClick={removeCode}
                className="h-11 px-3 t-btn border border-rose-500/30 text-rose-600 text-xs font-bold hover:bg-rose-500/10 shrink-0"
              >
                حذف
              </button>
            )}
          </div>
          {discount.ok && discount.amount > 0 && (
            <div className="text-xs text-emerald-600 font-bold mt-2">
              {discount.description} اعمال شد: {toToman(discount.amount)}
            </div>
          )}
          {!discount.ok && discount.error && (
            <div className="text-xs font-bold text-rose-600 mt-2">{discount.error}</div>
          )}
        </div>

        {/* روش پرداخت */}
        <div className="t-card p-5">
          <h2 className="font-black t-ink text-base mb-3">روش پرداخت</h2>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <button
              type="button"
              onClick={() => setPaymentMethod("online")}
              className={`t-btn border-2 p-4 text-right transition ${
                paymentMethod === "online" ? "t-accent-soft" : "t-surface t-border hover:opacity-90"
              }`}
              style={paymentMethod === "online" ? { borderColor: "var(--brand)" } : undefined}
            >
              <div className="font-bold text-sm t-ink">پرداخت آنلاین / کارت‌به‌کارت</div>
              <div className="text-xs t-muted mt-1">پرداخت امن با کلیه کارت‌های عضو شتاب</div>
            </button>
            {codEnabled && (
              <button
                type="button"
                onClick={() => setPaymentMethod("cod")}
                className={`t-btn border-2 p-4 text-right transition ${
                  paymentMethod === "cod" ? "t-accent-soft" : "t-surface t-border hover:opacity-90"
                }`}
                style={paymentMethod === "cod" ? { borderColor: "var(--brand)" } : undefined}
              >
                <div className="font-bold text-sm t-ink">پرداخت در محل</div>
                <div className="text-xs t-muted mt-1">پرداخت هنگام تحویل سفارش به پیک</div>
              </button>
            )}
          </div>
        </div>

        {/* تفکیک مرسوله‌ها و هزینه ارسال هر فروشگاه */}
        {shipments.length > 0 && (
          <div className="t-card p-5 space-y-3">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <h2 className="font-black t-ink text-base">
                تفکیک مرسوله‌ها و هزینه ارسال ({toFa(shipments.length)} مرسوله)
              </h2>
              {shipments.length > 1 && (
                <span className="text-[11px] font-bold t-accent-soft t-brand-text px-2.5 py-1 t-badge">
                  ارسال جداگانه از هر فروشگاه
                </span>
              )}
            </div>
            <div className="space-y-3">
              {shipments.map((sh, idx) => (
                <div
                  key={sh.key}
                  className="p-3.5 rounded-2xl t-surface-alt border t-border space-y-2 text-xs"
                >
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div className="font-black t-ink">
                      مرسوله {toFa(idx + 1)}: {sh.vendorName}
                      {sh.vendorCity ? <span className="t-muted font-normal"> ({sh.vendorCity})</span> : null}
                    </div>
                    <div className="font-bold">
                      {sh.freeShipping ? (
                        <span className="text-emerald-600">ارسال رایگان ✓</span>
                      ) : (
                        <span className="t-ink">ارسال: {toToman(sh.shippingFee)}</span>
                      )}
                    </div>
                  </div>
                  {sh.shippingNote && <div className="text-[11px] t-muted">{sh.shippingNote}</div>}
                  <div className="divide-y t-border">
                    {sh.items.map((it) => (
                      <div key={it.id} className="py-1.5 flex items-center justify-between gap-2">
                        <span className="t-ink font-medium truncate">{it.name}</span>
                        <span className="t-muted shrink-0">
                          {toFa(it.quantity)} × {toToman(it.price)}
                        </span>
                      </div>
                    ))}
                  </div>
                </div>
              ))}
            </div>
          </div>
        )}

        {error && (
          <div className="bg-rose-500/10 border border-rose-500/30 text-rose-600 t-btn p-4 text-sm font-bold">
            {error}
          </div>
        )}

        <div className="t-card p-5 lg:hidden space-y-3">
          <div className="flex items-center justify-between font-black text-base">
            <span className="t-ink">مبلغ قابل پرداخت</span>
            <span className="t-brand-text">{toToman(total)}</span>
          </div>
          <button type="submit" disabled={pending} className="w-full t-cta-btn t-cta-primary disabled:opacity-60">
            {pending ? "در حال ثبت سفارش..." : paymentMethod === "online" ? "ثبت سفارش و پرداخت" : "ثبت نهایی سفارش"}
          </button>
        </div>

        <button
          type="submit"
          disabled={pending}
          className="hidden lg:inline-flex w-full t-cta-btn t-cta-primary disabled:opacity-60"
        >
          {pending
            ? "در حال ثبت سفارش..."
            : paymentMethod === "online"
            ? "ثبت سفارش و انتقال به صفحه پرداخت"
            : "تأیید و ثبت نهایی سفارش"}
        </button>
      </form>

      {/* ستون خلاصه همگام‌سازی‌شده زنده */}
      <aside className="hidden lg:block sticky top-24">
        <div className="t-card p-5 sm:p-6 space-y-4">
          <h2 className="font-black t-ink text-base flex items-center gap-2">
            <CartIcon className="w-5 h-5 t-brand-text" /> خلاصه سفارش ({toFa(items.length)})
          </h2>
          <div className="space-y-3 max-h-80 overflow-y-auto">
            {items.map((item) => (
              <div key={item.id} className="flex items-center justify-between gap-2 text-xs sm:text-sm">
                <Link
                  href={`/products/${item.slug}`}
                  className="t-ink hover:opacity-75 line-clamp-1 font-bold transition"
                >
                  {item.name}
                </Link>
                <span className="t-muted text-xs shrink-0">
                  {toFa(item.quantity)} × {toToman(item.price)}
                </span>
              </div>
            ))}
          </div>
          <div className="pt-4 border-t border-dashed t-border text-sm space-y-2.5">
            <div className="flex justify-between t-muted">
              <span>جمع کالاها</span>
              <span className="font-bold t-ink">{toToman(subtotal)}</span>
            </div>
            {discountAmount > 0 && (
              <div className="flex justify-between text-emerald-600 font-bold">
                <span>تخفیف</span>
                <span>− {toToman(discountAmount)}</span>
              </div>
            )}
            <div className="flex justify-between t-muted">
              <span>هزینه ارسال ({toFa(Math.max(1, shipments.length))} مرسوله)</span>
              <span className={`font-bold ${freeShipping ? "text-emerald-600" : "t-ink"}`}>
                {freeShipping ? "رایگان" : toToman(shippingFee)}
              </span>
            </div>
            {shipments.length > 1 && (
              <div className="space-y-1 pr-2 border-r-2 t-border text-[11px] t-muted">
                {shipments.map((sh) => (
                  <div key={sh.key} className="flex justify-between gap-2">
                    <span className="truncate">{sh.vendorName}</span>
                    <span className={sh.freeShipping ? "text-emerald-600 font-bold" : "t-ink font-bold"}>
                      {sh.freeShipping ? "رایگان" : toToman(sh.shippingFee)}
                    </span>
                  </div>
                ))}
              </div>
            )}
            {!freeShipping && freeThreshold > 0 && (
              <div className="text-[11px] t-muted">
                {toToman(Math.max(0, freeThreshold - subtotal))} دیگر برای ارسال رایگان
              </div>
            )}
            <div className="flex justify-between pt-3 border-t t-border text-base">
              <span className="font-black t-ink">قابل پرداخت</span>
              <span className="font-black t-brand-text">{toToman(total)}</span>
            </div>
          </div>
          <div className="flex items-center justify-center gap-1.5 text-[11px] t-muted pt-1">
            <ShieldIcon className="w-3.5 h-3.5" />
            <span>ضمانت اصالت و بازگشت وجه</span>
          </div>
        </div>
      </aside>
    </div>
  );
}
