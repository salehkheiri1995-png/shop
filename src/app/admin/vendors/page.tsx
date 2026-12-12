import Link from "next/link";
import Image from "next/image";
import { db } from "@/lib/db";
import { requireAdmin } from "@/lib/auth";
import { toFa, toToman, formatDate } from "@/lib/format";
import { isVendorPriorityActive, vendorStatusMeta } from "@/lib/vendor";
import AdminVendorControls from "@/components/admin-vendor-controls";
import AdminVendorPriorityBox from "@/components/admin-vendor-priority-box";

export const dynamic = "force-dynamic";

export default async function AdminVendorsPage() {
  await requireAdmin();
  const vendors = await db.vendor.findMany({
    include: {
      user: { select: { name: true, email: true, phone: true } },
      _count: { select: { products: true, orderItems: true, shipments: true } },
      products: { select: { active: true, stock: true, lowStockThreshold: true } },
      orderItems: {
        where: { order: { status: { in: ["PAID", "SHIPPED", "DELIVERED"] } } },
        select: { price: true, quantity: true, commissionAmount: true },
      },
      promotions: { select: { fee: true } },
    },
    orderBy: [{ isFeatured: "desc" }, { priorityRank: "desc" }, { status: "asc" }, { createdAt: "desc" }],
  });

  const pendingCount = vendors.filter((v) => v.status === "PENDING").length;
  const approvedCount = vendors.filter((v) => v.status === "APPROVED").length;

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-xl font-black text-slate-900">مدیریت فروشندگان و فروشگاه‌های اختصاصی</h1>
          <p className="text-xs text-slate-500 mt-0.5">
            مجموع {toFa(vendors.length)} فروشگاه — {toFa(approvedCount)} فعال • {toFa(pendingCount)} در انتظار تایید
          </p>
        </div>
        <Link
          href="/stores"
          target="_blank"
          className="bg-white border border-slate-200 hover:bg-slate-50 text-slate-700 text-xs font-bold px-4 py-2.5 rounded-xl"
        >
          مشاهده صفحه عمومی فروشگاه‌ها ←
        </Link>
      </div>

      {vendors.length === 0 ? (
        <div className="bg-white rounded-3xl border border-slate-200 p-12 text-center text-xs text-slate-500">
          هنوز هیچ فروشنده‌ای ثبت‌نام نکرده است.
        </div>
      ) : (
        <div className="space-y-4">
          {vendors.map((v) => {
            const st = vendorStatusMeta(v.status);
            const gross = v.orderItems.reduce((s, i) => s + i.price * i.quantity, 0);
            const comm = v.orderItems.reduce((s, i) => s + i.commissionAmount, 0);
            const activeCount = v.products.filter((p) => p.active).length;
            const outCount = v.products.filter((p) => p.stock === 0).length;
            const lowCount = v.products.filter((p) => p.stock > 0 && p.stock <= p.lowStockThreshold).length;
            const priorityActive = isVendorPriorityActive(v);
            const promoRev = v.promotions.reduce((s, p) => s + p.fee, 0);

            return (
              <div key={v.id} className="bg-white rounded-3xl border border-slate-200 p-5 space-y-4">
                <div className="flex flex-wrap items-start justify-between gap-4">
                  <div className="flex items-center gap-3.5">
                    <div
                      className="relative w-14 h-14 rounded-2xl border border-slate-200 overflow-hidden flex items-center justify-center font-black text-white text-lg shrink-0"
                      style={{ backgroundColor: v.logo ? "#ffffff" : v.accentColor }}
                    >
                      {v.logo ? (
                        <Image src={v.logo} alt={v.name} fill sizes="56px" className="object-contain p-1" />
                      ) : (
                        v.name.charAt(0)
                      )}
                    </div>
                    <div>
                      <div className="flex flex-wrap items-center gap-2">
                        <Link
                          href={`/admin/vendors/${v.id}`}
                          className="font-black text-base text-slate-900 hover:text-indigo-600 transition"
                        >
                          {v.name}
                        </Link>
                        <span className={`px-2.5 py-0.5 rounded-full text-[10px] font-black ${st.color}`}>
                          {st.label}
                        </span>
                        {v.isVerified && (
                          <span className="px-2 py-0.5 rounded-full bg-emerald-600 text-white text-[10px] font-bold">
                            تاییدشده ✓
                          </span>
                        )}
                        {priorityActive && (
                          <span className="px-2 py-0.5 rounded-full bg-amber-500 text-white text-[10px] font-black">
                            ★ {v.promotionLabel || "ویژه"} (رتبه {toFa(v.priorityRank)})
                          </span>
                        )}
                      </div>
                      <div className="text-xs text-slate-500 mt-1">
                        مالک: <strong>{v.user.name}</strong> ({v.user.email})
                        {v.city ? ` • ${v.city}` : ""} • ثبت: {formatDate(v.createdAt)}
                      </div>
                      <div className="flex flex-wrap items-center gap-3 text-[11px] text-slate-500 mt-1">
                        <span className="font-mono" dir="ltr">/stores/{v.slug}</span>
                        <span>
                          • ارسال:{" "}
                          <strong className="text-slate-700">
                            {v.shippingFee === 0 ? "رایگان" : toToman(v.shippingFee)}
                          </strong>
                        </span>
                        {v.status === "APPROVED" && (
                          <Link href={`/stores/${v.slug}`} target="_blank" className="text-indigo-600 font-bold hover:underline">
                            باز کردن ویترین ←
                          </Link>
                        )}
                      </div>
                    </div>
                  </div>

                  <div className="flex flex-wrap items-center gap-2.5 text-xs">
                    <div className="bg-slate-50 rounded-2xl px-3.5 py-2 text-center">
                      <div className="text-[10px] text-slate-400">کالاها (فعال)</div>
                      <div className="font-black text-slate-900 mt-0.5">
                        {toFa(v._count.products)} ({toFa(activeCount)})
                      </div>
                      {(outCount > 0 || lowCount > 0) && (
                        <div className="text-[10px] text-rose-600 font-bold mt-0.5">
                          {outCount > 0 ? `${toFa(outCount)} ناموجود` : ""}
                          {outCount > 0 && lowCount > 0 ? " • " : ""}
                          {lowCount > 0 ? `${toFa(lowCount)} کمبود` : ""}
                        </div>
                      )}
                    </div>
                    <div className="bg-slate-50 rounded-2xl px-3.5 py-2 text-center">
                      <div className="text-[10px] text-slate-400">فروش کل</div>
                      <div className="font-black text-indigo-700 mt-0.5">{toToman(gross)}</div>
                    </div>
                    <div className="bg-slate-50 rounded-2xl px-3.5 py-2 text-center">
                      <div className="text-[10px] text-slate-400">کمیسیون سایت</div>
                      <div className="font-black text-emerald-700 mt-0.5">{toToman(comm)}</div>
                    </div>
                    {promoRev > 0 && (
                      <div className="bg-amber-50 rounded-2xl px-3.5 py-2 text-center">
                        <div className="text-[10px] text-amber-700">درآمد اولویت</div>
                        <div className="font-black text-amber-800 mt-0.5">{toToman(promoRev)}</div>
                      </div>
                    )}
                    <Link
                      href={`/admin/vendors/${v.id}`}
                      className="bg-indigo-600 hover:bg-indigo-700 text-white text-xs font-black px-4 py-2.5 rounded-2xl transition shrink-0"
                    >
                      مدیریت کالاها و جزئیات غرفه ←
                    </Link>
                  </div>
                </div>

                {v.iban && (
                  <div className="text-[11px] text-slate-500 bg-slate-50 rounded-xl px-3 py-2">
                    شماره شبا/کارت: <strong className="font-mono text-slate-800" dir="ltr">{v.iban}</strong>
                    {v.bankAccountName ? ` — به نام ${v.bankAccountName}` : ""}
                  </div>
                )}

                <AdminVendorControls
                  vendorId={v.id}
                  initialStatus={v.status}
                  initialVerified={v.isVerified}
                  initialCommission={v.commissionRate}
                  initialReason={v.rejectionReason ?? ""}
                />

                <AdminVendorPriorityBox
                  vendorId={v.id}
                  vendorName={v.name}
                  initialFeatured={v.isFeatured}
                  initialRank={v.priorityRank}
                  initialUntil={v.featuredUntil ? v.featuredUntil.toISOString() : null}
                  initialLabel={v.promotionLabel ?? ""}
                  compact
                />
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}
