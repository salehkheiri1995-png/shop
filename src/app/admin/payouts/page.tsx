import { db } from "@/lib/db";
import { toToman, formatDateTime } from "@/lib/format";
import { payoutStatusMeta } from "@/lib/vendor";
import AdminPayoutControls from "@/components/admin-payout-controls";

export const dynamic = "force-dynamic";

export default async function AdminPayoutsPage() {
  const payouts = await db.vendorPayout.findMany({
    include: {
      vendor: { select: { name: true, slug: true } },
    },
    orderBy: [{ status: "asc" }, { createdAt: "desc" }],
  });

  return (
    <div className="space-y-5">
      <div>
        <h1 className="text-xl font-black text-slate-900">تسویه‌حساب فروشندگان</h1>
        <p className="text-xs text-slate-500 mt-0.5">
          بررسی درخواست‌های برداشت درآمد فروشندگان و ثبت کد پیگیری واریز بانکی
        </p>
      </div>

      {payouts.length === 0 ? (
        <div className="bg-white rounded-3xl border border-slate-200 p-12 text-center text-xs text-slate-500">
          هنوز هیچ درخواست تسویه‌حسابی ثبت نشده است.
        </div>
      ) : (
        <div className="space-y-3.5">
          {payouts.map((p) => {
            const st = payoutStatusMeta(p.status);
            return (
              <div key={p.id} className="bg-white rounded-3xl border border-slate-200 p-5 space-y-3">
                <div className="flex flex-wrap items-center justify-between gap-3">
                  <div>
                    <div className="flex items-center gap-2">
                      <span className="font-black text-base text-slate-900">{p.vendor.name}</span>
                      <span className={`px-2.5 py-0.5 rounded-full text-[10px] font-bold ${st.color}`}>
                        {st.label}
                      </span>
                    </div>
                    <div className="text-xs text-slate-500 mt-1">
                      شبا / کارت: <strong className="font-mono text-slate-800" dir="ltr">{p.iban}</strong>
                      {p.bankAccountName ? ` — به نام ${p.bankAccountName}` : ""}
                    </div>
                  </div>
                  <div className="text-left">
                    <div className="text-lg font-black text-emerald-700">{toToman(p.amount)}</div>
                    <div className="text-[11px] text-slate-400">{formatDateTime(p.createdAt)}</div>
                  </div>
                </div>

                {p.referenceCode && (
                  <div className="text-xs text-emerald-800 bg-emerald-50 rounded-xl px-3 py-2">
                    کد پیگیری واریز: <strong className="font-mono" dir="ltr">{p.referenceCode}</strong>
                  </div>
                )}

                {p.status === "PENDING" && <AdminPayoutControls payoutId={p.id} />}
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}
