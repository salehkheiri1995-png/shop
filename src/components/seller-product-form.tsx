"use client";

import { useState, useTransition } from "react";
import Image from "next/image";
import { useRouter } from "next/navigation";
import { saveSellerCategory, saveSellerProduct, type SellerProductSpecInput } from "@/app/seller/actions";
import { useToast } from "@/components/toast-provider";
import { UploadIcon, TrashIcon, PlusIcon } from "@/components/icons";

type CategoryOption = { id: string; name: string; parentName?: string | null; isOwn?: boolean };

export default function SellerProductForm({
  categories,
  vendorName,
  initial,
}: {
  categories: CategoryOption[];
  vendorName: string;
  initial?: {
    id: string;
    name: string;
    slug: string;
    sku: string | null;
    brand: string | null;
    description: string | null;
    specs: SellerProductSpecInput[];
    price: number;
    salePrice: number | null;
    stock: number;
    lowStockThreshold: number;
    categoryId: string | null;
    active: boolean;
    images: { url: string; alt?: string | null }[];
  };
}) {
  const router = useRouter();
  const { toast } = useToast();
  const [images, setImages] = useState<{ url: string; alt: string }[]>(
    initial?.images.map((i) => ({ url: i.url, alt: i.alt ?? "" })) ?? []
  );
  const [specs, setSpecs] = useState<SellerProductSpecInput[]>(
    initial?.specs && initial.specs.length > 0 ? initial.specs : [{ label: "", value: "" }]
  );
  const [uploading, setUploading] = useState(false);
  const [error, setError] = useState("");
  const [pending, start] = useTransition();

  const [catList, setCatList] = useState<CategoryOption[]>(categories);
  const [selectedCategoryId, setSelectedCategoryId] = useState(initial?.categoryId ?? "");
  const [showQuickCat, setShowQuickCat] = useState(false);
  const [newCatName, setNewCatName] = useState("");
  const [creatingCat, setCreatingCat] = useState(false);

  const handleQuickCreateCategory = async () => {
    const clean = newCatName.trim();
    if (clean.length < 2) {
      toast("نام دسته‌بندی حداقل ۲ حرف باشد", "error");
      return;
    }
    setCreatingCat(true);
    try {
      const fd = new FormData();
      fd.set("name", clean);
      const res = await saveSellerCategory(fd);
      if (res?.error) {
        toast(res.error, "error");
      } else if (res?.category) {
        const added: CategoryOption = {
          id: res.category.id,
          name: res.category.name,
          parentName: res.category.parentName,
          isOwn: true,
        };
        setCatList((prev) => [added, ...prev]);
        setSelectedCategoryId(added.id);
        setNewCatName("");
        setShowQuickCat(false);
        toast(`دسته‌بندی «${added.name}» ساخته و انتخاب شد`, "success");
      }
    } finally {
      setCreatingCat(false);
    }
  };

  const ownCats = catList.filter((c) => c.isOwn);
  const globalCats = catList.filter((c) => !c.isOwn);

  const handleUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const files = Array.from(e.target.files ?? []);
    if (files.length === 0) return;
    setUploading(true);
    try {
      for (const file of files) {
        const fd = new FormData();
        fd.append("file", file);
        fd.append("slot", "product");
        const res = await fetch("/api/seller/upload", { method: "POST", body: fd });
        const data = await res.json();
        if (!res.ok) toast(data.error ?? "خطا در آپلود تصویر", "error");
        else if (data.url) {
          setImages((prev) => [...prev, { url: data.url, alt: "" }]);
        }
      }
      toast("تصویر با فرمت سبک WebP آپلود شد", "success");
    } finally {
      setUploading(false);
      e.target.value = "";
    }
  };

  const handleSubmit = (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    setError("");
    const fd = new FormData(e.currentTarget);

    start(async () => {
      const res = await saveSellerProduct({
        id: initial?.id,
        name: String(fd.get("name") ?? ""),
        slug: String(fd.get("slug") ?? ""),
        sku: String(fd.get("sku") ?? ""),
        brand: String(fd.get("brand") ?? ""),
        description: String(fd.get("description") ?? ""),
        specs,
        price: Number(fd.get("price") ?? 0),
        salePrice: String(fd.get("salePrice") ?? ""),
        stock: Number(fd.get("stock") ?? 0),
        lowStockThreshold: Number(fd.get("lowStockThreshold") ?? 3),
        categoryId: selectedCategoryId,
        active: fd.get("active") === "on",
        images,
      });

      if (res?.error) {
        setError(res.error);
        toast(res.error, "error");
        return;
      }

      toast(initial ? "محصول با موفقیت ویرایش شد" : "محصول جدید منتشر شد و در سایت اصلی قابل مشاهده است!", "success");
      router.push("/seller/products");
      router.refresh();
    });
  };

  return (
    <form onSubmit={handleSubmit} className="space-y-6 max-w-4xl">
      {error && (
        <div className="bg-rose-50 border border-rose-200 text-rose-800 rounded-2xl p-4 text-xs font-bold">
          {error}
        </div>
      )}

      <div className="bg-white rounded-3xl border border-slate-200 p-6 space-y-4">
        <h2 className="font-black text-slate-900 text-base">اطلاعات اصلی محصول</h2>
        <div className="grid sm:grid-cols-2 gap-4">
          <div className="sm:col-span-2">
            <label className="block text-xs font-bold text-slate-600 mb-1.5">نام محصول *</label>
            <input
              name="name"
              required
              minLength={2}
              defaultValue={initial?.name ?? ""}
              placeholder="مثلاً: کیف دوشی چرم طبیعی دست‌دوز"
              className="w-full h-11 px-3.5 rounded-xl border border-slate-200 text-sm font-bold"
            />
          </div>
          <div>
            <div className="flex items-center justify-between mb-1.5">
              <label className="block text-xs font-bold text-slate-600">دسته‌بندی</label>
              <button
                type="button"
                onClick={() => setShowQuickCat((v) => !v)}
                className="text-[11px] font-bold text-emerald-700 hover:underline"
              >
                {showQuickCat ? "بستن" : "+ ایجاد سریع دسته‌بندی"}
              </button>
            </div>
            <select
              name="categoryId"
              value={selectedCategoryId}
              onChange={(e) => setSelectedCategoryId(e.target.value)}
              className="w-full h-11 px-3 rounded-xl border border-slate-200 text-sm bg-white"
            >
              <option value="">بدون دسته‌بندی</option>
              {ownCats.length > 0 && (
                <optgroup label="دسته‌بندی‌های اختصاصی فروشگاه شما">
                  {ownCats.map((c) => (
                    <option key={c.id} value={c.id}>
                      {c.parentName ? `${c.parentName} ← ${c.name}` : c.name}
                    </option>
                  ))}
                </optgroup>
              )}
              {globalCats.length > 0 && (
                <optgroup label="دسته‌بندی‌های اصلی سایت">
                  {globalCats.map((c) => (
                    <option key={c.id} value={c.id}>
                      {c.parentName ? `${c.parentName} ← ${c.name}` : c.name}
                    </option>
                  ))}
                </optgroup>
              )}
            </select>
            {showQuickCat && (
              <div className="mt-2 p-2.5 rounded-xl bg-emerald-50 border border-emerald-200 flex items-center gap-2">
                <input
                  type="text"
                  value={newCatName}
                  onChange={(e) => setNewCatName(e.target.value)}
                  onKeyDown={(e) => {
                    if (e.key === "Enter") {
                      e.preventDefault();
                      handleQuickCreateCategory();
                    }
                  }}
                  placeholder="نام دسته جدید شما..."
                  className="flex-1 h-9 px-2.5 rounded-lg border border-emerald-200 bg-white text-xs"
                />
                <button
                  type="button"
                  disabled={creatingCat}
                  onClick={handleQuickCreateCategory}
                  className="h-9 px-3 rounded-lg bg-emerald-600 hover:bg-emerald-700 disabled:opacity-50 text-white text-xs font-bold shrink-0"
                >
                  {creatingCat ? "..." : "ایجاد و انتخاب"}
                </button>
              </div>
            )}
          </div>
          <div>
            <label className="block text-xs font-bold text-slate-600 mb-1.5">برند</label>
            <input
              name="brand"
              defaultValue={initial?.brand ?? vendorName}
              className="w-full h-11 px-3.5 rounded-xl border border-slate-200 text-sm"
            />
          </div>
          <div>
            <label className="block text-xs font-bold text-slate-600 mb-1.5">کد کالا / SKU (اختیاری)</label>
            <input
              name="sku"
              dir="ltr"
              defaultValue={initial?.sku ?? ""}
              className="w-full h-11 px-3.5 rounded-xl border border-slate-200 text-sm text-left font-mono"
            />
          </div>
          <div>
            <label className="block text-xs font-bold text-slate-600 mb-1.5">نشانی یکتا / Slug (اختیاری)</label>
            <input
              name="slug"
              dir="ltr"
              defaultValue={initial?.slug ?? ""}
              placeholder="خودکار از نام ساخته می‌شود"
              className="w-full h-11 px-3.5 rounded-xl border border-slate-200 text-sm text-left font-mono"
            />
          </div>
          <div className="sm:col-span-2">
            <label className="block text-xs font-bold text-slate-600 mb-1.5">توضیحات کامل محصول</label>
            <textarea
              name="description"
              rows={4}
              defaultValue={initial?.description ?? ""}
              placeholder="جنس، ابعاد، ویژگی‌های مهم و راهنمای استفاده..."
              className="w-full rounded-xl border border-slate-200 p-3 text-sm"
            />
          </div>
        </div>
      </div>

      {/* قیمت و موجودی */}
      <div className="bg-white rounded-3xl border border-slate-200 p-6 space-y-4">
        <h2 className="font-black text-slate-900 text-base">قیمت‌گذاری و موجودی انبار</h2>
        <div className="grid sm:grid-cols-2 lg:grid-cols-4 gap-4">
          <div>
            <label className="block text-xs font-bold text-slate-600 mb-1.5">قیمت اصلی (تومان) *</label>
            <input
              name="price"
              type="number"
              required
              min={1000}
              dir="ltr"
              defaultValue={initial?.price ?? ""}
              className="w-full h-11 px-3.5 rounded-xl border border-slate-200 text-sm text-left font-bold"
            />
          </div>
          <div>
            <label className="block text-xs font-bold text-slate-600 mb-1.5">قیمت با تخفیف (اختیاری)</label>
            <input
              name="salePrice"
              type="number"
              min={0}
              dir="ltr"
              defaultValue={initial?.salePrice ?? ""}
              className="w-full h-11 px-3.5 rounded-xl border border-slate-200 text-sm text-left"
            />
          </div>
          <div>
            <label className="block text-xs font-bold text-slate-600 mb-1.5">موجودی انبار *</label>
            <input
              name="stock"
              type="number"
              required
              min={0}
              dir="ltr"
              defaultValue={initial?.stock ?? 5}
              className="w-full h-11 px-3.5 rounded-xl border border-slate-200 text-sm text-left"
            />
          </div>
          <div>
            <label className="block text-xs font-bold text-slate-600 mb-1.5">هشدار کمبود موجودی</label>
            <input
              name="lowStockThreshold"
              type="number"
              min={1}
              dir="ltr"
              defaultValue={initial?.lowStockThreshold ?? 3}
              className="w-full h-11 px-3.5 rounded-xl border border-slate-200 text-sm text-left"
            />
          </div>
        </div>
        <label className="inline-flex items-center gap-2 text-xs font-bold text-slate-700 cursor-pointer pt-1">
          <input
            type="checkbox"
            name="active"
            defaultChecked={initial?.active ?? true}
            className="w-4 h-4 rounded accent-emerald-600"
          />
          محصول فعال باشد و در فروشگاه من و سایت اصلی نمایش داده شود
        </label>
      </div>

      {/* گالری تصاویر */}
      <div className="bg-white rounded-3xl border border-slate-200 p-6 space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <h2 className="font-black text-slate-900 text-base">تصاویر محصول *</h2>
            <p className="text-xs text-slate-500 mt-0.5">
              تمام تصاویر به‌صورت خودکار به فرمت کم‌حجم WebP تبدیل می‌شوند. تصویر اول به‌عنوان عکس اصلی نمایش داده می‌شود.
            </p>
          </div>
          <label className="inline-flex items-center gap-1.5 bg-slate-900 hover:bg-slate-800 text-white text-xs font-bold px-4 py-2.5 rounded-xl cursor-pointer transition">
            <UploadIcon className="w-4 h-4" />
            {uploading ? "در حال آپلود..." : "آپلود تصاویر محصول"}
            <input type="file" accept="image/*" multiple onChange={handleUpload} disabled={uploading} className="hidden" />
          </label>
        </div>

        {images.length === 0 ? (
          <div className="border-2 border-dashed border-slate-200 rounded-2xl p-8 text-center text-xs text-slate-400">
            هنوز تصویری آپلود نشده است. حداقل یک عکس واقعی از کالا اضافه کنید.
          </div>
        ) : (
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
            {images.map((img, i) => (
              <div key={`${img.url}-${i}`} className="relative rounded-2xl border border-slate-200 overflow-hidden bg-slate-50">
                <div className="relative aspect-square">
                  <Image src={img.url} alt={img.alt || "تصویر محصول"} fill sizes="200px" className="object-cover" />
                </div>
                <div className="p-2 flex items-center justify-between bg-white border-t border-slate-100">
                  <span className="text-[10px] font-bold text-slate-500">{i === 0 ? "عکس اصلی" : `تصویر ${i + 1}`}</span>
                  <button
                    type="button"
                    onClick={() => setImages((prev) => prev.filter((_, idx) => idx !== i))}
                    className="text-rose-600 hover:text-rose-800 p-1"
                    aria-label="حذف تصویر"
                  >
                    <TrashIcon className="w-3.5 h-3.5" />
                  </button>
                </div>
              </div>
            ))}
          </div>
        )}
      </div>

      {/* مشخصات فنی */}
      <div className="bg-white rounded-3xl border border-slate-200 p-6 space-y-3">
        <div className="flex items-center justify-between">
          <h2 className="font-black text-slate-900 text-base">مشخصات فنی (اختیاری)</h2>
          <button
            type="button"
            onClick={() => setSpecs((prev) => [...prev, { label: "", value: "" }])}
            className="inline-flex items-center gap-1 text-xs font-bold text-emerald-700 hover:underline"
          >
            <PlusIcon className="w-3.5 h-3.5" /> افزودن ردیف
          </button>
        </div>
        <div className="space-y-2">
          {specs.map((sp, idx) => (
            <div key={idx} className="flex gap-2">
              <input
                value={sp.label}
                onChange={(e) =>
                  setSpecs((prev) => prev.map((row, i) => (i === idx ? { ...row, label: e.target.value } : row)))
                }
                placeholder="عنوان (مثلاً: جنس)"
                className="flex-1 h-10 px-3 rounded-xl border border-slate-200 text-xs"
              />
              <input
                value={sp.value}
                onChange={(e) =>
                  setSpecs((prev) => prev.map((row, i) => (i === idx ? { ...row, value: e.target.value } : row)))
                }
                placeholder="مقدار (مثلاً: چرم گاوی طبیعی)"
                className="flex-1 h-10 px-3 rounded-xl border border-slate-200 text-xs"
              />
              <button
                type="button"
                onClick={() => setSpecs((prev) => prev.filter((_, i) => i !== idx))}
                className="p-2 text-slate-400 hover:text-rose-600"
              >
                <TrashIcon className="w-4 h-4" />
              </button>
            </div>
          ))}
        </div>
      </div>

      <div className="flex justify-end gap-3">
        <button
          type="button"
          onClick={() => router.push("/seller/products")}
          className="border border-slate-200 bg-white hover:bg-slate-50 text-slate-700 text-xs font-bold px-5 py-3 rounded-xl"
        >
          انصراف
        </button>
        <button
          type="submit"
          disabled={pending || uploading}
          className="bg-emerald-600 hover:bg-emerald-700 disabled:opacity-50 text-white text-sm font-black px-8 py-3 rounded-xl shadow-sm transition"
        >
          {pending ? "در حال ذخیره..." : initial ? "ذخیره تغییرات محصول" : "انتشار محصول"}
        </button>
      </div>
    </form>
  );
}
