"use client";

import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { adminUpdateVendorPriority } from "@/app/admin/actions";
import { useToast } from "@/components/toast-provider";
import { toFa, toToman, formatDate } from "@/lib/format";
import { StarIcon } from "@/components/icons";

const PRESETS = [
  { id: "bronze", title: "پکیج برنزی (۷ روزه)", rank: 30, days: 7, fee: 200_000, label: "پیشنهاد ویژه" },
  { id: "silver", title: "پکیج نقره‌ای (۱۵ روزه)", rank: 60, days: 15, fee: 450_000, label: "غرفه منتخب" },
  { id: "gold", title: "پکیج طلایی (۳۰ روزه)", rank: 100, days: 30, fee: 900_000, label: "غرفه برگزیده" },
];

export default function AdminVendorPriorityBox({
  vendorId,
  vendorName,
  initialFeatured,
  initialRank,
  initialUntil,
  initialLabel,
  compact = false,
}: {
  vendorId: string;
  vendorName: string;
  initialFeatured: boolean;
  initialRank: number;
  initialUntil: string | null;
  initialLabel: string;
  compact?: boolean;
}) {
  const router = useRouter();
  const { toast } = useToast();
  const [pending, start] = useTransition();

  const [isFeatured, setIsFeatured] = useState(initialFeatured);
  const [priorityRank, setPriorityRank] = useState(String(initialRank));
  const [durationDays, setDurationDays] = useState("30");
  const [label, setLabel] = useState(initialLabel || "پیشنهاد ویژه");
  const [planTitle, setPlanTitle] = useState("پلن غرفه برگزیده و اولویت نمایش");
  const [fee, setFee] = useState("0");
  const [note, setNote] = useState("");

  const applyPreset = (p: (typeof PRESETS)[number]) => {
    setIsFeatured(true);
    setPriorityRank(String(p.rank));
    setDurationDays(String(p.days));
    setLabel(p.label);
    setPlanTitle(p.title);
    setFee(String(p.fee));
  };

  const handleSave = (e: React.FormEvent) => {
    e.preventDefault();
    start(async () => {
      const daysNum = Number(durationDays);
      const res = await adminUpdateVendorPriority(vendorId, {
        isFeatured,
        priorityRank: Number(priorityRank) || 0,
        durationDays: daysNum > 0 ? daysNum : null,
        clearExpiry: durationDays.trim() === "" || daysNum === 0,
        promotionLabel: label,
        planTitle,
        fee: Number(fee) || 0,
        note,
      });
      if (res?.error) toast(res.error, "error");
      else {
        toast(`اولویت نمایش فروشگاه «${vendorName}» ذخیره و در سایت اعمال شد`, "success");
        setFee("0");
        setNote("");
        router.refresh();
      }
    });
  };

  const handleReset = () => {
    start(async () => {
      const res = await adminUpdateVendorPriority(vendorId, {
        isFeatured: false,
        priorityRank: 0,
        clearExpiry: true,
        promotionLabel: "",
        fee: 0,
      });
      if (res?.error) toast(res.error, "error");
      else {
        setIsFeatured(false);
        setPriorityRank("0");
        toast(`فروشگاه «${vendorName}» به حالت نمایش عادی بازگشت`, "info");
        router.refresh();
      }
    });
  };

  const isExpired = initialUntil ? new Date(initialUntil).getTime() < Date.now() : false;
  const activeNow = (initialFeatured || initialRank > 0) && !isExpired;

  return (
    <form
      onSubmit={handleSave}
      className={`rounded-3xl border p-5 space-y-4 ${
        activeNow ? "bg-amber-50/60 border-amber-300" : "bg-white border-slate-200"
      }`}
    >
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div>
          <h3 className="font-black text-slate-900 text-sm flex items-center gap-1.5">
            <StarIcon className="w-4 h-4 text-amber-500 fill-amber-400" />
            مدیریت اولویت نمایش و کسب درآمد تبلیغاتی (غرفه ویژه)
          </h3>
          <p className="text-[11px] text-slate-600 mt-0.5">
            غرفه‌های دارای اولویت بالاتر، در صدر صفحه اصلی، بالای لیست فروشگاه‌ها و اولویت پیشنهاد محصولات دیده می‌شوند.
          </p>
        </div>
        <div className="flex items-center gap-2">
          {activeNow ? (
            <span className="px-2.5 py-1 rounded-full bg-amber-500 text-white text-[11px] font-black">
              فعال • رتبه {toFa(initialRank)}
              {initialUntil ? ` (تا ${formatDate(initialUntil)})` : " (دائمی)"}
            </span>
          ) : (
            <span className="px-2.5 py-1 rounded-full bg-slate-100 text-slate-600 text-[11px] font-bold">
              نمایش عادی
            </span>
          )}
        </div>
      </div>

      {/* پکیج‌های آماده فروش اولویت نمایش */}
      <div className="flex flex-wrap items-center gap-2">
        <span className="text-[11px] font-bold text-slate-500">پکیج آماده:</span>
        {PRESETS.map((p) => (
          <button
            key={p.id}
            type="button"
            onClick={() => applyPreset(p)}
            className="px-3 py-1.5 rounded-xl bg-white border border-amber-200 hover:bg-amber-100 text-amber-900 text-[11px] font-bold transition"
          >
            {p.title} — {toToman(p.fee)}
          </button>
        ))}
      </div>

      <div className={`grid ${compact ? "sm:grid-cols-2 lg:grid-cols-4" : "sm:grid-cols-2 lg:grid-cols-4"} gap-3 text-xs`}>
        <div>
          <label className="block text-[11px] font-bold text-slate-600 mb-1">امتیاز اولویت (۰ تا ۱۰۰)</label>
          <input
            type="number"
            min={0}
            max={100}
            dir="ltr"
            value={priorityRank}
            onChange={(e) => setPriorityRank(e.target.value)}
            className="w-full h-10 px-3 rounded-xl border border-slate-200 bg-white font-black text-left"
          />
        </div>
        <div>
          <label className="block text-[11px] font-bold text-slate-600 mb-1">مدت اعتبار (روز — ۰ = دائمی)</label>
          <input
            type="number"
            min={0}
            max={365}
            dir="ltr"
            value={durationDays}
            onChange={(e) => setDurationDays(e.target.value)}
            className="w-full h-10 px-3 rounded-xl border border-slate-200 bg-white text-left"
          />
        </div>
        <div>
          <label className="block text-[11px] font-bold text-slate-600 mb-1">مبلغ دریافتی پلن (تومان — درآمد شما)</label>
          <input
            type="number"
            min={0}
            dir="ltr"
            value={fee}
            onChange={(e) => setFee(e.target.value)}
            placeholder="0"
            className="w-full h-10 px-3 rounded-xl border border-emerald-300 bg-white font-black text-emerald-700 text-left"
          />
        </div>
        <div>
          <label className="block text-[11px] font-bold text-slate-600 mb-1">برچسب نمایشی روی کارت غرفه</label>
          <input
            value={label}
            onChange={(e) => setLabel(e.target.value)}
            placeholder="پیشنهاد ویژه، غرفه برگزیده..."
            className="w-full h-10 px-3 rounded-xl border border-slate-200 bg-white"
          />
        </div>
      </div>

      {!compact && (
        <div className="grid sm:grid-cols-2 gap-3 text-xs">
          <div>
            <label className="block text-[11px] font-bold text-slate-600 mb-1">عنوان پلن (جهت ثبت در گزارش مالی)</label>
            <input
              value={planTitle}
              onChange={(e) => setPlanTitle(e.target.value)}
              className="w-full h-10 px-3 rounded-xl border border-slate-200 bg-white"
            />
          </div>
          <div>
            <label className="block text-[11px] font-bold text-slate-600 mb-1">یادداشت / کد پیگیری واریز (اختیاری)</label>
            <input
              value={note}
              onChange={(e) => setNote(e.target.value)}
              placeholder="مثلاً: واریز کارت به کارت شماره..."
              className="w-full h-10 px-3 rounded-xl border border-slate-200 bg-white"
            />
          </div>
        </div>
      )}

      <div className="flex flex-wrap items-center justify-between gap-3 pt-1">
        <label className="inline-flex items-center gap-2 text-xs font-bold text-slate-800 cursor-pointer">
          <input
            type="checkbox"
            checked={isFeatured}
            onChange={(e) => setIsFeatured(e.target.checked)}
            className="w-4 h-4 rounded accent-amber-600"
          />
          نمایش به‌عنوان «غرفه برگزیده» با نشان ستاره در صفحه اصلی و بالای لیست فروشگاه‌ها
        </label>

        <div className="flex items-center gap-2">
          {activeNow && (
            <button
              type="button"
              disabled={pending}
              onClick={handleReset}
              className="px-3.5 py-2 rounded-xl border border-rose-200 bg-white hover:bg-rose-50 text-rose-600 text-xs font-bold"
            >
              لغو اولویت
            </button>
          )}
          <button
            type="submit"
            disabled={pending}
            className="px-5 py-2 rounded-xl bg-amber-600 hover:bg-amber-700 disabled:opacity-50 text-white text-xs font-black shadow-xs transition"
          >
            {pending ? "در حال ثبت..." : Number(fee) > 0 ? "ثبت اولویت و درآمد تبلیغاتی" : "ذخیره اولویت نمایش"}
          </button>
        </div>
      </div>
    </form>
  );
}
