"use client";

import { useState, useTransition } from "react";
import Image from "next/image";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { saveCategory, deleteCategory } from "@/app/admin/actions";
import { useToast } from "@/components/toast-provider";
import { toFa } from "@/lib/format";
import { FolderIcon, EditIcon, TrashIcon, UploadIcon, PlusIcon } from "@/components/icons";

export type CategoryNode = {
  id: string;
  name: string;
  slug: string;
  image: string | null;
  parentId: string | null;
  sortOrder: number;
  productsCount: number;
  childrenCount: number;
  vendorId?: string | null;
  vendorName?: string | null;
};

export default function CategoryManager({ categories }: { categories: CategoryNode[] }) {
  const router = useRouter();
  const { toast } = useToast();
  const [editing, setEditing] = useState<CategoryNode | null>(null);
  const [imageUrl, setImageUrl] = useState("");
  const [uploading, setUploading] = useState(false);
  const [confirmDeleteId, setConfirmDeleteId] = useState<string | null>(null);
  const [search, setSearch] = useState("");
  const [pending, start] = useTransition();

  const startEdit = (cat: CategoryNode) => {
    setEditing(cat);
    setImageUrl(cat.image ?? "");
  };

  const resetForm = () => {
    setEditing(null);
    setImageUrl("");
  };

  const handleUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setUploading(true);
    try {
      const fd = new FormData();
      fd.append("file", file);
      fd.append("folder", "categories");
      const res = await fetch("/api/admin/upload", { method: "POST", body: fd });
      const data = await res.json();
      if (!res.ok) toast(data.error ?? "خطا در آپلود تصویر", "error");
      else {
        setImageUrl(data.url);
        toast("تصویر دسته‌بندی آپلود شد", "success");
      }
    } finally {
      setUploading(false);
      e.target.value = "";
    }
  };

  const handleSubmit = (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    const formEl = e.currentTarget;
    const fd = new FormData(formEl);
    fd.set("image", imageUrl);
    start(async () => {
      const res = await saveCategory(fd);
      if (res?.error) {
        toast(res.error, "error");
        return;
      }
      toast(editing ? "دسته‌بندی ویرایش شد" : "دسته‌بندی جدید ایجاد شد", "success");
      formEl.reset();
      resetForm();
      router.refresh();
    });
  };

  const handleDelete = (id: string) => {
    start(async () => {
      const res = await deleteCategory(id);
      if (res?.error) toast(res.error, "error");
      else toast("دسته‌بندی حذف شد", "info");
      setConfirmDeleteId(null);
      router.refresh();
    });
  };

  const byParent = new Map<string | null, CategoryNode[]>();
  for (const c of categories) {
    const key = c.parentId ?? null;
    const list = byParent.get(key) ?? [];
    list.push(c);
    byParent.set(key, list);
  }

  const filteredFlat = search.trim()
    ? categories.filter((c) => c.name.toLowerCase().includes(search.trim().toLowerCase()))
    : null;

  const renderTree = (parentId: string | null, depth = 0): React.ReactNode[] => {
    const list = byParent.get(parentId) ?? [];
    const nodes: React.ReactNode[] = [];
    for (const c of list) {
      nodes.push(renderRow(c, depth));
      nodes.push(...renderTree(c.id, depth + 1));
    }
    return nodes;
  };

  const renderRow = (c: CategoryNode, depth: number) => (
    <div
      key={c.id}
      style={{ paddingRight: `${16 + depth * 24}px` }}
      className="py-3 pl-4 border-b border-slate-100 last:border-0 flex flex-wrap items-center justify-between gap-2 hover:bg-slate-50/70 transition"
    >
      <div className="flex items-center gap-3 min-w-0">
        {c.image ? (
          <div className="relative w-10 h-10 rounded-xl overflow-hidden bg-slate-100 shrink-0">
            <Image src={c.image} alt={c.name} fill className="object-cover" sizes="40px" />
          </div>
        ) : (
          <div className="w-10 h-10 rounded-xl bg-indigo-50 text-indigo-600 flex items-center justify-center shrink-0">
            <FolderIcon className="w-5 h-5" />
          </div>
        )}
        <div className="min-w-0">
          <div className="font-bold text-sm text-slate-900 flex items-center gap-2 flex-wrap">
            {depth > 0 && <span className="text-slate-300">↳</span>}
            <span className="truncate">{c.name}</span>
            {c.vendorId && c.vendorName && (
              <Link
                href={`/admin/vendors/${c.vendorId}`}
                className="px-2 py-0.5 rounded-full bg-emerald-50 border border-emerald-200 text-emerald-700 text-[10px] font-bold hover:bg-emerald-100"
              >
                غرفه: {c.vendorName}
              </Link>
            )}
          </div>
          <div className="text-[11px] text-slate-400 flex items-center gap-2 mt-0.5">
            <span dir="ltr">{c.slug}</span>
            <span>•</span>
            <Link href={`/admin/products?category=${c.id}`} className="text-indigo-600 hover:underline">
              {toFa(c.productsCount)} محصول
            </Link>
            {c.childrenCount > 0 && <span>• {toFa(c.childrenCount)} زیردسته</span>}
          </div>
        </div>
      </div>

      <div className="flex items-center gap-1.5">
        <button
          type="button"
          onClick={() => startEdit(c)}
          className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg border border-slate-200 text-xs font-bold text-slate-600 hover:bg-slate-100"
        >
          <EditIcon className="w-3.5 h-3.5" />
          ویرایش
        </button>
        {confirmDeleteId === c.id ? (
          <div className="flex items-center gap-1 bg-red-50 border border-red-200 rounded-xl px-2 py-1">
            <span className="text-[11px] text-red-700 font-bold">
              {c.childrenCount > 0 ? `حذف با ${toFa(c.childrenCount)} زیردسته؟` : "حذف؟"}
            </span>
            <button
              type="button"
              disabled={pending}
              onClick={() => handleDelete(c.id)}
              className="px-2 py-1 rounded-lg bg-red-600 text-white text-[11px] font-bold"
            >
              بله
            </button>
            <button
              type="button"
              onClick={() => setConfirmDeleteId(null)}
              className="px-2 py-1 rounded-lg bg-white text-[11px]"
            >
              خیر
            </button>
          </div>
        ) : (
          <button
            type="button"
            onClick={() => setConfirmDeleteId(c.id)}
            className="p-1.5 rounded-lg text-red-500 hover:bg-red-50"
            title="حذف"
          >
            <TrashIcon className="w-4 h-4" />
          </button>
        )}
      </div>
    </div>
  );

  return (
    <div className="grid lg:grid-cols-12 gap-5 items-start">
      {/* فرم ایجاد / ویرایش کامل */}
      <form
        key={editing?.id ?? "new-cat"}
        onSubmit={handleSubmit}
        className="lg:col-span-4 bg-white rounded-3xl border border-slate-200 p-5 space-y-4 sticky top-20"
      >
        <div className="flex items-center justify-between">
          <h2 className="font-black text-slate-900 text-sm flex items-center gap-1.5">
            <PlusIcon className="w-4 h-4 text-indigo-600" />
            {editing ? `ویرایش «${editing.name}»` : "افزودن دسته‌بندی جدید"}
          </h2>
          {editing && (
            <button type="button" onClick={resetForm} className="text-xs text-slate-500 hover:text-slate-800">
              لغو ویرایش
            </button>
          )}
        </div>

        {editing && <input type="hidden" name="id" value={editing.id} />}

        <div>
          <label className="block text-xs font-bold text-slate-600 mb-1.5">نام دسته‌بندی *</label>
          <input
            name="name"
            required
            defaultValue={editing?.name ?? ""}
            className="w-full h-10 px-3 rounded-xl border border-slate-200 text-sm"
          />
        </div>

        <div>
          <label className="block text-xs font-bold text-slate-600 mb-1.5">نامک (Slug - اختیاری)</label>
          <input
            name="slug"
            dir="ltr"
            defaultValue={editing?.slug ?? ""}
            placeholder="خودکار از نام ساخته می‌شود"
            className="w-full h-10 px-3 rounded-xl border border-slate-200 text-sm text-left"
          />
        </div>

        <div>
          <label className="block text-xs font-bold text-slate-600 mb-1.5">دسته‌بندی والد</label>
          <select
            name="parentId"
            defaultValue={editing?.parentId ?? ""}
            className="w-full h-10 px-3 rounded-xl border border-slate-200 text-sm bg-white"
          >
            <option value="">— دسته‌بندی اصلی (بدون والد) —</option>
            {categories
              .filter((c) => c.id !== editing?.id)
              .map((c) => (
                <option key={c.id} value={c.id}>
                  {c.name}
                </option>
              ))}
          </select>
        </div>

        <div>
          <label className="block text-xs font-bold text-slate-600 mb-1.5">ترتیب نمایش</label>
          <input
            name="sortOrder"
            type="number"
            dir="ltr"
            defaultValue={editing?.sortOrder ?? 0}
            className="w-full h-10 px-3 rounded-xl border border-slate-200 text-sm text-left"
          />
        </div>

        <div>
          <label className="block text-xs font-bold text-slate-600 mb-1.5">تصویر دسته‌بندی (اختیاری)</label>
          <div className="flex items-center gap-2">
            <label className="inline-flex items-center gap-1.5 bg-indigo-50 hover:bg-indigo-100 text-indigo-700 text-xs font-bold px-3 py-2 rounded-xl cursor-pointer">
              <UploadIcon className="w-4 h-4" />
              {uploading ? "آپلود..." : "آپلود تصویر"}
              <input type="file" accept="image/*" onChange={handleUpload} disabled={uploading} className="hidden" />
            </label>
            {imageUrl && (
              <button type="button" onClick={() => setImageUrl("")} className="text-xs text-red-600 font-bold">
                حذف تصویر
              </button>
            )}
          </div>
          {imageUrl && (
            <div className="relative w-20 h-20 rounded-xl overflow-hidden border border-slate-200 mt-2">
              <Image src={imageUrl} alt="پیش‌نمایش" fill className="object-cover" sizes="80px" />
            </div>
          )}
        </div>

        <button
          type="submit"
          disabled={pending || uploading}
          className="w-full bg-indigo-600 hover:bg-indigo-700 disabled:opacity-50 text-white text-sm font-bold py-2.5 rounded-xl transition"
        >
          {pending ? "در حال ذخیره..." : editing ? "ذخیره تغییرات" : "ایجاد دسته‌بندی"}
        </button>
      </form>

      {/* درخت دسته‌بندی‌ها */}
      <div className="lg:col-span-8 bg-white rounded-3xl border border-slate-200 overflow-hidden">
        <div className="p-4 border-b border-slate-100 flex flex-wrap items-center justify-between gap-2">
          <span className="font-black text-sm text-slate-900">ساختار دسته‌بندی‌ها ({toFa(categories.length)})</span>
          <input
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="فیلتر دسته‌بندی..."
            className="h-9 px-3 rounded-xl border border-slate-200 text-xs w-48"
          />
        </div>
        <div>
          {filteredFlat ? (
            filteredFlat.length === 0 ? (
              <p className="p-8 text-center text-xs text-slate-400">دسته‌ای یافت نشد.</p>
            ) : (
              filteredFlat.map((c) => renderRow(c, 0))
            )
          ) : (
            renderTree(null, 0)
          )}
        </div>
      </div>
    </div>
  );
}
