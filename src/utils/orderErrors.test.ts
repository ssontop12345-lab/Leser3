import test from 'node:test';
import assert from 'node:assert/strict';
import {
  clampText,
  createOrderAttemptTokens,
  isUncertainOrderError,
  isValidFirestoreIdFormat,
  mapOrderErrorToArabic,
  parseFirestoreErrorInfo,
} from './orderErrors';

test('createOrderAttemptTokens generates rules-compliant orderId, orderCode, and clientRequestId', () => {
  const a = createOrderAttemptTokens();
  const b = createOrderAttemptTokens();

  assert.equal(isValidFirestoreIdFormat(a.orderId), true);
  assert.match(a.orderId, /^ord_[a-zA-Z0-9]+$/);
  assert.match(a.orderCode, /^LB-\d{6}$/);
  assert.equal(a.clientRequestId.length >= 6 && a.clientRequestId.length <= 80, true);
  assert.notEqual(a.orderId, b.orderId);
  assert.notEqual(a.clientRequestId, b.clientRequestId);
});

test('parseFirestoreErrorInfo parses structured FirestoreErrorInfo JSON thrown by handleFirestoreError', () => {
  const err = new Error(
    JSON.stringify({
      error: 'Missing or insufficient permissions.',
      operationType: 'create',
      path: 'orders/ord_123',
      authInfo: { userId: null, emailVerified: null },
    }),
  );

  const parsed = parseFirestoreErrorInfo(err);
  assert.equal(parsed.isPermissionDenied, true);
  assert.equal(parsed.isNetworkOrUncertain, false);
  assert.equal(parsed.path, 'orders/ord_123');
});

test('parseFirestoreErrorInfo classifies offline and unavailable errors as uncertain network failures', () => {
  const err = new Error(
    JSON.stringify({
      error: 'Failed to get document because the client is offline.',
      operationType: 'get',
      path: 'partnerPublic/abc',
      authInfo: {},
    }),
  );

  const parsed = parseFirestoreErrorInfo(err);
  assert.equal(parsed.isNetworkOrUncertain, true);
  assert.equal(isUncertainOrderError(err), true);
});

test('mapOrderErrorToArabic returns distinct actionable Arabic messages for manual and storefront errors', () => {
  const permErr = new Error(
    JSON.stringify({
      error: 'Missing or insufficient permissions.',
      operationType: 'create',
      path: 'orders/manual',
      authInfo: { userId: 'u1', emailVerified: true },
    }),
  );

  const manualMsg = mapOrderErrorToArabic(permErr, {
    isManual: true,
    partnerStatus: 'active',
    emailVerified: true,
  });
  assert.match(manualMsg, /صلاحية الحساب|رفض الخادم/);

  const pausedMsg = mapOrderErrorToArabic(permErr, {
    isManual: true,
    partnerStatus: 'paused',
    emailVerified: true,
  });
  assert.match(pausedMsg, /موقوف مؤقتاً/);

  const unverifiedMsg = mapOrderErrorToArabic(permErr, {
    isManual: true,
    partnerStatus: 'active',
    emailVerified: false,
  });
  assert.match(unverifiedMsg, /غير موثق/);

  const retryNetworkPermMsg = mapOrderErrorToArabic(permErr, {
    isManual: false,
    retryAfterUncertainNetwork: true,
  });
  assert.match(retryNetworkPermMsg, /قد يكون طلبج قد استُلم مسبقاً/);

  const offlineMsg = mapOrderErrorToArabic(new Error('Client is unavailable'), {
    isManual: false,
  });
  assert.match(offlineMsg, /انقطاع|الإنترنت/);

  const domainMsg = mapOrderErrorToArabic(new Error('الجهاز غير متوفر للطلب حالياً.'), {
    isManual: false,
  });
  assert.equal(domainMsg, 'الجهاز غير متوفر للطلب حالياً.');
});

test('withOrderTimeout resolves fast promises and rejects stalled promises with OrderTimeoutError', async () => {
  const { OrderOfflineError, OrderTimeoutError, withOrderTimeout } = await import('./orderErrors');
  const ok = await withOrderTimeout(Promise.resolve('saved'), 200);
  assert.equal(ok, 'saved');

  await assert.rejects(
    withOrderTimeout(new Promise(() => undefined), 30),
    (err: unknown) => err instanceof OrderTimeoutError && isUncertainOrderError(err),
  );

  const offlineErr = new OrderOfflineError();
  assert.equal(isUncertainOrderError(offlineErr), true);
  assert.match(mapOrderErrorToArabic(offlineErr, { isManual: true }), /اتصال|الإنترنت/);
});

test('clampText enforces blueprint max lengths cleanly', () => {
  assert.equal(clampText('  أحمد علي  ', 120), 'أحمد علي');
  assert.equal(clampText('abcdefghij', 5), 'abcde');
});
