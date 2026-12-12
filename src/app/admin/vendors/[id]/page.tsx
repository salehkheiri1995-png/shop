import Link from "next/link";
import Image from "next/image";
import { notFound } from "next/navigation";
import { db } from "@/lib/db";
import { requireAdmin } from "@/lib/auth";
import { toFa, toToman, formatDate, formatDateTime, orderStatusLabel } from "@/lib/format";
import { fulfillmentStatusLabel, getVendorWalletStats, isVendorPriorityActive, vendorStatusMeta } from "@/lib/vendor";
import AdminVendorControls from "@/components/admin-vendor-controls";
import AdminShipmentControls from "@/components/admin-shipment-controls";
import AdminVendorPriorityBox from "@/components/admin-vendor-priority-box";
import {
  AdminVendorMessageBox,
  AdminVendorProductsManager,
  AdminVendorShippingEditor,
} from "@/components/admin-vendor-detail-client";
import { ArrowIcon, ExternalLinkIcon } from "@/components/icons";

export const dynamic = "force-dynamic";

export default async function AdminVendorDetailPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  await requireAdmin();
  const { id } = await params;

  const vendor = await db.vendor.findUnique({
    where: { id },
    include: {
      user: { select: { id: true, name: true, email: true, phone: true, role: true } },
      products: {
        include: {
          category: { select: { name: true } },
          images: { select: { url: true }, orderBy: { sortOrder: "asc" }, take: 1 },
        },
        orderBy: { createdAt: "desc" },
      },
      shipments: {
        include: {
          order: { select: { id: true, orderNumber: true, status: true, customerName: true, createdAt: true } },
          items: true,
        },
        orderBy: { createdAt: "desc" },
        take: 20,
      },
      payouts: {
        orderBy: { createdAt: "desc" },
        take: 15,
      },
      promotions: {
        orderBy: { createdAt: "desc" },
        take: 15,
      },
    },
  });

  if (!vendor) notFound();

  const wallet = await getVendorWalletStats(vendor.id);
  const st = vendorStatusMeta(vendor.status);
  const priorityActive = isVendorPriorityActive(vendor);
  const totalPromoRevenue = vendor.promotions.reduce((s, p) => s + p.fee, 0);

  const productRows = vendor.products.map((p) => ({
    id: p.id,
    name: p.name,
    slug: p.slug,
    sku: p.sku,
    price: p.price,
    salePrice: p.salePrice,
    stock: p.stock,
    lowStockThreshold: p.lowStockThreshold,
    active: p.active,
    featured: p.featured,
    views: p.views,
    categoryName: p.category?.name ?? null,
    image: p.images[0]?.url ?? null,
  }));

  const outOfStockCount = vendor.products.filter((p) => p.stock === 0).length;
  const lowStockCount = vendor.products.filter((p) => p.stock > 0 && p.stock <= p.lowStockThreshold).length;
  const activeProductCount = vendor.products.filter((p) => p.active).length;

  return (
    <div className="space-y-6">
      {/* هدر صفحه */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-3">
          <Link
            href="/admin/vendors"
            className="w-9 h-9 rounded-xl border border-slate-200 bg-white flex items-center justify-center hover:bg-slate-50"
          >
            <ArrowIcon className="w-4 h-4 rotate-180" />
          </Link>
          <div
            className="relative w-12 h-12 rounded-2xl border border-slate-200 overflow-hidden flex items-center justify-center font-black text-white text-lg shrink-0"
            style={{ backgroundColor: vendor.logo ? "#ffffff" : vendor.accentColor }}
          >
            {vendor.logo ? (
              <Image src={vendor.logo} alt={vendor.name} fill sizes="48px" className="object-contain p-1" />
            ) : (
              vendor.name.charAt(0)
            )}
          </div>
          <div>
            <div className="flex flex-wrap items-center gap-2">
              <h1 className="text-xl font-black text-slate-900">فروشگاه {vendor.name}</h1>
              <span className={`px-2.5 py-0.5 rounded-full text-[11px] font-black ${st.color}`}>{st.label}</span>
              {vendor.isVerified && (
                <span className="px-2 py-0.5 rounded-full bg-emerald-600 text-white text-[10px] font-bold">
                  تاییدشده ✓
                </span>
              )}
              {priorityActive && (
                <span className="px-2.5 py-0.5 rounded-full bg-amber-500 text-white text-[10px] font-black">
                  ★ {vendor.promotionLabel || "غرفه ویژه"} (اولویت {toFa(vendor.priorityRank)})
                </span>
              )}
            </div>
            <p className="text-xs text-slate-500 mt-0.5">
              مالک:{" "}
              <Link href={`/admin/users/${vendor.user.id}`} className="font-bold text-indigo-600 hover:underline">
                {vendor.user.name}
              </Link>{" "}
              ({vendor.user.email}) {vendor.city ? `• ${vendor.city}` : ""} • عضویت: {formatDate(vendor.createdAt)}
            </p>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <Link
            href={`/admin/products?vendor=${vendor.id}`}
            className="bg-white border border-slate-200 hover:bg-slate-50 text-slate-700 text-xs font-bold px-3.5 py-2 rounded-xl"
          >
            فیلتر در بخش محصولات
          </Link>
          {vendor.status === "APPROVED" && (
            <Link
              href={`/stores/${vendor.slug}`}
              target="_blank"
              className="inline-flex items-center gap-1.5 bg-indigo-600 hover:bg-indigo-700 text-white text-xs font-bold px-3.5 py-2 rounded-xl"
            >
              مشاهده ویترین فروشگاه
              <ExternalLinkIcon className="w-3.5 h-3.5" />
            </Link>
          )}
        </div>
      </div>

      {/* آمار مالی و انبار */}
      <div className="grid grid-cols-2 lg:grid-cols-5 gap-3">
        <div className="bg-white rounded-2xl border border-slate-200 p-4">
          <div className="text-[11px] text-slate-500">کالاهای ثبت‌شده</div>
          <div className="text-lg font-black text-slate-900 mt-1">{toFa(vendor.products.length)} کالا</div>
          <div className="text-[10px] text-slate-500 mt-1">
            {toFa(activeProductCount)} فعال • {toFa(outOfStockCount)} ناموجود • {toFa(lowStockCount)} کمبود
          </div>
        </div>
        <div className="bg-white rounded-2xl border border-slate-200 p-4">
          <div className="text-[11px] text-slate-500">فروش ناخالص کالا</div>
          <div className="text-lg font-black text-indigo-700 mt-1">{toToman(wallet.grossSales)}</div>
          <div className="text-[10px] text-slate-400 mt-1">
            + {toToman(wallet.shippingEarned)} درآمد ارسال
          </div>
        </div>
        <div className="bg-white rounded-2xl border border-slate-200 p-4">
          <div className="text-[11px] text-slate-500">سهم کمیسیون سایت ({toFa(vendor.commissionRate)}٪)</div>
          <div className="text-lg font-black text-emerald-700 mt-1">{toToman(wallet.totalCommission)}</div>
          <div className="text-[10px] text-slate-400 mt-1">{toFa(wallet.paidItemsCount)} قلم فروخته‌شده</div>
        </div>
        <div className="bg-white rounded-2xl border border-slate-200 p-4">
          <div className="text-[11px] text-slate-500">موجودی قابل برداشت فروشنده</div>
          <div className="text-lg font-black text-slate-900 mt-1">{toToman(wallet.availableBalance)}</div>
          <div className="text-[10px] text-amber-600 mt-1">
            در انتظار تسویه: {toToman(wallet.pendingPayouts)}
          </div>
        </div>
        <div className="bg-white rounded-2xl border border-slate-200 p-4">
          <div className="text-[11px] text-slate-500">جمع تسویه‌شده</div>
          <div className="text-lg font-black text-slate-700 mt-1">{toToman(wallet.paidOut)}</div>
          <div className="text-[10px] text-slate-400 mt-1 font-mono truncate" dir="ltr">
            {vendor.iban || "شبا ثبت نشده"}
          </div>
        </div>
      </div>

      {/* کنترل وضعیت و تایید غرفه */}
      <div className="bg-white rounded-3xl border border-slate-200 p-5 space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h2 className="font-black text-slate-900 text-sm">کنترل وضعیت غرفه، تیک تایید و درصد کمیسیون</h2>
          <span className="text-[11px] text-slate-500">
            تغییرات بلافاصله در پنل فروشنده و ویترین سایت اعمال می‌شوند
          </span>
        </div>
        <AdminVendorControls
          vendorId={vendor.id}
          initialStatus={vendor.status}
          initialVerified={vendor.isVerified}
          initialCommission={vendor.commissionRate}
          initialReason={vendor.rejectionReason ?? ""}
        />
      </div>

      {/* مدیریت اولویت نمایش و کسب درآمد تبلیغاتی */}
      <AdminVendorPriorityBox
        vendorId={vendor.id}
        vendorName={vendor.name}
        initialFeatured={vendor.isFeatured}
        initialRank={vendor.priorityRank}
        initialUntil={vendor.featuredUntil ? vendor.featuredUntil.toISOString() : null}
        initialLabel={vendor.promotionLabel ?? ""}
      />

      {/* سوابق پلن‌های اولویت نمایش و درآمد تبلیغاتی */}
      {vendor.promotions.length > 0 && (
        <div className="bg-white rounded-3xl border border-slate-200 p-5 space-y-3">
          <div className="flex items-center justify-between">
            <h3 className="font-black text-slate-900 text-sm">
              سوابق پلن‌های اولویت نمایش ({toFa(vendor.promotions.length)})
            </h3>
            <span className="text-xs font-black text-amber-700">
              مجموع درآمد تبلیغاتی از این غرفه: {toToman(totalPromoRevenue)}
            </span>
          </div>
          <div className="divide-y divide-slate-100 text-xs">
            {vendor.promotions.map((pr) => (
              <div key={pr.id} className="py-2.5 flex flex-wrap items-center justify-between gap-2">
                <div>
                  <span className="font-bold text-slate-900">{pr.planTitle}</span>
                  <span className="text-slate-500 mr-2">• رتبه اولویت: {toFa(pr.priorityRank)}</span>
                  {pr.endsAt && <span className="text-slate-400 mr-2">• تا {formatDate(pr.endsAt)}</span>}
                  {pr.note && <div className="text-[11px] text-slate-500 mt-0.5">{pr.note}</div>}
                </div>
                <div className="text-left">
                  <div className="font-black text-emerald-700">{toToman(pr.fee)}</div>
                  <div className="text-[10px] text-slate-400">{formatDateTime(pr.createdAt)}</div>
                </div>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* تعرفه ارسال + ارسال پیام مستقیم */}
      <div className="grid lg:grid-cols-2 gap-5">
        <AdminVendorShippingEditor
          vendorId={vendor.id}
          initialFee={vendor.shippingFee}
          initialFreeThreshold={vendor.freeShippingThreshold}
          initialNote={vendor.shippingNote ?? ""}
        />
        <AdminVendorMessageBox vendorId={vendor.id} vendorName={vendor.name} />
      </div>

      {/* مدیریت کامل محصولات این فروشنده */}
      <section className="space-y-3">
        <div className="flex items-center justify-between">
          <div>
            <h2 className="font-black text-slate-900 text-base">
              اجناس و موجودی فروشگاه «{vendor.name}» ({toFa(vendor.products.length)})
            </h2>
            <p className="text-xs text-slate-500">
              بررسی کامل کالاها، موجودی انبار، غیرفعال‌سازی فوری کالاهای نامناسب یا افزودن به محصولات ویژه
            </p>
          </div>
        </div>
        <AdminVendorProductsManager products={productRows} />
      </section>

      {/* مرسوله‌ها و سفارش‌های اخیر این فروشنده */}
      <section className="space-y-3">
        <h2 className="font-black text-slate-900 text-base">
          مرسوله‌ها و سفارش‌های این فروشنده ({toFa(vendor.shipments.length)})
        </h2>
        {vendor.shipments.length === 0 ? (
          <div className="bg-white rounded-3xl border border-slate-200 p-8 text-center text-xs text-slate-400">
            هنوز مرسوله‌ای برای این فروشگاه ثبت نشده است.
          </div>
        ) : (
          <div className="space-y-3">
            {vendor.shipments.map((sh) => {
              const ordSt = orderStatusLabel(sh.order.status);
              const shSt = fulfillmentStatusLabel(sh.status);
              return (
                <div key={sh.id} className="bg-white rounded-3xl border border-slate-200 p-4 space-y-3 text-xs">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div className="flex flex-wrap items-center gap-2">
                      <Link
                        href={`/admin/orders/${sh.order.id}`}
                        className="font-black text-sm text-indigo-700 hover:underline"
                      >
                        سفارش #{toFa(sh.order.orderNumber)}
                      </Link>
                      <span className={`px-2 py-0.5 rounded-full text-[10px] font-bold ${ordSt.color}`}>
                        سفارش: {ordSt.label}
                      </span>
                      <span className={`px-2 py-0.5 rounded-full text-[10px] font-bold ${shSt.color}`}>
                        مرسوله: {shSt.label}
                      </span>
                      <span className="text-slate-400">{formatDateTime(sh.order.createdAt)}</span>
                    </div>
                    <div className="text-slate-600">
                      مشتری: <strong>{sh.order.customerName}</strong>
                    </div>
                  </div>

                  <div className="bg-slate-50 rounded-2xl p-3 space-y-1.5">
                    {sh.items.map((item) => (
                      <div key={item.id} className="flex justify-between">
                        <span className="font-bold text-slate-800">
                          {item.productName} × {toFa(item.quantity)}
                        </span>
                        <span className="font-bold text-slate-900">{toToman(item.price * item.quantity)}</span>
                      </div>
                    ))}
                    <div className="border-t border-slate-200 pt-2 mt-2 flex flex-wrap justify-between gap-3 text-[11px] text-slate-600">
                      <span>جمع کالا: <strong>{toToman(sh.subtotal)}</strong></span>
                      <span>هزینه ارسال: <strong>{sh.shippingCost === 0 ? "رایگان" : toToman(sh.shippingCost)}</strong></span>
                      <span>کمیسیون سایت: <strong className="text-emerald-700">{toToman(sh.commissionAmount)}</strong></span>
                      <span>خالص سهم فروشنده: <strong className="text-indigo-700">{toToman(sh.vendorNetAmount)}</strong></span>
                    </div>
                  </div>

                  <AdminShipmentControls
                    shipmentId={sh.id}
                    initialStatus={sh.status}
                    initialCarrier={sh.shippingCarrier ?? ""}
                    initialTracking={sh.trackingCode ?? ""}
                  />
                </div>
              );
            })}
          </div>
        )}
      </section>

      {/* تاریخچه تسویه‌حساب‌ها */}
      <section className="space-y-3">
        <div className="flex items-center justify-between">
          <h2 className="font-black text-slate-900 text-base">
            سوابق تسویه‌حساب این فروشنده ({toFa(vendor.payouts.length)})
          </h2>
          <Link href="/admin/payouts" className="text-xs font-bold text-indigo-600 hover:underline">
            مدیریت همه تسویه‌ها ←
          </Link>
        </div>
        {vendor.payouts.length === 0 ? (
          <div className="bg-white rounded-3xl border border-slate-200 p-6 text-center text-xs text-slate-400">
            تاکنون درخواست تسویه‌ای ثبت نشده است.
          </div>
        ) : (
          <div className="bg-white rounded-3xl border border-slate-200 divide-y divide-slate-100">
            {vendor.payouts.map((p) => (
              <div key={p.id} className="p-4 flex flex-wrap items-center justify-between gap-3 text-xs">
                <div>
                  <div className="font-black text-slate-900">{toToman(p.amount)}</div>
                  <div className="text-[11px] text-slate-500 mt-0.5">
                    {formatDateTime(p.createdAt)} • شبا:{" "}
                    <span className="font-mono" dir="ltr">{p.iban}</span>
                  </div>
                </div>
                <span
                  className={`px-2.5 py-1 rounded-full text-[11px] font-bold ${
                    p.status === "PAID"
                      ? "bg-emerald-100 text-emerald-800"
                      : p.status === "REJECTED"
                      ? "bg-rose-100 text-rose-700"
                      : "bg-amber-100 text-amber-800"
                  }`}
                >
                  {p.status === "PAID" ? "واریز شده" : p.status === "REJECTED" ? "رد شده" : "در انتظار"}
                </span>
              </div>
            ))}
          </div>
        )}
      </section>
    </div>
  );
}
