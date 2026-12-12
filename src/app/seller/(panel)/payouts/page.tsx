import { requireSeller } from "@/lib/auth";
import { db } from "@/lib/db";
import { getVendorWalletStats, payoutStatusMeta } from "@/lib/vendor";
import { toToman, formatDateTime } from "@/lib/format";
import SellerPayoutForm from "@/components/seller-payout-form";

export const dynamic = "force-dynamic";

export default async function SellerPayoutsPage() {
  const { user, vendor } = await requireSeller();
  const [wallet, payouts] = await Promise.all([
    getVendorWalletStats(vendor.id),
    db.vendorPayout.findMany({
      where: { vendorId: vendor.id },
      orderBy: { createdAt: "desc" },
    }),
  ]);

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-xl font-black text-slate-900">کیف‌پول و تسویه‌حساب فروشگاه «{vendor.name}»</h1>
        <p className="text-xs text-slate-500 mt-0.5">شفافیت کامل فروش ناخالص، کمیسیون سایت، درآمد خالص و تاریخچه واریزها</p>
      </div>

      <div className="grid grid-cols-2 lg:grid-cols-5 gap-3.5">
        <div className="bg-white rounded-3xl border border-slate-200 p-4">
          <div className="text-[11px] font-bold text-slate-500">فروش ناخالص</div>
          <div className="text-base font-black text-slate-900 mt-1.5">{toToman(wallet.grossSales)}</div>
        </div>
        <div className="bg-white rounded-3xl border border-slate-200 p-4">
          <div className="text-[11px] font-bold text-slate-500">کمیسیون سایت</div>
          <div className="text-base font-black text-rose-600 mt-1.5">{toToman(wallet.totalCommission)}</div>
        </div>
        <div className="bg-white rounded-3xl border border-slate-200 p-4">
          <div className="text-[11px] font-bold text-slate-500">درآمد خالص</div>
          <div className="text-base font-black text-slate-900 mt-1.5">{toToman(wallet.totalNetEarnings)}</div>
        </div>
        <div className="bg-white rounded-3xl border border-slate-200 p-4">
          <div className="text-[11px] font-bold text-slate-500">واریز شده تا امروز</div>
          <div className="text-base font-black text-indigo-700 mt-1.5">{toToman(wallet.paidOut)}</div>
        </div>
        <div className="bg-emerald-50 rounded-3xl border border-emerald-200 p-4 col-span-2 lg:col-span-1">
          <div className="text-[11px] font-bold text-emerald-800">قابل برداشت</div>
          <div className="text-lg font-black text-emerald-700 mt-1">{toToman(wallet.availableBalance)}</div>
        </div>
      </div>

      <SellerPayoutForm
        availableBalance={wallet.availableBalance}
        defaultIban={vendor.iban ?? ""}
        defaultOwner={vendor.bankAccountName ?? user.name}
      />

      <div className="bg-white rounded-3xl border border-slate-200 p-6 space-y-4">
        <h2 className="font-black text-slate-900 text-base">تاریخچه درخواست‌های تسویه</h2>
        {payouts.length === 0 ? (
          <div className="text-center py-8 text-xs text-slate-400">هنوز درخواست تسویه‌ای ثبت نشده است.</div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-xs">
              <thead>
                <tr className="border-b border-slate-200 text-slate-400">
                  <th className="py-2.5 text-right">مبلغ</th>
                  <th className="py-2.5 text-right">شبا / کارت</th>
                  <th className="py-2.5 text-center">وضعیت</th>
                  <th className="py-2.5 text-left">کد پیگیری واریز</th>
                  <th className="py-2.5 text-left">تاریخ</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {payouts.map((p) => {
                  const st = payoutStatusMeta(p.status);
                  return (
                    <tr key={p.id}>
                      <td className="py-3 font-black text-slate-900">{toToman(p.amount)}</td>
                      <td className="py-3 font-mono text-slate-600" dir="ltr">{p.iban}</td>
                      <td className="py-3 text-center">
                        <span className={`px-2.5 py-0.5 rounded-full text-[10px] font-bold ${st.color}`}>{st.label}</span>
                      </td>
                      <td className="py-3 text-left font-mono text-slate-700">{p.referenceCode || "—"}</td>
                      <td className="py-3 text-left text-slate-400">{formatDateTime(p.createdAt)}</td>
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
