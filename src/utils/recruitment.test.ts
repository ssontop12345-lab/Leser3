import test from 'node:test';
import assert from 'node:assert/strict';
import type { StorageLike } from './attribution';
import {
  buildSupervisorCode,
  buildSupervisorDirectPartnerSummaries,
  buildSupervisorTeamOrderSummaries,
  calcOrderCommissionsWithSupervisor,
  calcRecipientPayoutSummary,
  clearStoredSupervisorReferral,
  computeSupervisorFunnelStats,
  computeSupervisorPeriodStats,
  DEFAULT_SUPERVISOR_COMMISSION,
  evaluateSupervisorInviteEligibility,
  generateSupervisorInviteToken,
  getValidStoredSupervisorReferral,
  resolveSupervisorAttributionOutcome,
  saveFirstValidSupervisorReferral,
} from './recruitment';
import { computeAdminProfitMetrics } from './calculations';
import {
  DEFAULT_PARTNER_PROGRAM_SETTINGS,
  DEFAULT_PRIVATE_SETTINGS,
} from '../data/defaults';
import type {
  LedgerEntry,
  Order,
  PartnerPublic,
  PayoutRequest,
  RecruitmentFunnelEvent,
  RecruitmentReferral,
  RecruitmentSupervisor,
  SupervisorPublic,
} from '../types';

function createMemoryStorage(): StorageLike {
  const map = new Map<string, string>();
  return {
    getItem: (k) => map.get(k) ?? null,
    setItem: (k, v) => {
      map.set(k, v);
    },
    removeItem: (k) => {
      map.delete(k);
    },
  };
}

test('Supervisor first-valid referral keeps initial supervisor within window and expires cleanly', () => {
  const storage = createMemoryStorage();
  const t0 = new Date('2026-10-01T10:00:00Z').getTime();

  const first = saveFirstValidSupervisorReferral(
    { supervisorUid: 'sup_1', supervisorCode: 'SUP-ONE', attributionDays: 30 },
    storage,
    t0,
  );
  assert.equal(first?.supervisorUid, 'sup_1');

  // Second supervisor link during active window must NOT overwrite first-valid attribution
  const second = saveFirstValidSupervisorReferral(
    { supervisorUid: 'sup_2', supervisorCode: 'SUP-TWO', attributionDays: 30 },
    storage,
    t0 + 2 * 86_400_000,
  );
  assert.equal(second?.supervisorUid, 'sup_1');

  // After 31 days it expires and allows new attribution
  const expired = getValidStoredSupervisorReferral(storage, t0 + 31 * 86_400_000);
  assert.equal(expired, null);

  const afterExpiry = saveFirstValidSupervisorReferral(
    { supervisorUid: 'sup_2', supervisorCode: 'SUP-TWO', attributionDays: 15 },
    storage,
    t0 + 31 * 86_400_000,
  );
  assert.equal(afterExpiry?.supervisorUid, 'sup_2');

  clearStoredSupervisorReferral(storage);
  assert.equal(getValidStoredSupervisorReferral(storage, t0 + 32 * 86_400_000), null);
});

test('Supervisor attribution rejects paused supervisor, disabled link, self-referral, existing partner, and conflicting attribution', () => {
  const activeSup: SupervisorPublic = {
    uid: 'sup_1',
    displayName: 'مشرفة نور',
    code: 'SUP-NOUR',
    status: 'active',
    linkActive: true,
    linkVisits: 0,
  };

  assert.deepEqual(
    resolveSupervisorAttributionOutcome({
      candidate: activeSup,
      currentUserUid: 'new_user_1',
      hasExistingPartnerAccount: false,
    }),
    { accepted: true, supervisor: activeSup },
  );

  assert.equal(
    resolveSupervisorAttributionOutcome({ candidate: null }).accepted,
    false,
  );
  const checkRejected = (
    res: ReturnType<typeof resolveSupervisorAttributionOutcome>,
    expectedReason: string,
  ) => {
    assert.equal(res.accepted, false);
    if (!res.accepted) {
      assert.equal(res.reason, expectedReason);
    }
  };

  checkRejected(
    resolveSupervisorAttributionOutcome({
      candidate: { ...activeSup, status: 'paused' },
    }),
    'supervisor_paused',
  );
  checkRejected(
    resolveSupervisorAttributionOutcome({
      candidate: { ...activeSup, linkActive: false },
    }),
    'link_disabled',
  );
  checkRejected(
    resolveSupervisorAttributionOutcome({
      candidate: activeSup,
      currentUserUid: 'sup_1',
    }),
    'self_referral',
  );
  checkRejected(
    resolveSupervisorAttributionOutcome({
      candidate: activeSup,
      currentUserUid: 'partner_99',
      hasExistingPartnerAccount: true,
    }),
    'already_registered',
  );
  checkRejected(
    resolveSupervisorAttributionOutcome({
      candidate: activeSup,
      currentUserUid: 'partner_99',
      existingPartnerAttributionUid: 'sup_other',
    }),
    'conflict_existing_attribution',
  );
});

test('Mandatory commission substitution: supervisor 5,000 replaces L1 team 3,000 with zero stacking, keeps partner 7,000 + 2 pts', () => {
  // Supervisor-recruited partner delivered order -> 7,000 personal + 5,000 supervisor + 0 L1 team + 2 pts
  const supSettled = calcOrderCommissionsWithSupervisor({
    orderStatus: 'delivered',
    hasPartner: true,
    hasInviter: true, // even if somehow checked, supervisor takes precedence and blocks 3,000 stacking
    hasValidSupervisor: true,
    partnerSettings: {
      ...DEFAULT_PARTNER_PROGRAM_SETTINGS,
      commissionSupervisor: DEFAULT_SUPERVISOR_COMMISSION,
    },
  });
  assert.deepEqual(supSettled, {
    personalCommission: 7000,
    teamCommission: 0,
    supervisorCommission: 5000,
    points: 2,
  });

  // Normal L1 team invited partner delivered order (no supervisor) -> 7,000 + 3,000 + 0 + 2 pts
  const l1Settled = calcOrderCommissionsWithSupervisor({
    orderStatus: 'delivered',
    hasPartner: true,
    hasInviter: true,
    hasValidSupervisor: false,
    partnerSettings: DEFAULT_PARTNER_PROGRAM_SETTINGS,
  });
  assert.deepEqual(l1Settled, {
    personalCommission: 7000,
    teamCommission: 3000,
    supervisorCommission: 0,
    points: 2,
  });

  // Configurable future rate (e.g., Admin raises future supervisor commission to 6,000)
  const customRate = calcOrderCommissionsWithSupervisor({
    orderStatus: 'delivered',
    hasPartner: true,
    hasInviter: false,
    hasValidSupervisor: true,
    partnerSettings: {
      ...DEFAULT_PARTNER_PROGRAM_SETTINGS,
      commissionSupervisor: 6000,
    },
  });
  assert.equal(customRate.supervisorCommission, 6000);
  assert.equal(customRate.teamCommission, 0);

  // Zero commission on cancelled/returned/undelivered orders
  for (const status of ['new', 'awaiting_confirm', 'confirmed', 'preparing', 'shipped', 'cancelled', 'returned'] as const) {
    const nonDelivered = calcOrderCommissionsWithSupervisor({
      orderStatus: status,
      hasPartner: true,
      hasInviter: false,
      hasValidSupervisor: true,
      partnerSettings: DEFAULT_PARTNER_PROGRAM_SETTINGS,
    });
    assert.deepEqual(nonDelivered, {
      personalCommission: 0,
      teamCommission: 0,
      supervisorCommission: 0,
      points: 0,
    });
  }
});

test('Admin profit metrics accurately deduct settled supervisor commissions', () => {
  const orders = [
    {
      customerPhone: '07701234567',
      status: 'delivered',
      qty: 1,
      unitPrice: 50000,
      shippingFee: 3000,
      settledPersonalAmount: 7000,
      settledTeamAmount: 0,
      settledSupervisorAmount: 5000,
    },
  ] as Order[];

  const metrics = computeAdminProfitMetrics({
    orders,
    privateSettings: DEFAULT_PRIVATE_SETTINGS,
    rewardsPaidTotal: 0,
  });
  // 50,000 - 17,000 - 7,000 - 5,000 = 21,000
  assert.equal(metrics.supervisorCommissionsTotal, 5000);
  assert.equal(metrics.netOperatingProfit, 21000);
});

test('9-stage funnel safely handles zero denominators (returns null) and computes real stage conversions', () => {
  const nowMs = new Date('2026-10-15T12:00:00Z').getTime();

  const emptyFunnel = computeSupervisorFunnelStats({
    supervisorUid: 'sup_1',
    supervisorLinkVisits: 0,
    recruits: [],
    funnelEvents: [],
    period: 'all',
    nowMs,
  });
  assert.equal(emptyFunnel.linkToSignupRate, null);
  assert.equal(emptyFunnel.signupToDashboardRate, null);
  assert.equal(emptyFunnel.signupToFirstDeliveredRate, null);
  assert.equal(emptyFunnel.stages.length, 9);
  assert.equal(emptyFunnel.stages[0].count, 0);

  const recruits: PartnerPublic[] = [
    {
      uid: 'p1',
      displayName: 'سارة علي',
      slug: 'sara',
      code: 'LB3-SARA',
      gov: 'بغداد',
      status: 'active',
      supervisorUid: 'sup_1',
      supervisorCode: 'SUP-ONE',
      visits: 5,
      inviteVisits: 0,
      firstDeliveredAt: new Date('2026-10-14T10:00:00Z'),
      supervisorDeliveredCount: 2,
      createdAt: new Date('2026-10-10T10:00:00Z'),
    },
    {
      uid: 'p2',
      displayName: 'زهراء حسن',
      slug: 'zahraa',
      code: 'LB3-ZAHR',
      gov: 'البصرة',
      status: 'active',
      supervisorUid: 'sup_1',
      supervisorCode: 'SUP-ONE',
      visits: 0,
      inviteVisits: 0,
      createdAt: new Date('2026-10-12T10:00:00Z'),
    },
  ];

  const events: RecruitmentFunnelEvent[] = [
    { id: 'e1', supervisorUid: 'sup_1', stage: 'link_open', actorKey: 'v1', createdAt: new Date('2026-10-10T09:00:00Z') },
    { id: 'e2', supervisorUid: 'sup_1', stage: 'link_open', actorKey: 'v2', createdAt: new Date('2026-10-10T09:30:00Z') },
    { id: 'e3', supervisorUid: 'sup_1', stage: 'link_open', actorKey: 'v3', createdAt: new Date('2026-10-12T09:00:00Z') },
    { id: 'e4', supervisorUid: 'sup_1', stage: 'link_open', actorKey: 'v4', createdAt: new Date('2026-10-12T09:10:00Z') },
    { id: 'e5', supervisorUid: 'sup_1', stage: 'dashboard_visit', actorKey: 'p1', partnerUid: 'p1', createdAt: new Date('2026-10-10T11:00:00Z') },
  ];

  const funnel = computeSupervisorFunnelStats({
    supervisorUid: 'sup_1',
    supervisorLinkVisits: 4,
    recruits,
    funnelEvents: events,
    period: 'all',
    nowMs,
  });

  assert.equal(funnel.stages[0].count, 4); // link_open
  assert.equal(funnel.stages[4].count, 2); // signup_complete
  assert.equal(funnel.stages[5].count, 1); // dashboard_visit
  assert.equal(funnel.stages[8].count, 1); // first_order_delivered
  assert.equal(funnel.linkToSignupRate, 50);
  assert.equal(funnel.signupToDashboardRate, 50);
  assert.equal(funnel.signupToFirstDeliveredRate, 50);
});

test('Direct partner summary strips PII and computes earned commissions & period stats accurately', () => {
  const nowMs = new Date('2026-10-15T12:00:00Z').getTime();
  const supervisor: RecruitmentSupervisor = {
    uid: 'sup_1',
    displayName: 'أميرة محمد',
    email: 'amira@example.com',
    code: buildSupervisorCode('Amira', 'sup_1'),
    status: 'active',
    linkActive: true,
    linkVisits: 10,
    recruitsCount: 1,
    deliveredOrdersCount: 2,
    balanceDue: 10000,
    balancePending: 0,
    balancePaid: 0,
    reversedTotal: 0,
  };

  const recruits: PartnerPublic[] = [
    {
      uid: 'p1',
      displayName: 'مريم كريم',
      slug: 'mariam',
      code: 'LB3-MARIAM',
      gov: 'بغداد',
      status: 'active',
      supervisorUid: 'sup_1',
      supervisorCode: supervisor.code,
      visits: 8,
      inviteVisits: 0,
      firstDeliveredAt: new Date('2026-10-14T10:00:00Z'),
      lastActivityAt: new Date('2026-10-15T08:00:00Z'),
      supervisorDeliveredCount: 2,
      createdAt: new Date('2026-10-13T10:00:00Z'),
    },
  ];

  const referrals: RecruitmentReferral[] = [
    {
      id: 'p1',
      partnerUid: 'p1',
      partnerName: 'مريم كريم',
      supervisorUid: 'sup_1',
      supervisorCode: supervisor.code,
      source: 'link',
      joinedAt: new Date('2026-10-13T10:00:00Z'),
    },
  ];

  const ledger: LedgerEntry[] = [
    {
      id: 'comm_o1_supervisor',
      orderId: 'o1',
      orderCode: 'LB-1001',
      partnerId: 'sup_1',
      sourcePartnerId: 'p1',
      sourcePartnerName: 'مريم كريم',
      kind: 'supervisor_commission',
      amount: 5000,
      pointsDelta: 0,
      reason: 'عمولة استقطاب',
      status: 'credited',
      createdAt: new Date('2026-10-14T10:00:00Z'),
    },
    {
      id: 'comm_o2_supervisor',
      orderId: 'o2',
      orderCode: 'LB-1002',
      partnerId: 'sup_1',
      sourcePartnerId: 'p1',
      sourcePartnerName: 'مريم كريم',
      kind: 'supervisor_commission',
      amount: 5000,
      pointsDelta: 0,
      reason: 'عمولة استقطاب',
      status: 'credited',
      createdAt: new Date('2026-10-15T08:00:00Z'),
    },
  ];

  const payouts: PayoutRequest[] = [
    {
      id: 'wd_1',
      partnerId: 'sup_1',
      partnerName: 'أميرة محمد',
      recipientType: 'supervisor',
      amount: 5000,
      method: 'mastercard',
      cardHolder: 'AMIRA',
      cardLast4: '5100',
      maskedCard: '**** **** **** 5100',
      status: 'قيد المراجعة',
    },
  ];

  const rows = buildSupervisorDirectPartnerSummaries({
    supervisorUid: 'sup_1',
    recruits,
    referrals,
    ledger,
  });

  assert.equal(rows.length, 1);
  assert.equal(rows[0].displayName, 'مريم كريم');
  assert.equal(rows[0].firstOrderDelivered, true);
  assert.equal(rows[0].deliveredOrdersCount, 2);
  assert.equal(rows[0].earnedSupervisorCommission, 10000);
  // Strict PII check: summary keys never carry phone/email/customer fields
  assert.equal('phone' in rows[0], false);
  assert.equal('email' in rows[0], false);

  const todayStats = computeSupervisorPeriodStats({
    supervisor,
    recruits,
    referrals,
    ledger,
    payouts,
    funnelEvents: [],
    period: 'today',
    nowMs,
  });
  assert.equal(todayStats.earnedCommission, 5000);
  assert.equal(todayStats.deliveredOrdersCount, 1);

  const payoutSummary = calcRecipientPayoutSummary(supervisor, payouts);
  assert.equal(payoutSummary.pendingPayouts, 5000);
  assert.equal(payoutSummary.availableBalance, 5000);
});

test('Supervisor invite tokens are unguessable and eligibility enforces expiry, usage, email restriction, and role mutual exclusivity', () => {
  const token1 = generateSupervisorInviteToken();
  const token2 = generateSupervisorInviteToken();
  assert.notEqual(token1, token2);
  assert.match(token1, /^inv_[a-zA-Z0-9_-]{24}$/);

  const nowMs = new Date('2026-10-15T12:00:00Z').getTime();
  const activeInvite = {
    revoked: false,
    expiresAt: new Date('2026-10-20T12:00:00Z'),
    maxUses: 1,
    usedCount: 0,
  };

  assert.deepEqual(
    evaluateSupervisorInviteEligibility({
      invitePublic: activeInvite,
      invitePrivate: { restrictedEmail: 'NewSup@gmail.com' },
      userEmail: 'newsup@gmail.com',
      nowMs,
    }),
    { valid: true },
  );

  // Existing SalesPartner MUST NOT be auto-converted — requires admin review
  assert.deepEqual(
    evaluateSupervisorInviteEligibility({
      invitePublic: activeInvite,
      userEmail: 'partner@gmail.com',
      hasExistingPartnerAccount: true,
      nowMs,
    }),
    { valid: false, reason: 'existing_partner' },
  );

  // Already a supervisor
  assert.deepEqual(
    evaluateSupervisorInviteEligibility({
      invitePublic: activeInvite,
      userEmail: 'sup@gmail.com',
      hasExistingSupervisorAccount: true,
      nowMs,
    }),
    { valid: false, reason: 'already_supervisor' },
  );

  // Primary Admin cannot redeem invite
  assert.deepEqual(
    evaluateSupervisorInviteEligibility({
      invitePublic: activeInvite,
      userEmail: 'u8t5u7i9@gmail.com',
      isAdmin: true,
      nowMs,
    }),
    { valid: false, reason: 'admin_account' },
  );

  // Expired, revoked, exhausted, email mismatch
  assert.deepEqual(
    evaluateSupervisorInviteEligibility({
      invitePublic: { ...activeInvite, expiresAt: new Date('2026-10-10T12:00:00Z') },
      nowMs,
    }),
    { valid: false, reason: 'expired' },
  );
  assert.deepEqual(
    evaluateSupervisorInviteEligibility({
      invitePublic: { ...activeInvite, revoked: true },
      nowMs,
    }),
    { valid: false, reason: 'revoked' },
  );
  assert.deepEqual(
    evaluateSupervisorInviteEligibility({
      invitePublic: { ...activeInvite, usedCount: 1 },
      nowMs,
    }),
    { valid: false, reason: 'exhausted' },
  );
  assert.deepEqual(
    evaluateSupervisorInviteEligibility({
      invitePublic: activeInvite,
      invitePrivate: { restrictedEmail: 'invited@gmail.com' },
      userEmail: 'other@gmail.com',
      nowMs,
    }),
    { valid: false, reason: 'email_mismatch' },
  );
});

test('Anonymized team order summaries strip all customer PII and track successful vs reversed orders', () => {
  const recruits: PartnerPublic[] = [
    {
      uid: 'p1',
      displayName: 'رنا جاسم',
      slug: 'rana',
      code: 'LB3-RANA',
      gov: 'بغداد',
      status: 'active',
      supervisorUid: 'sup_1',
      visits: 2,
      inviteVisits: 0,
    },
  ];

  const ledger: LedgerEntry[] = [
    {
      id: 'comm_ord1_supervisor',
      orderId: 'ord1',
      orderCode: 'LB-2001',
      partnerId: 'sup_1',
      sourcePartnerId: 'p1',
      sourcePartnerName: 'رنا جاسم',
      orderQty: 2,
      orderGov: 'بغداد',
      kind: 'supervisor_commission',
      amount: 5000,
      pointsDelta: 0,
      reason: 'عمولة استقطاب',
      status: 'credited',
      createdAt: new Date('2026-10-14T10:00:00Z'),
    },
    {
      id: 'comm_ord2_supervisor',
      orderId: 'ord2',
      orderCode: 'LB-2002',
      partnerId: 'sup_1',
      sourcePartnerId: 'p1',
      sourcePartnerName: 'رنا جاسم',
      orderQty: 1,
      orderGov: 'أربيل',
      kind: 'supervisor_commission',
      amount: 5000,
      pointsDelta: 0,
      reason: 'عمولة استقطاب',
      status: 'credited',
      createdAt: new Date('2026-10-15T10:00:00Z'),
    },
    {
      id: 'rev_ord2_s',
      orderId: 'ord2',
      orderCode: 'LB-2002',
      partnerId: 'sup_1',
      sourcePartnerId: 'p1',
      sourcePartnerName: 'رنا جاسم',
      kind: 'supervisor_reversal',
      amount: -5000,
      pointsDelta: 0,
      reason: 'عكس طلب مرتجع',
      status: 'reversed',
      createdAt: new Date('2026-10-16T10:00:00Z'),
    },
  ];

  const orders = buildSupervisorTeamOrderSummaries({
    supervisorUid: 'sup_1',
    ledger,
    recruits,
  });

  assert.equal(orders.length, 2);
  const ord2 = orders.find((o) => o.orderCode === 'LB-2002');
  const ord1 = orders.find((o) => o.orderCode === 'LB-2001');
  assert.equal(ord2?.status, 'reversed');
  assert.equal(ord2?.commissionAmount, 0);
  assert.equal(ord1?.status, 'successful');
  assert.equal(ord1?.commissionAmount, 5000);
  assert.equal(ord1?.qty, 2);
  assert.equal(ord1?.gov, 'بغداد');
  assert.equal('customerName' in (ord1 ?? {}), false);
  assert.equal('customerPhone' in (ord1 ?? {}), false);
  assert.equal('landmark' in (ord1 ?? {}), false);
});

