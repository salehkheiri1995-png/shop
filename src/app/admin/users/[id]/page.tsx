import Link from "next/link";
import { notFound } from "next/navigation";
import { db } from "@/lib/db";
import { requireAdmin } from "@/lib/auth";
import { toFa, toToman, formatDate, orderStatusLabel, TICKET_STATUS } from "@/lib/format";
import { vendorStatusMeta } from "@/lib/vendor";
import UserActions from "@/components/user-actions";
import AdminUserDetailForms from "@/components/admin-user-detail-forms";
import { ArrowIcon } from "@/components/icons";

export const dynamic = "force-dynamic";

export default async function AdminUserDetailPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const currentAdmin = await requireAdmin();
  const { id } = await params;

  const user = await db.user.findUnique({
    where: { id },
    select: {
      id: true,
      name: true,
      email: true,
      phone: true,
      role: true,
      isBanned: true,
      createdAt: true,
      orders: { orderBy: { createdAt: "desc" }, take: 20 },
      addresses: { orderBy: [{ isDefault: "desc" }, { createdAt: "desc" }] },
      reviews: { include: { product: { select: { name: true, slug: true } } }, orderBy: { createdAt: "desc" }, take: 10 },
      tickets: { orderBy: { updatedAt: "desc" }, take: 10 },
      vendor: { include: { _count: { select: { products: true, shipments: true } } } },
      _count: { select: { orders: true, wishlist: true, reviews: true, tickets: true } },
    },
  });

  if (!user) notFound();

  const totalSpent = user.orders
    .filter((o) => ["PAID", "SHIPPED", "DELIVERED"].includes(o.status))
    .reduce((s, o) => s + o.total, 0);

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-3">
          <Link href="/admin/users" className="w-9 h-9 rounded-xl border border-slate-200 bg-white flex items-center justify-center hover:bg-slate-50">
            <ArrowIcon className="w-4 h-4 rotate-180" />
          </Link>
          <div>
            <div className="flex items-center gap-2 flex-wrap">
              <h1 className="text-xl font-black text-slate-900">{user.name}</h1>
              <span
                className={`px-2 py-0.5 rounded-full text-[11px] font-bold ${
                  user.role === "ADMIN"
                    ? "bg-indigo-100 text-indigo-700"
                    : user.role === "SELLER" || user.vendor
                    ? "bg-emerald-100 text-emerald-800"
                    : "bg-slate-200 text-slate-700"
                }`}
              >
                {user.role === "ADMIN" ? "ادمین" : user.role === "SELLER" || user.vendor ? "فروشنده" : "مشتری"}
              </span>
              {user.isBanned && <span className="px-2 py-0.5 rounded-full bg-red-100 text-red-700 text-[11px] font-bold">مسدود</span>}
            </div>
            <p className="text-xs text-slate-500 mt-0.5">
              عضویت: {formatDate(user.createdAt)} • <span dir="ltr">{user.email}</span>
            </p>
          </div>
        </div>

        <UserActions userId={user.id} role={user.role} isBanned={user.isBanned} isSelf={user.id === currentAdmin.id} />
      </div>

      {user.vendor && (
        <div className="bg-emerald-50 border border-emerald-200 rounded-3xl p-5 flex flex-wrap items-center justify-between gap-4">
          <div className="space-y-1">
            <div className="flex items-center gap-2 flex-wrap">
              <span className="text-sm font-black text-emerald-950">
                مالک فروشگاه «{user.vendor.name}»
              </span>
              <span className={`px-2 py-0.5 rounded-full text-[10px] font-bold ${vendorStatusMeta(user.vendor.status).color}`}>
                {vendorStatusMeta(user.vendor.status).label}
              </span>
            </div>
            <div className="text-xs text-emerald-800">
              {toFa(user.vendor._count.products)} کالا • {toFa(user.vendor._count.shipments)} مرسوله • کمیسیون {toFa(user.vendor.commissionRate)}٪
            </div>
          </div>
          <div className="flex items-center gap-2">
            <Link
              href={`/admin/vendors/${user.vendor.id}`}
              className="bg-emerald-700 hover:bg-emerald-800 text-white text-xs font-black px-4 py-2 rounded-xl"
            >
              مدیریت کامل غرفه و کالاها ←
            </Link>
            {user.vendor.status === "APPROVED" && (
              <Link
                href={`/stores/${user.vendor.slug}`}
                target="_blank"
                className="bg-white border border-emerald-300 text-emerald-800 text-xs font-bold px-3.5 py-2 rounded-xl hover:bg-emerald-100"
              >
                ویترین فروشگاه
              </Link>
            )}
          </div>
        </div>
      )}

      {/* آمار */}
      <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
        <div className="bg-white rounded-2xl border border-slate-200 p-4 text-xs">
          <div className="text-slate-500">جمع خرید موفق</div>
          <div className="text-base font-black text-emerald-700 mt-0.5">{toToman(totalSpent)}</div>
        </div>
        <div className="bg-white rounded-2xl border border-slate-200 p-4 text-xs">
          <div className="text-slate-500">تعداد سفارش‌ها</div>
          <div className="text-lg font-black text-slate-900 mt-0.5">{toFa(user._count.orders)}</div>
        </div>
        <div className="bg-white rounded-2xl border border-slate-200 p-4 text-xs">
          <div className="text-slate-500">تیکت‌ها / نظرات</div>
          <div className="text-lg font-black text-slate-900 mt-0.5">{toFa(user._count.tickets)} / {toFa(user._count.reviews)}</div>
        </div>
        <div className="bg-white rounded-2xl border border-slate-200 p-4 text-xs">
          <div className="text-slate-500">علاقه‌مندی‌ها</div>
          <div className="text-lg font-black text-slate-900 mt-0.5">{toFa(user._count.wishlist)}</div>
        </div>
      </div>

      <AdminUserDetailForms user={{ id: user.id, name: user.name, email: user.email, phone: user.phone }} />

      {/* سفارش‌ها و آدرس‌ها */}
      <div className="grid lg:grid-cols-2 gap-5">
        <div className="bg-white rounded-3xl border border-slate-200 p-5">
          <h2 className="font-black text-slate-900 text-sm mb-3">سفارش‌های کاربر ({toFa(user.orders.length)})</h2>
          {user.orders.length === 0 ? (
            <p className="text-xs text-slate-400">سفارشی ثبت نشده است.</p>
          ) : (
            <div className="divide-y divide-slate-100">
              {user.orders.map((o) => {
                const st = orderStatusLabel(o.status);
                return (
                  <Link key={o.id} href={`/admin/orders/${o.id}`} className="py-2.5 flex items-center justify-between text-xs hover:bg-slate-50 -mx-2 px-2 rounded-xl">
                    <div>
                      <span className="font-black text-indigo-700">#{toFa(o.orderNumber)}</span>
                      <span className={`mr-2 px-2 py-0.5 rounded-full text-[10px] font-bold ${st.color}`}>{st.label}</span>
                      <div className="text-[11px] text-slate-400 mt-0.5">{formatDate(o.createdAt)}</div>
                    </div>
                    <span className="font-bold">{toToman(o.total)}</span>
                  </Link>
                );
              })}
            </div>
          )}
        </div>

        <div className="space-y-5">
          <div className="bg-white rounded-3xl border border-slate-200 p-5">
            <h2 className="font-black text-slate-900 text-sm mb-3">آدرس‌های ثبت‌شده ({toFa(user.addresses.length)})</h2>
            {user.addresses.length === 0 ? (
              <p className="text-xs text-slate-400">آدرسی ثبت نشده است.</p>
            ) : (
              <div className="space-y-2.5">
                {user.addresses.map((a) => (
                  <div key={a.id} className="p-3 rounded-2xl bg-slate-50 text-xs space-y-0.5">
                    <div className="font-bold text-slate-900">
                      {a.title} {a.isDefault && <span className="text-indigo-600">(پیش‌فرض)</span>}
                    </div>
                    <div className="text-slate-600">{a.province}، {a.city} — {a.address}</div>
                    <div className="text-slate-400">{a.receiverName} • <span dir="ltr">{a.receiverPhone}</span></div>
                  </div>
                ))}
              </div>
            )}
          </div>

          <div className="bg-white rounded-3xl border border-slate-200 p-5">
            <h2 className="font-black text-slate-900 text-sm mb-3">تیکت‌های کاربر ({toFa(user.tickets.length)})</h2>
            {user.tickets.length === 0 ? (
              <p className="text-xs text-slate-400">تیکتی ثبت نشده است.</p>
            ) : (
              <div className="divide-y divide-slate-100">
                {user.tickets.map((tk) => {
                  const st = TICKET_STATUS[tk.status] ?? TICKET_STATUS.OPEN;
                  return (
                    <Link key={tk.id} href={`/admin/tickets/${tk.id}`} className="py-2.5 flex items-center justify-between text-xs hover:bg-slate-50">
                      <span className="font-bold text-slate-800 truncate">{tk.subject}</span>
                      <span className={`px-2 py-0.5 rounded-full text-[10px] font-bold shrink-0 ${st.color}`}>{st.label}</span>
                    </Link>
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
