"use client";

import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { updateUserRole, deleteUser, toggleUserBan } from "@/app/admin/actions";
import { useToast } from "@/components/toast-provider";
import { BanIcon, TrashIcon, ShieldIcon } from "@/components/icons";

export default function UserActions({
  userId,
  role,
  isBanned,
  isSelf,
}: {
  userId: string;
  role: string;
  isBanned: boolean;
  isSelf: boolean;
}) {
  const router = useRouter();
  const { toast } = useToast();
  const [confirmDelete, setConfirmDelete] = useState(false);
  const [pending, start] = useTransition();

  if (isSelf) {
    return <span className="text-[11px] text-slate-400 font-bold">حساب فعلی شما</span>;
  }

  const handleRoleChange = (nextRole: string) => {
    if (nextRole === role) return;
    start(async () => {
      const res = await updateUserRole(userId, nextRole);
      if (res?.error) toast(res.error, "error");
      else {
        const label = nextRole === "ADMIN" ? "ادمین" : nextRole === "SELLER" ? "فروشنده" : "کاربر عادی";
        toast(`نقش کاربر به «${label}» تغییر کرد`, "success");
        router.refresh();
      }
    });
  };

  const handleBan = () => {
    start(async () => {
      const res = await toggleUserBan(userId, !isBanned);
      if (res?.error) toast(res.error, "error");
      else {
        toast(!isBanned ? "کاربر مسدود شد" : "مسدودیت کاربر برداشته شد", "info");
        router.refresh();
      }
    });
  };

  const handleDelete = () => {
    start(async () => {
      const res = await deleteUser(userId);
      if (res?.error) toast(res.error, "error");
      else {
        toast("حساب کاربری حذف شد (سوابق سفارش‌ها حفظ می‌شوند)", "info");
        router.refresh();
      }
      setConfirmDelete(false);
    });
  };

  return (
    <div className="inline-flex flex-wrap items-center gap-1.5">
      <div className="inline-flex items-center gap-1 rounded-lg border border-slate-200 bg-white px-2 h-7">
        <ShieldIcon className="w-3.5 h-3.5 text-slate-400 shrink-0" />
        <select
          value={role}
          disabled={pending}
          onChange={(e) => handleRoleChange(e.target.value)}
          className="text-[11px] font-bold text-slate-700 bg-transparent focus:outline-none cursor-pointer"
          aria-label="تغییر نقش کاربر"
        >
          <option value="USER">مشتری</option>
          <option value="SELLER">فروشنده</option>
          <option value="ADMIN">ادمین</option>
        </select>
      </div>

      {role !== "ADMIN" && (
        <button
          type="button"
          disabled={pending}
          onClick={handleBan}
          className={`inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg text-[11px] font-bold disabled:opacity-50 ${
            isBanned
              ? "bg-emerald-50 text-emerald-700 border border-emerald-200 hover:bg-emerald-100"
              : "bg-amber-50 text-amber-800 border border-amber-200 hover:bg-amber-100"
          }`}
        >
          <BanIcon className="w-3.5 h-3.5" />
          {isBanned ? "رفع مسدودیت" : "مسدودسازی"}
        </button>
      )}

      {role !== "ADMIN" &&
        (confirmDelete ? (
          <div className="inline-flex items-center gap-1">
            <button
              type="button"
              disabled={pending}
              onClick={handleDelete}
              className="px-2.5 py-1.5 rounded-lg bg-red-600 text-white text-[11px] font-bold"
            >
              تأیید حذف
            </button>
            <button
              type="button"
              onClick={() => setConfirmDelete(false)}
              className="px-2 py-1.5 rounded-lg border border-slate-200 text-[11px]"
            >
              انصراف
            </button>
          </div>
        ) : (
          <button
            type="button"
            onClick={() => setConfirmDelete(true)}
            title="حذف حساب (سفارش‌ها حفظ می‌شوند)"
            className="p-1.5 rounded-lg text-red-500 hover:bg-red-50"
          >
            <TrashIcon className="w-4 h-4" />
          </button>
        ))}
    </div>
  );
}
