import { useMemo, useState } from 'react';
import { Check, Info, ShieldCheck, Star, Trash2, XCircle } from 'lucide-react';
import { useApp } from '../../context/AppContext';
import type { ProductReviewStatus } from '../../types';
import { formatArabicDate, formatNumber } from '../../utils/calculations';
import {
  computePublishedReviewStats,
  getReviewPurchaseBadge,
  getReviewStatusMeta,
  REVIEW_MODERATION_POLICY,
} from '../../utils/reviews';
import { Button, cn, Input } from '../../components/ui/Primitives';

type ReviewFilter = 'all' | ProductReviewStatus;

export function AdminReviewsPage() {
  const { allReviews, moderateProductReview, deleteProductReview } = useApp();

  const [filter, setFilter] = useState<ReviewFilter>('pending');
  const [notesById, setNotesById] = useState<Record<string, string>>({});
  const [busyId, setBusyId] = useState<string | null>(null);
  const [confirmDeleteId, setConfirmDeleteId] = useState<string | null>(null);

  const counts = useMemo(
    () => ({
      all: allReviews.length,
      pending: allReviews.filter((r) => r.status === 'pending').length,
      approved: allReviews.filter((r) => r.status === 'approved').length,
      rejected: allReviews.filter((r) => r.status === 'rejected').length,
    }),
    [allReviews],
  );

  const publishedStats = useMemo(
    () => computePublishedReviewStats(allReviews),
    [allReviews],
  );

  const filteredReviews = useMemo(
    () =>
      filter === 'all'
        ? allReviews
        : allReviews.filter((r) => r.status === filter),
    [allReviews, filter],
  );

  const handleModerate = async (
    reviewId: string,
    decision: Exclude<ProductReviewStatus, 'pending'>,
    verifiedPurchase?: boolean,
  ) => {
    if (busyId) return;
    setBusyId(reviewId);
    try {
      await moderateProductReview(reviewId, decision, {
        moderationNote: notesById[reviewId],
        verifiedPurchase,
      });
    } finally {
      setBusyId(null);
    }
  };

  const handleDelete = async (reviewId: string) => {
    if (busyId) return;
    setBusyId(reviewId);
    try {
      await deleteProductReview(reviewId);
      setConfirmDeleteId(null);
    } finally {
      setBusyId(null);
    }
  };

  return (
    <div className="space-y-4">
      <header className="rounded-[10px] border border-sand bg-white p-4 sm:p-5">
        <p className="text-[0.74rem] font-semibold text-orchid-deep">مراجعة تجارب الزبائن</p>
        <h1 className="mt-1 text-[1.35rem] font-bold text-plum sm:text-[1.6rem]">
          إدارة التقييمات
        </h1>
        <p className="mt-1 text-[0.82rem] leading-relaxed text-mist">
          أي تقييم يرسله زائر بالمتجر ينحفظ بحالة «بانتظار المراجعة» ولا يظهر علناً إلا بعد
          اعتماده من هنا.
        </p>

        {/* Honest Summary Strip */}
        <div className="mt-4 grid grid-cols-2 gap-2.5 sm:grid-cols-4">
          {[
            ['بانتظار المراجعة', formatNumber(counts.pending)],
            ['منشور بالمتجر', formatNumber(counts.approved)],
            ['مرفوض', formatNumber(counts.rejected)],
            [
              'المتوسط المنشور الفعلي',
              publishedStats.averageRating !== null
                ? `${publishedStats.averageRating.toFixed(1)} / 5`
                : 'لا يوجد بعد',
            ],
          ].map(([label, val]) => (
            <div
              key={label}
              className="rounded-lg border border-sand bg-shell/45 p-3"
            >
              <p className="text-[0.73rem] text-mist">{label}</p>
              <p className="mt-1 font-display text-lg font-bold text-plum tabular-nums">
                {val}
              </p>
            </div>
          ))}
        </div>
      </header>

      {/* Moderation Integrity Policy + Verified Purchase Clarification */}
      <div className="space-y-2 rounded-[10px] border border-sand bg-white p-4 text-[0.78rem] leading-relaxed text-plum">
        <div className="flex items-start gap-2">
          <Info className="mt-0.5 size-4 shrink-0 text-orchid-deep" />
          <p>{REVIEW_MODERATION_POLICY}</p>
        </div>
        <div className="flex items-start gap-2 text-mist">
          <ShieldCheck className="mt-0.5 size-4 shrink-0 text-orchid-deep" />
          <p>
            <b>حد التحقق من الشراء:</b> التقييمات المرسلة من نموذج المتجر العام تُصنّف افتراضياً
            كـ «تقييم زائر» لأن الزبونة تتصفح بدون حساب أو تحقق آمن بالطلب؛ لا تفعل خيار «شراء
            موثّق» إلا إذا طابقت الإدارة التقييم يدوياً مع طلب مُسلّم حقيقي.
          </p>
        </div>
      </div>

      {/* Filter Tabs */}
      <div className="flex flex-wrap gap-2">
        {(
          [
            ['pending', 'بانتظار المراجعة', counts.pending],
            ['approved', 'المنشورة', counts.approved],
            ['rejected', 'المرفوضة', counts.rejected],
            ['all', 'الكل', counts.all],
          ] as Array<[ReviewFilter, string, number]>
        ).map(([key, label, count]) => {
          const active = filter === key;
          return (
            <button
              key={key}
              type="button"
              onClick={() => setFilter(key)}
              className={cn(
                'cursor-pointer rounded-lg border px-3 py-2 text-[0.8rem] font-semibold transition',
                active
                  ? 'border-orchid-deep bg-orchid-deep text-white'
                  : 'border-sand bg-white text-plum hover:border-orchid',
              )}
            >
              {label} ({formatNumber(count)})
            </button>
          );
        })}
      </div>

      {/* Reviews Moderation List */}
      {filteredReviews.length === 0 ? (
        <div className="rounded-[10px] border border-sand bg-white p-6 text-center text-sm text-mist">
          لا توجد تقييمات ضمن هذا التصنيف حالياً.
        </div>
      ) : (
        <div className="space-y-3">
          {filteredReviews.map((review) => {
            const statusMeta = getReviewStatusMeta(review.status);
            const purchaseBadge = getReviewPurchaseBadge(review);
            const isBusy = busyId === review.id;
            const noteValue =
              notesById[review.id] !== undefined
                ? notesById[review.id]
                : (review.moderationNote ?? '');

            return (
              <article
                key={review.id}
                className="rounded-[10px] border border-sand bg-white p-4"
              >
                <div className="flex flex-wrap items-start justify-between gap-2 border-b border-sand/70 pb-3">
                  <div>
                    <div className="flex flex-wrap items-center gap-2">
                      <h2 className="text-[0.95rem] font-bold text-plum">
                        {review.authorName}
                      </h2>
                      {review.city && (
                        <span className="text-xs text-mist">({review.city})</span>
                      )}
                      <span
                        className={cn(
                          'rounded-md border px-2 py-0.5 text-[0.7rem] font-semibold',
                          statusMeta.className,
                        )}
                      >
                        {statusMeta.label}
                      </span>
                      <span className="rounded-md border border-sand bg-shell/55 px-2 py-0.5 text-[0.7rem] text-mist">
                        {purchaseBadge.label}
                      </span>
                    </div>
                    <p className="mt-1 text-[0.73rem] text-mist">
                      تاريخ الإرسال: {formatArabicDate(review.createdAt)}
                      {review.moderatedBy ? ` · آخر مراجعة: ${review.moderatedBy}` : ''}
                    </p>
                  </div>

                  <div className="flex items-center gap-0.5" aria-label={`${review.rating} نجوم`}>
                    {[1, 2, 3, 4, 5].map((star) => (
                      <Star
                        key={star}
                        className={cn(
                          'size-4',
                          star <= review.rating
                            ? 'fill-[#bf9b6c] text-[#bf9b6c]'
                            : 'text-sand-deep',
                        )}
                      />
                    ))}
                  </div>
                </div>

                <p className="mt-3 text-[0.86rem] leading-relaxed text-plum">
                  {review.comment}
                </p>

                <div className="mt-3 grid gap-2.5 sm:grid-cols-[1fr_auto] sm:items-end">
                  <div>
                    <label
                      htmlFor={`mod-note-${review.id}`}
                      className="mb-1 block text-[0.72rem] font-semibold text-mist"
                    >
                      ملاحظة مراجعة (اختياري لسجل الإدارة)
                    </label>
                    <Input
                      id={`mod-note-${review.id}`}
                      value={noteValue}
                      onChange={(e) =>
                        setNotesById((p) => ({ ...p, [review.id]: e.target.value }))
                      }
                      placeholder="سبب الرفض أو ملاحظة التحقق..."
                      disabled={isBusy}
                    />
                  </div>

                  <div className="flex flex-wrap items-center gap-2">
                    {review.status !== 'approved' && (
                      <Button
                        size="sm"
                        disabled={isBusy}
                        onClick={() => void handleModerate(review.id, 'approved')}
                        icon={<Check className="size-3.5" />}
                        className="min-h-[38px] rounded-lg"
                      >
                        اعتماد ونشر
                      </Button>
                    )}

                    {review.status === 'approved' && (
                      <Button
                        size="sm"
                        variant="ghost"
                        disabled={isBusy}
                        onClick={() =>
                          void handleModerate(
                            review.id,
                            'approved',
                            !review.verifiedPurchase,
                          )
                        }
                        icon={<ShieldCheck className="size-3.5" />}
                        className="min-h-[38px] rounded-lg"
                      >
                        {review.verifiedPurchase ? 'إلغاء توثيق الشراء' : 'توثيق كشراء حقيقي'}
                      </Button>
                    )}

                    {review.status !== 'rejected' && (
                      <Button
                        size="sm"
                        variant="soft"
                        disabled={isBusy}
                        onClick={() => void handleModerate(review.id, 'rejected')}
                        icon={<XCircle className="size-3.5" />}
                        className="min-h-[38px] rounded-lg"
                      >
                        رفض
                      </Button>
                    )}

                    {confirmDeleteId === review.id ? (
                      <>
                        <Button
                          size="sm"
                          variant="dark"
                          disabled={isBusy}
                          onClick={() => void handleDelete(review.id)}
                          className="min-h-[38px] rounded-lg"
                        >
                          تأكيد الحذف
                        </Button>
                        <Button
                          size="sm"
                          variant="ghost"
                          disabled={isBusy}
                          onClick={() => setConfirmDeleteId(null)}
                          className="min-h-[38px] rounded-lg"
                        >
                          تراجع
                        </Button>
                      </>
                    ) : (
                      <Button
                        size="sm"
                        variant="ghost"
                        disabled={isBusy}
                        onClick={() => setConfirmDeleteId(review.id)}
                        icon={<Trash2 className="size-3.5 text-[#a84a5f]" />}
                        className="min-h-[38px] rounded-lg text-[#a84a5f]"
                      >
                        حذف
                      </Button>
                    )}
                  </div>
                </div>
              </article>
            );
          })}
        </div>
      )}
    </div>
  );
}
