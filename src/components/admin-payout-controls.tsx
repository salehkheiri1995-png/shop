"use client";

import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { processVendorPayout } from "@/app/admin/actions";
import { useToast } from "@/components/toast-provider";

export default function AdminPayoutControls({ payoutId }: { payoutId: string }) {
  const router = useRouter();
  const { toast } = useToast();
  const [refCode, setRefCode] = useState("");
  const [note, setNote] = useState("");
  const [pending, start] = useTransition();

  const submit = (status: "PAID" | "REJECTED") => {
    start(async () => {
      const res = await processVendorPayout(payoutId, status, refCode, note);
      if (res?.error) toast(res.error, "error");
      else {
        toast(status === "PAID" ? "واریز تسویه‌حساب ثبت شد" : "درخواست رد شد", "success");
        router.refresh();
      }
    });
  };

  return (
    <div className="flex flex-wrap items-center gap-2 pt-3 border-t border-slate-100">
      <input
        value={refCode}
        onChange={(e) => setRefCode(e.target.value)}
        dir="ltr"
        placeholder="کد پیگیری واریز بانکی"
        className="h-9 w-44 px-3 rounded-xl border border-slate-200 text-xs text-left font-mono"
      />
      <input
        value={note}
        onChange={(e) => setNote(e.target.value)}
        placeholder="توضیح (اختیاری)"
        className="h-9 flex-1 min-w-[160px] px-3 rounded-xl border border-slate-200 text-xs"
      />
      <button
        type="button"
        disabled={pending}
        onClick={() => submit("PAID")}
        className="h-9 px-4 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-black transition disabled:opacity-50"
      >
        تایید و ثبت واریز
      </button>
      <button
        type="button"
        disabled={pending}
        onClick={() => submit("REJECTED")}
        className="h-9 px-3.5 rounded-xl bg-rose-50 hover:bg-rose-100 text-rose-700 text-xs font-bold transition disabled:opacity-50"
      >
        رد
      </button>
    </div>
  );
}
