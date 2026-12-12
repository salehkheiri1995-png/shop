import Link from "next/link";
import { requireSeller } from "@/lib/auth";
import { db } from "@/lib/db";
import { toFa, formatDateTime } from "@/lib/format";
import SellerQuestionReply from "@/components/seller-question-reply";
import { StarIcon } from "@/components/icons";

export const dynamic = "force-dynamic";

export default async function SellerReviewsPage() {
  const { vendor } = await requireSeller();

  const [questions, reviews] = await Promise.all([
    db.productQuestion.findMany({
      where: { product: { vendorId: vendor.id } },
      include: {
        user: { select: { name: true } },
        product: { select: { name: true, slug: true } },
      },
      orderBy: [{ answer: "asc" }, { createdAt: "desc" }],
      take: 60,
    }),
    db.review.findMany({
      where: { product: { vendorId: vendor.id } },
      include: {
        user: { select: { name: true } },
        product: { select: { name: true, slug: true } },
      },
      orderBy: { createdAt: "desc" },
      take: 60,
    }),
  ]);

  const unanswered = questions.filter((q) => !q.answer).length;

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-xl font-black text-slate-900">نظرات و پرسش‌های مشتریان فروشگاه «{vendor.name}»</h1>
        <p className="text-xs text-slate-500 mt-0.5">
          {toFa(questions.length)} پرسش ({toFa(unanswered)} بی‌پاسخ) • {toFa(reviews.length)} دیدگاه خریداران
        </p>
      </div>

      {/* پرسش و پاسخ مشتریان */}
      <section className="space-y-3">
        <h2 className="font-black text-slate-900 text-base">
          پرسش‌های خریداران درباره کالاهای شما ({toFa(questions.length)})
        </h2>
        {questions.length === 0 ? (
          <div className="bg-white rounded-3xl border border-slate-200 p-8 text-center text-xs text-slate-400">
            هنوز پرسشی برای محصولات فروشگاه شما ثبت نشده است.
          </div>
        ) : (
          <div className="space-y-3">
            {questions.map((q) => (
              <div key={q.id} className="bg-white rounded-3xl border border-slate-200 p-5 space-y-2 text-xs">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="flex items-center gap-2">
                    <span className="font-black text-slate-900">{q.user.name}</span>
                    <span className="text-slate-400">درباره</span>
                    <Link
                      href={`/products/${q.product.slug}`}
                      target="_blank"
                      className="font-bold text-indigo-600 hover:underline"
                    >
                      {q.product.name}
                    </Link>
                  </div>
                  <div className="flex items-center gap-2">
                    <span
                      className={`px-2 py-0.5 rounded-full text-[10px] font-bold ${
                        q.answer ? "bg-emerald-100 text-emerald-800" : "bg-amber-100 text-amber-800"
                      }`}
                    >
                      {q.answer ? "پاسخ داده شده" : "در انتظار پاسخ شما"}
                    </span>
                    <span className="text-slate-400">{formatDateTime(q.createdAt)}</span>
                  </div>
                </div>
                <p className="text-sm text-slate-800 font-bold leading-6">{q.question}</p>
                {q.answer && (
                  <div className="bg-emerald-50 border border-emerald-200 rounded-xl p-3 text-emerald-900">
                    <strong>پاسخ ثبت‌شده:</strong> {q.answer}
                  </div>
                )}
                <SellerQuestionReply questionId={q.id} initialAnswer={q.answer ?? ""} />
              </div>
            ))}
          </div>
        )}
      </section>

      {/* دیدگاه‌ها و امتیازها */}
      <section className="space-y-3">
        <h2 className="font-black text-slate-900 text-base">
          دیدگاه‌ها و امتیازهای خریداران ({toFa(reviews.length)})
        </h2>
        {reviews.length === 0 ? (
          <div className="bg-white rounded-3xl border border-slate-200 p-8 text-center text-xs text-slate-400">
            هنوز دیدگاهی برای محصولات فروشگاه شما ثبت نشده است.
          </div>
        ) : (
          <div className="space-y-3">
            {reviews.map((r) => (
              <div key={r.id} className="bg-white rounded-3xl border border-slate-200 p-5 space-y-2 text-xs">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="flex items-center gap-2 flex-wrap">
                    <span className="font-black text-slate-900">{r.user.name}</span>
                    {r.isVerifiedPurchase && (
                      <span className="px-2 py-0.5 rounded-full bg-emerald-100 text-emerald-800 text-[10px] font-bold">
                        خریدار تاییدشده ✓
                      </span>
                    )}
                    <Link
                      href={`/products/${r.product.slug}`}
                      target="_blank"
                      className="font-bold text-indigo-600 hover:underline"
                    >
                      {r.product.name}
                    </Link>
                  </div>
                  <div className="flex items-center gap-2">
                    <div className="flex text-amber-400" dir="ltr">
                      {[1, 2, 3, 4, 5].map((n) => (
                        <StarIcon key={n} className={`w-3.5 h-3.5 ${n <= r.rating ? "fill-current" : "opacity-25"}`} />
                      ))}
                    </div>
                    <span className="text-slate-400">{formatDateTime(r.createdAt)}</span>
                  </div>
                </div>
                {r.comment && <p className="text-slate-700 leading-6">{r.comment}</p>}
              </div>
            ))}
          </div>
        )}
      </section>
    </div>
  );
}
