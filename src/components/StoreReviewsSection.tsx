import { useMemo, useState } from 'react';
import { CheckCircle2, MessageSquarePlus, ShieldCheck, Star, TriangleAlert } from 'lucide-react';
import { useApp } from '../context/AppContext';
import { GOVERNORATES } from '../data/seed';
import { formatArabicDate, formatNumber } from '../utils/calculations';
import {
  computePublishedReviewStats,
  getReviewPurchaseBadge,
  validateReviewInput,
} from '../utils/reviews';
import { Button, cn, Field, Input, Select, Textarea } from './ui/Primitives';

export function StoreReviewsSection() {
  const { approvedReviews, submitProductReview } = useApp();

  const [formOpen, setFormOpen] = useState(false);
  const [authorName, setAuthorName] = useState('');
  const [city, setCity] = useState('');
  const [rating, setRating] = useState<number>(5);
  const [comment, setComment] = useState('');
  const [fieldErrors, setFieldErrors] = useState<{
    authorName?: string;
    city?: string;
    rating?: string;
    comment?: string;
  }>({});
  const [submitError, setSubmitError] = useState('');
  const [submittedNotice, setSubmittedNotice] = useState(false);
  const [submitting, setSubmitting] = useState(false);

  const stats = useMemo(
    () => computePublishedReviewStats(approvedReviews),
    [approvedReviews],
  );

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (submitting) return;

    const check = validateReviewInput({
      authorName,
      city,
      rating,
      comment,
    });
    if (!check.ok) {
      setFieldErrors(check.errors);
      setSubmitError('');
      return;
    }

    setFieldErrors({});
    setSubmitError('');
    setSubmitting(true);
    try {
      const res = await submitProductReview({
        authorName,
        city,
        rating,
        comment,
      });
      if (!res.ok) {
        setSubmitError(res.error ?? 'تعذّر إرسال التقييم حالياً.');
        return;
      }
      setAuthorName('');
      setCity('');
      setRating(5);
      setComment('');
      setSubmittedNotice(true);
      setFormOpen(false);
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <section id="reviews" className="scroll-mt-24 pt-14">
      <div className="mb-5 flex flex-wrap items-end justify-between gap-3">
        <div>
          <p className="text-[0.75rem] font-semibold text-orchid">تجارب حقيقية</p>
          <h2 className="mt-1 text-[1.45rem] font-bold leading-snug text-plum sm:text-[1.75rem]">
            تجارب وآراء الزبونات
          </h2>
          <p className="mt-1 max-w-2xl text-[0.84rem] leading-relaxed text-mist">
            كل تقييم يظهر هنا بعد المراجعة لإبقاء التجارب حقيقية وخالية من الإعلانات أو التكرار.
          </p>
        </div>

        <Button
          type="button"
          variant={formOpen ? 'ghost' : 'soft'}
          size="md"
          onClick={() => {
            setFormOpen((v) => !v);
            setSubmittedNotice(false);
            setSubmitError('');
          }}
          icon={<MessageSquarePlus className="size-4" />}
          className="min-h-[42px] rounded-lg"
        >
          {formOpen ? 'إغلاق نموذج التقييم' : 'أضيفي تقييمج'}
        </Button>
      </div>

      {/* Submission Confirmed Honest Pending Notice */}
      {submittedNotice && (
        <div
          role="status"
          className="mb-4 flex items-start gap-2.5 rounded-[10px] border border-[#9bd7b6] bg-[#f2fbf6] p-3.5 text-[0.83rem] leading-relaxed text-[#1f6b45]"
        >
          <CheckCircle2 className="mt-0.5 size-4 shrink-0" />
          <p>
            شكراً لمشاركة تجربتج! تم استلام التقييم بنجاح بحالة <b>بانتظار المراجعة</b>، ولن يظهر
            علناً على المتجر إلا بعد اعتماد الإدارة.
          </p>
        </div>
      )}

      {/* Add Review Collapsible Form */}
      {formOpen && (
        <form
          onSubmit={handleSubmit}
          className="mb-5 space-y-3.5 rounded-[10px] border border-sand bg-white p-4 sm:p-5"
        >
          <div className="border-b border-sand pb-3">
            <h3 className="text-[1rem] font-bold text-plum">شاركي رأيج وتجربتج</h3>
            <p className="mt-0.5 text-[0.76rem] text-mist">
              يُحفظ التقييم مبدئياً كـ «تقييم زائر» وبانتظار موافقة الإدارة قبل النشر. لا تكتبي رقم
              هاتفج حفاظاً على خصوصيتج.
            </p>
          </div>

          <div className="grid gap-3 sm:grid-cols-2">
            <Field label="الاسم الظاهر" required error={fieldErrors.authorName}>
              <Input
                value={authorName}
                onChange={(e) => {
                  setAuthorName(e.target.value);
                  setFieldErrors((p) => ({ ...p, authorName: undefined }));
                }}
                placeholder="مثال: مريم قاسم"
                error={Boolean(fieldErrors.authorName)}
                disabled={submitting}
              />
            </Field>

            <Field label="المحافظة" hint="اختياري" error={fieldErrors.city}>
              <Select
                value={city}
                onChange={(e) => setCity(e.target.value)}
                disabled={submitting}
              >
                <option value="">بدون تحديد محافظة</option>
                {GOVERNORATES.map((g) => (
                  <option key={g} value={g}>
                    {g}
                  </option>
                ))}
              </Select>
            </Field>
          </div>

          <div>
            <p className="mb-1.5 text-xs font-semibold text-plum">
              التقييم بالنجوم <span className="text-[#a84a5f]">*</span>
            </p>
            <div className="flex flex-wrap items-center gap-1.5" role="radiogroup" aria-label="اختيار التقييم بالنجوم">
              {[1, 2, 3, 4, 5].map((starValue) => {
                const selected = starValue <= rating;
                return (
                  <button
                    key={starValue}
                    type="button"
                    disabled={submitting}
                    onClick={() => {
                      setRating(starValue);
                      setFieldErrors((p) => ({ ...p, rating: undefined }));
                    }}
                    aria-label={`${starValue} من 5 نجوم`}
                    aria-checked={rating === starValue}
                    role="radio"
                    className={cn(
                      'inline-flex min-h-[40px] cursor-pointer items-center gap-1 rounded-lg border px-2.5 py-1.5 text-xs font-semibold transition',
                      selected
                        ? 'border-[#bf9b6c] bg-[#faf0d8]/75 text-[#8a6616]'
                        : 'border-sand bg-shell/40 text-mist hover:border-orchid',
                    )}
                  >
                    <Star
                      className={cn(
                        'size-4',
                        selected ? 'fill-[#bf9b6c] text-[#bf9b6c]' : 'text-mist/60',
                      )}
                    />
                    <span className="tabular-nums">{formatNumber(starValue)}</span>
                  </button>
                );
              })}
              <span className="mr-2 text-xs font-medium text-mist tabular-nums">
                ({formatNumber(rating)} من ٥)
              </span>
            </div>
            {fieldErrors.rating && (
              <p className="mt-1 text-xs text-[#a84a5f]">{fieldErrors.rating}</p>
            )}
          </div>

          <Field
            label="تجربتج ويا الجهاز أو الخدمة"
            required
            error={fieldErrors.comment}
            hint="يُسمح بكتابة الرأي الصادق سواء كان إيجابياً أو يتضمن ملاحظة"
          >
            <Textarea
              rows={3}
              value={comment}
              onChange={(e) => {
                setComment(e.target.value);
                setFieldErrors((p) => ({ ...p, comment: undefined }));
              }}
              placeholder="مثال: طريقة الاستخدام واضحة بالبيت والتوصيل وصل بالموعد..."
              error={Boolean(fieldErrors.comment)}
              disabled={submitting}
            />
          </Field>

          {submitError && (
            <div
              role="alert"
              className="flex items-start gap-2 rounded-lg border border-[#eaa9b7] bg-[#fbe4e9]/80 p-3 text-xs leading-relaxed text-[#8d3c50]"
            >
              <TriangleAlert className="mt-0.5 size-4 shrink-0" />
              <p>{submitError}</p>
            </div>
          )}

          <div className="flex flex-wrap items-center gap-2.5">
            <Button
              type="submit"
              disabled={submitting}
              className="min-h-[42px] rounded-lg"
            >
              {submitting ? 'جارٍ الإرسال...' : 'إرسال التقييم للمراجعة'}
            </Button>
            <span className="text-[0.74rem] text-mist">
              لن يُنشر التقييم مباشرة إلا بعد مراجعة الإدارة.
            </span>
          </div>
        </form>
      )}

      {/* Real Stats Strip OR Honest Empty State */}
      {stats.totalCount === 0 ? (
        <div className="rounded-[10px] border border-sand bg-white p-5">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div>
              <p className="text-[0.94rem] font-bold text-plum">
                لا توجد تقييمات منشورة بعد
              </p>
              <p className="mt-1 text-[0.82rem] leading-relaxed text-mist">
                لا نعرض أي أرقام أو آراء وهمية. إذا جربتِ الجهاز أو عندج انطباع أولي، كوني أول من
                يشارك تقييمه الحقيقي هنا.
              </p>
            </div>
            {!formOpen && (
              <Button
                type="button"
                variant="ghost"
                size="sm"
                onClick={() => setFormOpen(true)}
                className="min-h-[40px] rounded-lg"
              >
                اكتبي أول تقييم
              </Button>
            )}
          </div>
        </div>
      ) : (
        <div className="space-y-4">
          {/* Real Aggregate Summary Bar */}
          <div className="flex flex-wrap items-center justify-between gap-3 rounded-[10px] border border-sand bg-white p-4">
            <div className="flex items-center gap-3">
              <div className="rounded-lg border border-sand bg-shell/55 px-3.5 py-2 text-center">
                <p className="font-display text-2xl font-bold leading-none text-plum tabular-nums">
                  {stats.averageRating !== null ? stats.averageRating.toFixed(1) : '—'}
                </p>
                <p className="mt-1 text-[0.7rem] text-mist">من ٥</p>
              </div>

              <div>
                <div className="flex items-center gap-0.5" aria-label={`المتوسط ${stats.averageRating} من 5`}>
                  {[1, 2, 3, 4, 5].map((i) => (
                    <Star
                      key={i}
                      className={cn(
                        'size-4',
                        (stats.averageRating ?? 0) >= i - 0.3
                          ? 'fill-[#bf9b6c] text-[#bf9b6c]'
                          : 'text-sand-deep',
                      )}
                    />
                  ))}
                </div>
                <p className="mt-1 text-[0.8rem] font-medium text-plum tabular-nums">
                  مبني على {formatNumber(stats.totalCount)} تقييم معتمد ومنشور
                  {stats.verifiedCount > 0
                    ? ` (منها ${formatNumber(stats.verifiedCount)} شراء موثّق)`
                    : ''}
                </p>
              </div>
            </div>

            <div className="flex flex-wrap gap-1.5 text-[0.72rem] text-mist">
              {([5, 4, 3, 2, 1] as const).map((star) => (
                <span
                  key={star}
                  className="rounded-md border border-sand bg-shell/45 px-2 py-1 tabular-nums"
                >
                  {formatNumber(star)}★: {formatNumber(stats.breakdown[star])}
                </span>
              ))}
            </div>
          </div>

          {/* Published Reviews List */}
          <div className="grid gap-3 md:grid-cols-2 lg:grid-cols-3">
            {approvedReviews.map((review) => {
              const badge = getReviewPurchaseBadge(review);
              return (
                <article
                  key={review.id}
                  className="flex h-full flex-col justify-between rounded-[10px] border border-sand bg-white p-4"
                >
                  <div>
                    <div className="flex items-start justify-between gap-2">
                      <div className="min-w-0">
                        <p className="truncate text-[0.9rem] font-bold text-plum">
                          {review.authorName}
                        </p>
                        {review.city && (
                          <p className="text-[0.72rem] text-mist">{review.city}</p>
                        )}
                      </div>

                      <span
                        className={cn(
                          'inline-flex shrink-0 items-center gap-1 rounded-md border px-2 py-0.5 text-[0.68rem] font-semibold',
                          badge.isVerified
                            ? 'border-[#9bd7b6] bg-[#f2fbf6] text-[#1f6b45]'
                            : 'border-sand bg-shell/55 text-mist',
                        )}
                      >
                        {badge.isVerified && <ShieldCheck className="size-3" />}
                        {badge.label}
                      </span>
                    </div>

                    <div className="mt-2 flex items-center gap-0.5" aria-label={`${review.rating} نجوم`}>
                      {[1, 2, 3, 4, 5].map((star) => (
                        <Star
                          key={star}
                          className={cn(
                            'size-3.5',
                            star <= review.rating
                              ? 'fill-[#bf9b6c] text-[#bf9b6c]'
                              : 'text-sand-deep',
                          )}
                        />
                      ))}
                    </div>

                    <p className="mt-2.5 text-[0.83rem] leading-relaxed text-plum">
                      {review.comment}
                    </p>
                  </div>

                  <p className="mt-3 border-t border-sand/70 pt-2 text-[0.7rem] text-mist">
                    {formatArabicDate(review.createdAt)}
                  </p>
                </article>
              );
            })}
          </div>
        </div>
      )}
    </section>
  );
}
