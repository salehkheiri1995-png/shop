import Link from "next/link";
import { requireSeller } from "@/lib/auth";
import { db } from "@/lib/db";
import { getVendorWalletStats, fulfillmentStatusMeta, isVendorPriorityActive } from "@/lib/vendor";
import { toFa, toToman, formatDate, formatDateTime } from "@/lib/format";

export const dynamic = "force-dynamic";

export default async function SellerDashboardPage() {
  const { vendor } = await requireSeller();

  const [wallet, totalProducts, activeProducts, recentItems] = await Promise.all([
    getVendorWalletStats(vendor.id),
    db.product.count({ where: { vendorId: vendor.id } }),
    db.product.count({ where: { vendorId: vendor.id, active: true } }),
    db.orderItem.findMany({
      where: { vendorId: vendor.id },
      include: {
        order: { select: { orderNumber: true, status: true, customerName: true, createdAt: true } },
      },
      orderBy: { order: { createdAt: "desc" } },
      take: 8,
    }),
  ]);

  const priorityActive = isVendorPriorityActive(vendor);

  const cards = [
    { label: "موجودی قابل برداشت", value: toToman(wallet.availableBalance), accent: "text-emerald-700" },
    { label: "درآمد خالص کل", value: toToman(wallet.totalNetEarnings), accent: "text-slate-900" },
    { label: "فروش کل ناخالص", value: toToman(wallet.grossSales), accent: "text-indigo-700" },
    { label: "محصولات فعال / کل", value: `${toFa(activeProducts)} از ${toFa(totalProducts)}`, accent: "text-slate-900" },
  ];

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-xl font-black text-slate-900">داشبورد فروشگاه «{vendor.name}»</h1>
          <p className="text-xs text-slate-500 mt-0.5">
            نرخ کمیسیون سایت برای غرفه شما: <strong>{toFa(vendor.commissionRate)}٪</strong> • آدرس اختصاصی:{" "}
            <span className="font-mono" dir="ltr">/stores/{vendor.slug}</span>
          </p>
        </div>
        <div className="flex items-center gap-2">
          {vendor.status === "APPROVED" && (
            <Link
              href="/seller/products/new"
              className="bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-black px-4 py-2.5 rounded-xl transition"
            >
              + افزودن محصول جدید
            </Link>
          )}
          <Link
            href="/seller/store"
            className="bg-white border border-slate-200 hover:bg-slate-50 text-slate-700 text-xs font-bold px-4 py-2.5 rounded-xl transition"
          >
            ویرایش ظاهر فروشگاه
          </Link>
        </div>
      </div>

      {/* وضعیت اولویت نمایش غرفه */}
      {priorityActive ? (
        <div className="bg-amber-50 border border-amber-300 rounded-2xl p-4 flex flex-wrap items-center justify-between gap-3 text-xs">
          <div className="text-amber-950">
            <strong className="font-black">★ پلن اولویت نمایش و غرفه برگزیده شما فعال است!</strong>{" "}
            <span>
              (امتیاز اولویت: {toFa(vendor.priorityRank)}
              {vendor.featuredUntil ? ` • اعتبار تا ${formatDate(vendor.featuredUntil)}` : " • نامحدود"})
            </span>
          </div>
          <Link href={`/stores/${vendor.slug}`} target="_blank" className="font-bold text-amber-800 hover:underline">
            مشاهده در ویترین ←
          </Link>
        </div>
      ) : (
        <div className="bg-indigo-50/60 border border-indigo-200 rounded-2xl p-4 flex flex-wrap items-center justify-between gap-3 text-xs">
          <div className="text-indigo-950">
            <strong>می‌خواهید غرفه و کالاهای شما در صدر صفحه اصلی و نتایج سایت نمایش داده شود؟</strong>{" "}
            <span className="text-indigo-800">برای فعال‌سازی پکیج «غرفه برگزیده و اولویت نمایش» با مدیریت سایت در ارتباط باشید.</span>
          </div>
          <Link href="/account/tickets" className="font-bold text-indigo-700 hover:underline shrink-0">
            درخواست از پشتیبانی ←
          </Link>
        </div>
      )}

      {/* کارت‌های آماری */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        {cards.map((c) => (
          <div key={c.label} className="bg-white rounded-3xl border border-slate-200 p-5">
            <div className="text-xs font-bold text-slate-500">{c.label}</div>
            <div className={`text-lg sm:text-xl font-black mt-2 ${c.accent}`}>{c.value}</div>
          </div>
        ))}
      </div>

      {/* آخرین سفارش‌های فروشگاه من */}
      <div className="bg-white rounded-3xl border border-slate-200 p-6 space-y-4">
        <div className="flex items-center justify-between">
          <h2 className="font-black text-slate-900 text-base">آخرین سفارش‌های کالاهای شما</h2>
          <Link href="/seller/orders" className="text-xs font-bold text-emerald-700 hover:underline">
            مشاهده همه ←
          </Link>
        </div>

        {recentItems.length === 0 ? (
          <div className="text-center py-10 text-xs text-slate-500">
            هنوز سفارشی برای محصولات فروشگاه شما ثبت نشده است.
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-xs">
              <thead>
                <tr className="border-b border-slate-200 text-slate-400">
                  <th className="py-2.5 text-right">سفارش</th>
                  <th className="py-2.5 text-right">محصول</th>
                  <th className="py-2.5 text-center">تعداد</th>
                  <th className="py-2.5 text-left">سهم خالص شما</th>
                  <th className="py-2.5 text-center">وضعیت ارسال</th>
                  <th className="py-2.5 text-left">تاریخ</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {recentItems.map((it) => {
                  const st = fulfillmentStatusMeta(it.fulfillmentStatus);
                  return (
                    <tr key={it.id}>
                      <td className="py-3 font-black text-slate-800">#{toFa(it.order.orderNumber)}</td>
                      <td className="py-3 font-bold text-slate-700">{it.productName}</td>
                      <td className="py-3 text-center">{toFa(it.quantity)}</td>
                      <td className="py-3 text-left font-black text-emerald-700">
                        {toToman(it.vendorNetAmount || it.price * it.quantity)}
                      </td>
                      <td className="py-3 text-center">
                        <span className={`px-2 py-0.5 rounded-full text-[10px] font-bold ${st.color}`}>
                          {st.label}
                        </span>
                      </td>
                      <td className="py-3 text-left text-slate-400">{formatDateTime(it.order.createdAt)}</td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </div>
  );
}
