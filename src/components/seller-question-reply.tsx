"use client";

import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { replyToSellerQuestion } from "@/app/seller/actions";
import { useToast } from "@/components/toast-provider";

export default function SellerQuestionReply({
  questionId,
  initialAnswer,
}: {
  questionId: string;
  initialAnswer: string;
}) {
  const router = useRouter();
  const { toast } = useToast();
  const [pending, start] = useTransition();
  const [answer, setAnswer] = useState(initialAnswer);

  const submit = (e: React.FormEvent) => {
    e.preventDefault();
    start(async () => {
      const res = await replyToSellerQuestion(questionId, answer);
      if (res?.error) toast(res.error, "error");
      else {
        toast("پاسخ شما ثبت و در صفحه محصول منتشر شد", "success");
        router.refresh();
      }
    });
  };

  return (
    <form onSubmit={submit} className="flex flex-wrap gap-2 pt-2">
      <input
        value={answer}
        onChange={(e) => setAnswer(e.target.value)}
        placeholder="پاسخ خود به پرسش خریدار را بنویسید..."
        className="flex-1 min-w-[220px] h-9 px-3 rounded-xl border border-slate-200 text-xs"
      />
      <button
        type="submit"
        disabled={pending}
        className="h-9 px-4 rounded-xl bg-emerald-600 hover:bg-emerald-700 disabled:opacity-50 text-white text-xs font-bold"
      >
        {pending ? "..." : initialAnswer ? "ویرایش پاسخ" : "ثبت و انتشار پاسخ"}
      </button>
    </form>
  );
}
