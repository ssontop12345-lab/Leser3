import test from 'node:test';
import assert from 'node:assert/strict';
import {
  buildPartnerPhase2Context,
  buildPartnerSuccessPlan,
  resolvePartnerSuccessAccess,
  summarizeMarketingLibrary,
} from './partnerSuccess';
import {
  DEFAULT_PARTNER_PROGRAM_SETTINGS,
  DEFAULT_PUBLIC_SETTINGS,
} from '../data/defaults';
import type { MarketingAsset, Order, PayoutRequest, SalesPartner } from '../types';

function makePartner(overrides: Partial<SalesPartner> = {}): SalesPartner {
  return {
    uid: 'p_test_1',
    displayName: 'نور الهدى علي',
    email: 'noor@example.com',
    phone: '07701234567',
    gov: 'بغداد',
    slug: 'noor-p1',
    code: 'LB3-NOOR01',
    role: 'partner',
    status: 'active',
    referredByUid: null,
    supervisorUid: null,
    supervisorCode: null,
    visits: 0,
    inviteVisits: 0,
    balanceDue: 0,
    balancePending: 0,
    balancePaid: 0,
    pointsBalance: 0,
    rewardClaimedTotal: 0,
    onboardingCompleted: false,
    createdAt: '2026-12-01T10:00:00Z',
    updatedAt: '2026-12-01T10:00:00Z',
    ...overrides,
  };
}

function makeOrder(overrides: Partial<Order> = {}): Order {
  return {
    id: 'ord_1',
    orderCode: 'LB-1001',
    customerName: 'سارة كريم',
    customerPhone: '07709998877',
    gov: 'بغداد',
    area: 'المنصور',
    landmark: 'قرب مول المنصور',
    qty: 1,
    unitPrice: 50000,
    shippingFee: 3000,
    totalAmount: 53000,
    sourceType: 'partner_link',
    sourceLabel: 'رابط الشريكة',
    sourceCode: 'LB3-NOOR01',
    partnerId: 'p_test_1',
    inviterUid: null,
    supervisorUid: null,
    status: 'new',
    commissionSettled: false,
    settledPersonalAmount: 0,
    settledTeamAmount: 0,
    settledSupervisorAmount: 0,
    pointsAwarded: 0,
    createdAt: '2026-12-02T10:00:00Z',
    updatedAt: '2026-12-02T10:00:00Z',
    ...overrides,
  };
}

test('resolvePartnerSuccessAccess enforces strict separation between guest, supervisor, admin, paused partner, and active partner', () => {
  const guest = resolvePartnerSuccessAccess({
    isAuthenticated: false,
    isAdmin: false,
    partnerAccount: null,
    supervisorAccount: null,
  });
  assert.equal(guest.canAccessPartnerSuccessCenter, false);
  assert.equal(guest.redirectSuggestedTo, '/partner/login');

  const supervisor = resolvePartnerSuccessAccess({
    isAuthenticated: true,
    isAdmin: false,
    partnerAccount: null,
    supervisorAccount: { uid: 'sup_1', status: 'active' },
  });
  assert.equal(supervisor.effectiveRole, 'supervisor');
  assert.equal(supervisor.canAccessPartnerSuccessCenter, false);
  assert.equal(supervisor.redirectSuggestedTo, '/supervisor');

  const adminOnly = resolvePartnerSuccessAccess({
    isAuthenticated: true,
    isAdmin: true,
    partnerAccount: null,
    supervisorAccount: null,
  });
  assert.equal(adminOnly.effectiveRole, 'admin');
  assert.equal(adminOnly.canAccessPartnerSuccessCenter, false);
  assert.equal(adminOnly.redirectSuggestedTo, '/admin');

  const pausedPartner = resolvePartnerSuccessAccess({
    isAuthenticated: true,
    isAdmin: false,
    partnerAccount: { uid: 'p_1', status: 'paused' },
    supervisorAccount: null,
  });
  assert.equal(pausedPartner.canAccessPartnerSuccessCenter, true);
  assert.equal(pausedPartner.isPausedPartner, true);
  assert.equal(pausedPartner.canPromoteTeam, false);
  assert.equal(pausedPartner.canSubmitOrdersOrPayouts, false);

  const activePartner = resolvePartnerSuccessAccess({
    isAuthenticated: true,
    isAdmin: false,
    partnerAccount: { uid: 'p_1', status: 'active' },
    supervisorAccount: null,
  });
  assert.equal(activePartner.canAccessPartnerSuccessCenter, true);
  assert.equal(activePartner.isPausedPartner, false);
  assert.equal(activePartner.canPromoteTeam, true);
});

test('Partner Success Center adapts cleanly across all 4 stages with real-data metrics only', () => {
  // 1. New partner: 0 visits, 0 orders, no onboarding/checklist
  const newPlan = buildPartnerSuccessPlan({
    partner: makePartner(),
    personalOrders: [],
    publicSettings: DEFAULT_PUBLIC_SETTINGS,
    partnerSettings: DEFAULT_PARTNER_PROGRAM_SETTINGS,
    originPrefix: 'https://example.com/',
  });
  assert.equal(newPlan.stage, 'new');
  assert.equal(newPlan.primaryAction.stepNumber, 1);
  assert.equal(newPlan.primaryAction.ctaTo, '/how-to-use');
  assert.equal(newPlan.metrics.visitsCount, 0);
  assert.equal(newPlan.metrics.personalOrdersCount, 0);
  assert.equal(newPlan.storeLink, 'https://example.com/#/store/noor-p1');
  assert.equal(newPlan.celebration, null);

  // 2. Not started: viewed product guide, 0 orders -> moves primary action to marketing kit
  const notStartedPlan = buildPartnerSuccessPlan({
    partner: makePartner({ onboardingCompleted: true }),
    personalOrders: [],
    checklistFlags: { viewedProductGuide: true },
    publicSettings: DEFAULT_PUBLIC_SETTINGS,
    partnerSettings: DEFAULT_PARTNER_PROGRAM_SETTINGS,
  });
  assert.equal(notStartedPlan.stage, 'not_started');
  assert.equal(notStartedPlan.primaryAction.stepNumber, 2);
  assert.equal(notStartedPlan.primaryAction.ctaTo, '/partner/marketing');

  // 2b. Not started with store visits > 0 & marketing+link checked -> focuses on replies to convert visitors
  const visitsNoOrdersPlan = buildPartnerSuccessPlan({
    partner: makePartner({ visits: 14, onboardingCompleted: true }),
    personalOrders: [],
    checklistFlags: { viewedProductGuide: true, openedMarketing: true, copiedStoreLink: true },
    publicSettings: DEFAULT_PUBLIC_SETTINGS,
    partnerSettings: DEFAULT_PARTNER_PROGRAM_SETTINGS,
  });
  assert.equal(visitsNoOrdersPlan.stage, 'not_started');
  assert.equal(visitsNoOrdersPlan.primaryAction.stepNumber, 4);
  assert.equal(visitsNoOrdersPlan.primaryAction.ctaTo, '/partner/marketing?category=reply');
  assert.ok(visitsNoOrdersPlan.primaryAction.reason.includes('14'));

  // 3. Has active orders, 0 delivered -> tracks orders and explains pending commission
  const hasOrdersPlan = buildPartnerSuccessPlan({
    partner: makePartner({ visits: 20 }),
    personalOrders: [makeOrder({ status: 'shipped' })],
    publicSettings: DEFAULT_PUBLIC_SETTINGS,
    partnerSettings: DEFAULT_PARTNER_PROGRAM_SETTINGS,
  });
  assert.equal(hasOrdersPlan.stage, 'has_orders');
  assert.equal(hasOrdersPlan.primaryAction.stepNumber, 5);
  assert.equal(hasOrdersPlan.primaryAction.ctaTo, '/partner/orders');
  assert.equal(hasOrdersPlan.metrics.pendingOrdersCount, 1);
  assert.equal(hasOrdersPlan.metrics.deliveredCount, 0);
  assert.equal(hasOrdersPlan.metrics.pendingCommissionTotal, 7000);

  // 3b. Only cancelled orders -> coaches on replies & clear landmark confirmation
  const cancelledOnlyPlan = buildPartnerSuccessPlan({
    partner: makePartner({ visits: 20 }),
    personalOrders: [makeOrder({ status: 'cancelled' })],
    publicSettings: DEFAULT_PUBLIC_SETTINGS,
    partnerSettings: DEFAULT_PARTNER_PROGRAM_SETTINGS,
  });
  assert.equal(cancelledOnlyPlan.stage, 'has_orders');
  assert.equal(cancelledOnlyPlan.primaryAction.stepNumber, 4);
  assert.equal(cancelledOnlyPlan.primaryAction.ctaTo, '/partner/marketing?category=reply');

  // 4. First delivered sale completed -> celebration + wallet withdrawal / repeat guidance
  const deliveredOrder = makeOrder({
    status: 'delivered',
    commissionSettled: true,
    settledPersonalAmount: 7000,
    pointsAwarded: 2,
  });
  const firstSalePlan = buildPartnerSuccessPlan({
    partner: makePartner({
      visits: 25,
      balanceDue: 7000,
      pointsBalance: 2,
    }),
    personalOrders: [deliveredOrder],
    payouts: [] as PayoutRequest[],
    publicSettings: DEFAULT_PUBLIC_SETTINGS,
    partnerSettings: DEFAULT_PARTNER_PROGRAM_SETTINGS,
  });
  assert.equal(firstSalePlan.stage, 'first_sale_done');
  assert.equal(firstSalePlan.primaryAction.ctaTo, '/partner/earnings');
  assert.ok(firstSalePlan.celebration?.show);
  assert.equal(firstSalePlan.celebration?.teamOptionAllowed, true);
  assert.equal(firstSalePlan.celebration?.teamOptionTo, '/partner/team');
  assert.equal(firstSalePlan.metrics.availableBalance, 7000);
  assert.equal(firstSalePlan.metrics.nextRewardRemainingPoints, 18);

  const phase2Ctx = buildPartnerPhase2Context(
    makePartner({ visits: 25 }),
    firstSalePlan,
  );
  assert.equal(phase2Ctx.stage, 'first_sale_done');
  assert.equal(phase2Ctx.hasDeliveredOrder, true);
});

test('5 practical steps link directly to real existing pages and reflect real library asset counts', () => {
  const remoteAssets: MarketingAsset[] = [
    {
      id: 'a1',
      title: 'صورة ١',
      category: 'product',
      active: true,
      sortOrder: 1,
    },
    {
      id: 'a2',
      title: 'فيديو ١',
      category: 'video',
      active: true,
      sortOrder: 2,
    },
    {
      id: 'a3',
      title: 'رد ١',
      category: 'reply',
      active: true,
      sortOrder: 3,
    },
    {
      id: 'a4',
      title: 'رد ٢',
      category: 'reply',
      active: true,
      sortOrder: 4,
    },
    {
      id: 'a5',
      title: 'مخفي',
      category: 'copy',
      active: false,
      sortOrder: 5,
    },
  ];
  const counts = summarizeMarketingLibrary(remoteAssets);
  assert.equal(counts.isRemoteSynced, true);
  assert.equal(counts.totalActive, 4);
  assert.equal(counts.imagesCount, 1);
  assert.equal(counts.videoCount, 1);
  assert.equal(counts.copyCount, 0);
  assert.equal(counts.replyCount, 2);

  const plan = buildPartnerSuccessPlan({
    partner: makePartner(),
    personalOrders: [],
    marketingAssets: remoteAssets,
    publicSettings: DEFAULT_PUBLIC_SETTINGS,
    partnerSettings: DEFAULT_PARTNER_PROGRAM_SETTINGS,
  });
  assert.equal(plan.steps.length, 5);
  assert.deepEqual(
    plan.steps.map((s) => s.primaryTo),
    [
      '/how-to-use',
      '/partner/marketing',
      '/partner/link',
      '/partner/marketing?category=reply',
      '/partner/orders',
    ],
  );
  assert.ok(plan.steps[1].realStatusLabel.includes('1 صورة'));
  assert.ok(plan.steps[3].realStatusLabel.includes('2 رد سريع'));
});

test('Paused partner receives explicit account-status primary action and cannot promote team', () => {
  const plan = buildPartnerSuccessPlan({
    partner: makePartner({ status: 'paused', balanceDue: 7000 }),
    personalOrders: [makeOrder({ status: 'delivered', commissionSettled: true, settledPersonalAmount: 7000 })],
    publicSettings: DEFAULT_PUBLIC_SETTINGS,
    partnerSettings: DEFAULT_PARTNER_PROGRAM_SETTINGS,
  });
  assert.equal(plan.primaryAction.ctaTo, '/partner/orders');
  assert.ok(plan.primaryAction.title.includes('موقوف'));
  assert.equal(plan.celebration?.teamOptionAllowed, false);
});
