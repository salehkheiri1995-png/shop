"use client";

import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { updateVendorByAdmin } from "@/app/admin/actions";
import { useToast } from "@/components/toast-provider";

export default function AdminVendorControls({
  vendorId,
  initialStatus,
  initialVerified,
  initialCommission,
  initialReason,
}: {
  vendorId: string;
  initialStatus: "PENDING" | "APPROVED" | "SUSPENDED" | "REJECTED";
  initialVerified: boolean;
  initialCommission: number;
  initialReason: string;
}) {
  const router = useRouter();
  const { toast } = useToast();
  const [status, setStatus] = useState(initialStatus);
  const [isVerified, setIsVerified] = useState(initialVerified);
  const [commissionRate, setCommissionRate] = useState(initialCommission);
  const [reason, setReason] = useState(initialReason);
  const [pending, start] = useTransition();

  const handleSave = () => {
    start(async () => {
      const res = await updateVendorByAdmin(vendorId, {
        status,
        isVerified,
        commissionRate,
        rejectionReason: reason,
      });
      if (res?.error) toast(res.error, "error");
      else {
        toast("تنظیمات و وضعیت فروشگاه ذخیره شد", "success");
        router.refresh();
      }
    });
  };

  return (
    <div className="flex flex-wrap items-center gap-2.5 pt-3 border-t border-slate-100">
      <select
        value={status}
        onChange={(e) => setStatus(e.target.value as typeof status)}
        className="h-9 px-3 rounded-xl border border-slate-200 bg-white text-xs font-bold"
      >
        <option value="PENDING">در انتظار تایید</option>
        <option value="APPROVED">تایید و فعال</option>
        <option value="SUSPENDED">معلق کردن</option>
        <option value="REJECTED">رد درخواست</option>
      </select>

      <div className="flex items-center gap-1.5 bg-slate-50 border border-slate-200 rounded-xl px-2.5 h-9 text-xs">
        <span className="text-slate-500 font-bold">کمیسیون:</span>
        <input
          type="number"
          min={0}
          max={50}
          dir="ltr"
          value={commissionRate}
          onChange={(e) => setCommissionRate(Number(e.target.value))}
          className="w-12 text-center font-black bg-transparent"
        />
        <span className="text-slate-500">٪</span>
      </div>

      <label className="inline-flex items-center gap-1.5 bg-slate-50 border border-slate-200 rounded-xl px-3 h-9 text-xs font-bold text-slate-700 cursor-pointer">
        <input
          type="checkbox"
          checked={isVerified}
          onChange={(e) => setIsVerified(e.target.checked)}
          className="w-3.5 h-3.5 rounded accent-emerald-600"
        />
        تیک تایید اصالت
      </label>

      {(status === "SUSPENDED" || status === "REJECTED") && (
        <input
          value={reason}
          onChange={(e) => setReason(e.target.value)}
          placeholder="دلیل تعلیق یا رد (اختیاری)"
          className="h-9 flex-1 min-w-[180px] px-3 rounded-xl border border-slate-200 text-xs"
        />
      )}

      <button
        type="button"
        disabled={pending}
        onClick={handleSave}
        className="h-9 px-4 rounded-xl bg-indigo-600 hover:bg-indigo-700 text-white text-xs font-black transition disabled:opacity-50 mr-auto"
      >
        {pending ? "..." : "اعمال تغییرات"}
      </button>
    </div>
  );
}
