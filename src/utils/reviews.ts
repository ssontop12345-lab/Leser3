import type {
  NewProductReviewInput,
  ProductReview,
  ProductReviewStatus,
} from '../types';

export interface ReviewValidationResult {
  ok: boolean;
  errors: {
    authorName?: string;
    city?: string;
    rating?: string;
    comment?: string;
    spam?: string;
  };
  cleaned?: {
    authorName: string;
    city: string | null;
    rating: number;
    comment: string;
  };
}

export interface PublishedReviewStats {
  totalCount: number;
  averageRating: number | null;
  verifiedCount: number;
  breakdown: Record<1 | 2 | 3 | 4 | 5, number>;
}

export const REVIEW_COOLDOWN_MS = 120 * 1000; // 2 minutes anti-spam cooldown per browser
const REVIEW_STORAGE_KEY = 'lb3_review_submission_guard_v1';

export const REVIEW_MODERATION_POLICY =
  'سياسة النزاهة: لا يُرفض أي تقييم لمجرد كونه نقدياً أو أقل من ٥ نجوم. يُرفض أو يُحذف فقط التقييم المكرر، السبام، المحتوى المسيء، غير المرتبط بالمنتج، أو الذي يكشف رقم هاتف أو بيانات شخصية.';

const IRAQI_PHONE_IN_TEXT_RE = /(?:\+?964\s*7|07)\d[\d\s-]{7,10}\d/;
const EMAIL_IN_TEXT_RE = /[a-zA-Z0-9._%+-]+@[a-zA-Z0-9.-]+\.[a-zA-Z]{2,}/;

function cleanText(raw: unknown, maxLen: number): string {
  if (typeof raw !== 'string') return '';
  return raw.replace(/[\u0000-\u0008\u000B\u000C\u000E-\u001F]/g, '').replace(/\s+/g, ' ').trim().slice(0, maxLen);
}

export function validateReviewInput(input: NewProductReviewInput): ReviewValidationResult {
  const authorName = cleanText(input.authorName, 60);
  const city = cleanText(input.city ?? '', 40);
  const comment = cleanText(input.comment, 800);
  const rating = Number(input.rating);

  const errors: ReviewValidationResult['errors'] = {};

  if (authorName.length < 2) {
    errors.authorName = 'اكتبي اسمج أو لقبج الظاهر (حرفين على الأقل).';
  }
  if (city.length > 40) {
    errors.city = 'اسم المحافظة طويل جداً (الحد الأقصى ٤٠ حرف).';
  }
  if (!Number.isInteger(rating) || rating < 1 || rating > 5) {
    errors.rating = 'اختاري تقييماً بالنجوم من ١ إلى ٥.';
  }
  if (comment.length < 8) {
    errors.comment = 'اكتبي تجربتج أو رأيج (٨ أحرف على الأقل حتى يفيد باقي الزبونات).';
  }

  const combined = `${authorName} ${comment}`;
  if (IRAQI_PHONE_IN_TEXT_RE.test(combined) || EMAIL_IN_TEXT_RE.test(combined)) {
    errors.comment =
      'لحماية خصوصيتج، يُمنع كتابة رقم هاتف أو بريد إلكتروني داخل التقييم العام.';
  }

  if (Object.keys(errors).length > 0) {
    return { ok: false, errors };
  }

  return {
    ok: true,
    errors: {},
    cleaned: {
      authorName,
      city: city || null,
      rating,
      comment,
    },
  };
}

export function computePublishedReviewStats(
  reviews: Array<Pick<ProductReview, 'status' | 'rating' | 'verifiedPurchase'>>,
): PublishedReviewStats {
  const approved = reviews.filter(
    (r) =>
      r.status === 'approved' &&
      Number.isInteger(r.rating) &&
      r.rating >= 1 &&
      r.rating <= 5,
  );

  const breakdown: Record<1 | 2 | 3 | 4 | 5, number> = {
    5: 0,
    4: 0,
    3: 0,
    2: 0,
    1: 0,
  };

  if (approved.length === 0) {
    return {
      totalCount: 0,
      averageRating: null,
      verifiedCount: 0,
      breakdown,
    };
  }

  let ratingSum = 0;
  let verifiedCount = 0;

  for (const r of approved) {
    const star = r.rating as 1 | 2 | 3 | 4 | 5;
    breakdown[star] += 1;
    ratingSum += star;
    if (r.verifiedPurchase) {
      verifiedCount += 1;
    }
  }

  const averageRating = Math.round((ratingSum / approved.length) * 10) / 10;

  return {
    totalCount: approved.length,
    averageRating,
    verifiedCount,
    breakdown,
  };
}

export function getReviewStatusMeta(status: ProductReviewStatus): {
  label: string;
  className: string;
} {
  if (status === 'approved') {
    return {
      label: 'منشور',
      className: 'border-[#9bd7b6] bg-[#f2fbf6] text-[#1f6b45]',
    };
  }
  if (status === 'rejected') {
    return {
      label: 'مرفوض',
      className: 'border-[#eaa9b7] bg-[#fbe4e9] text-[#8d3c50]',
    };
  }
  return {
    label: 'بانتظار المراجعة',
    className: 'border-[#e6cf95] bg-[#faf0d8] text-[#8a6616]',
  };
}

export function getReviewPurchaseBadge(
  review: Pick<ProductReview, 'verifiedPurchase' | 'purchaseType'>,
): {
  label: string;
  isVerified: boolean;
} {
  if (review.verifiedPurchase === true && review.purchaseType === 'verified') {
    return { label: 'شراء موثّق', isVerified: true };
  }
  return { label: 'تقييم زائر', isVerified: false };
}

export function buildReviewFingerprint(authorName: string, comment: string): string {
  const raw = `${authorName.trim().toLowerCase()}|${comment.trim().toLowerCase()}`;
  let hash = 0;
  for (let i = 0; i < raw.length; i += 1) {
    hash = (hash * 31 + raw.charCodeAt(i)) >>> 0;
  }
  return `revfp_${hash.toString(36)}_${raw.length}`;
}

export function checkReviewAntiSpamGuard(params: {
  authorName: string;
  comment: string;
  nowMs?: number;
  storage?: Pick<Storage, 'getItem'> | null;
}): { allowed: boolean; waitSeconds?: number; reason?: string } {
  const nowMs = params.nowMs ?? Date.now();
  const storage =
    params.storage !== undefined
      ? params.storage
      : typeof window !== 'undefined'
        ? window.localStorage
        : null;

  if (!storage) return { allowed: true };

  try {
    const raw = storage.getItem(REVIEW_STORAGE_KEY);
    if (!raw) return { allowed: true };
    const parsed = JSON.parse(raw) as { lastAt?: number; lastFp?: string };
    const fp = buildReviewFingerprint(params.authorName, params.comment);

    if (parsed.lastFp && parsed.lastFp === fp) {
      return {
        allowed: false,
        reason: 'تم إرسال نفس هذا التقييم مسبقاً وهو قيد المراجعة.',
      };
    }

    if (typeof parsed.lastAt === 'number' && nowMs - parsed.lastAt < REVIEW_COOLDOWN_MS) {
      const waitSeconds = Math.ceil((REVIEW_COOLDOWN_MS - (nowMs - parsed.lastAt)) / 1000);
      return {
        allowed: false,
        waitSeconds,
        reason: `تم استلام تقييمج للتو. يرجى الانتظار ${waitSeconds} ثانية قبل إرسال تقييم آخر.`,
      };
    }
  } catch {
    return { allowed: true };
  }

  return { allowed: true };
}

export function recordReviewSubmissionGuard(params: {
  authorName: string;
  comment: string;
  nowMs?: number;
  storage?: Pick<Storage, 'setItem'> | null;
}): void {
  const nowMs = params.nowMs ?? Date.now();
  const storage =
    params.storage !== undefined
      ? params.storage
      : typeof window !== 'undefined'
        ? window.localStorage
        : null;

  if (!storage) return;

  try {
    storage.setItem(
      REVIEW_STORAGE_KEY,
      JSON.stringify({
        lastAt: nowMs,
        lastFp: buildReviewFingerprint(params.authorName, params.comment),
      }),
    );
  } catch {
    // Ignore restricted storage
  }
}
