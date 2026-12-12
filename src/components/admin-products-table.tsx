"use client";

import { useState, useTransition } from "react";
import Link from "next/link";
import Image from "next/image";
import { useRouter } from "next/navigation";
import { bulkDeleteProducts, bulkToggleProducts, deleteProduct, duplicateProduct } from "@/app/admin/actions";
import { useToast } from "@/components/toast-provider";
import { toFa, toToman } from "@/lib/format";
import { EditIcon, TrashIcon, CopyIcon, ExternalLinkIcon, StarIcon, BoxIcon } from "@/components/icons";

type RowProduct = {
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
  vendorId?: string | null;
  vendorName?: string | null;
  image: string | null;
};

export default function AdminProductsTable({ products }: { products: RowProduct[] }) {
  const router = useRouter();
  const { toast } = useToast();
  const [selected, setSelected] = useState<string[]>([]);
  const [confirmBulkDelete, setConfirmBulkDelete] = useState(false);
  const [confirmDeleteId, setConfirmDeleteId] = useState<string | null>(null);
  const [pending, start] = useTransition();

  const allIds = products.map((p) => p.id);
  const allSelected = products.length > 0 && selected.length === products.length;

  const toggleAll = () => {
    setSelected(allSelected ? [] : allIds);
  };

  const toggleOne = (id: string) => {
    setSelected((prev) => (prev.includes(id) ? prev.filter((x) => x !== id) : [...prev, id]));
  };

  const handleBulkToggle = (active: boolean) => {
    start(async () => {
      const res = await bulkToggleProducts(selected, active);
      if (res?.error) toast(res.error, "error");
      else {
        toast(`${toFa(selected.length)} محصول ${active ? "فعال" : "غیرفعال"} شد`, "success");
        setSelected([]);
        router.refresh();
      }
    });
  };

  const handleBulkDelete = () => {
    start(async () => {
      const res = await bulkDeleteProducts(selected);
      if (res?.error) toast(res.error, "error");
      else {
        toast(`${toFa(selected.length)} محصول حذف شد`, "info");
        setSelected([]);
        setConfirmBulkDelete(false);
        router.refresh();
      }
    });
  };

  const handleDuplicate = (id: string) => {
    start(async () => {
      const res = await duplicateProduct(id);
      if (res?.error) toast(res.error, "error");
      else {
        toast("کپی محصول با وضعیت غیرفعال ساخته شد", "success");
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
    <div className="space-y-3">
      {selected.length > 0 && (
        <div className="bg-indigo-50 border border-indigo-200 rounded-2xl p-3 flex flex-wrap items-center justify-between gap-2 animate-fade-in">
          <span className="text-xs font-black text-indigo-900">
            {toFa(selected.length)} محصول انتخاب شده
          </span>
          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              disabled={pending}
              onClick={() => handleBulkToggle(true)}
              className="bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-bold px-3 py-1.5 rounded-xl"
            >
              فعال‌سازی
            </button>
            <button
              type="button"
              disabled={pending}
              onClick={() => handleBulkToggle(false)}
              className="bg-amber-600 hover:bg-amber-700 text-white text-xs font-bold px-3 py-1.5 rounded-xl"
            >
              غیرفعال‌سازی
            </button>
            {confirmBulkDelete ? (
              <>
                <button
                  type="button"
                  disabled={pending}
                  onClick={handleBulkDelete}
                  className="bg-red-600 text-white text-xs font-bold px-3 py-1.5 rounded-xl"
                >
                  تأیید حذف دسته‌ای
                </button>
                <button
                  type="button"
                  onClick={() => setConfirmBulkDelete(false)}
                  className="border border-slate-300 bg-white text-xs font-bold px-3 py-1.5 rounded-xl"
                >
                  انصراف
                </button>
              </>
            ) : (
              <button
                type="button"
                onClick={() => setConfirmBulkDelete(true)}
                className="bg-red-50 border border-red-200 text-red-600 hover:bg-red-100 text-xs font-bold px-3 py-1.5 rounded-xl"
              >
                حذف انتخاب‌شده‌ها
              </button>
            )}
          </div>
        </div>
      )}

      <div className="bg-white rounded-3xl border border-slate-200 overflow-x-auto">
        <table className="w-full text-xs">
          <thead>
            <tr className="border-b border-slate-100 bg-slate-50/70 text-slate-500">
              <th className="p-3.5 text-center w-10">
                <input
                  type="checkbox"
                  checked={allSelected}
                  onChange={toggleAll}
                  className="rounded accent-indigo-600"
                  aria-label="انتخاب همه"
                />
              </th>
              <th className="p-3.5 text-right">محصول</th>
              <th className="p-3.5 text-right">فروشنده</th>
              <th className="p-3.5 text-right">دسته‌بندی</th>
              <th className="p-3.5 text-right">قیمت</th>
              <th className="p-3.5 text-center">موجودی</th>
              <th className="p-3.5 text-center">بازدید</th>
              <th className="p-3.5 text-center">وضعیت</th>
              <th className="p-3.5 text-left">عملیات</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-100">
            {products.map((p) => {
              const hasSale = p.salePrice && p.salePrice > 0 && p.salePrice < p.price;
              return (
                <tr key={p.id} className="hover:bg-slate-50/60 transition">
                  <td className="p-3.5 text-center">
                    <input
                      type="checkbox"
                      checked={selected.includes(p.id)}
                      onChange={() => toggleOne(p.id)}
                      className="rounded accent-indigo-600"
                    />
                  </td>
                  <td className="p-3.5">
                    <div className="flex items-center gap-3 min-w-[200px]">
                      <div className="relative w-11 h-11 rounded-xl bg-slate-100 overflow-hidden shrink-0">
                        {p.image ? (
                          <Image src={p.image} alt={p.name} fill className="object-cover" sizes="44px" />
                        ) : (
                          <BoxIcon className="w-5 h-5 text-slate-400 m-3" />
                        )}
                      </div>
                      <div className="min-w-0">
                        <div className="flex items-center gap-1.5">
                          <Link href={`/admin/products/${p.id}/edit`} className="font-bold text-slate-900 hover:text-indigo-600 line-clamp-1">
                            {p.name}
                          </Link>
                          {p.featured && (
                            <span title="محصول ویژه">
                              <StarIcon className="w-3.5 h-3.5 fill-amber-400 text-amber-400 shrink-0" />
                            </span>
                          )}
                        </div>
                        {p.sku && <div className="text-[11px] text-slate-400 font-mono" dir="ltr">{p.sku}</div>}
                      </div>
                    </div>
                  </td>
                  <td className="p-3.5 whitespace-nowrap">
                    {p.vendorId && p.vendorName ? (
                      <Link
                        href={`/admin/vendors/${p.vendorId}`}
                        className="inline-block px-2.5 py-0.5 rounded-full bg-indigo-50 text-indigo-700 hover:bg-indigo-100 font-bold text-[11px]"
                      >
                        {p.vendorName}
                      </Link>
                    ) : (
                      <span className="inline-block px-2 py-0.5 rounded-full bg-slate-100 text-slate-600 text-[11px] font-bold">
                        فروشگاه مادر
                      </span>
                    )}
                  </td>
                  <td className="p-3.5 text-slate-600 whitespace-nowrap">{p.categoryName ?? "—"}</td>
                  <td className="p-3.5 whitespace-nowrap">
                    {hasSale ? (
                      <div>
                        <div className="font-black text-indigo-700">{toToman(p.salePrice)}</div>
                        <div className="text-[11px] text-slate-400 line-through">{toToman(p.price)}</div>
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
                  <td className="p-3.5 text-center whitespace-nowrap">
                    <span className={`px-2 py-0.5 rounded-full font-bold ${p.active ? "bg-emerald-50 text-emerald-700" : "bg-slate-200 text-slate-600"}`}>
                      {p.active ? "فعال" : "غیرفعال"}
                    </span>
                  </td>
                  <td className="p-3.5 text-left whitespace-nowrap">
                    <div className="inline-flex items-center gap-1">
                      <Link
                        href={`/products/${p.slug}`}
                        target="_blank"
                        title="مشاهده در فروشگاه"
                        className="p-1.5 rounded-lg text-slate-400 hover:text-indigo-600 hover:bg-indigo-50"
                      >
                        <ExternalLinkIcon className="w-4 h-4" />
                      </Link>
                      <button
                        type="button"
                        disabled={pending}
                        onClick={() => handleDuplicate(p.id)}
                        title="کپی محصول"
                        className="p-1.5 rounded-lg text-slate-400 hover:text-slate-700 hover:bg-slate-100"
                      >
                        <CopyIcon className="w-4 h-4" />
                      </button>
                      <Link
                        href={`/admin/products/${p.id}/edit`}
                        title="ویرایش"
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
                          title="حذف"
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
    </div>
  );
}
