"use client";

import { useState, useTransition } from "react";
import Link from "next/link";
import Image from "next/image";
import { useRouter } from "next/navigation";
import {
  adminSendVendorMessage,
  adminToggleProductField,
  adminUpdateVendorShipping,
  deleteProduct,
} from "@/app/admin/actions";
import { useToast } from "@/components/toast-provider";
import { toFa, toToman } from "@/lib/format";
import { BoxIcon, EditIcon, ExternalLinkIcon, StarIcon, TrashIcon } from "@/components/icons";

export type AdminVendorProductRow = {
  id: string;
  name: string;
  slug: string;
  sku: string | null;
  price: number;
  salePrice: number | null;
  stock: number;
  lowStockThreshold: number;
  active: boolean;
  featured: boolean;
  views: number;
  categoryName: string | null;
  image: string | null;
};

export function AdminVendorProductsManager({ products }: { products: AdminVendorProductRow[] }) {
  const router = useRouter();
  const { toast } = useToast();
  const [pending, start] = useTransition();
  const [filter, setFilter] = useState<"all" | "active" | "inactive" | "low" | "out">("all");
  const [query, setQuery] = useState("");
  const [confirmDeleteId, setConfirmDeleteId] = useState<string | null>(null);

  const filtered = products.filter((p) => {
    if (filter === "active" && !p.active) return false;
    if (filter === "inactive" && p.active) return false;
    if (filter === "out" && p.stock !== 0) return false;
    if (filter === "low" && !(p.stock > 0 && p.stock <= p.lowStockThreshold)) return false;
    if (query.trim()) {
      const q = query.trim().toLowerCase();
      if (!p.name.toLowerCase().includes(q) && !(p.sku ?? "").toLowerCase().includes(q)) return false;
    }
    return true;
  });

  const toggleField = (id: string, field: "active" | "featured", nextVal: boolean) => {
    start(async () => {
      const res = await adminToggleProductField(id, field, nextVal);
      if (res?.error) toast(res.error, "error");
      else {
        toast(
          field === "active"
            ? nextVal
              ? "کالا در سایت فعال شد"
              : "کالا غیرفعال شد و به فروشنده اطلاع داده شد"
            : nextVal
            ? "کالا به محصولات ویژه اضافه شد"
            : "کالا از محصولات ویژه برداشته شد",
          "success"
        );
        router.refresh();
      }
    });
  };

  const handleDelete = (id: string) => {
    start(async () => {
      const res = await deleteProduct(id);
      if (res?.error) toast(res.error, "error");
      else toast("محصول حذف شد", "info");
      setConfirmDeleteId(null);
      router.refresh();
    });
  };

  return (
    <div className="bg-white rounded-3xl border border-slate-200 overflow-hidden">
      <div className="p-4 border-b border-slate-100 flex flex-wrap items-center justify-between gap-3">
        <div className="flex flex-wrap items-center gap-1.5 text-xs">
          {[
            { id: "all", label: `همه (${toFa(products.length)})` },
            { id: "active", label: `فعال (${toFa(products.filter((p) => p.active).length)})` },
            { id: "inactive", label: `مخفی (${toFa(products.filter((p) => !p.active).length)})` },
            {
              id: "low",
              label: `کمبود موجودی (${toFa(products.filter((p) => p.stock > 0 && p.stock <= p.lowStockThreshold).length)})`,
            },
            { id: "out", label: `ناموجود (${toFa(products.filter((p) => p.stock === 0).length)})` },
          ].map((tab) => (
            <button
              key={tab.id}
              type="button"
              onClick={() => setFilter(tab.id as typeof filter)}
              className={`px-3 py-1.5 rounded-xl font-bold transition ${
                filter === tab.id ? "bg-indigo-600 text-white" : "bg-slate-100 text-slate-600 hover:bg-slate-200"
              }`}
            >
              {tab.label}
            </button>
          ))}
        </div>

        <input
          value={query}
          onChange={(e) => setQuery(e.target.value)}
          placeholder="جستجو در کالاهای این فروشنده..."
          className="h-9 px-3 rounded-xl border border-slate-200 text-xs w-56"
        />
      </div>

      {filtered.length === 0 ? (
        <div className="p-10 text-center text-xs text-slate-400">کالایی با این شرایط یافت نشد.</div>
      ) : (
        <div className="overflow-x-auto">
          <table className="w-full text-xs">
            <thead>
              <tr className="border-b border-slate-100 bg-slate-50/70 text-slate-500">
                <th className="p-3.5 text-right">محصول</th>
                <th className="p-3.5 text-right">دسته</th>
                <th className="p-3.5 text-right">قیمت</th>
                <th className="p-3.5 text-center">موجودی</th>
                <th className="p-3.5 text-center">بازدید</th>
                <th className="p-3.5 text-center">نمایش در سایت</th>
                <th className="p-3.5 text-center">ویژه</th>
                <th className="p-3.5 text-left">عملیات</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {filtered.map((p) => {
                const hasSale = p.salePrice && p.salePrice > 0 && p.salePrice < p.price;
                return (
                  <tr key={p.id} className="hover:bg-slate-50/70">
                    <td className="p-3.5">
                      <div className="flex items-center gap-3 min-w-[200px]">
                        <div className="relative w-11 h-11 rounded-xl bg-slate-100 overflow-hidden shrink-0">
                          {p.image ? (
                            <Image src={p.image} alt={p.name} fill sizes="44px" className="object-cover" />
                          ) : (
                            <BoxIcon className="w-5 h-5 text-slate-400 m-3" />
                          )}
                        </div>
                        <div className="min-w-0">
                          <Link
                            href={`/admin/products/${p.id}/edit`}
                            className="font-bold text-slate-900 hover:text-indigo-600 line-clamp-1"
                          >
                            {p.name}
                          </Link>
                          {p.sku && (
                            <div className="text-[10px] text-slate-400 font-mono" dir="ltr">
                              {p.sku}
                            </div>
                          )}
                        </div>
                      </div>
                    </td>
                    <td className="p-3.5 text-slate-600 whitespace-nowrap">{p.categoryName ?? "—"}</td>
                    <td className="p-3.5 whitespace-nowrap">
                      {hasSale ? (
                        <div>
                          <div className="font-black text-indigo-700">{toToman(p.salePrice)}</div>
                          <div className="text-[10px] text-slate-400 line-through">{toToman(p.price)}</div>
                        </div>
                      ) : (
                        <div className="font-bold text-slate-900">{toToman(p.price)}</div>
                      )}
                    </td>
                    <td className="p-3.5 text-center whitespace-nowrap">
                      <span
                        className={`px-2.5 py-0.5 rounded-full font-bold ${
                          p.stock === 0
                            ? "bg-red-100 text-red-700"
                            : p.stock <= p.lowStockThreshold
                            ? "bg-amber-100 text-amber-800"
                            : "bg-emerald-50 text-emerald-700"
                        }`}
                      >
                        {p.stock === 0 ? "ناموجود" : `${toFa(p.stock)} عدد`}
                      </span>
                    </td>
                    <td className="p-3.5 text-center text-slate-500">{toFa(p.views)}</td>
                    <td className="p-3.5 text-center">
                      <button
                        type="button"
                        disabled={pending}
                        onClick={() => toggleField(p.id, "active", !p.active)}
                        className={`px-2.5 py-1 rounded-full font-bold transition ${
                          p.active
                            ? "bg-emerald-100 text-emerald-800 hover:bg-emerald-200"
                            : "bg-slate-200 text-slate-700 hover:bg-slate-300"
                        }`}
                      >
                        {p.active ? "فعال ✓" : "مخفی"}
                      </button>
                    </td>
                    <td className="p-3.5 text-center">
                      <button
                        type="button"
                        disabled={pending}
                        onClick={() => toggleField(p.id, "featured", !p.featured)}
                        title={p.featured ? "حذف از ویژه" : "افزودن به ویژه"}
                        className="p-1.5 rounded-lg hover:bg-amber-50"
                      >
                        <StarIcon
                          className={`w-4 h-4 ${
                            p.featured ? "fill-amber-400 text-amber-400" : "text-slate-300"
                          }`}
                        />
                      </button>
                    </td>
                    <td className="p-3.5 text-left whitespace-nowrap">
                      <div className="inline-flex items-center gap-1">
                        <Link
                          href={`/products/${p.slug}`}
                          target="_blank"
                          title="مشاهده در سایت"
                          className="p-1.5 rounded-lg text-slate-400 hover:text-indigo-600 hover:bg-indigo-50"
                        >
                          <ExternalLinkIcon className="w-4 h-4" />
                        </Link>
                        <Link
                          href={`/admin/products/${p.id}/edit`}
                          title="ویرایش کامل"
                          className="p-1.5 rounded-lg text-indigo-600 hover:bg-indigo-50"
                        >
                          <EditIcon className="w-4 h-4" />
                        </Link>
                        {confirmDeleteId === p.id ? (
                          <button
                            type="button"
                            disabled={pending}
                            onClick={() => handleDelete(p.id)}
                            className="px-2 py-1 rounded-lg bg-red-600 text-white text-[11px] font-bold"
                          >
                            حذف؟
                          </button>
                        ) : (
                          <button
                            type="button"
                            onClick={() => setConfirmDeleteId(p.id)}
                            title="حذف محصول"
                            className="p-1.5 rounded-lg text-red-500 hover:bg-red-50"
                          >
                            <TrashIcon className="w-4 h-4" />
                          </button>
                        )}
                      </div>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      )}
    </div>
  );
}

export function AdminVendorShippingEditor({
  vendorId,
  initialFee,
  initialFreeThreshold,
  initialNote,
}: {
  vendorId: string;
  initialFee: number;
  initialFreeThreshold: number;
  initialNote: string;
}) {
  const router = useRouter();
  const { toast } = useToast();
  const [pending, start] = useTransition();
  const [fee, setFee] = useState(String(initialFee));
  const [freeMin, setFreeMin] = useState(String(initialFreeThreshold));
  const [note, setNote] = useState(initialNote);

  const submit = (e: React.FormEvent) => {
    e.preventDefault();
    start(async () => {
      const res = await adminUpdateVendorShipping(vendorId, {
        shippingFee: Number(fee) || 0,
        freeShippingThreshold: Number(freeMin) || 0,
        shippingNote: note,
      });
      if (res?.error) toast(res.error, "error");
      else {
        toast("تنظیمات ارسال این فروشگاه ذخیره و با سبد خرید همگام شد", "success");
        router.refresh();
      }
    });
  };

  return (
    <form onSubmit={submit} className="bg-white rounded-3xl border border-slate-200 p-5 space-y-3">
      <h3 className="font-black text-slate-900 text-sm">تعرفه ارسال اختصاصی این فروشگاه</h3>
      <div className="grid sm:grid-cols-2 gap-3">
        <div>
          <label className="block text-[11px] font-bold text-slate-500 mb-1">هزینه ارسال (تومان)</label>
          <input
            type="number"
            min={0}
            dir="ltr"
            value={fee}
            onChange={(e) => setFee(e.target.value)}
            className="w-full h-10 px-3 rounded-xl border border-slate-200 text-xs text-left"
          />
        </div>
        <div>
          <label className="block text-[11px] font-bold text-slate-500 mb-1">سقف ارسال رایگان (۰ = بدون رایگان)</label>
          <input
            type="number"
            min={0}
            dir="ltr"
            value={freeMin}
            onChange={(e) => setFreeMin(e.target.value)}
            className="w-full h-10 px-3 rounded-xl border border-slate-200 text-xs text-left"
          />
        </div>
      </div>
      <div>
        <label className="block text-[11px] font-bold text-slate-500 mb-1">توضیح ارسال برای خریدار</label>
        <input
          value={note}
          onChange={(e) => setNote(e.target.value)}
          placeholder="مثلاً: ارسال با پست پیشتاز در ۲۴ ساعت کاری"
          className="w-full h-10 px-3 rounded-xl border border-slate-200 text-xs"
        />
      </div>
      <button
        type="submit"
        disabled={pending}
        className="bg-slate-900 hover:bg-slate-800 disabled:opacity-50 text-white text-xs font-bold px-4 py-2 rounded-xl"
      >
        {pending ? "در حال ذخیره..." : "ذخیره تعرفه ارسال"}
      </button>
    </form>
  );
}

export function AdminVendorMessageBox({ vendorId, vendorName }: { vendorId: string; vendorName: string }) {
  const { toast } = useToast();
  const [pending, start] = useTransition();
  const [title, setTitle] = useState("");
  const [message, setMessage] = useState("");

  const send = (e: React.FormEvent) => {
    e.preventDefault();
    start(async () => {
      const res = await adminSendVendorMessage(vendorId, title, message);
      if (res?.error) toast(res.error, "error");
      else {
        toast(`پیام برای فروشنده «${vendorName}» ارسال شد`, "success");
        setTitle("");
        setMessage("");
      }
    });
  };

  return (
    <form onSubmit={send} className="bg-white rounded-3xl border border-slate-200 p-5 space-y-3">
      <h3 className="font-black text-slate-900 text-sm">ارسال اعلان مستقیم به فروشنده</h3>
      <input
        value={title}
        onChange={(e) => setTitle(e.target.value)}
        placeholder="عنوان پیام (مثلاً: تکمیل موجودی یا اصلاح تصویر کالا)"
        className="w-full h-10 px-3 rounded-xl border border-slate-200 text-xs"
      />
      <textarea
        rows={2}
        value={message}
        onChange={(e) => setMessage(e.target.value)}
        placeholder="متن پیام شما مستقیم در پنل فروشنده و اعلانات او نمایش داده می‌شود..."
        className="w-full p-3 rounded-xl border border-slate-200 text-xs"
      />
      <button
        type="submit"
        disabled={pending}
        className="bg-indigo-600 hover:bg-indigo-700 disabled:opacity-50 text-white text-xs font-bold px-4 py-2 rounded-xl"
      >
        {pending ? "در حال ارسال..." : "ارسال پیام به فروشنده"}
      </button>
    </form>
  );
}
