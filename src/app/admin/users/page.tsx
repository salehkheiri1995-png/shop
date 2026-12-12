import Link from "next/link";
import { db } from "@/lib/db";
import { requireAdmin } from "@/lib/auth";
import { toFa, toToman, formatDate } from "@/lib/format";
import UserActions from "@/components/user-actions";
import { SearchIcon } from "@/components/icons";

export const dynamic = "force-dynamic";

const PER_PAGE = 15;

export default async function AdminUsersPage({
  searchParams,
}: {
  searchParams: Promise<{ role?: string; banned?: string; q?: string; page?: string }>;
}) {
  const currentAdmin = await requireAdmin();
  const sp = await searchParams;
  const role = sp.role && ["USER", "SELLER", "ADMIN"].includes(sp.role) ? sp.role : "ALL";
  const banned = sp.banned ?? "ALL";
  const q = sp.q?.trim() ?? "";
  const page = Math.max(1, Number(sp.page) || 1);

  const where: Record<string, unknown> = {};
  if (role === "SELLER") {
    where.OR = [{ role: "SELLER" }, { vendor: { isNot: null } }];
  } else if (role !== "ALL") {
    where.role = role;
  }
  if (banned === "1") where.isBanned = true;
  else if (banned === "0") where.isBanned = false;
  if (q) {
    where.AND = [
      {
        OR: [
          { name: { contains: q, mode: "insensitive" } },
          { email: { contains: q, mode: "insensitive" } },
          { phone: { contains: q, mode: "insensitive" } },
          { vendor: { name: { contains: q, mode: "insensitive" } } },
        ],
      },
    ];
  }

  const [users, total, totalAllCount, totalUsersCount, totalSellersCount, totalAdminsCount, bannedCount] =
    await Promise.all([
      db.user.findMany({
        where,
        select: {
          id: true,
          name: true,
          email: true,
          phone: true,
          role: true,
          isBanned: true,
          googleId: true,
          createdAt: true,
          vendor: { select: { id: true, name: true, slug: true, status: true } },
          _count: { select: { orders: true } },
        },
        orderBy: { createdAt: "desc" },
        skip: (page - 1) * PER_PAGE,
        take: PER_PAGE,
      }),
      db.user.count({ where }),
      db.user.count(),
      db.user.count({ where: { role: "USER", vendor: { is: null } } }),
      db.user.count({ where: { OR: [{ role: "SELLER" }, { vendor: { isNot: null } }] } }),
      db.user.count({ where: { role: "ADMIN" } }),
      db.user.count({ where: { isBanned: true } }),
    ]);

  // محاسبه مجموع خرید فقط برای کاربران صفحه فعلی (بهینه و بدون بارگذاری کل دیتابیس)
  const userIds = users.map((u) => u.id);
  const spendGroups =
    userIds.length > 0
      ? await db.order.groupBy({
          by: ["userId"],
          where: { userId: { in: userIds }, status: { in: ["PAID", "SHIPPED", "DELIVERED"] } },
          _sum: { total: true },
        })
      : [];
  const spendMap = new Map(spendGroups.map((g) => [g.userId, g._sum.total ?? 0]));
  const pages = Math.max(1, Math.ceil(total / PER_PAGE));

  const buildUrl = (overrides: { role?: string; banned?: string; q?: string; page?: number }) => {
    const params = new URLSearchParams();
    const r = overrides.role ?? role;
    const b = overrides.banned ?? banned;
    const query = overrides.q ?? q;
    const p = overrides.page ?? 1;
    if (r !== "ALL") params.set("role", r);
    if (b !== "ALL") params.set("banned", b);
    if (query) params.set("q", query);
    if (p > 1) params.set("page", String(p));
    const qs = params.toString();
    return qs ? `/admin/users?${qs}` : "/admin/users";
  };

  return (
    <div className="space-y-5">
      <div>
        <h1 className="text-xl font-black text-slate-900">مدیریت کاربران ({toFa(total)})</h1>
        <p className="text-xs text-slate-500 mt-0.5">مشاهده سابقه خرید، ویرایش مشخصات، تغییر نقش و مسدودسازی</p>
      </div>

      <div className="flex flex-wrap gap-2">
        {[
          { label: `همه (${toFa(totalAllCount)})`, href: buildUrl({ role: "ALL", banned: "ALL" }), active: role === "ALL" && banned === "ALL" },
          { label: `مشتریان (${toFa(totalUsersCount)})`, href: buildUrl({ role: "USER", banned: "ALL" }), active: role === "USER" && banned === "ALL" },
          { label: `فروشندگان (${toFa(totalSellersCount)})`, href: buildUrl({ role: "SELLER", banned: "ALL" }), active: role === "SELLER" && banned === "ALL" },
          { label: `مدیران (${toFa(totalAdminsCount)})`, href: buildUrl({ role: "ADMIN", banned: "ALL" }), active: role === "ADMIN" },
          { label: `مسدودشده (${toFa(bannedCount)})`, href: buildUrl({ role: "ALL", banned: "1" }), active: banned === "1" },
        ].map((t) => (
          <Link
            key={t.label}
            href={t.href}
            className={`px-3.5 py-2 rounded-xl text-xs font-bold transition ${
              t.active ? "bg-indigo-600 text-white" : "bg-white border border-slate-200 text-slate-600 hover:bg-slate-50"
            }`}
          >
            {t.label}
          </Link>
        ))}
      </div>

      <form action="/admin/users" method="get" className="bg-white rounded-2xl border border-slate-200 p-3 flex flex-wrap items-center gap-2">
        {role !== "ALL" && <input type="hidden" name="role" value={role} />}
        {banned !== "ALL" && <input type="hidden" name="banned" value={banned} />}
        <div className="relative flex-1 min-w-[200px]">
          <input
            name="q"
            defaultValue={q}
            placeholder="جستجو نام، ایمیل یا موبایل..."
            className="w-full h-10 pr-9 pl-3 rounded-xl border border-slate-200 text-xs"
          />
          <SearchIcon className="w-4 h-4 text-slate-400 absolute right-3 top-1/2 -translate-y-1/2" />
        </div>
        <button type="submit" className="h-10 px-4 rounded-xl bg-slate-900 text-white text-xs font-bold">
          جستجو
        </button>
      </form>

      <div className="bg-white rounded-3xl border border-slate-200 overflow-x-auto">
        <table className="w-full text-xs">
          <thead>
            <tr className="border-b border-slate-100 bg-slate-50 text-slate-500">
              <th className="p-3.5 text-right">کاربر</th>
              <th className="p-3.5 text-center">نقش / وضعیت</th>
              <th className="p-3.5 text-center">سفارش‌ها</th>
              <th className="p-3.5 text-right">جمع خرید</th>
              <th className="p-3.5 text-right">عضویت</th>
              <th className="p-3.5 text-left">عملیات</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-100">
            {users.map((u) => (
              <tr key={u.id} className="hover:bg-slate-50/70">
                <td className="p-3.5 whitespace-nowrap">
                  <Link href={`/admin/users/${u.id}`} className="font-bold text-slate-900 hover:text-indigo-600">
                    {u.name}
                  </Link>
                  <div className="text-[11px] text-slate-400 flex items-center gap-2 mt-0.5" dir="ltr">
                    <span>{u.email}</span>
                    {u.phone && <span>• {u.phone}</span>}
                  </div>
                </td>
                <td className="p-3.5 text-center whitespace-nowrap">
                  <div className="inline-flex items-center gap-1 flex-wrap justify-center">
                    <span
                      className={`px-2 py-0.5 rounded-full text-[10px] font-bold ${
                        u.role === "ADMIN"
                          ? "bg-indigo-100 text-indigo-700"
                          : u.role === "SELLER" || u.vendor
                          ? "bg-emerald-100 text-emerald-800"
                          : "bg-slate-100 text-slate-600"
                      }`}
                    >
                      {u.role === "ADMIN" ? "ادمین" : u.role === "SELLER" || u.vendor ? "فروشنده" : "مشتری"}
                    </span>
                    {u.vendor && (
                      <Link
                        href={`/admin/vendors/${u.vendor.id}`}
                        className="px-2 py-0.5 rounded-full bg-emerald-50 border border-emerald-200 text-emerald-700 hover:bg-emerald-100 text-[10px] font-bold"
                      >
                        غرفه: {u.vendor.name}
                      </Link>
                    )}
                    {u.googleId && <span className="px-1.5 py-0.5 rounded-full bg-blue-50 text-blue-700 text-[10px] font-bold">Google</span>}
                    {u.isBanned && <span className="px-2 py-0.5 rounded-full bg-red-100 text-red-700 text-[10px] font-bold">مسدود</span>}
                  </div>
                </td>
                <td className="p-3.5 text-center font-bold">{toFa(u._count.orders)}</td>
                <td className="p-3.5 font-bold text-emerald-700 whitespace-nowrap">{toToman(spendMap.get(u.id) ?? 0)}</td>
                <td className="p-3.5 text-slate-500 whitespace-nowrap">{formatDate(u.createdAt)}</td>
                <td className="p-3.5 text-left whitespace-nowrap">
                  <div className="inline-flex items-center gap-1.5">
                    <Link
                      href={`/admin/users/${u.id}`}
                      className="px-2.5 py-1.5 rounded-lg bg-slate-900 text-white text-[11px] font-bold hover:bg-slate-800"
                    >
                      پرونده
                    </Link>
                    <UserActions userId={u.id} role={u.role} isBanned={u.isBanned} isSelf={u.id === currentAdmin.id} />
                  </div>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      {pages > 1 && (
        <div className="flex items-center justify-center gap-2">
          {page > 1 && (
            <Link href={buildUrl({ page: page - 1 })} className="px-3.5 py-2 rounded-xl border border-slate-200 bg-white text-xs font-bold">
              قبلی
            </Link>
          )}
          <span className="text-xs font-bold text-slate-500 px-2">
            صفحه {toFa(page)} از {toFa(pages)}
          </span>
          {page < pages && (
            <Link href={buildUrl({ page: page + 1 })} className="px-3.5 py-2 rounded-xl border border-slate-200 bg-white text-xs font-bold">
              بعدی
            </Link>
          )}
        </div>
      )}
    </div>
  );
}
