"use client";

import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { updateSellerOrderItemFulfillment } from "@/app/seller/actions";
import { useToast } from "@/components/toast-provider";
import type { ItemFulfillmentStatus } from "@/generated/prisma/enums";

export default function SellerOrderItemControls({
  itemId,
  orderPaid,
  initialStatus,
  initialTracking,
  initialCarrier,
}: {
  itemId: string;
  orderPaid: boolean;
  initialStatus: ItemFulfillmentStatus;
  initialTracking: string;
  initialCarrier: string;
}) {
  const router = useRouter();
  const { toast } = useToast();
  const [status, setStatus] = useState<ItemFulfillmentStatus>(initialStatus);
  const [tracking, setTracking] = useState(initialTracking);
  const [carrier, setCarrier] = useState(initialCarrier);
  const [pending, start] = useTransition();

  if (!orderPaid) {
    return <span className="text-[11px] text-amber-700 font-bold">در انتظار پرداخت خریدار</span>;
  }

  const handleSave = () => {
    start(async () => {
      const res = await updateSellerOrderItemFulfillment(itemId, status, tracking, carrier);
      if (res?.error) toast(res.error, "error");
      else {
        toast("وضعیت ارسال کالا به‌روزرسانی شد", "success");
        router.refresh();
      }
    });
  };

  return (
    <div className="flex flex-wrap items-center gap-2">
      <select
        value={status}
        onChange={(e) => setStatus(e.target.value as ItemFulfillmentStatus)}
        className="h-9 px-2.5 rounded-lg border border-slate-200 bg-white text-xs font-bold"
      >
        <option value="PENDING">در انتظار پردازش</option>
        <option value="PREPARING">در حال بسته‌بندی</option>
        <option value="SHIPPED">ارسال شده</option>
        <option value="DELIVERED">تحویل شده</option>
      </select>
      <input
        value={carrier}
        onChange={(e) => setCarrier(e.target.value)}
        placeholder="پست / تیپاکس"
        className="h-9 w-28 px-2.5 rounded-lg border border-slate-200 bg-white text-xs"
      />
      <input
        value={tracking}
        onChange={(e) => setTracking(e.target.value)}
        dir="ltr"
        placeholder="کد رهگیری"
        className="h-9 w-36 px-2.5 rounded-lg border border-slate-200 bg-white text-xs text-left font-mono"
      />
      <button
        type="button"
        disabled={pending}
        onClick={handleSave}
        className="h-9 px-3 rounded-lg bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-bold transition disabled:opacity-50"
      >
        {pending ? "..." : "ثبت"}
      </button>
    </div>
  );
}
