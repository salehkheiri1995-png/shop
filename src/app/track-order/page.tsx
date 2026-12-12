import Link from "next/link";
import { headers } from "next/headers";
import type { Metadata } from "next";
import { db } from "@/lib/db";
import { getSettings, setting, getSafeBaseUrl } from "@/lib/settings";
import { checkRateLimit, extractIpFromHeaders } from "@/lib/rate-limit";
import { toEnDigits, toFa, toToman, formatDateTime, orderStatusLabel } from "@/lib/format";
import { TruckIcon, SearchIcon } from "@/components/icons";

export const dynamic = "force-dynamic";

export async function generateMetadata(): Promise<Metadata> {
  const s = await getSettings();
  const storeName = setting(s, "store_name", "فروشگاه");
  const baseUrl = getSafeBaseUrl(s);
  return {
    title: "پیگیری سفارش",
    description: `پیگیری آنلاین وضعیت و کد رهگیری مرسوله در ${storeName}`,
    alternates: { canonical: `${baseUrl}/track-order` },
    robots: { index: false, follow: false },
  };
}

const STEPS = [
  { key: "PENDING", label: "ثبت سفارش" },
  { key: "PAID", label: "تأیید پرداخت" },
  { key: "SHIPPED", label: "ارسال شده" },
  { key: "DELIVERED", label: "تحویل شده" },
];

export default async function TrackOrderPage({
  searchParams,
}: {
  searchParams: Promise<{ order?: string; phone?: string }>;
}) {
  const sp = await searchParams;
  const orderNumber = toEnDigits(sp.order ?? "").trim().replace(/^#/, "");
  const phone = toEnDigits(sp.phone ?? "").trim();

  const searched = Boolean(orderNumber && phone);
  const ip = extractIpFromHeaders(await headers());
  const allowed = !searched || checkRateLimit("track_order_ip", ip, 15, 60_000);
  const order =
    searched && allowed
      ? await db.order.findFirst({
          where: { orderNumber, customerPhone: phone },
          include: {
            items: { select: { id: true, productName: true, quantity: true, price: true } },
            statusHistory: { orderBy: { createdAt: "desc" } },
          },
        })
    : null;

  const currentStep = order ? STEPS.findIndex((s) => s.key === order.status) : -1;

  return (
    <div className="max-w-2xl mx-auto px-4 py-10 space-y-6">
      <div className="text-center">
        <div className="w-14 h-14 rounded-2xl t-accent-soft t-brand-text flex items-center justify-center mx-auto mb-3">
          <TruckIcon className="w-7 h-7" />
        </div>
        <h1 className="t-section-title text-2xl font-black t-ink">پیگیری وضعیت سفارش</h1>
        <p className="text-sm t-muted mt-1">
          شماره سفارش و شماره موبایل ثبت‌شده هنگام خرید را وارد کنید
        </p>
      </div>

      <form action="/track-order" method="get" className="t-card p-6 space-y-4">
        <div className="grid sm:grid-cols-2 gap-4">
          <div>
            <label className="block text-xs font-bold t-muted mb-1.5">شماره سفارش *</label>
            <input
              name="order"
              required
              dir="ltr"
              defaultValue={orderNumber}
              placeholder="مثلاً: 1001"
              className="w-full h-11 px-3.5 t-btn border t-border t-surface t-ink text-sm text-left font-mono focus:outline-none focus:border-[var(--brand)]"
            />
          </div>
          <div>
            <label className="block text-xs font-bold t-muted mb-1.5">شماره موبایل گیرنده *</label>
            <input
              name="phone"
              required
              dir="ltr"
              defaultValue={phone}
              placeholder="09121234567"
              className="w-full h-11 px-3.5 t-btn border t-border t-surface t-ink text-sm text-left font-mono focus:outline-none focus:border-[var(--brand)]"
            />
          </div>
        </div>
        <button
          type="submit"
          className="w-full h-11 t-btn t-cta-primary text-sm font-extrabold flex items-center justify-center gap-2 transition"
        >
          <SearchIcon className="w-4 h-4" />
          جستجو و پیگیری سفارش
        </button>
      </form>

      {searched && !order && (
        <div className="bg-red-500/10 border border-red-500/30 text-red-600 rounded-2xl p-4 text-sm text-center font-bold">
          سفارشی با این شماره و موبایل یافت نشد. لطفاً اطلاعات را بررسی کنید.
        </div>
      )}

      {order && (
        <div className="t-card p-6 space-y-5 animate-fade-in">
          <div className="flex flex-wrap items-center justify-between gap-2 pb-4 border-b t-border">
            <div>
              <div className="font-black t-ink text-lg">سفارش #{toFa(order.orderNumber)}</div>
              <div className="text-xs t-muted mt-0.5">{formatDateTime(order.createdAt)}</div>
            </div>
            <span className={`px-3 py-1 rounded-full text-xs font-bold ${orderStatusLabel(order.status).color}`}>
              {orderStatusLabel(order.status).label}
            </span>
          </div>

          {order.status !== "CANCELLED" && (
            <div className="grid grid-cols-4 gap-2">
              {STEPS.map((st, idx) => (
                <div key={st.key} className="text-center">
                  <div
                    className={`h-2 rounded-full mb-2 ${idx <= currentStep ? "" : "t-surface-alt"}`}
                    style={idx <= currentStep ? { backgroundColor: "var(--brand)" } : undefined}
                  />
                  <div className={`text-xs font-bold ${idx <= currentStep ? "t-brand-text" : "t-muted"}`}>
                    {st.label}
                  </div>
                </div>
              ))}
            </div>
          )}

          {(order.trackingCode || order.shippingCarrier) && (
            <div className="t-accent-soft border border-[var(--brand)]/20 rounded-2xl p-4 text-xs flex flex-wrap items-center justify-between gap-2">
              <span className="font-bold t-brand-text">
                کد رهگیری {order.shippingCarrier ? `(${order.shippingCarrier})` : ""}:
              </span>
              <span className="font-mono font-black t-ink text-sm" dir="ltr">
                {order.trackingCode}
              </span>
            </div>
          )}

          <div className="space-y-2 text-xs">
            <div className="font-black t-ink text-sm">اقلام سفارش</div>
            {order.items.map((i) => (
              <div key={i.id} className="flex justify-between py-1.5 border-b t-border last:border-0">
                <span className="t-ink">{i.productName} × {toFa(i.quantity)}</span>
                <span className="font-bold t-ink">{toToman(i.price * i.quantity)}</span>
              </div>
            ))}
            <div className="flex justify-between font-black text-sm pt-2">
              <span className="t-ink">مبلغ کل</span>
              <span className="t-brand-text">{toToman(order.total)}</span>
            </div>
          </div>

          {order.statusHistory.length > 0 && (
            <div className="pt-3 border-t t-border space-y-2.5">
              <div className="font-black t-ink text-sm">تاریخچه وضعیت</div>
              {order.statusHistory.map((h) => (
                <div key={h.id} className="text-xs flex items-start gap-2">
                  <span
                    className="w-2 h-2 rounded-full mt-1.5 shrink-0"
                    style={{ backgroundColor: "var(--brand)" }}
                  />
                  <div>
                    <span className="font-bold t-ink">{orderStatusLabel(h.toStatus).label}</span>
                    <span className="t-muted mr-2">{formatDateTime(h.createdAt)}</span>
                    {h.note && <div className="t-muted mt-0.5">{h.note}</div>}
                  </div>
                </div>
              ))}
            </div>
          )}

          <div className="text-center pt-2">
            <Link href="/account/orders" className="text-xs font-bold t-brand-text hover:underline">
              ورود به حساب کاربری برای مشاهده فاکتور و جزئیات بیشتر ←
            </Link>
          </div>
        </div>
      )}
    </div>
  );
}
