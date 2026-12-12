import { requireSeller } from "@/lib/auth";
import { db } from "@/lib/db";
import { toFa, toToman, formatDateTime, orderStatusLabel } from "@/lib/format";
import { fulfillmentStatusLabel, fulfillmentStatusMeta } from "@/lib/vendor";
import SellerShipmentControls from "@/components/seller-shipment-controls";
import SellerOrderItemControls from "@/components/seller-order-item-controls";

export const dynamic = "force-dynamic";

export default async function SellerOrdersPage() {
  const { vendor } = await requireSeller();

  const [shipments, legacyItems] = await Promise.all([
    db.orderShipment.findMany({
      where: { vendorId: vendor.id },
      include: {
        items: true,
        order: {
          select: {
            id: true,
            orderNumber: true,
            status: true,
            customerName: true,
            customerPhone: true,
            province: true,
            city: true,
            address: true,
            postalCode: true,
            note: true,
            createdAt: true,
          },
        },
      },
      orderBy: { createdAt: "desc" },
      take: 100,
    }),
    db.orderItem.findMany({
      where: { vendorId: vendor.id, shipmentId: null },
      include: {
        order: {
          select: {
            orderNumber: true,
            status: true,
            customerName: true,
            customerPhone: true,
            province: true,
            city: true,
            address: true,
            postalCode: true,
            createdAt: true,
          },
        },
      },
      orderBy: { order: { createdAt: "desc" } },
      take: 50,
    }),
  ]);

  const totalCount = shipments.length + legacyItems.length;

  return (
    <div className="space-y-5">
      <div>
        <h1 className="text-xl font-black text-slate-900">مرسوله‌ها و سفارش‌های فروشگاه «{vendor.name}»</h1>
        <p className="text-xs text-slate-500 mt-0.5">
          هر سفارش مشتری که شامل کالاهای شما باشد، به‌صورت مرسوله مستقل با هزینه ارسال اختصاصی فروشگاه شما اینجا ثبت می‌شود.
        </p>
      </div>

      {totalCount === 0 ? (
        <div className="bg-white rounded-3xl border border-slate-200 p-12 text-center text-xs text-slate-500">
          هنوز هیچ سفارشی برای کالاهای شما ثبت نشده است.
        </div>
      ) : (
        <div className="space-y-4">
          {shipments.map((sh) => {
            const ordSt = orderStatusLabel(sh.order.status);
            const shSt = fulfillmentStatusLabel(sh.status);
            const isPaid = ["PAID", "SHIPPED", "DELIVERED"].includes(sh.order.status);

            return (
              <div key={sh.id} className="bg-white rounded-3xl border border-slate-200 p-5 space-y-4">
                <div className="flex flex-wrap items-center justify-between gap-2 pb-3 border-b border-slate-100">
                  <div className="flex flex-wrap items-center gap-2 text-xs">
                    <span className="font-black text-sm text-slate-900">سفارش #{toFa(sh.order.orderNumber)}</span>
                    <span className={`px-2 py-0.5 rounded-full text-[10px] font-bold ${ordSt.color}`}>
                      سفارش: {ordSt.label}
                    </span>
                    <span className={`px-2 py-0.5 rounded-full text-[10px] font-bold ${shSt.color}`}>
                      مرسوله شما: {shSt.label}
                    </span>
                  </div>
                  <span className="text-[11px] text-slate-400">{formatDateTime(sh.order.createdAt)}</span>
                </div>

                <div className="grid md:grid-cols-12 gap-4 text-xs">
                  <div className="md:col-span-7 space-y-2">
                    <div className="font-bold text-slate-700">اقلام مرسوله شما ({toFa(sh.items.length)} ردیف):</div>
                    <div className="bg-slate-50 rounded-2xl p-3 space-y-2">
                      {sh.items.map((it) => (
                        <div key={it.id} className="flex items-center justify-between gap-2">
                          <span className="font-bold text-slate-900">
                            {it.productName} <span className="text-slate-500 font-normal">× {toFa(it.quantity)}</span>
                          </span>
                          <span className="font-bold text-slate-800">{toToman(it.price * it.quantity)}</span>
                        </div>
                      ))}
                      <div className="border-t border-slate-200 pt-2 mt-2 space-y-1 text-[11px] text-slate-600">
                        <div className="flex justify-between">
                          <span>جمع کالاهای شما:</span>
                          <strong className="text-slate-900">{toToman(sh.subtotal)}</strong>
                        </div>
                        <div className="flex justify-between">
                          <span>هزینه ارسال دریافتی شما:</span>
                          <strong className={sh.shippingCost === 0 ? "text-emerald-700" : "text-slate-900"}>
                            {sh.shippingCost === 0 ? "رایگان" : `+ ${toToman(sh.shippingCost)}`}
                          </strong>
                        </div>
                        <div className="flex justify-between">
                          <span>کمیسیون سایت:</span>
                          <span className="text-rose-600">− {toToman(sh.commissionAmount)}</span>
                        </div>
                        <div className="flex justify-between font-black text-emerald-700 text-xs pt-1 border-t border-slate-200">
                          <span>درآمد خالص شما از این مرسوله:</span>
                          <span>{toToman(sh.vendorNetAmount)}</span>
                        </div>
                      </div>
                    </div>
                  </div>

                  <div className="md:col-span-5 space-y-1.5 bg-slate-50 rounded-2xl p-3.5">
                    <div className="font-black text-slate-900 text-xs mb-1">اطلاعات گیرنده برای ارسال بسته</div>
                    <div className="text-slate-700">
                      گیرنده: <strong>{sh.order.customerName}</strong>
                    </div>
                    {isPaid ? (
                      <>
                        <div className="text-slate-600">
                          موبایل: <strong className="font-mono" dir="ltr">{sh.order.customerPhone}</strong>
                        </div>
                        {(sh.order.province || sh.order.city) && (
                          <div className="text-slate-600">
                            شهر: <strong>{[sh.order.province, sh.order.city].filter(Boolean).join("، ")}</strong>
                          </div>
                        )}
                        <div className="text-slate-600 leading-5">
                          نشانی: <strong>{sh.order.address}</strong>
                          {sh.order.postalCode ? ` (کد پستی: ${sh.order.postalCode})` : ""}
                        </div>
                        {sh.order.note && (
                          <div className="text-[11px] bg-amber-50 border border-amber-200 rounded-xl p-2 text-amber-900 mt-1">
                            یادداشت خریدار: {sh.order.note}
                          </div>
                        )}
                      </>
                    ) : (
                      <div className="text-amber-700 leading-5">
                        اطلاعات تماس و آدرس دقیق خریدار بلافاصله پس از تایید پرداخت نمایش داده می‌شود.
                      </div>
                    )}
                  </div>
                </div>

                <div className="pt-2 border-t border-slate-100">
                  <SellerShipmentControls
                    shipmentId={sh.id}
                    orderPaid={isPaid}
                    initialStatus={sh.status}
                    initialTracking={sh.trackingCode ?? ""}
                    initialCarrier={sh.shippingCarrier ?? ""}
                  />
                </div>
              </div>
            );
          })}

          {legacyItems.map((it) => {
            const ordSt = orderStatusLabel(it.order.status);
            const fulSt = fulfillmentStatusMeta(it.fulfillmentStatus);
            const isPaid = ["PAID", "SHIPPED", "DELIVERED"].includes(it.order.status);
            const lineTotal = it.price * it.quantity;

            return (
              <div key={it.id} className="bg-white rounded-3xl border border-slate-200 p-5 space-y-4">
                <div className="flex flex-wrap items-center justify-between gap-2 pb-3 border-b border-slate-100">
                  <div className="flex items-center gap-2 text-xs">
                    <span className="font-black text-slate-900">سفارش #{toFa(it.order.orderNumber)}</span>
                    <span className={`px-2 py-0.5 rounded-full text-[10px] font-bold ${ordSt.color}`}>{ordSt.label}</span>
                    <span className={`px-2 py-0.5 rounded-full text-[10px] font-bold ${fulSt.color}`}>{fulSt.label}</span>
                  </div>
                  <span className="text-[11px] text-slate-400">{formatDateTime(it.order.createdAt)}</span>
                </div>

                <div className="grid md:grid-cols-2 gap-4 text-xs">
                  <div className="space-y-1">
                    <div className="font-black text-slate-900 text-sm">{it.productName}</div>
                    <div className="text-slate-600">
                      تعداد: <strong>{toFa(it.quantity)}</strong> × {toToman(it.price)} = <strong>{toToman(lineTotal)}</strong>
                    </div>
                    <div className="text-slate-500">
                      کمیسیون سایت ({toFa(it.commissionRate)}٪): {toToman(it.commissionAmount)} —{" "}
                      <strong className="text-emerald-700">سهم خالص شما: {toToman(it.vendorNetAmount || lineTotal)}</strong>
                    </div>
                  </div>
                  <div className="space-y-1 bg-slate-50 rounded-2xl p-3">
                    <div className="font-bold text-slate-800">گیرنده: {it.order.customerName}</div>
                    {isPaid ? (
                      <>
                        <div className="text-slate-600">موبایل: <span dir="ltr">{it.order.customerPhone}</span></div>
                        <div className="text-slate-600 leading-5">
                          نشانی: {it.order.address} {it.order.postalCode ? `(کد پستی: ${it.order.postalCode})` : ""}
                        </div>
                      </>
                    ) : (
                      <div className="text-amber-700">اطلاعات تماس و آدرس پس از تایید پرداخت نمایش داده می‌شود.</div>
                    )}
                  </div>
                </div>

                <div className="pt-2 border-t border-slate-100">
                  <SellerOrderItemControls
                    itemId={it.id}
                    orderPaid={isPaid}
                    initialStatus={it.fulfillmentStatus}
                    initialTracking={it.trackingCode ?? ""}
                    initialCarrier={it.shippingCarrier ?? ""}
                  />
                </div>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}
