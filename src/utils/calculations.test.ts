import test from 'node:test';
import assert from 'node:assert/strict';
import {
  calcFixedOrderCommissions,
  calcOrderTotalAmount,
  calcPartnerPayoutSummary,
  calcShippingForGov,
  canClaimRewardTier,
  computeAdminProfitMetrics,
  computeDuplicatePhones,
  computeGrowthFunnelStats,
  getGrowthCoachingPrompts,
  isValidIraqiPhone,
  normalizeIraqiPhone,
  validateManualOrderInput,
  validateMasterCardInput,
} from './calculations';
import {
  DEFAULT_PARTNER_PROGRAM_SETTINGS,
  DEFAULT_PRIVATE_SETTINGS,
  DEFAULT_PUBLIC_SETTINGS,
} from '../data/defaults';
import type { Order, PartnerPublic, PayoutRequest } from '../types';

test('Baghdad vs provinces shipping and COD totals calculate accurately', () => {
  assert.equal(calcShippingForGov('بغداد', DEFAULT_PUBLIC_SETTINGS), 3000);
  assert.equal(calcShippingForGov('البصرة', DEFAULT_PUBLIC_SETTINGS), 5000);

  const baghdad = calcOrderTotalAmount(1, 'بغداد', DEFAULT_PUBLIC_SETTINGS);
  assert.deepEqual(baghdad, {
    unitPrice: 50000,
    subtotal: 50000,
    shippingFee: 3000,
    totalAmount: 53000,
  });

  const erbil = calcOrderTotalAmount(1, 'أربيل', DEFAULT_PUBLIC_SETTINGS);
  assert.deepEqual(erbil, {
    unitPrice: 50000,
    subtotal: 50000,
    shippingFee: 5000,
    totalAmount: 55000,
  });
});

test('Iraqi phone validation handles Arabic numerals and rejects invalid formats', () => {
  assert.equal(normalizeIraqiPhone('٠٧٧٠ ١١٢ ٢٣٣٤'), '07701122334');
  assert.equal(isValidIraqiPhone('07701234567'), true);
  assert.equal(isValidIraqiPhone('٠٧٨١-٩٩٩-٨٨٧٧'), true);
  assert.equal(isValidIraqiPhone('06701234567'), false);
  assert.equal(isValidIraqiPhone('077012345'), false);
});

test('Fixed IQD commissions settle 7,000 personal, 3,000 L1 team, and 2 points', () => {
  const noInviter = calcFixedOrderCommissions(DEFAULT_PARTNER_PROGRAM_SETTINGS, false);
  assert.deepEqual(noInviter, { personalCommission: 7000, teamCommission: 0, points: 2 });

  const withInviter = calcFixedOrderCommissions(DEFAULT_PARTNER_PROGRAM_SETTINGS, true);
  assert.deepEqual(withInviter, { personalCommission: 7000, teamCommission: 3000, points: 2 });
});

test('MasterCard validation enforces prefix + Luhn checksum and masks PAN to last 4 digits', () => {
  const ok = validateMasterCardInput({
    cardHolder: 'نور الهدى علي',
    cardNumber: '5105 1051 0510 5100',
  });
  assert.equal(ok.valid, true);
  assert.equal(ok.cardLast4, '5100');
  assert.equal(ok.maskedCard, '**** **** **** 5100');

  const badLuhn = validateMasterCardInput({
    cardHolder: 'نور الهدى علي',
    cardNumber: '5425 1234 5678 9012',
  });
  assert.equal(badLuhn.valid, false);

  const visa = validateMasterCardInput({
    cardHolder: 'نور الهدى علي',
    cardNumber: '4111 1111 1111 1111',
  });
  assert.equal(visa.valid, false);
});

test('Payout summary reserves pending, accepted, transferring, and legacy payouts without minimum limit', () => {
  const payouts = [
    { amount: 7000, status: 'قيد المراجعة' },
    { amount: 14000, status: 'مقبول' },
    { amount: 3000, status: 'قيد التحويل' },
    { amount: 6000, status: 'طلب جديد' },
    { amount: 15000, status: 'تم التحويل' },
    { amount: 10000, status: 'مرفوض' },
  ] as PayoutRequest[];

  const summary = calcPartnerPayoutSummary(
    { balanceDue: 70000, balancePaid: 15000, pointsBalance: 20, rewardClaimedTotal: 0 },
    payouts,
  );
  assert.equal(summary.pendingPayouts, 30000);
  assert.equal(summary.paidPayouts, 15000);
  assert.equal(summary.availableBalance, 25000);

  // Small available balance (< 50,000 IQD) remains withdrawable because minWithdrawal is 0
  assert.equal(DEFAULT_PARTNER_PROGRAM_SETTINGS.minWithdrawal, 0);
});

test('Reward claim enforces points threshold and 250,000 IQD cap', () => {
  const tier20 = DEFAULT_PARTNER_PROGRAM_SETTINGS.rewardTiers[0];
  const ok = canClaimRewardTier({
    pointsBalance: 20,
    rewardClaimedTotal: 0,
    pendingRewardsAmount: 0,
    tier: tier20,
    rewardCap: 250000,
  });
  assert.equal(ok.allowed, true);

  const overCap = canClaimRewardTier({
    pointsBalance: 250,
    rewardClaimedTotal: 240000,
    pendingRewardsAmount: 0,
    tier: tier20,
    rewardCap: 250000,
  });
  assert.equal(overCap.allowed, false);
});

test('Duplicate phone detection and Admin profit formula compute accurately', () => {
  const orders = [
    {
      customerPhone: '0770 111 2233',
      status: 'delivered',
      qty: 1,
      unitPrice: 50000,
      shippingFee: 3000,
      settledPersonalAmount: 7000,
      settledTeamAmount: 0,
    },
    {
      customerPhone: '٠٧٧٠١١١٢٢٣٣',
      status: 'delivered',
      qty: 1,
      unitPrice: 50000,
      shippingFee: 5000,
      settledPersonalAmount: 7000,
      settledTeamAmount: 3000,
    },
    {
      customerPhone: '0780 999 8877',
      status: 'cancelled',
      qty: 1,
      unitPrice: 50000,
      shippingFee: 3000,
      settledPersonalAmount: 0,
      settledTeamAmount: 0,
    },
  ] as Order[];

  const dupes = computeDuplicatePhones(orders);
  assert.equal(dupes.get('07701112233'), 2);
  assert.equal(dupes.get('07809998877'), 1);

  const metrics = computeAdminProfitMetrics({
    orders,
    privateSettings: DEFAULT_PRIVATE_SETTINGS,
    rewardsPaidTotal: 0,
  });
  // Direct order profit: 50,000 - 17,000 - 7,000 = 26,000
  // Team order profit: 50,000 - 17,000 - 7,000 - 3,000 = 23,000
  // Total = 49,000
  assert.equal(metrics.productRevenue, 100000);
  assert.equal(metrics.internalCostTotal, 34000);
  assert.equal(metrics.netOperatingProfit, 49000);
});

test('Team growth funnel stats compute Stage 7 repeat orders and conversion rates from real L1 data only', () => {
  const members = [
    { uid: 'm1', status: 'active', visits: 12 },
    { uid: 'm2', status: 'active', visits: 0 },
  ] as PartnerPublic[];
  const orders = [
    { partnerId: 'm1', status: 'delivered', commissionSettled: true, settledTeamAmount: 3000 },
    { partnerId: 'm1', status: 'delivered', commissionSettled: true, settledTeamAmount: 3000 },
    { partnerId: 'm1', status: 'new', commissionSettled: false, settledTeamAmount: 0 },
  ] as Order[];

  const stats = computeGrowthFunnelStats({
    inviteVisits: 10,
    teamMembers: members,
    teamOrders: orders,
    teamCommissionRate: 3000,
  });

  assert.equal(stats.signupsCount, 2);
  assert.equal(stats.activeMembersCount, 1);
  assert.equal(stats.membersWithFirstDeliveredCount, 1);
  assert.equal(stats.repeatDeliveredMembersCount, 1);
  assert.equal(stats.teamDeliveredCount, 2);
  assert.equal(stats.earnedTeamCommission, 6000);
  assert.equal(stats.clickToSignupRate, 20);
  assert.equal(stats.inviteToActiveRate, 10);
  assert.equal(stats.signupToFirstDeliveredRate, 50);

  const prompts = getGrowthCoachingPrompts(
    stats,
    'https://example.com/#/join?invite=TEST',
    'https://example.com/#/store/test',
  );
  assert.ok(prompts.some((p) => p.id === 'repeat-orders'));
  assert.ok(!prompts.some((p) => p.shareText.includes('50,000') || p.shareText.includes('٥٠,٠٠٠')));

  const preRepeatPrompts = getGrowthCoachingPrompts(
    { ...stats, repeatDeliveredMembersCount: 0 },
    'https://example.com/#/join?invite=TEST',
    'https://example.com/#/store/test',
  );
  assert.ok(preRepeatPrompts.some((p) => p.id === 'after-first-order'));
});

test('Manual partner order validation normalizes Iraqi numbers and rejects missing address or invalid qty', () => {
  const valid = validateManualOrderInput({
    customerName: 'زينب علي حسن',
    customerPhone: '٠٧٧٠ ١٢٣ ٤٥٦٧',
    altPhone: '0780 999 8877',
    gov: 'بغداد',
    area: 'الكرادة',
    landmark: 'قرب ساحة كهرمانة',
    qty: 2,
  });
  assert.equal(valid.valid, true);
  assert.equal(valid.normalizedPhone, '07701234567');
  assert.equal(valid.normalizedAltPhone, '07809998877');

  const baghdadTotal = calcOrderTotalAmount(2, 'بغداد', DEFAULT_PUBLIC_SETTINGS);
  assert.equal(baghdadTotal.totalAmount, 103000);

  const invalid = validateManualOrderInput({
    customerName: 'زينب',
    customerPhone: '06701234567',
    altPhone: '0770',
    gov: '',
    area: 'أ',
    landmark: 'ش',
    qty: 6,
  });
  assert.equal(invalid.valid, false);
  assert.ok(invalid.errors.customerName);
  assert.ok(invalid.errors.customerPhone);
  assert.ok(invalid.errors.altPhone);
  assert.ok(invalid.errors.gov);
  assert.ok(invalid.errors.area);
  assert.ok(invalid.errors.landmark);
  assert.ok(invalid.errors.qty);
});



