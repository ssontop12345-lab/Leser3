import type { StorageLike } from './attribution';
import { clampAttributionDays, isRecordExpired } from './attribution';
import type {
  LedgerEntry,
  Order,
  PartnerProgramSettings,
  PartnerPublic,
  PayoutRequest,
  RecruitmentFunnelEvent,
  RecruitmentFunnelStage,
  RecruitmentPeriodFilter,
  RecruitmentReferral,
  RecruitmentSupervisor,
  SalesPartner,
  SupervisorInvite,
  SupervisorInvitePublic,
  SupervisorPublic,
} from '../types';
import { isDeliveredOrder, normalizeDateValue } from './calculations';

export const SUPERVISOR_REFERRAL_STORAGE_KEY = 'lb3_first_valid_supervisor_ref';
export const DEFAULT_SUPERVISOR_COMMISSION = 5000;
export const DEFAULT_SUPERVISOR_ATTRIBUTION_DAYS = 30;

export const RECRUITMENT_FUNNEL_STAGE_ORDER: RecruitmentFunnelStage[] = [
  'link_open',
  'landing_view',
  'cta_click',
  'signup_start',
  'signup_complete',
  'dashboard_visit',
  'marketing_view',
  'first_order_created',
  'first_order_delivered',
];

export const RECRUITMENT_FUNNEL_STAGE_LABELS: Record<
  RecruitmentFunnelStage,
  { title: string; subtitle: string }
> = {
  link_open: {
    title: 'فتح رابط الاستقطاب',
    subtitle: 'وصول الزائرة لصفحة الاستقطاب عبر رابط أو QR المشرف',
  },
  landing_view: {
    title: 'مشاهدة صفحة التعريف',
    subtitle: 'استعراض شرح العمل والعمولات والتفاصيل الأساسية',
  },
  cta_click: {
    title: 'الضغط على زر الانضمام',
    subtitle: 'انتقال الزائرة لبدء خطوة التسجيل كشريكة مبيعات',
  },
  signup_start: {
    title: 'بدء خطوة التسجيل',
    subtitle: 'فتح نموذج التسجيل بحساب Google وبيانات الشريكة',
  },
  signup_complete: {
    title: 'إكمال التسجيل بنجاح',
    subtitle: 'تفعيل حساب الشريكة وربطها مباشرة بالمشرف',
  },
  dashboard_visit: {
    title: 'دخول لوحة الشريكة',
    subtitle: 'زيارة لوحة الشريكة بعد تفعيل الحساب',
  },
  marketing_view: {
    title: 'مشاهدة مكتبة التسويق',
    subtitle: 'فتح مواد وصور ونصوص التسويق للبدء بالنشر',
  },
  first_order_created: {
    title: 'إنشاء أو استلام أول طلب',
    subtitle: 'تسجيل أول طلب من رابط البيع أو الطلب اليدوي',
  },
  first_order_delivered: {
    title: 'إتمام أول طلب مسلّم',
    subtitle: 'تحويل أول طلب إلى «تم التسليم والتحصيل»',
  },
};

export interface StoredSupervisorReferral {
  supervisorUid: string;
  supervisorCode: string;
  capturedAtMs: number;
  expiresAtMs: number;
}

function getBrowserLocalStorage(): StorageLike | null {
  try {
    if (typeof window !== 'undefined' && window.localStorage) {
      return window.localStorage;
    }
  } catch {
    return null;
  }
  return null;
}

export function buildSupervisorCode(name: string, uid: string): string {
  const cleanAscii = name
    .trim()
    .toUpperCase()
    .replace(/[^A-Z0-9]+/g, '')
    .slice(0, 4);
  const shortUid = uid.replace(/[^a-zA-Z0-9]/g, '').slice(0, 6).toUpperCase() || 'SUP';
  return cleanAscii.length >= 2 ? `SUP-${cleanAscii}-${shortUid.slice(0, 4)}` : `SUP-${shortUid}`;
}

export function generateSupervisorInviteToken(): string {
  const alphabet = 'ABCDEFGHJKLMNPQRSTUVWXYZabcdefghijkmnopqrstuvwxyz23456789';
  let suffix = '';
  if (typeof crypto !== 'undefined' && typeof crypto.getRandomValues === 'function') {
    const bytes = new Uint8Array(24);
    crypto.getRandomValues(bytes);
    for (let i = 0; i < bytes.length; i++) {
      suffix += alphabet[bytes[i] % alphabet.length];
    }
  } else {
    for (let i = 0; i < 24; i++) {
      suffix += alphabet[Math.floor(Math.random() * alphabet.length)];
    }
  }
  return `inv_${suffix}`;
}

export type SupervisorInviteRejectionReason =
  | 'not_found'
  | 'revoked'
  | 'expired'
  | 'exhausted'
  | 'email_mismatch'
  | 'existing_partner'
  | 'already_supervisor'
  | 'admin_account';

export type SupervisorInviteEligibilityResult =
  | { valid: true }
  | { valid: false; reason: SupervisorInviteRejectionReason };

export function isSupervisorInviteExpired(expiresAt: unknown, nowMs = Date.now()): boolean {
  const d = normalizeDateValue(expiresAt);
  if (d.getTime() === 0) return true;
  return nowMs >= d.getTime();
}

export function evaluateSupervisorInviteEligibility(params: {
  invitePublic: Pick<
    SupervisorInvitePublic,
    'revoked' | 'expiresAt' | 'maxUses' | 'usedCount'
  > | null;
  invitePrivate?: Pick<SupervisorInvite, 'restrictedEmail'> | null;
  userEmail?: string | null;
  hasExistingPartnerAccount?: boolean;
  hasExistingSupervisorAccount?: boolean;
  isAdmin?: boolean;
  nowMs?: number;
}): SupervisorInviteEligibilityResult {
  const {
    invitePublic,
    invitePrivate,
    userEmail,
    hasExistingPartnerAccount = false,
    hasExistingSupervisorAccount = false,
    isAdmin = false,
    nowMs = Date.now(),
  } = params;

  if (!invitePublic) {
    return { valid: false, reason: 'not_found' };
  }
  if (invitePublic.revoked) {
    return { valid: false, reason: 'revoked' };
  }
  if (isSupervisorInviteExpired(invitePublic.expiresAt, nowMs)) {
    return { valid: false, reason: 'expired' };
  }
  if ((invitePublic.usedCount ?? 0) >= (invitePublic.maxUses ?? 1)) {
    return { valid: false, reason: 'exhausted' };
  }
  if (isAdmin) {
    return { valid: false, reason: 'admin_account' };
  }
  if (hasExistingPartnerAccount) {
    return { valid: false, reason: 'existing_partner' };
  }
  if (hasExistingSupervisorAccount) {
    return { valid: false, reason: 'already_supervisor' };
  }
  const restricted = invitePrivate?.restrictedEmail?.trim().toLowerCase();
  if (restricted) {
    const emailLower = userEmail?.trim().toLowerCase() ?? '';
    if (!emailLower || emailLower !== restricted) {
      return { valid: false, reason: 'email_mismatch' };
    }
  }
  return { valid: true };
}

export function getValidStoredSupervisorReferral(
  storage: StorageLike | null = getBrowserLocalStorage(),
  nowMs = Date.now(),
): StoredSupervisorReferral | null {
  if (!storage) return null;
  try {
    const raw = storage.getItem(SUPERVISOR_REFERRAL_STORAGE_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as Partial<StoredSupervisorReferral>;
    if (
      !parsed ||
      typeof parsed.supervisorUid !== 'string' ||
      !parsed.supervisorUid.trim() ||
      typeof parsed.capturedAtMs !== 'number' ||
      typeof parsed.expiresAtMs !== 'number'
    ) {
      storage.removeItem(SUPERVISOR_REFERRAL_STORAGE_KEY);
      return null;
    }
    if (isRecordExpired(parsed.expiresAtMs, nowMs)) {
      storage.removeItem(SUPERVISOR_REFERRAL_STORAGE_KEY);
      return null;
    }
    return {
      supervisorUid: parsed.supervisorUid,
      supervisorCode:
        typeof parsed.supervisorCode === 'string'
          ? parsed.supervisorCode
          : parsed.supervisorUid,
      capturedAtMs: parsed.capturedAtMs,
      expiresAtMs: parsed.expiresAtMs,
    };
  } catch {
    return null;
  }
}

/**
 * First-valid supervisor attribution within configurable window:
 * Does not overwrite an existing non-expired supervisor attribution.
 */
export function saveFirstValidSupervisorReferral(
  input: {
    supervisorUid: string;
    supervisorCode: string;
    attributionDays?: number;
  },
  storage: StorageLike | null = getBrowserLocalStorage(),
  nowMs = Date.now(),
): StoredSupervisorReferral | null {
  if (!input.supervisorUid.trim()) return null;
  const existing = getValidStoredSupervisorReferral(storage, nowMs);
  if (existing) {
    return existing;
  }
  const days = clampAttributionDays(input.attributionDays ?? DEFAULT_SUPERVISOR_ATTRIBUTION_DAYS);
  const record: StoredSupervisorReferral = {
    supervisorUid: input.supervisorUid.trim(),
    supervisorCode: input.supervisorCode.trim() || input.supervisorUid.trim(),
    capturedAtMs: nowMs,
    expiresAtMs: nowMs + days * 86_400_000,
  };
  if (storage) {
    try {
      storage.setItem(SUPERVISOR_REFERRAL_STORAGE_KEY, JSON.stringify(record));
    } catch {
      // ignore storage quota errors
    }
  }
  return record;
}

export function clearStoredSupervisorReferral(
  storage: StorageLike | null = getBrowserLocalStorage(),
): void {
  if (!storage) return;
  try {
    storage.removeItem(SUPERVISOR_REFERRAL_STORAGE_KEY);
  } catch {
    // ignore
  }
}

export type SupervisorAttributionOutcome =
  | {
      accepted: true;
      supervisor: SupervisorPublic;
      conflictReplaced?: boolean;
    }
  | {
      accepted: false;
      reason:
        | 'not_found'
        | 'supervisor_paused'
        | 'link_disabled'
        | 'self_referral'
        | 'already_registered'
        | 'conflict_existing_attribution';
      supervisor?: SupervisorPublic;
    };

export function resolveSupervisorAttributionOutcome(params: {
  candidate: SupervisorPublic | null;
  currentUserUid?: string | null;
  hasExistingPartnerAccount?: boolean;
  existingPartnerAttributionUid?: string | null;
}): SupervisorAttributionOutcome {
  const {
    candidate,
    currentUserUid,
    hasExistingPartnerAccount,
    existingPartnerAttributionUid,
  } = params;

  if (!candidate) {
    return { accepted: false, reason: 'not_found' };
  }
  if (candidate.status !== 'active') {
    return { accepted: false, reason: 'supervisor_paused', supervisor: candidate };
  }
  if (!candidate.linkActive) {
    return { accepted: false, reason: 'link_disabled', supervisor: candidate };
  }
  if (currentUserUid && candidate.uid === currentUserUid) {
    return { accepted: false, reason: 'self_referral', supervisor: candidate };
  }
  if (hasExistingPartnerAccount) {
    return { accepted: false, reason: 'already_registered', supervisor: candidate };
  }
  if (
    existingPartnerAttributionUid &&
    existingPartnerAttributionUid !== candidate.uid
  ) {
    return {
      accepted: false,
      reason: 'conflict_existing_attribution',
      supervisor: candidate,
    };
  }
  return { accepted: true, supervisor: candidate };
}

export interface OrderCommissionSettlement {
  personalCommission: number;
  teamCommission: number;
  supervisorCommission: number;
  points: number;
}

/**
 * Mandatory substitution rule:
 * - Recruited partner keeps full personal commission (7,000) + points (2).
 * - When order belongs to a partner attributed to an active supervisor (valid supervisorUid),
 *   supervisor receives `commissionSupervisor` (default 5,000) INSTEAD OF `commissionTeam` (3,000).
 * - Never stacks 5,000 + 3,000.
 * - Zero commission on non-delivered orders.
 */
export function calcOrderCommissionsWithSupervisor(params: {
  orderStatus: Order['status'];
  hasPartner: boolean;
  hasInviter: boolean;
  hasValidSupervisor: boolean;
  partnerSettings: Pick<
    PartnerProgramSettings,
    'commissionPersonal' | 'commissionTeam' | 'commissionSupervisor' | 'pointsPerOrder'
  >;
}): OrderCommissionSettlement {
  const {
    orderStatus,
    hasPartner,
    hasInviter,
    hasValidSupervisor,
    partnerSettings,
  } = params;

  if (orderStatus !== 'delivered' || !hasPartner) {
    return {
      personalCommission: 0,
      teamCommission: 0,
      supervisorCommission: 0,
      points: 0,
    };
  }

  const supervisorRate =
    typeof partnerSettings.commissionSupervisor === 'number' &&
    Number.isFinite(partnerSettings.commissionSupervisor)
      ? Math.max(0, partnerSettings.commissionSupervisor)
      : DEFAULT_SUPERVISOR_COMMISSION;

  if (hasValidSupervisor) {
    return {
      personalCommission: partnerSettings.commissionPersonal,
      teamCommission: 0,
      supervisorCommission: supervisorRate,
      points: partnerSettings.pointsPerOrder,
    };
  }

  return {
    personalCommission: partnerSettings.commissionPersonal,
    teamCommission: hasInviter ? partnerSettings.commissionTeam : 0,
    supervisorCommission: 0,
    points: partnerSettings.pointsPerOrder,
  };
}

export function isTimestampInPeriod(
  value: unknown,
  period: RecruitmentPeriodFilter,
  nowMs = Date.now(),
): boolean {
  if (period === 'all') return true;
  const date = normalizeDateValue(value);
  const ms = date.getTime();
  if (!ms || ms <= 0) return false;

  const now = new Date(nowMs);
  if (period === 'today') {
    const startOfToday = new Date(now.getFullYear(), now.getMonth(), now.getDate()).getTime();
    return ms >= startOfToday;
  }
  if (period === '7d') {
    return ms >= nowMs - 7 * 86_400_000;
  }
  if (period === 'month') {
    const startOfMonth = new Date(now.getFullYear(), now.getMonth(), 1).getTime();
    return ms >= startOfMonth;
  }
  return true;
}

export interface SupervisorPeriodStats {
  linkVisitsCount: number;
  landingViewsCount: number;
  signupStartsCount: number;
  signupCompletesCount: number;
  recruitedPartnersCount: number;
  activePartnersCount: number;
  partnersWithFirstDeliveredCount: number;
  deliveredOrdersCount: number;
  earnedCommission: number;
  reversedCommission: number;
  netCommission: number;
  pendingPayouts: number;
  paidPayouts: number;
  availableBalance: number;
  conversionSignupRate: number | null;
  conversionFirstOrderRate: number | null;
}

export interface SupervisorDirectPartnerSummary {
  partnerUid: string;
  displayName: string;
  gov: string;
  status: 'active' | 'paused';
  joinedAt: unknown;
  firstOrderDelivered: boolean;
  firstDeliveredAt: unknown;
  deliveredOrdersCount: number;
  earnedSupervisorCommission: number;
  lastActivityAt: unknown;
}

export interface SupervisorTeamOrderSummary {
  id: string;
  orderId: string;
  orderCode: string;
  partnerUid: string;
  partnerName: string;
  gov: string;
  qty: number | null;
  commissionAmount: number;
  status: 'successful' | 'reversed';
  createdAt: unknown;
}

export function calcRecipientPayoutSummary(
  account: Pick<
    SalesPartner | RecruitmentSupervisor,
    'balanceDue' | 'balancePaid'
  >,
  payouts: PayoutRequest[],
): {
  totalCredited: number;
  pendingPayouts: number;
  paidPayouts: number;
  availableBalance: number;
} {
  const totalCredited = Math.max(0, account.balanceDue);
  const pendingPayouts = payouts
    .filter(
      (p) =>
        p.status === 'قيد المراجعة' ||
        p.status === 'مقبول' ||
        p.status === 'قيد التحويل' ||
        p.status === 'طلب جديد',
    )
    .reduce((sum, p) => sum + p.amount, 0);
  const paidPayouts = payouts
    .filter((p) => p.status === 'تم التحويل')
    .reduce((sum, p) => sum + p.amount, 0);
  const availableBalance = Math.max(0, totalCredited - pendingPayouts - paidPayouts);
  return {
    totalCredited,
    pendingPayouts,
    paidPayouts,
    availableBalance,
  };
}

export function computeSupervisorPeriodStats(params: {
  supervisor: Pick<
    RecruitmentSupervisor,
    'uid' | 'linkVisits' | 'balanceDue' | 'balancePending' | 'balancePaid' | 'reversedTotal'
  >;
  recruits: PartnerPublic[];
  referrals?: RecruitmentReferral[];
  ledger: LedgerEntry[];
  payouts: PayoutRequest[];
  funnelEvents: RecruitmentFunnelEvent[];
  period: RecruitmentPeriodFilter;
  nowMs?: number;
}): SupervisorPeriodStats {
  const {
    supervisor,
    recruits,
    referrals = [],
    ledger,
    payouts,
    funnelEvents,
    period,
    nowMs = Date.now(),
  } = params;

  const referralMap = new Map<string, RecruitmentReferral>();
  referrals.forEach((r) => referralMap.set(r.partnerUid, r));

  const periodRecruits = recruits.filter((r) => {
    const refJoinedAt = referralMap.get(r.uid)?.joinedAt ?? r.createdAt;
    return isTimestampInPeriod(refJoinedAt, period, nowMs);
  });

  const periodEvents = funnelEvents.filter(
    (evt) => evt.supervisorUid === supervisor.uid && isTimestampInPeriod(evt.createdAt, period, nowMs),
  );

  const uniqueStageActorCount = (stage: RecruitmentFunnelStage): number => {
    const keys = new Set<string>();
    periodEvents.forEach((e) => {
      if (e.stage !== stage) return;
      keys.add(e.actorKey || e.partnerUid || e.id);
    });
    return keys.size;
  };

  const linkOpenEventsCount = uniqueStageActorCount('link_open');
  const linkVisitsCount =
    period === 'all'
      ? Math.max(supervisor.linkVisits ?? 0, linkOpenEventsCount)
      : linkOpenEventsCount;
  const landingViewsCount = uniqueStageActorCount('landing_view');
  const signupStartsCount = uniqueStageActorCount('signup_start');
  const signupCompletesCount = Math.max(periodRecruits.length, uniqueStageActorCount('signup_complete'));

  const periodLedger = ledger.filter(
    (l) => l.partnerId === supervisor.uid && isTimestampInPeriod(l.createdAt, period, nowMs),
  );

  const supervisorCommissionEntries = periodLedger.filter(
    (l) => l.kind === 'supervisor_commission',
  );
  const supervisorReversalEntries = periodLedger.filter(
    (l) => l.kind === 'supervisor_reversal' || (l.kind === 'reversal' && l.amount < 0),
  );

  const earnedCommission = supervisorCommissionEntries.reduce(
    (sum, l) => sum + Math.max(0, l.amount),
    0,
  );
  const reversedCommission = supervisorReversalEntries.reduce(
    (sum, l) => sum + Math.abs(l.amount),
    0,
  );
  const netCommission = Math.max(0, earnedCommission - reversedCommission);

  const creditedOrderIds = new Set(
    supervisorCommissionEntries
      .filter((l) => l.status === 'credited' && l.orderId)
      .map((l) => l.orderId as string),
  );
  const deliveredOrdersCount =
    period === 'all'
      ? Math.max(
          creditedOrderIds.size,
          recruits.reduce((sum, r) => sum + (r.supervisorDeliveredCount ?? 0), 0),
        )
      : creditedOrderIds.size;

  const activePartnersCount = periodRecruits.filter(
    (r) =>
      r.status === 'active' &&
      ((r.visits ?? 0) > 0 ||
        (r.supervisorDeliveredCount ?? 0) > 0 ||
        Boolean(r.firstDeliveredAt) ||
        Boolean(r.lastActivityAt)),
  ).length;

  const partnersWithFirstDeliveredCount = periodRecruits.filter(
    (r) => Boolean(r.firstDeliveredAt) || (r.supervisorDeliveredCount ?? 0) > 0,
  ).length;

  const payoutSummary = calcRecipientPayoutSummary(supervisor, payouts);

  const recruitedPartnersCount = periodRecruits.length;
  const conversionSignupRate =
    linkVisitsCount > 0
      ? Math.min(100, Math.round((recruitedPartnersCount / linkVisitsCount) * 100))
      : null;
  const conversionFirstOrderRate =
    recruitedPartnersCount > 0
      ? Math.min(100, Math.round((partnersWithFirstDeliveredCount / recruitedPartnersCount) * 100))
      : null;

  return {
    linkVisitsCount,
    landingViewsCount,
    signupStartsCount,
    signupCompletesCount,
    recruitedPartnersCount,
    activePartnersCount,
    partnersWithFirstDeliveredCount,
    deliveredOrdersCount,
    earnedCommission,
    reversedCommission,
    netCommission,
    pendingPayouts: payoutSummary.pendingPayouts,
    paidPayouts: payoutSummary.paidPayouts,
    availableBalance: payoutSummary.availableBalance,
    conversionSignupRate,
    conversionFirstOrderRate,
  };
}

export interface SupervisorFunnelStageMetric {
  stage: RecruitmentFunnelStage;
  step: number;
  title: string;
  subtitle: string;
  count: number;
  conversionFromPrevRate: number | null;
  conversionFromStartRate: number | null;
}

export function computeSupervisorFunnelStats(params: {
  supervisorUid: string;
  supervisorLinkVisits: number;
  recruits: PartnerPublic[];
  funnelEvents: RecruitmentFunnelEvent[];
  period: RecruitmentPeriodFilter;
  nowMs?: number;
}): {
  stages: SupervisorFunnelStageMetric[];
  linkToSignupRate: number | null;
  signupToDashboardRate: number | null;
  signupToFirstDeliveredRate: number | null;
} {
  const {
    supervisorUid,
    supervisorLinkVisits,
    recruits,
    funnelEvents,
    period,
    nowMs = Date.now(),
  } = params;

  const filteredEvents = funnelEvents.filter(
    (e) =>
      e.supervisorUid === supervisorUid &&
      isTimestampInPeriod(e.createdAt, period, nowMs),
  );

  const countStage = (stage: RecruitmentFunnelStage): number => {
    const keys = new Set<string>();
    filteredEvents.forEach((e) => {
      if (e.stage !== stage) return;
      keys.add(e.actorKey || e.partnerUid || e.id);
    });
    return keys.size;
  };

  const recruitsInPeriod = recruits.filter((r) =>
    isTimestampInPeriod(r.createdAt, period, nowMs),
  );

  const rawCounts: Record<RecruitmentFunnelStage, number> = {
    link_open:
      period === 'all'
        ? Math.max(supervisorLinkVisits, countStage('link_open'))
        : countStage('link_open'),
    landing_view: countStage('landing_view'),
    cta_click: countStage('cta_click'),
    signup_start: countStage('signup_start'),
    signup_complete: Math.max(recruitsInPeriod.length, countStage('signup_complete')),
    dashboard_visit: countStage('dashboard_visit'),
    marketing_view: countStage('marketing_view'),
    first_order_created: Math.max(
      recruitsInPeriod.filter((r) => Boolean(r.firstDeliveredAt) || (r.supervisorDeliveredCount ?? 0) > 0).length,
      countStage('first_order_created'),
    ),
    first_order_delivered: Math.max(
      recruitsInPeriod.filter((r) => Boolean(r.firstDeliveredAt) || (r.supervisorDeliveredCount ?? 0) > 0).length,
      countStage('first_order_delivered'),
    ),
  };

  const startCount = rawCounts.link_open;
  const stages: SupervisorFunnelStageMetric[] = RECRUITMENT_FUNNEL_STAGE_ORDER.map(
    (stage, idx) => {
      const count = rawCounts[stage];
      const prevCount =
        idx > 0 ? rawCounts[RECRUITMENT_FUNNEL_STAGE_ORDER[idx - 1]] : 0;
      const conversionFromPrevRate =
        idx === 0
          ? null
          : prevCount > 0
            ? Math.min(100, Math.round((count / prevCount) * 100))
            : null;
      const conversionFromStartRate =
        idx === 0
          ? null
          : startCount > 0
            ? Math.min(100, Math.round((count / startCount) * 100))
            : null;

      return {
        stage,
        step: idx + 1,
        title: RECRUITMENT_FUNNEL_STAGE_LABELS[stage].title,
        subtitle: RECRUITMENT_FUNNEL_STAGE_LABELS[stage].subtitle,
        count,
        conversionFromPrevRate,
        conversionFromStartRate,
      };
    },
  );

  const linkToSignupRate =
    rawCounts.link_open > 0
      ? Math.min(100, Math.round((rawCounts.signup_complete / rawCounts.link_open) * 100))
      : null;
  const signupToDashboardRate =
    rawCounts.signup_complete > 0
      ? Math.min(100, Math.round((rawCounts.dashboard_visit / rawCounts.signup_complete) * 100))
      : null;
  const signupToFirstDeliveredRate =
    rawCounts.signup_complete > 0
      ? Math.min(
          100,
          Math.round((rawCounts.first_order_delivered / rawCounts.signup_complete) * 100),
        )
      : null;

  return {
    stages,
    linkToSignupRate,
    signupToDashboardRate,
    signupToFirstDeliveredRate,
  };
}

/**
 * Builds STRICT non-PII direct partner rows for the Supervisor dashboard.
 * Never exposes partner phone, email, customer names, customer phones, or addresses.
 */
export function buildSupervisorDirectPartnerSummaries(params: {
  supervisorUid: string;
  recruits: PartnerPublic[];
  referrals: RecruitmentReferral[];
  ledger: LedgerEntry[];
}): SupervisorDirectPartnerSummary[] {
  const { supervisorUid, recruits, referrals, ledger } = params;
  const referralByPartner = new Map<string, RecruitmentReferral>();
  referrals.forEach((r) => {
    if (r.supervisorUid === supervisorUid) {
      referralByPartner.set(r.partnerUid, r);
    }
  });

  const netCommissionByPartner = new Map<string, number>();
  const deliveredOrdersByPartner = new Map<string, Set<string>>();

  ledger.forEach((entry) => {
    if (entry.partnerId !== supervisorUid || !entry.sourcePartnerId) return;
    if (entry.kind === 'supervisor_commission') {
      netCommissionByPartner.set(
        entry.sourcePartnerId,
        (netCommissionByPartner.get(entry.sourcePartnerId) ?? 0) + Math.max(0, entry.amount),
      );
      if (entry.status === 'credited' && entry.orderId) {
        const set = deliveredOrdersByPartner.get(entry.sourcePartnerId) ?? new Set<string>();
        set.add(entry.orderId);
        deliveredOrdersByPartner.set(entry.sourcePartnerId, set);
      }
    } else if (entry.kind === 'supervisor_reversal' || entry.kind === 'reversal') {
      netCommissionByPartner.set(
        entry.sourcePartnerId,
        Math.max(
          0,
          (netCommissionByPartner.get(entry.sourcePartnerId) ?? 0) - Math.abs(entry.amount),
        ),
      );
    }
  });

  return recruits
    .filter((p) => p.supervisorUid === supervisorUid)
    .map((p) => {
      const ref = referralByPartner.get(p.uid);
      const ledgerDelivered = deliveredOrdersByPartner.get(p.uid)?.size ?? 0;
      const deliveredCount = Math.max(p.supervisorDeliveredCount ?? 0, ledgerDelivered);
      const earnedSupervisorCommission =
        netCommissionByPartner.get(p.uid) ?? p.supervisorEarnedTotal ?? 0;

      return {
        partnerUid: p.uid,
        displayName: p.displayName,
        gov: p.gov ?? '—',
        status: p.status,
        joinedAt: ref?.joinedAt ?? p.createdAt,
        firstOrderDelivered: deliveredCount > 0 || Boolean(p.firstDeliveredAt),
        firstDeliveredAt: p.firstDeliveredAt ?? null,
        deliveredOrdersCount: deliveredCount,
        earnedSupervisorCommission,
        lastActivityAt: p.lastActivityAt ?? p.firstDeliveredAt ?? p.updatedAt ?? p.createdAt,
      };
    })
    .sort((a, b) => normalizeDateValue(b.joinedAt).getTime() - normalizeDateValue(a.joinedAt).getTime());
}

/**
 * Builds STRICT non-PII anonymized successful/reversed team order rows solely from
 * supervisor-scoped ledger entries and public partner names.
 * Zero reads to `orders`, zero customerName, phone, area, or landmark.
 */
export function buildSupervisorTeamOrderSummaries(params: {
  supervisorUid: string;
  ledger: LedgerEntry[];
  recruits: PartnerPublic[];
}): SupervisorTeamOrderSummary[] {
  const { supervisorUid, ledger, recruits } = params;
  const recruitByUid = new Map<string, PartnerPublic>();
  recruits.forEach((p) => recruitByUid.set(p.uid, p));

  const grouped = new Map<
    string,
    {
      id: string;
      orderId: string;
      orderCode: string;
      partnerUid: string;
      partnerName: string;
      gov: string;
      qty: number | null;
      netCommission: number;
      lastPositiveCommission: number;
      hasReversal: boolean;
      createdAt: unknown;
    }
  >();

  ledger.forEach((entry) => {
    if (entry.partnerId !== supervisorUid) return;
    if (entry.kind !== 'supervisor_commission' && entry.kind !== 'supervisor_reversal') return;

    const key = entry.orderId || entry.orderCode || entry.id;
    const partnerUid = entry.sourcePartnerId || '';
    const recruit = partnerUid ? recruitByUid.get(partnerUid) : undefined;
    const partnerName =
      entry.sourcePartnerName || recruit?.displayName || 'شريكة مبيعات مستقطبة';
    const gov = entry.orderGov || recruit?.gov || 'غير محدد';
    const qty = typeof entry.orderQty === 'number' && entry.orderQty > 0 ? entry.orderQty : null;

    const existing = grouped.get(key);
    if (!existing) {
      grouped.set(key, {
        id: entry.id,
        orderId: entry.orderId || entry.id,
        orderCode: entry.orderCode || key,
        partnerUid,
        partnerName,
        gov,
        qty,
        netCommission: entry.kind === 'supervisor_commission' ? Math.max(0, entry.amount) : -Math.abs(entry.amount),
        lastPositiveCommission: entry.kind === 'supervisor_commission' ? Math.max(0, entry.amount) : 0,
        hasReversal: entry.kind === 'supervisor_reversal',
        createdAt: entry.createdAt,
      });
    } else {
      if (entry.kind === 'supervisor_commission') {
        existing.netCommission += Math.max(0, entry.amount);
        existing.lastPositiveCommission = Math.max(0, entry.amount);
      } else {
        existing.netCommission -= Math.abs(entry.amount);
        existing.hasReversal = true;
      }
      if (!existing.qty && qty) existing.qty = qty;
      if (existing.gov === 'غير محدد' && gov !== 'غير محدد') existing.gov = gov;
      if (normalizeDateValue(entry.createdAt).getTime() > normalizeDateValue(existing.createdAt).getTime()) {
        existing.createdAt = entry.createdAt;
      }
    }
  });

  return [...grouped.values()]
    .map((item) => {
      const isReversed = item.hasReversal && item.netCommission <= 0;
      return {
        id: item.id,
        orderId: item.orderId,
        orderCode: item.orderCode,
        partnerUid: item.partnerUid,
        partnerName: item.partnerName,
        gov: item.gov,
        qty: item.qty,
        commissionAmount: isReversed ? 0 : Math.max(0, item.netCommission || item.lastPositiveCommission),
        status: isReversed ? ('reversed' as const) : ('successful' as const),
        createdAt: item.createdAt,
      };
    })
    .sort((a, b) => normalizeDateValue(b.createdAt).getTime() - normalizeDateValue(a.createdAt).getTime());
}

/**
 * Helper for Admin analytics summarizing supervisor-attributed delivered orders.
 */
export function computeSupervisorOrderCountAndTotals(
  orders: Order[],
  supervisorUid: string,
): { deliveredCount: number; settledAmount: number } {
  const matching = orders.filter(
    (o) => isDeliveredOrder(o) && o.supervisorUid === supervisorUid,
  );
  return {
    deliveredCount: matching.length,
    settledAmount: matching.reduce((sum, o) => sum + (o.settledSupervisorAmount ?? 0), 0),
  };
}
