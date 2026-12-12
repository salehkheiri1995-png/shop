import Link from "next/link";
import { notFound } from "next/navigation";
import { db } from "@/lib/db";
import { requireAdmin } from "@/lib/auth";
import { toFa, toToman, formatDateTime, orderStatusLabel } from "@/lib/format";
import { fulfillmentStatusLabel } from "@/lib/vendor";
import OrderStatusControl from "@/components/order-status-control";
import PrintButton from "@/components/print-button";
import AdminShipmentControls from "@/components/admin-shipment-controls";
import { OrderTrackingForm, OrderAdminNoteForm } from "@/components/order-detail-admin-forms";
import { ArrowIcon, InvoiceIcon, ExternalLinkIcon } from "@/components/icons";

export const dynamic = "force-dynamic";

export default async function AdminOrderDetailPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  await requireAdmin();
  const { id } = await params;
  const order = await db.order.findUnique({
    where: { id },
    include: {
      user: { select: { id: true, name: true, email: true } },
      items: {
        include: {
          product: { select: { id: true, slug: true } },
          vendor: { select: { id: true, name: true } },
        },
      },
      shipments: {
        include: {
          vendor: { select: { id: true, name: true, slug: true } },
          items: { include: { product: { select: { id: true, slug: true } } } },
        },
        orderBy: { createdAt: "asc" },
      },
      statusHistory: { orderBy: { createdAt: "desc" } },
    },
  });

  if (!order) notFound();
  const st = orderStatusLabel(order.status);

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-3">
          <Link href="/admin/orders" className="w-9 h-9 rounded-xl border border-slate-200 bg-white flex items-center justify-center hover:bg-slate-50 no-print">
            <ArrowIcon className="w-4 h-4 rotate-180" />
          </Link>
          <div>
            <div className="flex items-center gap-2 flex-wrap">
              <h1 className="text-xl font-black text-slate-900">سفارش #{toFa(order.orderNumber)}</h1>
              <span className={`px-2.5 py-0.5 rounded-full text-xs font-bold ${st.color}`}>{st.label}</span>
            </div>
            <p className="text-xs text-slate-500 mt-0.5">{formatDateTime(order.createdAt)}</p>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2 no-print">
          <OrderStatusControl orderId={order.id} status={order.status} />
          <Link
            href={`/invoice/${order.orderNumber}`}
            className="inline-flex items-center gap-1.5 border border-slate-200 bg-white hover:bg-slate-50 text-slate-700 text-xs font-bold px-3.5 py-2.5 rounded-xl"
          >
            <InvoiceIcon className="w-4 h-4" />
            فاکتور رسمی
          </Link>
          <PrintButton />
        </div>
      </div>

      <div className="grid lg:grid-cols-12 gap-5">
        <div className="lg:col-span-8 space-y-5">
          {/* مرسوله‌ها و اقلام سفارش به تفکیک فروشگاه */}
          {order.shipments.length > 0 ? (
            <div className="space-y-4">
              {order.shipments.map((sh, idx) => {
                const shSt = fulfillmentStatusLabel(sh.status);
                return (
                  <div key={sh.id} className="bg-white rounded-3xl border border-slate-200 p-5 space-y-3">
                    <div className="flex flex-wrap items-center justify-between gap-2 pb-3 border-b border-slate-100">
                      <div className="flex flex-wrap items-center gap-2">
                        <span className="px-2 py-0.5 rounded-full bg-indigo-600 text-white text-[10px] font-black">
                          مرسوله {toFa(idx + 1)}
                        </span>
                        {sh.vendor ? (
                          <Link
                            href={`/admin/vendors/${sh.vendor.id}`}
                            className="font-black text-sm text-slate-900 hover:text-indigo-600"
                          >
                            فروشگاه {sh.vendor.name}
                          </Link>
                        ) : (
                          <span className="font-black text-sm text-slate-900">{sh.vendorName}</span>
                        )}
                        <span className={`px-2 py-0.5 rounded-full text-[10px] font-bold ${shSt.color}`}>
                          {shSt.label}
                        </span>
                      </div>
                      <div className="text-xs text-slate-500">
                        ارسال:{" "}
                        <strong className={sh.shippingCost === 0 ? "text-emerald-600" : "text-slate-900"}>
                          {sh.shippingCost === 0 ? "رایگان" : toToman(sh.shippingCost)}
                        </strong>
                      </div>
                    </div>

                    <div className="divide-y divide-slate-100">
                      {sh.items.map((item) => (
                        <div key={item.id} className="py-2.5 flex flex-wrap items-center justify-between gap-2 text-xs">
                          <div>
                            <div className="flex items-center gap-2">
                              {item.product ? (
                                <Link href={`/admin/products/${item.product.id}/edit`} className="font-bold text-slate-900 hover:text-indigo-600">
                                  {item.productName}
                                </Link>
                              ) : (
                                <span className="font-bold text-slate-800">{item.productName}</span>
                              )}
                              {item.product?.slug && (
                                <Link href={`/products/${item.product.slug}`} target="_blank" className="text-slate-400 hover:text-indigo-600 no-print">
                                  <ExternalLinkIcon className="w-3.5 h-3.5" />
                                </Link>
                              )}
                            </div>
                            <div className="text-slate-500 mt-0.5">
                              {toToman(item.price)} × {toFa(item.quantity)}
                            </div>
                          </div>
                          <div className="font-black text-slate-900">{toToman(item.price * item.quantity)}</div>
                        </div>
                      ))}
                    </div>

                    {sh.vendor && (
                      <div className="bg-slate-50 rounded-2xl px-3.5 py-2 flex flex-wrap items-center justify-between gap-2 text-[11px] text-slate-600">
                        <span>جمع کالا: <strong>{toToman(sh.subtotal)}</strong></span>
                        <span>کمیسیون سایت: <strong className="text-emerald-700">{toToman(sh.commissionAmount)}</strong></span>
                        <span>سهم خالص فروشنده (با ارسال): <strong className="text-indigo-700">{toToman(sh.vendorNetAmount)}</strong></span>
                      </div>
                    )}

                    <AdminShipmentControls
                      shipmentId={sh.id}
                      initialStatus={sh.status}
                      initialCarrier={sh.shippingCarrier ?? ""}
                      initialTracking={sh.trackingCode ?? ""}
                    />
                  </div>
                );
              })}

              <div className="bg-white rounded-3xl border border-slate-200 p-5 space-y-1.5 text-xs">
                <div className="flex justify-between text-slate-500">
                  <span>جمع کالاها</span>
                  <span>{toToman(order.subtotal)}</span>
                </div>
                {order.discount > 0 && (
                  <div className="flex justify-between text-emerald-600 font-bold">
                    <span>تخفیف {order.discountCode ? `(${order.discountCode})` : ""}</span>
                    <span>− {toToman(order.discount)}</span>
                  </div>
                )}
                <div className="flex justify-between text-slate-500">
                  <span>جمع هزینه ارسال ({toFa(order.shipments.length)} مرسوله)</span>
                  <span>{order.shippingCost === 0 ? "رایگان" : toToman(order.shippingCost)}</span>
                </div>
                <div className="flex justify-between font-black text-base text-slate-900 pt-2 border-t border-slate-100">
                  <span>مبلغ کل سفارش</span>
                  <span className="text-indigo-700">{toToman(order.total)}</span>
                </div>
              </div>
            </div>
          ) : (
            <div className="bg-white rounded-3xl border border-slate-200 p-5">
              <h2 className="font-black text-slate-900 text-sm mb-3">اقلام سفارش</h2>
              <div className="divide-y divide-slate-100">
                {order.items.map((item) => (
                  <div key={item.id} className="py-3 flex flex-wrap items-center justify-between gap-2 text-xs">
                    <div>
                      <div className="flex items-center gap-2">
                        {item.product ? (
                          <Link href={`/admin/products/${item.product.id}/edit`} className="font-bold text-slate-900 hover:text-indigo-600">
                            {item.productName}
                          </Link>
                        ) : (
                          <span className="font-bold text-slate-800">{item.productName}</span>
                        )}
                        {item.product?.slug && (
                          <Link href={`/products/${item.product.slug}`} target="_blank" className="text-slate-400 hover:text-indigo-600 no-print">
                            <ExternalLinkIcon className="w-3.5 h-3.5" />
                          </Link>
                        )}
                      </div>
                      <div className="text-slate-500 mt-0.5">
                        {toToman(item.price)} × {toFa(item.quantity)}
                        {item.vendor && <span className="mr-2">• فروشنده: {item.vendor.name}</span>}
                      </div>
                    </div>
                    <div className="font-black text-slate-900">{toToman(item.price * item.quantity)}</div>
                  </div>
                ))}
              </div>

              <div className="border-t border-slate-100 mt-3 pt-3 space-y-1.5 text-xs">
                <div className="flex justify-between text-slate-500">
                  <span>جمع کالاها</span>
                  <span>{toToman(order.subtotal)}</span>
                </div>
                {order.discount > 0 && (
                  <div className="flex justify-between text-emerald-600 font-bold">
                    <span>تخفیف {order.discountCode ? `(${order.discountCode})` : ""}</span>
                    <span>− {toToman(order.discount)}</span>
                  </div>
                )}
                <div className="flex justify-between text-slate-500">
                  <span>هزینه ارسال</span>
                  <span>{order.shippingCost === 0 ? "رایگان" : toToman(order.shippingCost)}</span>
                </div>
                <div className="flex justify-between font-black text-base text-slate-900 pt-2 border-t border-slate-100">
                  <span>مبلغ کل</span>
                  <span className="text-indigo-700">{toToman(order.total)}</span>
                </div>
              </div>
            </div>
          )}

          <OrderTrackingForm
            orderId={order.id}
            initialCode={order.trackingCode ?? ""}
            initialCarrier={order.shippingCarrier ?? ""}
            status={order.status}
          />

          <OrderAdminNoteForm orderId={order.id} initialNote={order.adminNote ?? ""} />
        </div>

        <div className="lg:col-span-4 space-y-5">
          {/* مشخصات مشتری */}
          <div className="bg-white rounded-3xl border border-slate-200 p-5 space-y-2 text-xs">
            <div className="flex items-center justify-between mb-2">
              <h2 className="font-black text-slate-900 text-sm">اطلاعات مشتری</h2>
              {order.user && (
                <Link href={`/admin/users/${order.user.id}`} className="text-indigo-600 font-bold hover:underline no-print">
                  پروفایل کاربر ←
                </Link>
              )}
            </div>
            <div>نام گیرنده: <strong>{order.customerName}</strong></div>
            <div>موبایل: <strong dir="ltr">{order.customerPhone}</strong></div>
            {order.customerEmail && <div>ایمیل: <strong dir="ltr">{order.customerEmail}</strong></div>}
            {(order.province || order.city) && <div>استان/شهر: <strong>{[order.province, order.city].filter(Boolean).join("، ")}</strong></div>}
            {order.postalCode && <div>کد پستی: <strong className="font-mono" dir="ltr">{order.postalCode}</strong></div>}
            {order.address && <div className="leading-6">آدرس: <strong>{order.address}</strong></div>}
            {order.note && (
              <div className="bg-amber-50 border border-amber-100 rounded-xl p-2.5 text-amber-900 mt-2">
                <strong>یادداشت مشتری:</strong> {order.note}
              </div>
            )}
            <div className="pt-2 border-t border-slate-100 space-y-1">
              <div>درگاه: <strong>{order.paymentGateway === "cod" ? "پرداخت در محل" : "آنلاین"}</strong></div>
              {order.paymentRef && <div>کد پیگیری پرداخت: <strong className="font-mono" dir="ltr">{order.paymentRef}</strong></div>}
              {order.cancelReason && <div className="text-red-600">دلیل لغو: <strong>{order.cancelReason}</strong></div>}
            </div>
          </div>

          {/* تاریخچه تغییرات */}
          <div className="bg-white rounded-3xl border border-slate-200 p-5">
            <h2 className="font-black text-slate-900 text-sm mb-3">تاریخچه وضعیت</h2>
            {order.statusHistory.length === 0 ? (
              <p className="text-xs text-slate-400">سابقه‌ای ثبت نشده است.</p>
            ) : (
              <div className="space-y-3">
                {order.statusHistory.map((h) => {
                  const lbl = orderStatusLabel(h.toStatus);
                  return (
                    <div key={h.id} className="text-xs border-r-2 border-indigo-200 pr-3">
                      <div className="flex items-center gap-1.5 flex-wrap">
                        <span className={`px-2 py-0.5 rounded-full text-[10px] font-bold ${lbl.color}`}>{lbl.label}</span>
                        <span className="text-[10px] text-slate-400">{formatDateTime(h.createdAt)}</span>
                      </div>
                      {h.note && <div className="text-slate-600 mt-1">{h.note}</div>}
                      {h.changedBy && <div className="text-[10px] text-slate-400">توسط: {h.changedBy}</div>}
                    </div>
                  );
                })}
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
