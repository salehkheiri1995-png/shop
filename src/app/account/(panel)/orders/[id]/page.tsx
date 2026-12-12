import Link from "next/link";
import Image from "next/image";
import { notFound } from "next/navigation";
import { requireUser } from "@/lib/auth";
import { db } from "@/lib/db";
import { toFa, toToman, formatDateTime, orderStatusLabel } from "@/lib/format";
import { fulfillmentStatusLabel } from "@/lib/vendor";
import OrderActions from "@/components/order-actions";
import { ArrowIcon, InvoiceIcon, TruckIcon, TicketIcon, BoxIcon, StarIcon } from "@/components/icons";

export const dynamic = "force-dynamic";

const STEPS = [
  { key: "PENDING", label: "ثبت سفارش" },
  { key: "PAID", label: "تأیید پرداخت" },
  { key: "SHIPPED", label: "ارسال مرسوله" },
  { key: "DELIVERED", label: "تحویل به مشتری" },
];

export default async function AccountOrderDetailPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const session = await requireUser("/account/orders");
  const { id } = await params;

  const order = await db.order.findFirst({
    where: { id, userId: session.id },
    include: {
      items: {
        include: {
          vendor: { select: { name: true, slug: true } },
          product: {
            select: {
              slug: true,
              images: { select: { url: true }, orderBy: { sortOrder: "asc" }, take: 1 },
            },
          },
        },
      },
      shipments: {
        include: {
          vendor: { select: { name: true, slug: true, city: true } },
          items: {
            include: {
              product: {
                select: {
                  slug: true,
                  images: { select: { url: true }, orderBy: { sortOrder: "asc" }, take: 1 },
                },
              },
            },
          },
        },
        orderBy: { createdAt: "asc" },
      },
      statusHistory: { orderBy: { createdAt: "desc" } },
    },
  });

  if (!order) notFound();

  const st = orderStatusLabel(order.status);
  const currentStepIdx = STEPS.findIndex((s) => s.key === order.status);

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-3">
          <Link
            href="/account/orders"
            className="w-9 h-9 t-btn border t-border t-surface t-ink flex items-center justify-center hover:bg-[var(--surface-alt)] transition"
            aria-label="بازگشت به سفارش‌ها"
          >
            <ArrowIcon className="w-4 h-4 rotate-180" />
          </Link>
          <div>
            <div className="flex items-center gap-2 flex-wrap">
              <h1 className="t-section-title t-ink">سفارش #{toFa(order.orderNumber)}</h1>
              <span className={`px-2.5 py-0.5 t-badge text-xs font-bold ${st.color}`}>{st.label}</span>
            </div>
            <p className="text-xs t-muted mt-0.5">{formatDateTime(order.createdAt)}</p>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <Link
            href={`/invoice/${order.orderNumber}`}
            className="inline-flex items-center gap-1.5 border t-border t-surface hover:bg-[var(--surface-alt)] t-ink text-xs font-bold px-3.5 py-2.5 t-btn transition"
          >
            <InvoiceIcon className="w-4 h-4" />
            مشاهده و چاپ فاکتور
          </Link>
          <Link
            href={`/account/tickets?orderId=${order.id}`}
            className="inline-flex items-center gap-1.5 t-accent-soft hover:opacity-85 text-xs font-bold px-3.5 py-2.5 t-btn transition"
          >
            <TicketIcon className="w-4 h-4" />
            پشتیبانی این سفارش
          </Link>
        </div>
      </div>

      {/* وضعیت پیشرفت یا لغو */}
      {order.status === "CANCELLED" ? (
        <div className="bg-rose-500/10 border border-rose-500/30 t-btn p-4 text-sm text-rose-700">
          <div className="font-bold">این سفارش لغو شده است.</div>
          {order.cancelReason && <div className="text-xs mt-1">دلیل: {order.cancelReason}</div>}
        </div>
      ) : (
        <div className="t-card p-5">
          <div className="grid grid-cols-4 gap-2">
            {STEPS.map((step, idx) => {
              const done = idx <= currentStepIdx;
              return (
                <div key={step.key} className="text-center">
                  <div
                    className="h-2 rounded-full mb-2 transition"
                    style={{ backgroundColor: done ? "var(--brand)" : "var(--surface-alt)" }}
                  />
                  <div className={`text-xs font-bold ${done ? "t-brand-text" : "t-muted"}`}>
                    {step.label}
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      )}

      {/* کد رهگیری پستی */}
      {(order.trackingCode || order.shippingCarrier) && (
        <div className="t-accent-soft border t-border t-btn p-4 flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 t-btn t-brand-bg flex items-center justify-center shrink-0">
              <TruckIcon className="w-5 h-5" />
            </div>
            <div>
              <div className="text-xs t-brand-text font-bold">
                اطلاعات ارسال {order.shippingCarrier ? `(${order.shippingCarrier})` : ""}
              </div>
              {order.trackingCode && (
                <div className="text-sm font-black t-ink font-mono mt-0.5" dir="ltr">
                  {order.trackingCode}
                </div>
              )}
            </div>
          </div>
          {order.shippedAt && (
            <span className="text-xs t-muted">تاریخ ارسال: {formatDateTime(order.shippedAt)}</span>
          )}
        </div>
      )}

      {/* دکمه‌های عملیات */}
      <div className="t-card p-4 flex flex-wrap items-center justify-between gap-3">
        <div className="text-xs t-muted">
          روش پرداخت:{" "}
          <strong className="t-ink">
            {order.paymentGateway === "cod"
              ? "پرداخت در محل"
              : order.paymentGateway === "card_to_card"
              ? "کارت‌به‌کارت"
              : "پرداخت آنلاین"}
          </strong>
          {order.paymentRef && (
            <span className="mr-3">
              کد پیگیری پرداخت:{" "}
              <strong className="font-mono t-ink" dir="ltr">
                {order.paymentRef}
              </strong>
            </span>
          )}
        </div>
        <OrderActions orderId={order.id} status={order.status} />
      </div>

      {/* اقلام و مرسوله‌های سفارش به تفکیک فروشگاه */}
      {order.shipments.length > 0 ? (
        <div className="space-y-4">
          <div className="flex items-center justify-between gap-2">
            <h2 className="font-black t-ink text-sm">
              مرسوله‌های سفارش ({toFa(order.shipments.length)} مرسوله مستقل)
            </h2>
            {order.shipments.length > 1 && (
              <span className="text-[11px] t-muted">هر فروشگاه بسته خود را جداگانه ارسال می‌کند</span>
            )}
          </div>

          {order.shipments.map((sh, idx) => {
            const shSt = fulfillmentStatusLabel(sh.status);
            return (
              <div key={sh.id} className="t-card overflow-hidden">
                <div className="px-5 py-3.5 t-surface-alt border-b t-border flex flex-wrap items-center justify-between gap-2">
                  <div className="flex items-center gap-2 flex-wrap">
                    <span className="px-2 py-0.5 t-badge t-brand-bg text-[11px] font-black">
                      مرسوله {toFa(idx + 1)}
                    </span>
                    {sh.vendor ? (
                      <Link
                        href={`/stores/${sh.vendor.slug}`}
                        className="text-sm font-black t-ink hover:text-[var(--brand)] transition"
                      >
                        فروشگاه {sh.vendor.name}
                      </Link>
                    ) : (
                      <span className="text-sm font-black t-ink">{sh.vendorName}</span>
                    )}
                    {sh.vendor?.city && <span className="text-[11px] t-muted">• {sh.vendor.city}</span>}
                    <span className={`px-2 py-0.5 rounded-full text-[11px] font-bold ${shSt.color}`}>
                      {shSt.label}
                    </span>
                  </div>
                  <div className="text-xs t-muted">
                    ارسال این مرسوله:{" "}
                    <strong className={sh.shippingCost === 0 ? "text-emerald-600" : "t-ink"}>
                      {sh.shippingCost === 0 ? "رایگان" : toToman(sh.shippingCost)}
                    </strong>
                  </div>
                </div>

                {(sh.trackingCode || sh.shippingCarrier) && (
                  <div className="px-5 py-2.5 bg-indigo-500/5 border-b t-border flex flex-wrap items-center justify-between gap-2 text-xs">
                    <div className="flex items-center gap-2">
                      <TruckIcon className="w-4 h-4 t-brand-text shrink-0" />
                      <span className="t-muted">
                        روش ارسال: <strong className="t-ink">{sh.shippingCarrier || "پست"}</strong>
                      </span>
                      {sh.trackingCode && (
                        <span className="t-muted mr-2">
                          کد رهگیری:{" "}
                          <strong className="font-mono t-ink" dir="ltr">
                            {sh.trackingCode}
                          </strong>
                        </span>
                      )}
                    </div>
                    {sh.shippedAt && (
                      <span className="text-[11px] t-muted">ارسال در {formatDateTime(sh.shippedAt)}</span>
                    )}
                  </div>
                )}

                <div className="px-5 divide-y" style={{ borderColor: "var(--border-color)" }}>
                  {sh.items.map((item) => {
                    const img = item.product?.images[0]?.url;
                    return (
                      <div
                        key={item.id}
                        className="py-3.5 flex flex-wrap items-center justify-between gap-3"
                        style={{ borderColor: "var(--border-color)" }}
                      >
                        <div className="flex items-center gap-3 min-w-0">
                          <div className="relative w-14 h-14 t-img-frame t-surface-alt overflow-hidden shrink-0 border t-border">
                            {img ? (
                              <Image src={img} alt={item.productName} fill className="object-cover" sizes="56px" />
                            ) : (
                              <BoxIcon className="w-6 h-6 t-muted m-4" />
                            )}
                          </div>
                          <div className="min-w-0">
                            {item.product?.slug ? (
                              <Link href={`/products/${item.product.slug}`} className="font-bold text-sm t-ink hover:opacity-75">
                                {item.productName}
                              </Link>
                            ) : (
                              <span className="font-bold text-sm t-ink">{item.productName}</span>
                            )}
                            <div className="text-xs t-muted mt-0.5">
                              {toToman(item.price)} × {toFa(item.quantity)}
                            </div>
                          </div>
                        </div>
                        <div className="flex items-center gap-3">
                          <div className="font-black text-sm t-ink">{toToman(item.price * item.quantity)}</div>
                          {(order.status === "DELIVERED" || sh.status === "DELIVERED") && item.product?.slug && (
                            <Link
                              href={`/products/${item.product.slug}#reviews`}
                              className="inline-flex items-center gap-1 text-xs font-bold text-amber-700 bg-amber-500/15 hover:bg-amber-500/25 px-2.5 py-1.5 t-btn"
                            >
                              <StarIcon className="w-3.5 h-3.5" />
                              ثبت نظر
                            </Link>
                          )}
                        </div>
                      </div>
                    );
                  })}
                </div>
              </div>
            );
          })}
        </div>
      ) : (
        <div className="t-card p-5">
          <h2 className="font-black t-ink text-sm mb-4">اقلام سفارش</h2>
          <div className="divide-y" style={{ borderColor: "var(--border-color)" }}>
            {order.items.map((item) => {
              const img = item.product?.images[0]?.url;
              return (
                <div
                  key={item.id}
                  className="py-3.5 flex flex-wrap items-center justify-between gap-3"
                  style={{ borderColor: "var(--border-color)" }}
                >
                  <div className="flex items-center gap-3 min-w-0">
                    <div className="relative w-14 h-14 t-img-frame t-surface-alt overflow-hidden shrink-0 border t-border">
                      {img ? (
                        <Image src={img} alt={item.productName} fill className="object-cover" sizes="56px" />
                      ) : (
                        <BoxIcon className="w-6 h-6 t-muted m-4" />
                      )}
                    </div>
                    <div className="min-w-0">
                      {item.product?.slug ? (
                        <Link href={`/products/${item.product.slug}`} className="font-bold text-sm t-ink hover:opacity-75">
                          {item.productName}
                        </Link>
                      ) : (
                        <span className="font-bold text-sm t-ink">{item.productName}</span>
                      )}
                      <div className="text-xs t-muted mt-0.5">
                        {toToman(item.price)} × {toFa(item.quantity)}
                        {item.vendor && (
                          <span className="mr-2">• فروشنده: {item.vendor.name}</span>
                        )}
                      </div>
                    </div>
                  </div>
                  <div className="flex items-center gap-3">
                    <div className="font-black text-sm t-ink">{toToman(item.price * item.quantity)}</div>
                    {order.status === "DELIVERED" && item.product?.slug && (
                      <Link
                        href={`/products/${item.product.slug}#reviews`}
                        className="inline-flex items-center gap-1 text-xs font-bold text-amber-700 bg-amber-500/15 hover:bg-amber-500/25 px-2.5 py-1.5 t-btn"
                      >
                        <StarIcon className="w-3.5 h-3.5" />
                        ثبت نظر
                      </Link>
                    )}
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      )}

      {/* اطلاعات تحویل و خلاصه مالی */}
      <div className="grid md:grid-cols-2 gap-4">
        <div className="t-card p-5 space-y-2 text-sm">
          <h2 className="font-black t-ink mb-3">اطلاعات گیرنده</h2>
          <div className="t-muted">
            نام گیرنده: <strong className="t-ink">{order.customerName}</strong>
          </div>
          <div className="t-muted">
            شماره تماس:{" "}
            <strong className="t-ink font-mono" dir="ltr">
              {order.customerPhone}
            </strong>
          </div>
          {(order.province || order.city) && (
            <div className="t-muted">
              شهر: <strong className="t-ink">{[order.province, order.city].filter(Boolean).join("، ")}</strong>
            </div>
          )}
          {order.postalCode && (
            <div className="t-muted">
              کد پستی:{" "}
              <strong className="t-ink font-mono" dir="ltr">
                {order.postalCode}
              </strong>
            </div>
          )}
          {order.address && (
            <div className="t-muted leading-6">
              آدرس: <strong className="t-ink">{order.address}</strong>
            </div>
          )}
          {order.note && (
            <div className="text-xs t-surface-alt border t-border t-btn p-3 t-muted mt-2">
              یادداشت شما: {order.note}
            </div>
          )}
        </div>

        <div className="t-card p-5 space-y-2.5 text-sm">
          <h2 className="font-black t-ink mb-3">خلاصه مالی</h2>
          <div className="flex justify-between t-muted">
            <span>جمع کالاها</span>
            <span className="t-ink font-bold">{toToman(order.subtotal)}</span>
          </div>
          {order.discount > 0 && (
            <div className="flex justify-between text-emerald-600 font-bold">
              <span>تخفیف {order.discountCode ? `(${order.discountCode})` : ""}</span>
              <span>− {toToman(order.discount)}</span>
            </div>
          )}
          <div className="flex justify-between t-muted">
            <span>
              هزینه ارسال
              {order.shipments.length > 1 ? ` (${toFa(order.shipments.length)} مرسوله)` : ""}
            </span>
            <span className="t-ink font-bold">{order.shippingCost === 0 ? "رایگان" : toToman(order.shippingCost)}</span>
          </div>
          {order.shipments.length > 1 && (
            <div className="pr-3 space-y-1 text-[11px] t-muted">
              {order.shipments.map((sh) => (
                <div key={sh.id} className="flex justify-between">
                  <span>• {sh.vendorName}</span>
                  <span>{sh.shippingCost === 0 ? "رایگان" : toToman(sh.shippingCost)}</span>
                </div>
              ))}
            </div>
          )}
          <div className="border-t t-border pt-3 flex justify-between font-black text-base t-ink">
            <span>مبلغ کل</span>
            <span className="t-brand-text">{toToman(order.total)}</span>
          </div>
        </div>
      </div>

      {/* تاریخچه تغییرات وضعیت */}
      {order.statusHistory.length > 0 && (
        <div className="t-card p-5">
          <h2 className="font-black t-ink text-sm mb-4">تاریخچه وضعیت سفارش</h2>
          <div className="space-y-3">
            {order.statusHistory.map((h) => {
              const label = orderStatusLabel(h.toStatus);
              return (
                <div key={h.id} className="flex items-start gap-3 text-xs">
                  <span
                    className="w-2.5 h-2.5 rounded-full mt-1 shrink-0"
                    style={{ backgroundColor: "var(--brand)" }}
                  />
                  <div className="flex-1">
                    <div className="flex flex-wrap items-center gap-2">
                      <span className={`px-2 py-0.5 t-badge font-bold ${label.color}`}>{label.label}</span>
                      <span className="t-muted">{formatDateTime(h.createdAt)}</span>
                    </div>
                    {h.note && <p className="t-muted mt-1">{h.note}</p>}
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      )}
    </div>
  );
}
