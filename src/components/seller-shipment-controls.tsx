"use client";

import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { updateSellerShipmentFulfillment } from "@/app/seller/actions";
import { useToast } from "@/components/toast-provider";
import type { ItemFulfillmentStatus } from "@/generated/prisma/enums";

export default function SellerShipmentControls({
  shipmentId,
  orderPaid,
  initialStatus,
  initialTracking,
  initialCarrier,
}: {
  shipmentId: string;
  orderPaid: boolean;
  initialStatus: ItemFulfillmentStatus;
  initialTracking: string;
  initialCarrier: string;
}) {
  const router = useRouter();
  const { toast } = useToast();
  const [pending, start] = useTransition();
  const [status, setStatus] = useState<ItemFulfillmentStatus>(initialStatus);
  const [carrier, setCarrier] = useState(initialCarrier);
  const [tracking, setTracking] = useState(initialTracking);

  const save = () => {
    start(async () => {
      const res = await updateSellerShipmentFulfillment(shipmentId, status, tracking, carrier);
      if (res?.error) toast(res.error, "error");
      else {
        toast("وضعیت مرسوله ثبت و به خریدار و مدیریت اطلاع داده شد", "success");
        router.refresh();
      }
    });
  };

  if (!orderPaid) {
    return (
      <div className="text-[11px] font-bold text-amber-700 bg-amber-50 border border-amber-200 rounded-xl px-3 py-2">
        این سفارش هنوز پرداخت نشده یا لغو شده است — پس از تایید پرداخت امکان ثبت ارسال و کد رهگیری فعال می‌شود.
      </div>
    );
  }

  return (
    <div className="flex flex-wrap items-center gap-2">
      <select
        value={status}
        onChange={(e) => setStatus(e.target.value as ItemFulfillmentStatus)}
        className="h-9 px-2.5 rounded-xl border border-slate-200 text-xs font-bold bg-white"
      >
        <option value="PENDING">در انتظار پردازش</option>
        <option value="PREPARING">در حال بسته‌بندی</option>
        <option value="SHIPPED">ارسال شد 🚚</option>
        <option value="DELIVERED">تحویل شد ✅</option>
      </select>
      <input
        value={carrier}
        onChange={(e) => setCarrier(e.target.value)}
        placeholder="پست پیشتاز، تیپاکس، پیک..."
        className="h-9 px-3 rounded-xl border border-slate-200 text-xs w-44"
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
        className="h-9 px-4 rounded-xl bg-emerald-600 hover:bg-emerald-700 disabled:opacity-50 text-white text-xs font-bold transition"
      >
        {pending ? "در حال ثبت..." : "ثبت وضعیت ارسال"}
      </button>
    </div>
  );
}
