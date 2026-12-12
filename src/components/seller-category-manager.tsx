"use client";

import { useState, useTransition } from "react";
import Image from "next/image";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { deleteSellerCategory, saveSellerCategory } from "@/app/seller/actions";
import { useToast } from "@/components/toast-provider";
import { toFa } from "@/lib/format";
import { EditIcon, ExternalLinkIcon, FolderIcon, PlusIcon, TrashIcon, UploadIcon } from "@/components/icons";

export type SellerCategoryNode = {
  id: string;
  name: string;
  slug: string;
  image: string | null;
  parentId: string | null;
  sortOrder: number;
  productsCount: number;
  childrenCount: number;
};

export default function SellerCategoryManager({
  vendorSlug,
  categories,
  globalCategories,
}: {
  vendorSlug: string;
  categories: SellerCategoryNode[];
  globalCategories: { id: string; name: string; parentName: string | null }[];
}) {
  const router = useRouter();
  const { toast } = useToast();
  const [pending, start] = useTransition();
  const [editing, setEditing] = useState<SellerCategoryNode | null>(null);
  const [name, setName] = useState("");
  const [slug, setSlug] = useState("");
  const [parentId, setParentId] = useState("");
  const [sortOrder, setSortOrder] = useState("0");
  const [imageUrl, setImageUrl] = useState("");
  const [uploading, setUploading] = useState(false);
  const [confirmDeleteId, setConfirmDeleteId] = useState<string | null>(null);

  const startEdit = (cat: SellerCategoryNode) => {
    setEditing(cat);
    setName(cat.name);
    setSlug(cat.slug);
    setParentId(cat.parentId ?? "");
    setSortOrder(String(cat.sortOrder));
    setImageUrl(cat.image ?? "");
  };

  const resetForm = () => {
    setEditing(null);
    setName("");
    setSlug("");
    setParentId("");
    setSortOrder("0");
    setImageUrl("");
  };

  const handleUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setUploading(true);
    try {
      const fd = new FormData();
      fd.append("file", file);
      fd.append("slot", "category");
      const res = await fetch("/api/seller/upload", { method: "POST", body: fd });
      const data = await res.json();
      if (!res.ok) toast(data.error ?? "خطا در آپلود تصویر", "error");
      else if (data.url) {
        setImageUrl(data.url);
        toast("تصویر دسته‌بندی با فرمت WebP آپلود شد", "success");
      }
    } finally {
      setUploading(false);
      e.target.value = "";
    }
  };

  const handleSubmit = (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    const fd = new FormData();
    if (editing) fd.set("id", editing.id);
    fd.set("name", name);
    fd.set("slug", slug);
    fd.set("parentId", parentId);
    fd.set("sortOrder", sortOrder);
    fd.set("image", imageUrl);

    start(async () => {
      const res = await saveSellerCategory(fd);
      if (res?.error) {
        toast(res.error, "error");
        return;
      }
      toast(editing ? "دسته‌بندی ویرایش شد" : "دسته‌بندی اختصاصی جدید ساخته شد!", "success");
      resetForm();
      router.refresh();
    });
  };

  const handleDelete = (id: string) => {
    start(async () => {
      const res = await deleteSellerCategory(id);
      if (res?.error) toast(res.error, "error");
      else {
        toast("دسته‌بندی حذف شد (محصولات آن حفظ شدند)", "info");
        if (editing?.id === id) resetForm();
        router.refresh();
      }
      setConfirmDeleteId(null);
    });
  };

  const byParent = new Map<string | null, SellerCategoryNode[]>();
  for (const c of categories) {
    const key = c.parentId ?? null;
    const list = byParent.get(key) ?? [];
    list.push(c);
    byParent.set(key, list);
  }

  const renderTree = (pid: string | null, depth = 0): React.ReactNode[] => {
    const list = byParent.get(pid) ?? [];
    const nodes: React.ReactNode[] = [];
    for (const c of list) {
      nodes.push(
        <div
          key={c.id}
          style={{ paddingRight: `${16 + depth * 22}px` }}
          className="py-3 pl-4 border-b border-slate-100 last:border-0 flex flex-wrap items-center justify-between gap-2 hover:bg-slate-50/70 transition"
        >
          <div className="flex items-center gap-3 min-w-0">
            <div className="relative w-10 h-10 rounded-xl bg-emerald-50 border border-emerald-100 overflow-hidden flex items-center justify-center shrink-0">
              {c.image ? (
                <Image src={c.image} alt={c.name} fill sizes="40px" className="object-cover" />
              ) : (
                <FolderIcon className="w-4 h-4 text-emerald-600" />
              )}
            </div>
            <div className="min-w-0">
              <div className="flex items-center gap-2 flex-wrap">
                <span className="font-bold text-xs text-slate-900">{c.name}</span>
                <span className="px-2 py-0.5 rounded-full bg-slate-100 text-slate-600 text-[10px] font-bold">
                  {toFa(c.productsCount)} کالا
                </span>
              </div>
              <div className="text-[10px] text-slate-400 font-mono mt-0.5" dir="ltr">
                /{c.slug}
              </div>
            </div>
          </div>

          <div className="flex items-center gap-1">
            <Link
              href={`/stores/${vendorSlug}?category=${encodeURIComponent(c.slug)}`}
              target="_blank"
              title="مشاهده در ویترین فروشگاه"
              className="p-1.5 rounded-lg text-slate-400 hover:text-emerald-600 hover:bg-emerald-50"
            >
              <ExternalLinkIcon className="w-4 h-4" />
            </Link>
            <button
              type="button"
              onClick={() => startEdit(c)}
              title="ویرایش"
              className="p-1.5 rounded-lg text-indigo-600 hover:bg-indigo-50"
            >
              <EditIcon className="w-4 h-4" />
            </button>
            {confirmDeleteId === c.id ? (
              <button
                type="button"
                disabled={pending}
                onClick={() => handleDelete(c.id)}
                className="px-2 py-1 rounded-lg bg-rose-600 text-white text-[11px] font-bold"
              >
                حذف؟
              </button>
            ) : (
              <button
                type="button"
                onClick={() => setConfirmDeleteId(c.id)}
                title="حذف دسته‌بندی"
                className="p-1.5 rounded-lg text-rose-500 hover:bg-rose-50"
              >
                <TrashIcon className="w-4 h-4" />
              </button>
            )}
          </div>
        </div>
      );
      nodes.push(...renderTree(c.id, depth + 1));
    }
    return nodes;
  };

  return (
    <div className="space-y-6">
      <div className="grid lg:grid-cols-12 gap-5 items-start">
        {/* فرم ایجاد / ویرایش دسته‌بندی اختصاصی */}
        <form
          onSubmit={handleSubmit}
          className="lg:col-span-5 bg-white rounded-3xl border border-slate-200 p-5 space-y-4"
        >
          <div className="flex items-center justify-between">
            <h2 className="font-black text-slate-900 text-sm flex items-center gap-1.5">
              <PlusIcon className="w-4 h-4 text-emerald-600" />
              {editing ? `ویرایش دسته‌بندی «${editing.name}»` : "ایجاد دسته‌بندی جدید برای فروشگاه شما"}
            </h2>
            {editing && (
              <button
                type="button"
                onClick={resetForm}
                className="text-xs font-bold text-slate-500 hover:text-slate-900"
              >
                انصراف
              </button>
            )}
          </div>

          <div>
            <label className="block text-xs font-bold text-slate-600 mb-1.5">نام دسته‌بندی *</label>
            <input
              required
              minLength={2}
              maxLength={60}
              value={name}
              onChange={(e) => setName(e.target.value)}
              placeholder="مثلاً: کیف دوشی زنانه، گارد آیفون، اکسسوری نقره..."
              className="w-full h-10 px-3 rounded-xl border border-slate-200 text-xs font-bold"
            />
          </div>

          <div>
            <label className="block text-xs font-bold text-slate-600 mb-1.5">دسته والد (اختیاری — برای زیرشاخه)</label>
            <select
              value={parentId}
              onChange={(e) => setParentId(e.target.value)}
              className="w-full h-10 px-3 rounded-xl border border-slate-200 text-xs bg-white"
            >
              <option value="">دسته اصلی فروشگاه من (بدون والد)</option>
              {categories
                .filter((c) => c.id !== editing?.id)
                .map((c) => (
                  <option key={c.id} value={c.id}>
                    {c.name}
                  </option>
                ))}
            </select>
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="block text-xs font-bold text-slate-600 mb-1.5">نامک / Slug (اختیاری)</label>
              <input
                dir="ltr"
                value={slug}
                onChange={(e) => setSlug(e.target.value)}
                placeholder="خودکار"
                className="w-full h-10 px-3 rounded-xl border border-slate-200 text-xs text-left font-mono"
              />
            </div>
            <div>
              <label className="block text-xs font-bold text-slate-600 mb-1.5">ترتیب نمایش</label>
              <input
                type="number"
                min={0}
                dir="ltr"
                value={sortOrder}
                onChange={(e) => setSortOrder(e.target.value)}
                className="w-full h-10 px-3 rounded-xl border border-slate-200 text-xs text-left"
              />
            </div>
          </div>

          <div className="space-y-2">
            <label className="block text-xs font-bold text-slate-600">تصویر دسته‌بندی (اختیاری)</label>
            <div className="flex items-center gap-3">
              {imageUrl && (
                <div className="relative w-12 h-12 rounded-xl overflow-hidden border border-slate-200 shrink-0">
                  <Image src={imageUrl} alt="تصویر دسته" fill sizes="48px" className="object-cover" />
                </div>
              )}
              <label className="inline-flex items-center gap-1.5 bg-slate-100 hover:bg-slate-200 text-slate-800 text-xs font-bold px-3.5 py-2 rounded-xl cursor-pointer transition">
                <UploadIcon className="w-4 h-4" />
                {uploading ? "در حال آپلود..." : imageUrl ? "تغییر تصویر" : "آپلود تصویر (WebP)"}
                <input
                  type="file"
                  accept="image/*"
                  disabled={uploading}
                  onChange={handleUpload}
                  className="hidden"
                />
              </label>
              {imageUrl && (
                <button
                  type="button"
                  onClick={() => setImageUrl("")}
                  className="text-xs font-bold text-rose-600 hover:underline"
                >
                  حذف عکس
                </button>
              )}
            </div>
          </div>

          <button
            type="submit"
            disabled={pending || uploading}
            className="w-full h-10 rounded-xl bg-emerald-600 hover:bg-emerald-700 disabled:opacity-50 text-white text-xs font-black transition"
          >
            {pending ? "در حال ذخیره..." : editing ? "ذخیره تغییرات دسته‌بندی" : "ایجاد دسته‌بندی"}
          </button>
        </form>

        {/* لیست درختی دسته‌بندی‌های فروشنده */}
        <div className="lg:col-span-7 bg-white rounded-3xl border border-slate-200 overflow-hidden">
          <div className="p-4 border-b border-slate-100 flex items-center justify-between">
            <h2 className="font-black text-slate-900 text-sm">
              دسته‌بندی‌های اختصاصی شما ({toFa(categories.length)})
            </h2>
            <Link
              href="/seller/products/new"
              className="text-xs font-bold text-emerald-700 hover:underline"
            >
              + افزودن محصول در این دسته‌ها
            </Link>
          </div>

          {categories.length === 0 ? (
            <div className="p-10 text-center space-y-2">
              <FolderIcon className="w-10 h-10 text-slate-300 mx-auto" />
              <div className="text-sm font-black text-slate-700">هنوز دسته‌بندی اختصاصی نساخته‌اید</div>
              <p className="text-xs text-slate-500 max-w-sm mx-auto leading-6">
                از فرم سمت راست دسته‌بندی‌های اختصاصی فروشگاه خود را بسازید تا مشتریان در صفحه فروشگاه شما راحت‌تر کالاها را فیلتر و پیدا کنند.
              </p>
            </div>
          ) : (
            <div>{renderTree(null, 0)}</div>
          )}
        </div>
      </div>

      {/* راهنمای دسته‌بندی‌های عمومی سایت */}
      {globalCategories.length > 0 && (
        <div className="bg-white rounded-3xl border border-slate-200 p-5 space-y-3">
          <div>
            <h3 className="font-black text-slate-900 text-sm">
              دسته‌بندی‌های عمومی سایت ({toFa(globalCategories.length)})
            </h3>
            <p className="text-xs text-slate-500 mt-0.5">
              علاوه بر دسته‌بندی‌های اختصاصی خودتان، هنگام ثبت محصول می‌توانید از دسته‌بندی‌های اصلی سایت نیز استفاده کنید.
            </p>
          </div>
          <div className="flex flex-wrap gap-2">
            {globalCategories.map((c) => (
              <span
                key={c.id}
                className="px-3 py-1 rounded-full bg-slate-100 text-slate-700 text-[11px] font-bold"
              >
                {c.parentName ? `${c.parentName} ← ${c.name}` : c.name}
              </span>
            ))}
          </div>
        </div>
      )}
    </div>
  );
}
