"use client";

import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { adminUpdateShipmentFulfillment } from "@/app/admin/actions";
import { useToast } from "@/components/toast-provider";
import type { ItemFulfillmentStatus } from "@/generated/prisma/enums";

export default function AdminShipmentControls({
  shipmentId,
  initialStatus,
  initialCarrier,
  initialTracking,
}: {
  shipmentId: string;
  initialStatus: ItemFulfillmentStatus;
  initialCarrier: string;
  initialTracking: string;
}) {
  const router = useRouter();
  const { toast } = useToast();
  const [pending, start] = useTransition();
  const [status, setStatus] = useState<ItemFulfillmentStatus>(initialStatus);
  const [carrier, setCarrier] = useState(initialCarrier);
  const [tracking, setTracking] = useState(initialTracking);

  const save = () => {
    start(async () => {
      const res = await adminUpdateShipmentFulfillment(shipmentId, status, tracking, carrier);
      if (res?.error) toast(res.error, "error");
      else {
        toast("وضعیت مرسوله ذخیره و با فروشنده و خریدار همگام شد", "success");
        router.refresh();
      }
    });
  };

  return (
    <div className="flex flex-wrap items-center gap-2 pt-3 border-t border-slate-100 no-print">
      <select
        value={status}
        onChange={(e) => setStatus(e.target.value as ItemFulfillmentStatus)}
        className="h-9 px-2.5 rounded-xl border border-slate-200 text-xs font-bold bg-white"
      >
        <option value="PENDING">در انتظار پردازش</option>
        <option value="PREPARING">در حال بسته‌بندی</option>
        <option value="SHIPPED">ارسال شده</option>
        <option value="DELIVERED">تحویل شده</option>
        <option value="CANCELLED">لغو شده</option>
      </select>
      <input
        value={carrier}
        onChange={(e) => setCarrier(e.target.value)}
        placeholder="روش ارسال (پست، تیپاکس...)"
        className="h-9 px-3 rounded-xl border border-slate-200 text-xs w-40"
      />
      <input
        value={tracking}
        onChange={(e) => setTracking(e.target.value)}
        dir="ltr"
        placeholder="کد رهگیری مرسوله"
        className="h-9 px-3 rounded-xl border border-slate-200 text-xs font-mono text-left w-44"
      />
      <button
        type="button"
        disabled={pending}
        onClick={save}
        className="h-9 px-3.5 rounded-xl bg-slate-900 hover:bg-slate-800 disabled:opacity-50 text-white text-xs font-bold transition"
      >
        {pending ? "..." : "ذخیره و همگام‌سازی"}
      </button>
    </div>
  );
}
