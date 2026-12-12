import Link from "next/link";
import { notFound } from "next/navigation";
import { requireUser } from "@/lib/auth";
import { db } from "@/lib/db";
import { getSettings, setting } from "@/lib/settings";
import { toFa, toToman, formatDateTime, orderStatusLabel } from "@/lib/format";
import InvoicePrintButton from "@/components/invoice-print-button";

export const dynamic = "force-dynamic";

export default async function InvoicePage({
  params,
}: {
  params: Promise<{ orderNumber: string }>;
}) {
  const { orderNumber } = await params;
  const user = await requireUser(`/invoice/${orderNumber}`);

  const order = await db.order.findUnique({
    where: { orderNumber },
    include: {
      items: { include: { vendor: { select: { name: true } } } },
      shipments: { orderBy: { createdAt: "asc" } },
    },
  });
  if (!order) notFound();

  const isAdmin = user.role === "ADMIN";
  if (order.userId !== user.id && !isAdmin) notFound();

  const s = await getSettings();
  const storeName = setting(s, "store_name", "فروشگاه");
  const storeLogo = setting(s, "store_logo", "");
  const storePhone = setting(s, "phone", "");
  const storeAddress = setting(s, "address", "");
  const st = orderStatusLabel(order.status);

  return (
    <div className="min-h-screen bg-slate-100 text-slate-900 py-8 px-4 print:bg-white print:p-0">
      <div className="max-w-3xl mx-auto space-y-4">
        <div className="flex items-center justify-between no-print">
          <Link
            href={isAdmin ? `/admin/orders/${order.id}` : `/account/orders/${order.id}`}
            className="text-xs font-bold text-slate-600 hover:text-indigo-600"
          >
            ← بازگشت به جزئیات سفارش
          </Link>
          <InvoicePrintButton />
        </div>

        <div className="bg-white rounded-3xl border border-slate-200 p-6 sm:p-8 shadow-sm print:border-0 print:shadow-none print:rounded-none">
          <div className="flex flex-wrap items-start justify-between gap-4 pb-6 border-b-2 border-slate-200">
            <div className="flex items-start gap-3">
              {storeLogo && (
                // eslint-disable-next-line @next/next/no-img-element
                <img src={storeLogo} alt={storeName} className="w-12 h-12 rounded-xl object-contain border border-slate-100 p-1 shrink-0" />
              )}
              <div>
                <h1 className="text-2xl font-black text-slate-900">{storeName}</h1>
                {storePhone && <div className="text-xs text-slate-500 mt-1">تلفن: {storePhone}</div>}
                {storeAddress && <div className="text-xs text-slate-500 mt-0.5">{storeAddress}</div>}
              </div>
            </div>
            <div className="text-left">
              <div className="text-xs font-bold text-slate-400">صورتحساب فروش</div>
              <div className="text-lg font-black text-indigo-700 mt-0.5">#{toFa(order.orderNumber)}</div>
              <div className="text-xs text-slate-500 mt-1">{formatDateTime(order.createdAt)}</div>
              <span className={`inline-block mt-2 px-2.5 py-0.5 rounded-full text-[11px] font-bold ${st.color}`}>
                {st.label}
              </span>
            </div>
          </div>

          <div className="grid sm:grid-cols-2 gap-4 py-5 border-b border-slate-100 text-xs">
            <div className="space-y-1.5">
              <div className="font-black text-slate-900 text-sm">مشخصات خریدار / گیرنده</div>
              <div>نام: <strong>{order.customerName}</strong></div>
              <div>موبایل: <strong dir="ltr">{order.customerPhone}</strong></div>
              {order.customerEmail && <div>ایمیل: <strong dir="ltr">{order.customerEmail}</strong></div>}
              {order.postalCode && <div>کد پستی: <strong dir="ltr">{order.postalCode}</strong></div>}
              {order.address && <div className="leading-6">آدرس: <strong>{order.address}</strong></div>}
            </div>
            <div className="space-y-1.5">
              <div className="font-black text-slate-900 text-sm">اطلاعات پرداخت و ارسال</div>
              <div>روش پرداخت: <strong>{order.paymentGateway === "cod" ? "پرداخت در محل" : "پرداخت آنلاین"}</strong></div>
              {order.paymentRef && <div>کد پیگیری پرداخت: <strong className="font-mono" dir="ltr">{order.paymentRef}</strong></div>}
              {order.shippingCarrier && <div>روش ارسال: <strong>{order.shippingCarrier}</strong></div>}
              {order.trackingCode && <div>کد رهگیری مرسوله: <strong className="font-mono" dir="ltr">{order.trackingCode}</strong></div>}
            </div>
          </div>

          <div className="py-5 overflow-x-auto">
            <table className="w-full text-xs">
              <thead>
                <tr className="border-b border-slate-200 text-slate-500">
                  <th className="py-2.5 text-right">#</th>
                  <th className="py-2.5 text-right">شرح کالا</th>
                  <th className="py-2.5 text-center">تعداد</th>
                  <th className="py-2.5 text-left">قیمت واحد</th>
                  <th className="py-2.5 text-left">جمع کل</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {order.items.map((item, idx) => (
                  <tr key={item.id}>
                    <td className="py-3 text-slate-400">{toFa(idx + 1)}</td>
                    <td className="py-3 font-bold text-slate-800">
                      <div>{item.productName}</div>
                      {item.vendor && (
                        <div className="text-[10px] font-normal text-slate-500 mt-0.5">
                          فروشنده: {item.vendor.name}
                        </div>
                      )}
                    </td>
                    <td className="py-3 text-center">{toFa(item.quantity)}</td>
                    <td className="py-3 text-left">{toToman(item.price)}</td>
                    <td className="py-3 text-left font-bold">{toToman(item.price * item.quantity)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>

          <div className="border-t-2 border-slate-200 pt-4 max-w-xs mr-auto space-y-2 text-xs">
            <div className="flex justify-between">
              <span className="text-slate-500">جمع کالاها</span>
              <span>{toToman(order.subtotal)}</span>
            </div>
            {order.discount > 0 && (
              <div className="flex justify-between text-emerald-600 font-bold">
                <span>تخفیف {order.discountCode ? `(${order.discountCode})` : ""}</span>
                <span>− {toToman(order.discount)}</span>
              </div>
            )}
            <div className="flex justify-between">
              <span className="text-slate-500">
                هزینه ارسال{order.shipments.length > 1 ? ` (${toFa(order.shipments.length)} مرسوله)` : ""}
              </span>
              <span>{order.shippingCost === 0 ? "رایگان" : toToman(order.shippingCost)}</span>
            </div>
            {order.shipments.length > 1 && (
              <div className="pr-3 space-y-1 text-[11px] text-slate-500">
                {order.shipments.map((sh) => (
                  <div key={sh.id} className="flex justify-between">
                    <span>• {sh.vendorName}</span>
                    <span>{sh.shippingCost === 0 ? "رایگان" : toToman(sh.shippingCost)}</span>
                  </div>
                ))}
              </div>
            )}
            <div className="flex justify-between font-black text-base text-slate-900 pt-2 border-t border-slate-100">
              <span>مبلغ قابل پرداخت</span>
              <span className="text-indigo-700">{toToman(order.total)}</span>
            </div>
          </div>

          <div className="mt-8 pt-4 border-t border-slate-100 text-center text-[11px] text-slate-400">
            با تشکر از خرید شما از {storeName} — این فاکتور به‌صورت سیستمی صادر شده است.
          </div>
        </div>
      </div>
    </div>
  );
}
