import test from 'node:test';
import assert from 'node:assert/strict';
import {
  checkReviewAntiSpamGuard,
  computePublishedReviewStats,
  getReviewPurchaseBadge,
  getReviewStatusMeta,
  recordReviewSubmissionGuard,
  validateReviewInput,
} from './reviews';
import type { ProductReview } from '../types';

test('validateReviewInput checks rating bounds, lengths, and blocks PII like Iraqi phones or emails', () => {
  const invalidShort = validateReviewInput({
    authorName: 'ن',
    rating: 5,
    comment: 'جيد',
  });
  assert.equal(invalidShort.ok, false);
  assert.ok(invalidShort.errors.authorName);
  assert.ok(invalidShort.errors.comment);

  const withPhone = validateReviewInput({
    authorName: 'سارة علي',
    rating: 4,
    comment: 'تواصلوا معي على 07701234567 بخصوص الجهاز',
  });
  assert.equal(withPhone.ok, false);
  assert.ok(withPhone.errors.comment);

  const invalidRating = validateReviewInput({
    authorName: 'مريم',
    rating: 6,
    comment: 'تجربة واضحة ومرتبة مع الجهاز',
  });
  assert.equal(invalidRating.ok, false);
  assert.ok(invalidRating.errors.rating);

  const valid = validateReviewInput({
    authorName: 'نور الهدى',
    city: 'بغداد',
    rating: 2,
    comment: 'التوصيل تأخر يوم لكن الجهاز وصل شغال تمام.',
  });
  assert.equal(valid.ok, true);
  assert.equal(valid.cleaned?.rating, 2);
  assert.equal(valid.cleaned?.city, 'بغداد');
});

test('computePublishedReviewStats calculates strictly from approved reviews and returns empty/null when none exist', () => {
  const emptyStats = computePublishedReviewStats([
    { status: 'pending', rating: 5, verifiedPurchase: false },
    { status: 'rejected', rating: 1, verifiedPurchase: false },
  ]);
  assert.equal(emptyStats.totalCount, 0);
  assert.equal(emptyStats.averageRating, null);
  assert.equal(emptyStats.verifiedCount, 0);

  const realReviews: Array<Pick<ProductReview, 'status' | 'rating' | 'verifiedPurchase'>> = [
    { status: 'approved', rating: 5, verifiedPurchase: true },
    { status: 'approved', rating: 4, verifiedPurchase: false },
    { status: 'approved', rating: 3, verifiedPurchase: false },
    { status: 'pending', rating: 5, verifiedPurchase: false },
    { status: 'rejected', rating: 1, verifiedPurchase: false },
  ];

  const stats = computePublishedReviewStats(realReviews);
  assert.equal(stats.totalCount, 3);
  assert.equal(stats.averageRating, 4);
  assert.equal(stats.verifiedCount, 1);
  assert.equal(stats.breakdown[5], 1);
  assert.equal(stats.breakdown[4], 1);
  assert.equal(stats.breakdown[3], 1);
  assert.equal(stats.breakdown[1], 0);
});

test('getReviewPurchaseBadge never claims verified purchase unless explicitly verified', () => {
  assert.deepEqual(
    getReviewPurchaseBadge({ verifiedPurchase: false, purchaseType: 'visitor' }),
    { label: 'تقييم زائر', isVerified: false },
  );
  assert.deepEqual(
    getReviewPurchaseBadge({ verifiedPurchase: false, purchaseType: 'verified' }),
    { label: 'تقييم زائر', isVerified: false },
  );
  assert.deepEqual(
    getReviewPurchaseBadge({ verifiedPurchase: true, purchaseType: 'verified' }),
    { label: 'شراء موثّق', isVerified: true },
  );
});

test('getReviewStatusMeta maps all 3 review states clearly', () => {
  assert.equal(getReviewStatusMeta('pending').label, 'بانتظار المراجعة');
  assert.equal(getReviewStatusMeta('approved').label, 'منشور');
  assert.equal(getReviewStatusMeta('rejected').label, 'مرفوض');
});

test('anti-spam cooldown and duplicate submission guard block rapid or duplicate reviews', () => {
  const map = new Map<string, string>();
  const mockStorage = {
    getItem: (k: string) => map.get(k) ?? null,
    setItem: (k: string, v: string) => {
      map.set(k, v);
    },
  };

  const t0 = 1_700_000_000_000;
  assert.equal(
    checkReviewAntiSpamGuard({
      authorName: 'زينب',
      comment: 'الجهاز لطيف جداً ومريح بالبيت',
      nowMs: t0,
      storage: mockStorage,
    }).allowed,
    true,
  );

  recordReviewSubmissionGuard({
    authorName: 'زينب',
    comment: 'الجهاز لطيف جداً ومريح بالبيت',
    nowMs: t0,
    storage: mockStorage,
  });

  const duplicate = checkReviewAntiSpamGuard({
    authorName: 'زينب',
    comment: 'الجهاز لطيف جداً ومريح بالبيت',
    nowMs: t0 + 500_000,
    storage: mockStorage,
  });
  assert.equal(duplicate.allowed, false);

  const tooFast = checkReviewAntiSpamGuard({
    authorName: 'هبة',
    comment: 'تقييم مختلف تماماً عن السابق',
    nowMs: t0 + 20_000,
    storage: mockStorage,
  });
  assert.equal(tooFast.allowed, false);
  assert.ok((tooFast.waitSeconds ?? 0) > 0);

  const afterCooldown = checkReviewAntiSpamGuard({
    authorName: 'هبة',
    comment: 'تقييم مختلف تماماً عن السابق',
    nowMs: t0 + 130_000,
    storage: mockStorage,
  });
  assert.equal(afterCooldown.allowed, true);
});
