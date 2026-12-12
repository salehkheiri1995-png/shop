"use client";

import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { requestVendorPayout } from "@/app/seller/actions";
import { useToast } from "@/components/toast-provider";
import { toToman } from "@/lib/format";

export default function SellerPayoutForm({
  availableBalance,
  defaultIban,
  defaultOwner,
}: {
  availableBalance: number;
  defaultIban: string;
  defaultOwner: string;
}) {
  const router = useRouter();
  const { toast } = useToast();
  const [amount, setAmount] = useState(availableBalance > 0 ? String(availableBalance) : "");
  const [pending, start] = useTransition();

  const handleSubmit = (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    const fd = new FormData(e.currentTarget);
    start(async () => {
      const res = await requestVendorPayout(fd);
      if (res?.error) toast(res.error, "error");
      else {
        toast("درخواست تسویه‌حساب ثبت و به مدیریت ارسال شد", "success");
        setAmount("");
        router.refresh();
      }
    });
  };

  return (
    <form onSubmit={handleSubmit} className="bg-white rounded-3xl border border-slate-200 p-6 space-y-4">
      <div>
        <h2 className="font-black text-slate-900 text-base">ثبت درخواست برداشت و تسویه‌حساب</h2>
        <p className="text-xs text-slate-500 mt-0.5">
          حداقل مبلغ برداشت ۵۰,۰۰۰ تومان است. حداکثر موجودی قابل برداشت فعلی: <strong className="text-emerald-700">{toToman(availableBalance)}</strong>
        </p>
      </div>

      <div className="grid sm:grid-cols-3 gap-4">
        <div>
          <label className="block text-xs font-bold text-slate-600 mb-1.5">مبلغ برداشت (تومان) *</label>
          <input
            name="amount"
            type="number"
            required
            min={50000}
            max={Math.max(50000, availableBalance)}
            dir="ltr"
            value={amount}
            onChange={(e) => setAmount(e.target.value)}
            className="w-full h-11 px-3.5 rounded-xl border border-slate-200 text-sm text-left font-bold"
          />
        </div>
        <div>
          <label className="block text-xs font-bold text-slate-600 mb-1.5">شماره شبا یا کارت *</label>
          <input
            name="iban"
            required
            dir="ltr"
            defaultValue={defaultIban}
            placeholder="IR000000000000000000000000"
            className="w-full h-11 px-3.5 rounded-xl border border-slate-200 text-sm text-left font-mono"
          />
        </div>
        <div>
          <label className="block text-xs font-bold text-slate-600 mb-1.5">نام صاحب حساب</label>
          <input
            name="bankAccountName"
            defaultValue={defaultOwner}
            className="w-full h-11 px-3.5 rounded-xl border border-slate-200 text-sm"
          />
        </div>
      </div>

      <div className="flex justify-end">
        <button
          type="submit"
          disabled={pending || availableBalance < 50_000}
          className="bg-emerald-600 hover:bg-emerald-700 disabled:opacity-50 text-white text-xs font-black px-6 py-3 rounded-xl transition"
        >
          {pending ? "در حال ثبت..." : "ثبت درخواست تسویه‌حساب"}
        </button>
      </div>
    </form>
  );
}
