"use client";

import { useEffect } from "react";
import Link from "next/link";

export default function RouteError({
  error,
  reset,
}: {
  error: Error & { digest?: string };
  reset: () => void;
}) {
  useEffect(() => {
    console.error("[RouteError]", error);
  }, [error]);

  return (
    <div className="max-w-xl mx-auto px-4 py-20 text-center">
      <div className="t-card p-10">
        <div className="text-5xl mb-4">⚠️</div>
        <h1 className="text-xl font-black t-ink mb-2">مشکلی در نمایش صفحه پیش آمد</h1>
        <p className="text-sm t-muted leading-7 mb-6">
          خطای موقتی رخ داد. لطفاً دوباره تلاش کنید یا به صفحه اصلی بازگردید.
          {error.digest && (
            <span className="block mt-2 text-xs opacity-70 font-mono" dir="ltr">
              Error ID: {error.digest}
            </span>
          )}
        </p>
        <div className="flex items-center justify-center gap-3">
          <button
            type="button"
            onClick={reset}
            className="px-6 py-2.5 t-btn t-brand-bg text-sm font-bold transition"
          >
            تلاش مجدد
          </button>
          <Link
            href="/"
            className="px-6 py-2.5 t-btn border t-border t-surface t-ink text-sm font-bold transition"
          >
            بازگشت به خانه
          </Link>
        </div>
      </div>
    </div>
  );
}
