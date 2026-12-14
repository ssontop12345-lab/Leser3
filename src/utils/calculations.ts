import type {
  Order,
  OrderStatus,
  PartnerProgramSettings,
  PartnerPublic,
  PayoutRequest,
  PrivateSettings,
  PublicSettings,
  RewardTier,
  SalesPartner,
} from '../types';

const numberFormatter = new Intl.NumberFormat('en-US');

export function formatNumber(value: number): string {
  return numberFormatter.format(Math.round(value));
}

export function formatCurrency(value: number, currency = 'د.ع'): string {
  return `${formatNumber(value)} ${currency}`;
}

export function normalizeDateValue(value: unknown): Date {
  if (!value) return new Date(0);
  if (value instanceof Date) return value;
  if (typeof value === 'string' || typeof value === 'number') {
    const parsed = new Date(value);
    return Number.isNaN(parsed.getTime()) ? new Date(0) : parsed;
  }
  if (typeof value === 'object' && value !== null) {
    const maybeTs = value as { toDate?: () => Date; seconds?: number };
    if (typeof maybeTs.toDate === 'function') return maybeTs.toDate();
    if (typeof maybeTs.seconds === 'number') return new Date(maybeTs.seconds * 1000);
  }
  return new Date(0);
}

export function formatArabicDate(value: unknown): string {
  const date = normalizeDateValue(value);
  if (date.getTime() === 0) return '—';
  return new Intl.DateTimeFormat('ar-u-nu-latn', {
    day: 'numeric',
    month: 'short',
    year: 'numeric',
  }).format(date);
}

export function formatCompactTick(val: number): string {
  const num = Number(val);
  if (Math.abs(num) >= 1_000_000) return `${(num / 1_000_000).toFixed(1)}M`;
  if (Math.abs(num) >= 1_000) return `${Math.round(num / 1_000)}K`;
  return `${Math.round(num)}`;
}

const ARABIC_DIGITS: Record<string, string> = {
  '٠': '0',
  '١': '1',
  '٢': '2',
  '٣': '3',
  '٤': '4',
  '٥': '5',
  '٦': '6',
  '٧': '7',
  '٨': '8',
  '٩': '9',
  '۰': '0',
  '۱': '1',
  '۲': '2',
  '۳': '3',
  '۴': '4',
  '۵': '5',
  '۶': '6',
  '۷': '7',
  '۸': '8',
  '۹': '9',
};

export function toLatinDigits(input: string): string {
  return input.replace(/[٠-٩۰-۹]/g, (d) => ARABIC_DIGITS[d] ?? d);
}

export function normalizeIraqiPhone(phone: string): string {
  return toLatinDigits(phone).replace(/[\s\-().+]/g, '');
}

export function isValidIraqiPhone(phone: string): boolean {
  const normalized = normalizeIraqiPhone(phone);
  return /^07\d{9}$/.test(normalized);
}

export function isValidFullName(name: string): boolean {
  const trimmed = name.trim();
  return trimmed.length >= 4 && trimmed.split(/\s+/).length >= 2;
}

export function validateManualOrderInput(input: {
  customerName: string;
  customerPhone: string;
  altPhone?: string;
  gov: string;
  area: string;
  landmark: string;
  qty: number;
}): {
  valid: boolean;
  errors: Partial<Record<'customerName' | 'customerPhone' | 'altPhone' | 'gov' | 'area' | 'landmark' | 'qty', string>>;
  normalizedPhone: string;
  normalizedAltPhone: string | null;
} {
  const errors: Partial<Record<'customerName' | 'customerPhone' | 'altPhone' | 'gov' | 'area' | 'landmark' | 'qty', string>> = {};
  if (!isValidFullName(input.customerName)) {
    errors.customerName = 'اكتبي الاسم الكامل للزبونة (اسمين على الأقل).';
  }
  const normalizedPhone = normalizeIraqiPhone(input.customerPhone);
  if (!isValidIraqiPhone(normalizedPhone)) {
    errors.customerPhone = 'رقم الهاتف العراقي لازم يبدأ بـ 07 ويتكون من ١١ رقم.';
  }
  const rawAlt = (input.altPhone ?? '').trim();
  const normalizedAltPhone = rawAlt ? normalizeIraqiPhone(rawAlt) : null;
  if (normalizedAltPhone && !isValidIraqiPhone(normalizedAltPhone)) {
    errors.altPhone = 'الرقم البديل لازم يبدأ بـ 07 ويتكون من ١١ رقم.';
  }
  if (!input.gov.trim()) {
    errors.gov = 'اختاري المحافظة.';
  }
  if (input.area.trim().length < 2) {
    errors.area = 'اكتبي المنطقة أو القضاء.';
  }
  if (input.landmark.trim().length < 3) {
    errors.landmark = 'اكتبي أقرب نقطة دالة واضحة حتى يوصل المندوب بسهولة.';
  }
  if (!Number.isInteger(input.qty) || input.qty < 1 || input.qty > 5) {
    errors.qty = 'الكمية المسموحة من ١ إلى ٥ أجهزة.';
  }
  return {
    valid: Object.keys(errors).length === 0,
    errors,
    normalizedPhone,
    normalizedAltPhone,
  };
}

export function calcShippingForGov(
  gov: string,
  settings: Pick<PublicSettings, 'shippingBaghdad' | 'shippingProvinces'>,
): number {
  return gov.trim() === 'بغداد' ? settings.shippingBaghdad : settings.shippingProvinces;
}

export function calcOrderSubtotal(qty: number, unitPrice: number): number {
  return Math.max(0, Math.round(qty * unitPrice));
}

export function calcOrderTotalAmount(
  qty: number,
  gov: string,
  settings: Pick<PublicSettings, 'price' | 'shippingBaghdad' | 'shippingProvinces'>,
): { unitPrice: number; subtotal: number; shippingFee: number; totalAmount: number } {
  const safeQty = Math.max(1, Math.min(5, Math.round(qty)));
  const unitPrice = settings.price;
  const subtotal = calcOrderSubtotal(safeQty, unitPrice);
  const shippingFee = calcShippingForGov(gov, settings);
  return {
    unitPrice,
    subtotal,
    shippingFee,
    totalAmount: subtotal + shippingFee,
  };
}

export function isDeliveredOrder(order: Pick<Order, 'status'>): boolean {
  return order.status === 'delivered';
}

export function isActiveOrder(order: Pick<Order, 'status'>): boolean {
  return order.status !== 'cancelled' && order.status !== 'returned';
}

export function calcFixedOrderCommissions(
  partnerSettings: Pick<PartnerProgramSettings, 'commissionPersonal' | 'commissionTeam' | 'pointsPerOrder'>,
  hasInviter: boolean,
): { personalCommission: number; teamCommission: number; points: number } {
  return {
    personalCommission: partnerSettings.commissionPersonal,
    teamCommission: hasInviter ? partnerSettings.commissionTeam : 0,
    points: partnerSettings.pointsPerOrder,
  };
}

export function isValidLuhn(digits: string): boolean {
  if (!/^\d+$/.test(digits)) return false;
  let sum = 0;
  let alternate = false;
  for (let i = digits.length - 1; i >= 0; i -= 1) {
    let n = Number(digits[i]);
    if (alternate) {
      n *= 2;
      if (n > 9) n -= 9;
    }
    sum += n;
    alternate = !alternate;
  }
  return sum % 10 === 0;
}

export function validateMasterCardInput(input: {
  cardHolder: string;
  cardNumber: string;
}): {
  valid: boolean;
  error?: string;
  cardHolder: string;
  cardLast4: string;
  maskedCard: string;
} {
  const cardHolder = input.cardHolder.trim();
  if (cardHolder.length < 3) {
    return {
      valid: false,
      error: 'اكتبي اسم صاحبة البطاقة بشكل صحيح.',
      cardHolder,
      cardLast4: '',
      maskedCard: '',
    };
  }
  const digits = toLatinDigits(input.cardNumber).replace(/\D/g, '');
  if (digits.length !== 16) {
    return {
      valid: false,
      error: 'رقم بطاقة الماستر كارد لازم يكون ١٦ رقم.',
      cardHolder,
      cardLast4: '',
      maskedCard: '',
    };
  }
  if (!/^(5[1-5]|2[2-7])/.test(digits)) {
    return {
      valid: false,
      error: 'الرقم لازم يعود لبطاقة ماستر كارد (تبدأ بـ 51-55 أو 22-27).',
      cardHolder,
      cardLast4: '',
      maskedCard: '',
    };
  }
  if (!isValidLuhn(digits)) {
    return {
      valid: false,
      error: 'صيغة رقم الماستر كارد غير صحيحة (فحص الأرقام الـ ١٦ لم يمر)، تأكدي من الرقم.',
      cardHolder,
      cardLast4: '',
      maskedCard: '',
    };
  }
  const cardLast4 = digits.slice(-4);
  return {
    valid: true,
    cardHolder,
    cardLast4,
    maskedCard: `**** **** **** ${cardLast4}`,
  };
}

export function calcPartnerPayoutSummary(
  partner: Pick<SalesPartner, 'balanceDue' | 'balancePaid' | 'pointsBalance' | 'rewardClaimedTotal'>,
  payouts: PayoutRequest[],
): {
  totalCredited: number;
  pendingPayouts: number;
  paidPayouts: number;
  availableBalance: number;
} {
  const totalCredited = Math.max(0, partner.balanceDue);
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

export function canClaimRewardTier(params: {
  pointsBalance: number;
  rewardClaimedTotal: number;
  pendingRewardsAmount: number;
  tier: RewardTier;
  rewardCap: number;
}): { allowed: boolean; reason?: string; remainingCap: number } {
  const remainingCap = Math.max(
    0,
    params.rewardCap - params.rewardClaimedTotal - params.pendingRewardsAmount,
  );
  if (params.pointsBalance < params.tier.points) {
    return {
      allowed: false,
      reason: `تحتاجين ${params.tier.points - params.pointsBalance} نقطة إضافية لفتح هاي المكافأة.`,
      remainingCap,
    };
  }
  if (params.tier.rewardAmount > remainingCap) {
    return {
      allowed: false,
      reason: `المبلغ يتجاوز السقف المتبقي للمكافآت (${formatCurrency(remainingCap)}).`,
      remainingCap,
    };
  }
  return { allowed: true, remainingCap };
}

export function computeNextRewardProgress(points: number, tiers: RewardTier[]) {
  const sorted = [...tiers].sort((a, b) => a.points - b.points);
  const next = sorted.find((r) => r.points > points) ?? null;
  const target = next ?? sorted[sorted.length - 1] ?? null;
  return {
    target,
    progress: target ? Math.min(100, Math.round((points / target.points) * 100)) : 100,
    remaining: next ? Math.max(0, next.points - points) : 0,
  };
}

const ORDER_STATUS_LIST: OrderStatus[] = [
  'new',
  'awaiting_confirm',
  'confirmed',
  'preparing',
  'shipped',
  'delivered',
  'cancelled',
  'returned',
];

export function emptyStatusCounts(): Record<OrderStatus, number> {
  return ORDER_STATUS_LIST.reduce(
    (acc, status) => {
      acc[status] = 0;
      return acc;
    },
    {} as Record<OrderStatus, number>,
  );
}

export function computeDuplicatePhones(orders: Array<Pick<Order, 'customerPhone'>>): Map<string, number> {
  const counts = new Map<string, number>();
  orders.forEach((order) => {
    const key = normalizeIraqiPhone(order.customerPhone);
    if (!key) return;
    counts.set(key, (counts.get(key) ?? 0) + 1);
  });
  return counts;
}

export function computePartnerComputedStats(params: {
  partner: SalesPartner;
  personalOrders: Order[];
  teamOrders: Order[];
  teamMembers: PartnerPublic[];
  payouts: PayoutRequest[];
  partnerSettings: PartnerProgramSettings;
}) {
  const { partner, personalOrders, teamOrders, teamMembers, payouts, partnerSettings } = params;
  const statusCounts = emptyStatusCounts();
  personalOrders.forEach((o) => {
    if (statusCounts[o.status] !== undefined) {
      statusCounts[o.status] += 1;
    }
  });

  const deliveredOrders = personalOrders.filter(isDeliveredOrder);
  const activeOrders = personalOrders.filter(isActiveOrder);
  const expectedPersonalCommission = activeOrders
    .filter((o) => !isDeliveredOrder(o))
    .length * partnerSettings.commissionPersonal;
  const earnedPersonalCommission = deliveredOrders.reduce(
    (sum, o) => sum + (o.commissionSettled ? o.settledPersonalAmount : partnerSettings.commissionPersonal),
    0,
  );

  const teamDeliveredOrders = teamOrders.filter(isDeliveredOrder);
  const earnedTeamCommission = teamDeliveredOrders.reduce(
    (sum, o) => sum + (o.commissionSettled ? o.settledTeamAmount : partnerSettings.commissionTeam),
    0,
  );

  const payoutSummary = calcPartnerPayoutSummary(partner, payouts);

  return {
    personalOrdersCount: personalOrders.length,
    deliveredCount: deliveredOrders.length,
    activeOrdersCount: activeOrders.length,
    cancelledOrReturnedCount: statusCounts.cancelled + statusCounts.returned,
    newOrdersCount: statusCounts.new + statusCounts.awaiting_confirm,
    inDeliveryCount: statusCounts.confirmed + statusCounts.preparing + statusCounts.shipped,
    personalSalesGross: activeOrders.reduce((sum, o) => sum + o.totalAmount, 0),
    expectedPersonalCommission,
    earnedPersonalCommission,
    teamOrdersCount: teamOrders.length,
    teamDeliveredCount: teamDeliveredOrders.length,
    earnedTeamCommission,
    teamMembers,
    availableBalance: payoutSummary.availableBalance,
    pendingPayouts: payoutSummary.pendingPayouts,
    paidPayouts: payoutSummary.paidPayouts,
    pointsBalance: partner.pointsBalance,
    rewardClaimedTotal: partner.rewardClaimedTotal,
    statusCounts,
  };
}

export function computeAdminProfitMetrics(params: {
  orders: Order[];
  privateSettings: PrivateSettings;
  rewardsPaidTotal: number;
}) {
  const delivered = params.orders.filter(isDeliveredOrder);
  const deliveredQty = delivered.reduce((sum, o) => sum + o.qty, 0);
  const productRevenue = delivered.reduce((sum, o) => sum + o.unitPrice * o.qty, 0);
  const shippingCollected = delivered.reduce((sum, o) => sum + o.shippingFee, 0);
  const internalCostTotal = deliveredQty * params.privateSettings.internalCost;
  const personalCommissionsTotal = delivered.reduce((sum, o) => sum + o.settledPersonalAmount, 0);
  const teamCommissionsTotal = delivered.reduce((sum, o) => sum + o.settledTeamAmount, 0);
  const supervisorCommissionsTotal = delivered.reduce(
    (sum, o) => sum + (o.settledSupervisorAmount ?? 0),
    0,
  );
  const netOperatingProfit =
    productRevenue -
    internalCostTotal -
    personalCommissionsTotal -
    teamCommissionsTotal -
    supervisorCommissionsTotal -
    params.rewardsPaidTotal;

  return {
    deliveredOrdersCount: delivered.length,
    deliveredQty,
    productRevenue,
    shippingCollected,
    internalCostTotal,
    personalCommissionsTotal,
    teamCommissionsTotal,
    supervisorCommissionsTotal,
    rewardsPaidTotal: params.rewardsPaidTotal,
    netOperatingProfit,
  };
}

export function buildSlugAndCode(name: string, uid: string): { slug: string; code: string } {
  const cleanAscii = name
    .trim()
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '');
  const shortUid = uid.replace(/[^a-zA-Z0-9]/g, '').slice(0, 6).toUpperCase() || 'PARTNER';
  const slug = cleanAscii.length >= 3 ? `${cleanAscii}-${shortUid.toLowerCase()}` : `p-${shortUid.toLowerCase()}`;
  const code = `LB3-${shortUid}`;
  return { slug, code };
}

export function isPartnerConsideredActive(
  member: Pick<PartnerPublic, 'uid' | 'status' | 'visits'>,
  memberOrders: Array<Pick<Order, 'partnerId' | 'status'>>,
): boolean {
  if (member.status !== 'active') return false;
  const hasAnyOrder = memberOrders.some((o) => o.partnerId === member.uid);
  return hasAnyOrder || (member.visits ?? 0) > 0;
}

export interface GrowthFunnelStats {
  inviteVisits: number;
  signupsCount: number;
  directMembersCount: number;
  activeMembersCount: number;
  membersWithFirstDeliveredCount: number;
  repeatDeliveredMembersCount: number;
  teamOrdersCount: number;
  teamDeliveredCount: number;
  earnedTeamCommission: number;
  clickToSignupRate: number | null;
  inviteToActiveRate: number | null;
  signupToFirstDeliveredRate: number | null;
}

export function computeGrowthFunnelStats(params: {
  inviteVisits: number;
  teamMembers: PartnerPublic[];
  teamOrders: Order[];
  teamCommissionRate: number;
}): GrowthFunnelStats {
  const { inviteVisits, teamMembers, teamOrders, teamCommissionRate } = params;
  const directMembersCount = teamMembers.length;
  const signupsCount = directMembersCount;

  const ordersByMember = new Map<string, Order[]>();
  teamOrders.forEach((order) => {
    if (!order.partnerId) return;
    const arr = ordersByMember.get(order.partnerId) ?? [];
    arr.push(order);
    ordersByMember.set(order.partnerId, arr);
  });

  let activeMembersCount = 0;
  let membersWithFirstDeliveredCount = 0;
  let repeatDeliveredMembersCount = 0;

  teamMembers.forEach((member) => {
    const mOrders = ordersByMember.get(member.uid) ?? [];
    if (isPartnerConsideredActive(member, mOrders)) {
      activeMembersCount += 1;
    }
    const deliveredCount = mOrders.filter(isDeliveredOrder).length;
    if (deliveredCount >= 1) {
      membersWithFirstDeliveredCount += 1;
    }
    if (deliveredCount >= 2) {
      repeatDeliveredMembersCount += 1;
    }
  });

  const teamDeliveredOrders = teamOrders.filter(isDeliveredOrder);
  const earnedTeamCommission = teamDeliveredOrders.reduce(
    (sum, o) => sum + (o.commissionSettled ? o.settledTeamAmount : teamCommissionRate),
    0,
  );

  const clickToSignupRate =
    inviteVisits > 0 ? Math.min(100, Math.round((signupsCount / inviteVisits) * 100)) : null;
  const inviteToActiveRate =
    inviteVisits > 0 ? Math.min(100, Math.round((activeMembersCount / inviteVisits) * 100)) : null;
  const signupToFirstDeliveredRate =
    signupsCount > 0 ? Math.min(100, Math.round((membersWithFirstDeliveredCount / signupsCount) * 100)) : null;

  return {
    inviteVisits,
    signupsCount,
    directMembersCount,
    activeMembersCount,
    membersWithFirstDeliveredCount,
    repeatDeliveredMembersCount,
    teamOrdersCount: teamOrders.length,
    teamDeliveredCount: teamDeliveredOrders.length,
    earnedTeamCommission,
    clickToSignupRate,
    inviteToActiveRate,
    signupToFirstDeliveredRate,
  };
}

export interface GrowthCoachingPrompt {
  id: string;
  stageTitle: string;
  message: string;
  shareText: string;
  actionLabel: string;
  actionTo: string;
}

export function getGrowthCoachingPrompts(
  stats: GrowthFunnelStats,
  inviteLink: string,
  storeLink: string,
): GrowthCoachingPrompt[] {
  const prompts: GrowthCoachingPrompt[] = [];

  if (stats.inviteVisits === 0 || (stats.inviteVisits > 0 && stats.signupsCount === 0)) {
    prompts.push({
      id: 'clicks-no-signup',
      stageTitle: stats.inviteVisits > 0 ? 'نقرات بدون تسجيلات' : 'ابدئي بمشاركة رابط الدعوة',
      message:
        stats.inviteVisits > 0
          ? 'وصلت نقرات على رابط دعوتج بس لسه ما اكتمل تسجيل بنات. دزّي رسالة الدعوة العراقية ويا شرح بسيط لخطوات التسجيل بكوكل ورقم الهاتف.'
          : 'شاركي رابط دعوتج الشخصي ويا صديقاتج والمهتمات بالبيع حتى يبدون يسجّلون تحت فريقج المباشر.',
      shareText: `هلا حبيبتي 🌷 إذا تحبين تبدين تسوقين جهاز LASER BEAUTY 3.0 من بيتج وبعمولة ٧,٠٠٠ د.ع لكل طلب ناجح، سجّلي من رابط دعوتي هذا:\n${inviteLink}\nدخلي بحساب كوكل واكتبي رقم هاتفج وتنفتح لج لوحة كاملة ويا صور ونصوص جاهزة.`,
      actionLabel: 'فتح صفحة الروابط والدعوة',
      actionTo: '/partner/link',
    });
  }

  if (stats.signupsCount > 0 && stats.activeMembersCount < stats.signupsCount) {
    prompts.push({
      id: 'signups-inactive',
      stageTitle: 'عضوات مسجلات بدون نشاط بعد',
      message:
        'عندج عضوات سجّلن بالفريق بس بعدهن ما بدّن ينشرن أو يسجلن أول نقرة/طلب. دزّي لهن دليل البداية السريع حتى يشاركن رابط البيع.',
      shareText: `أهلاً بيج بفريقي 💕 حتى تبدين بأسرع وقت: افتحي لوحتج، انسخي رابط البيع الخاص بيج، ونزّلي أول صورة وبوست من «مكتبة التسويق» وانشريه بالستوري أو الواتساب. أي استفسار دزّي لي!`,
      actionLabel: 'استعراض العضوات بفريقي',
      actionTo: '/partner/team',
    });
  }

  if (stats.activeMembersCount > 0 && stats.membersWithFirstDeliveredCount < stats.activeMembersCount) {
    prompts.push({
      id: 'active-no-delivery',
      stageTitle: 'عضوات نشطات بدون أول طلب ناجح',
      message:
        'عضوات فريقج بدّن يشاركن الروابط، ساعديهن يحصلن أول طلب ناجح عبر إرسال ردود الزبونات الجاهزة ومواصفات الجهاز الحقيقية من المكتبة.',
      shareText: `نصيحة سريعة لأول طلب ✨ ركّزي بالرد على الزبونة إن سعر الجهاز ٥٠,٠٠٠ د.ع والدفع عند الاستلام (توصيل بغداد ٣ آلاف والمحافظات ٥ آلاف)، واطلبي منها الاسم ورقم الهاتف والعنوان بأقرب نقطة دالة حتى يتسجّل طلبها من رابطج. رابط المتجر للمراجعة:\n${storeLink}`,
      actionLabel: 'فتح مكتبة التسويق',
      actionTo: '/partner/marketing',
    });
  }

  if (stats.membersWithFirstDeliveredCount > 0 && stats.repeatDeliveredMembersCount < stats.membersWithFirstDeliveredCount) {
    prompts.push({
      id: 'after-first-order',
      stageTitle: 'متابعة ما بعد أول طلب ناجح',
      message:
        'مبارك! عندج عضوات حققن أول طلب مسلّم. تابعي وياهن حتى يحققن الطلب الثاني ويفهمن إن السحب مفتوح بدون حد أدنى.',
      shareText: `عاش إيدج على أول طلب ناجح 🌸 كل طلب يتسلّم وتنحسب قيمته ينزل لج ٧,٠٠٠ د.ع ونقطتين، وتكدرين تطلبين السحب على الماستر كارد بأي مبلغ متاح بدون حد أدنى.`,
      actionLabel: 'متابعة طلبات الفريق',
      actionTo: '/partner/team-orders',
    });
  }

  if (stats.repeatDeliveredMembersCount > 0) {
    prompts.push({
      id: 'repeat-orders',
      stageTitle: 'تشجيع تكرار الطلبات والمكافآت',
      message:
        'عندج عضوات حققن طلبين مسلّمين أو أكثر! شجّعيهن يكملن للوصول إلى فئات النقاط (٢٠ / ٥٠ / ١٠٠ / ٢٠٠ نقطة) ويبنن فريقهن المباشر.',
      shareText: `مبارك استمرارج بتحقيق الطلبات 💖 ويا كل طلب ناجح رصيدج ونقاطج يزيدون وتقربين أكثر من مكافآت النقاط (تبدي من ٢٠ نقطة) + عمولة ٣,٠٠٠ د.ع عن كل طلب تسجله أي شريكة تدعينها من رابطج.`,
      actionLabel: 'عرض مستويات النقاط',
      actionTo: '/partner/rewards',
    });
  }

  return prompts;
}

