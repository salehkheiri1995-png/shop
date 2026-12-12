"use client";

import { useTransition } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { toggleSellerProductActive, deleteSellerProduct } from "@/app/seller/actions";
import { useToast } from "@/components/toast-provider";

export default function SellerProductActions({
  productId,
  active,
}: {
  productId: string;
  active: boolean;
}) {
  const router = useRouter();
  const { toast } = useToast();
  const [pending, start] = useTransition();

  const onToggle = () => {
    start(async () => {
      const res = await toggleSellerProductActive(productId);
      if (res?.error) toast(res.error, "error");
      else {
        toast(res.active ? "محصول فعال شد" : "محصول غیرفعال شد", "success");
        router.refresh();
      }
    });
  };

  const onDelete = () => {
    if (!confirm("آیا از حذف دائمی این محصول مطمئن هستید؟")) return;
    start(async () => {
      const res = await deleteSellerProduct(productId);
      if (res?.error) toast(res.error, "error");
      else {
        toast("محصول حذف شد", "success");
        router.refresh();
      }
    });
  };

  return (
    <div className="flex items-center justify-end gap-1.5">
      <Link
        href={`/seller/products/${productId}/edit`}
        className="px-2.5 py-1.5 rounded-lg bg-slate-100 hover:bg-slate-200 text-slate-700 text-[11px] font-bold transition"
      >
        ویرایش
      </Link>
      <button
        type="button"
        disabled={pending}
        onClick={onToggle}
        className="px-2.5 py-1.5 rounded-lg bg-amber-50 hover:bg-amber-100 text-amber-800 text-[11px] font-bold transition disabled:opacity-50"
      >
        {active ? "مخفی" : "فعال"}
      </button>
      <button
        type="button"
        disabled={pending}
        onClick={onDelete}
        className="px-2.5 py-1.5 rounded-lg bg-rose-50 hover:bg-rose-100 text-rose-700 text-[11px] font-bold transition disabled:opacity-50"
      >
        حذف
      </button>
    </div>
  );
}
