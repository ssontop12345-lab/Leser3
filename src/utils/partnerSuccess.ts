import {
  buildOfficialKnowledgeBundle,
  type KnowledgeUserRole,
  type OfficialKnowledgeBundle,
} from '../data/knowledgeBase';
import type {
  MarketingAsset,
  Order,
  PartnerProgramSettings,
  PartnerPublic,
  PayoutRequest,
  PublicSettings,
  RecruitmentSupervisor,
  SalesPartner,
} from '../types';
import { isImageMarketingCategory } from './attribution';
import {
  computeNextRewardProgress,
  computePartnerComputedStats,
  formatCurrency,
  formatNumber,
} from './calculations';

export type PartnerSuccessStage =
  | 'new'
  | 'not_started'
  | 'has_orders'
  | 'first_sale_done';

export interface PartnerRoleAccessResult {
  effectiveRole: KnowledgeUserRole;
  canAccessPartnerSuccessCenter: boolean;
  isPausedPartner: boolean;
  canPromoteTeam: boolean;
  canSubmitOrdersOrPayouts: boolean;
  redirectSuggestedTo: string | null;
  statusNotice: string | null;
}

export interface MarketingLibraryCounts {
  totalActive: number;
  imagesCount: number;
  videoCount: number;
  copyCount: number;
  replyCount: number;
  isRemoteSynced: boolean;
}

export interface SuccessCenterPrimaryAction {
  stepNumber: number;
  badge: string;
  title: string;
  reason: string;
  ctaLabel: string;
  ctaTo: string;
  checklistKey?: string;
  supportsInlineCopyLink?: boolean;
  secondaryLabel?: string;
  secondaryTo?: string;
}

export interface SuccessCenterStep {
  stepNumber: 1 | 2 | 3 | 4 | 5;
  id: 'product' | 'marketing' | 'selling_link' | 'replies' | 'orders_commissions';
  title: string;
  description: string;
  realStatusLabel: string;
  done: boolean;
  isCurrentFocus: boolean;
  primaryTo: string;
  primaryLabel: string;
  secondaryTo?: string;
  secondaryLabel?: string;
  checklistKey?: string;
}

export interface PartnerSuccessPlan {
  stage: PartnerSuccessStage;
  stageLabel: string;
  stageSummary: string;
  honestDataNote: string | null;
  completedStepsCount: number;
  totalStepsCount: 5;
  primaryAction: SuccessCenterPrimaryAction;
  steps: SuccessCenterStep[];
  libraryCounts: MarketingLibraryCounts;
  storeLink: string;
  inviteLink: string;
  celebration: {
    show: boolean;
    headline: string;
    detail: string;
    repeatTip: string;
    teamOptionAllowed: boolean;
    teamOptionLabel: string;
    teamOptionTo: string;
  } | null;
  metrics: {
    visitsCount: number;
    personalOrdersCount: number;
    pendingOrdersCount: number;
    deliveredCount: number;
    cancelledOrReturnedCount: number;
    availableBalance: number;
    pendingCommissionTotal: number;
    pointsBalance: number;
    nextRewardRemainingPoints: number | null;
    nextRewardTitle: string | null;
    teamMembersCount: number;
  };
  knowledgeVersion: string;
}

export interface Phase2PartnerContext {
  role: 'partner';
  partnerStatus: SalesPartner['status'];
  stage: PartnerSuccessStage;
  completedStepsCount: number;
  hasAnyVisits: boolean;
  hasAnyOrders: boolean;
  hasDeliveredOrder: boolean;
  knowledgeVersion: string;
}

export function resolvePartnerSuccessAccess(params: {
  isAuthenticated: boolean;
  isAdmin: boolean;
  partnerAccount: Pick<SalesPartner, 'uid' | 'status'> | null;
  supervisorAccount: Pick<RecruitmentSupervisor, 'uid' | 'status'> | null;
}): PartnerRoleAccessResult {
  const { isAuthenticated, isAdmin, partnerAccount, supervisorAccount } = params;

  if (!isAuthenticated) {
    return {
      effectiveRole: 'guest',
      canAccessPartnerSuccessCenter: false,
      isPausedPartner: false,
      canPromoteTeam: false,
      canSubmitOrdersOrPayouts: false,
      redirectSuggestedTo: '/partner/login',
      statusNotice: 'يرجى تسجيل الدخول بحساب شريكة المبيعات لعرض مركز نجاحكِ.',
    };
  }

  if (supervisorAccount && !partnerAccount) {
    return {
      effectiveRole: 'supervisor',
      canAccessPartnerSuccessCenter: false,
      isPausedPartner: false,
      canPromoteTeam: false,
      canSubmitOrdersOrPayouts: false,
      redirectSuggestedTo: '/supervisor',
      statusNotice:
        'هذا الحساب مخصص لدور «مشرفة الاستقطاب» المستقل ولا يمتلك صلاحيات بيع المنتج أو مركز نجاح الشريكة.',
    };
  }

  if (!partnerAccount && isAdmin) {
    return {
      effectiveRole: 'admin',
      canAccessPartnerSuccessCenter: false,
      isPausedPartner: false,
      canPromoteTeam: false,
      canSubmitOrdersOrPayouts: false,
      redirectSuggestedTo: '/admin',
      statusNotice:
        'أنت مسجل بحساب الإدارة الرئيسي. مركز نجاح المسوّقة يظهر ضمن حساب شريكة المبيعات الفعلي فقط.',
    };
  }

  if (!partnerAccount) {
    return {
      effectiveRole: 'guest',
      canAccessPartnerSuccessCenter: false,
      isPausedPartner: false,
      canPromoteTeam: false,
      canSubmitOrdersOrPayouts: false,
      redirectSuggestedTo: '/partner/signup',
      statusNotice: 'أكملي بيانات تسجيل شريكة المبيعات أولاً حتى ينفتح لج مركز نجاحكِ.',
    };
  }

  const isPaused = partnerAccount.status === 'paused';
  return {
    effectiveRole: 'partner',
    canAccessPartnerSuccessCenter: true,
    isPausedPartner: isPaused,
    canPromoteTeam: !isPaused,
    canSubmitOrdersOrPayouts: !isPaused,
    redirectSuggestedTo: null,
    statusNotice: isPaused
      ? 'حسابج موقوف مؤقتاً من الإدارة: تگدرين تتابعين خطواتج وطلباتج السابقة، بينما طلبات السحب والمكافآت والروابط الجديدة تتفعّل عند إعادة تفعيل الحساب.'
      : null,
  };
}

export const DEFAULT_FALLBACK_LIBRARY_COUNTS: Omit<
  MarketingLibraryCounts,
  'isRemoteSynced'
> = {
  totalActive: 23,
  imagesCount: 13,
  videoCount: 5,
  copyCount: 2,
  replyCount: 3,
};

export function summarizeMarketingLibrary(
  marketingAssets: Array<Pick<MarketingAsset, 'category' | 'active'>>,
  fallbackAssets?: Array<Pick<MarketingAsset, 'category' | 'active'>>,
): MarketingLibraryCounts {
  const activeRemote = marketingAssets.filter((a) => a.active);
  if (activeRemote.length > 0) {
    return {
      totalActive: activeRemote.length,
      imagesCount: activeRemote.filter((a) => isImageMarketingCategory(a.category)).length,
      videoCount: activeRemote.filter((a) => a.category === 'video').length,
      copyCount: activeRemote.filter((a) => a.category === 'copy').length,
      replyCount: activeRemote.filter((a) => a.category === 'reply').length,
      isRemoteSynced: true,
    };
  }

  if (fallbackAssets && fallbackAssets.length > 0) {
    const activeFallback = fallbackAssets.filter((a) => a.active);
    return {
      totalActive: activeFallback.length,
      imagesCount: activeFallback.filter((a) => isImageMarketingCategory(a.category)).length,
      videoCount: activeFallback.filter((a) => a.category === 'video').length,
      copyCount: activeFallback.filter((a) => a.category === 'copy').length,
      replyCount: activeFallback.filter((a) => a.category === 'reply').length,
      isRemoteSynced: false,
    };
  }

  return {
    ...DEFAULT_FALLBACK_LIBRARY_COUNTS,
    isRemoteSynced: false,
  };
}

export function determinePartnerSuccessStage(params: {
  partner: Pick<SalesPartner, 'visits' | 'onboardingCompleted'>;
  personalOrdersCount: number;
  deliveredCount: number;
  checklistFlags: Record<string, boolean>;
}): PartnerSuccessStage {
  if (params.deliveredCount >= 1) {
    return 'first_sale_done';
  }
  if (params.personalOrdersCount > 0) {
    return 'has_orders';
  }
  const hasInteracted =
    (params.partner.visits ?? 0) > 0 ||
    Boolean(params.partner.onboardingCompleted) ||
    Boolean(params.checklistFlags.viewedProductGuide) ||
    Boolean(params.checklistFlags.downloadedMarketingAsset) ||
    Boolean(params.checklistFlags.openedMarketing) ||
    Boolean(params.checklistFlags.copiedStoreLink) ||
    Boolean(params.checklistFlags.reviewedRepliesGuide) ||
    Boolean(params.checklistFlags.viewedEarnings);

  return hasInteracted ? 'not_started' : 'new';
}

export function buildPartnerSuccessPlan(params: {
  partner: SalesPartner;
  personalOrders: Order[];
  teamOrders?: Order[];
  teamMembers?: PartnerPublic[];
  payouts?: PayoutRequest[];
  checklistFlags?: Record<string, boolean>;
  marketingAssets?: MarketingAsset[];
  fallbackMarketingAssets?: Array<Pick<MarketingAsset, 'category' | 'active'>>;
  publicSettings: PublicSettings;
  partnerSettings: PartnerProgramSettings;
  knowledgeBundle?: OfficialKnowledgeBundle;
  originPrefix?: string;
}): PartnerSuccessPlan {
  const {
    partner,
    personalOrders,
    teamOrders = [],
    teamMembers = [],
    payouts = [],
    checklistFlags = {},
    marketingAssets = [],
    fallbackMarketingAssets,
    publicSettings,
    partnerSettings,
    originPrefix = '',
  } = params;

  const bundle =
    params.knowledgeBundle ??
    buildOfficialKnowledgeBundle(publicSettings, partnerSettings);

  const stats = computePartnerComputedStats({
    partner,
    personalOrders,
    teamOrders,
    teamMembers,
    payouts,
    partnerSettings,
  });

  const rewardProgress = computeNextRewardProgress(
    partner.pointsBalance,
    partnerSettings.rewardTiers,
  );
  const libraryCounts = summarizeMarketingLibrary(
    marketingAssets,
    fallbackMarketingAssets,
  );

  const storeLink = originPrefix
    ? `${originPrefix}#/store/${partner.slug}`
    : `#/store/${partner.slug}`;
  const inviteLink = originPrefix
    ? `${originPrefix}#/join?invite=${partner.code}`
    : `#/join?invite=${partner.code}`;

  const visitsCount = partner.visits ?? 0;
  const pendingOrdersCount = stats.newOrdersCount + stats.inDeliveryCount;

  const stage = determinePartnerSuccessStage({
    partner,
    personalOrdersCount: stats.personalOrdersCount,
    deliveredCount: stats.deliveredCount,
    checklistFlags,
  });

  const step1Done =
    Boolean(checklistFlags.viewedProductGuide) || stats.personalOrdersCount > 0;
  const step2Done =
    Boolean(checklistFlags.downloadedMarketingAsset || checklistFlags.openedMarketing) ||
    stats.personalOrdersCount > 0;
  const step3Done =
    Boolean(checklistFlags.copiedStoreLink) ||
    visitsCount > 0 ||
    stats.personalOrdersCount > 0;
  const step4Done =
    Boolean(checklistFlags.reviewedRepliesGuide || checklistFlags.downloadedMarketingAsset) ||
    stats.personalOrdersCount > 0;
  const step5Done =
    stats.deliveredCount > 0 ||
    (stats.personalOrdersCount > 0 && Boolean(checklistFlags.viewedEarnings));

  const currency = bundle.pricing.currency;
  const priceText = formatCurrency(bundle.pricing.price, currency);
  const personalCommText = formatCurrency(
    bundle.commissionsAndRewards.commissionPersonal,
    currency,
  );
  const baghdadTotalText = formatCurrency(
    bundle.pricing.baghdadSingleUnitTotal,
    currency,
  );
  const provincesTotalText = formatCurrency(
    bundle.pricing.provincesSingleUnitTotal,
    currency,
  );

  let primaryAction: SuccessCenterPrimaryAction;
  let focusStepId: SuccessCenterStep['id'] = 'product';

  if (partner.status === 'paused') {
    focusStepId = 'orders_commissions';
    primaryAction = {
      stepNumber: 5,
      badge: 'تنبيه حالة الحساب',
      title: 'حسابج موقوف مؤقتاً — راجعي سجل طلباتج ومحفظتج',
      reason:
        'تگدرين تتابعين حالة طلباتج السابقة ورصيدج من هنا، بينما السحب والمكافآت تتفعّل عند إعادة تنشيط الحساب من الإدارة.',
      ctaLabel: 'مراجعة طلباتي',
      ctaTo: '/partner/orders',
      secondaryLabel: 'عرض المحفظة',
      secondaryTo: '/partner/earnings',
    };
  } else if (stage === 'new') {
    focusStepId = 'product';
    primaryAction = {
      stepNumber: 1,
      badge: 'أهم خطوة الآن · البداية',
      title: 'تعرّفي على الجهاز وسعره الحقيقي قبل النشر',
      reason: `اقري معلومات ${bundle.productName} بتقنية IPL (${priceText} والدفع عند الاستلام) حتى تشرحينه للزبونات بوضوح وصدق بدون مبالغة.`,
      ctaLabel: 'افتحي دليل الجهاز',
      ctaTo: '/how-to-use',
      checklistKey: 'viewedProductGuide',
      secondaryLabel: 'أو اختاري مادة تسويقية',
      secondaryTo: '/partner/marketing',
    };
  } else if (stage === 'not_started') {
    if (!step2Done) {
      focusStepId = 'marketing';
      primaryAction = {
        stepNumber: 2,
        badge: 'أهم خطوة الآن · التجهيز',
        title: 'اختاري أول صورة أو فيديو ونص من مكتبة التسويق',
        reason: `متوفر الآن ${formatNumber(libraryCounts.imagesCount)} صورة و${formatNumber(libraryCounts.videoCount)} فيديو و${formatNumber(libraryCounts.copyCount)} نص جاهز — اختاري مادة وحدة وانشريها اليوم.`,
        ctaLabel: 'افتحي مكتبة التسويق',
        ctaTo: '/partner/marketing',
        checklistKey: 'openedMarketing',
        secondaryLabel: 'رابط متجري الشخصي',
        secondaryTo: '/partner/link',
      };
    } else if (!step3Done) {
      focusStepId = 'selling_link';
      primaryAction = {
        stepNumber: 3,
        badge: 'أهم خطوة الآن · النشر',
        title: 'انسخي وشاركي رابط البيع الشخصي ويا منشورج',
        reason:
          'رابط المتجر الخاص بيج هو اللي يثبت إن كل طلب تطلبَه الزبونة ينحسب لرصيدج فوراً (صلاحية الإحالة ' +
          `${formatNumber(bundle.pricing.attributionDays)} يوم).`,
        ctaLabel: 'إدارة ومشاركة رابط البيع',
        ctaTo: '/partner/link',
        checklistKey: 'copiedStoreLink',
        supportsInlineCopyLink: true,
      };
    } else if (visitsCount > 0) {
      focusStepId = 'replies';
      primaryAction = {
        stepNumber: 4,
        badge: 'أهم خطوة الآن · تحويل الزيارات لطلبات',
        title: 'استخدمي الردود السريعة لتحويل استفسارات الزبونات لأول طلب',
        reason: `وصلت ${formatNumber(visitsCount)} زيارة لرابطج لحد هسه! راجعي ردود السعر والعلبة والنتائج الواقعية حتى تثبتين أول طلب بوضوح.`,
        ctaLabel: 'افتحي الردود السريعة',
        ctaTo: '/partner/marketing?category=reply',
        checklistKey: 'reviewedRepliesGuide',
        secondaryLabel: 'سجّلي طلب يدوي',
        secondaryTo: '/partner/orders',
      };
    } else {
      focusStepId = 'selling_link';
      primaryAction = {
        stepNumber: 3,
        badge: 'أهم خطوة الآن · أول حملة',
        title: 'انشري أول ستوري أو منشور وأرفقي رابط البيع الخاص بيج',
        reason:
          'ما مسجّلة زيارات أو طلبات بعد؛ شاركي صورة من المكتبة مع رابط متجرج بواتساب أو إنستغرام أو تيك توك حتى تبدأ الزيارات.',
        ctaLabel: 'مشاركة رابط البيع',
        ctaTo: '/partner/link',
        checklistKey: 'copiedStoreLink',
        supportsInlineCopyLink: true,
        secondaryLabel: 'فتح مكتبة التسويق',
        secondaryTo: '/partner/marketing',
      };
    }
  } else if (stage === 'has_orders') {
    if (pendingOrdersCount > 0) {
      focusStepId = 'orders_commissions';
      primaryAction = {
        stepNumber: 5,
        badge: 'أهم خطوة الآن · متابعة الطلبات',
        title: `عندج ${formatNumber(pendingOrdersCount)} طلب قيد المتابعة — راقبي مراحل التسليم`,
        reason: `عمولة الطلب الشخصي (${personalCommText} + ${formatNumber(bundle.commissionsAndRewards.pointsPerOrder)} نقطة) تنضاف لرصيدج فور تحوّل الحالة إلى «تم التسليم والتحصيل».`,
        ctaLabel: 'تابعي طلباتج الآن',
        ctaTo: '/partner/orders',
        checklistKey: 'viewedEarnings',
        secondaryLabel: 'استعراض المحفظة',
        secondaryTo: '/partner/earnings',
      };
    } else {
      focusStepId = 'replies';
      primaryAction = {
        stepNumber: 4,
        badge: 'أهم خطوة الآن · تحسين التثبيت',
        title: 'حسّني تثبيت الطلبات القادمة وتأكدي من وضوح العنوان',
        reason:
          'الطلبات السابقة انتهت كملغاة أو مرتجعة؛ راجعي الردود السريعة وتأكدي من شرح السعر والتوصيل وأخذ أقرب نقطة دالة واضحة من الزبونة.',
        ctaLabel: 'مراجعة الردود السريعة',
        ctaTo: '/partner/marketing?category=reply',
        checklistKey: 'reviewedRepliesGuide',
        secondaryLabel: 'طلباتي السابقة',
        secondaryTo: '/partner/orders',
      };
    }
  } else {
    focusStepId = 'orders_commissions';
    if (stats.availableBalance > 0) {
      primaryAction = {
        stepNumber: 5,
        badge: 'إنجاز أول بيع ناجح',
        title: `ألف مبارك! رصيدج الجاهز للسحب ${formatCurrency(stats.availableBalance, currency)}`,
        reason:
          'حققتي طلب مسلّم ومحصّل فعلياً. تگدرين تطلبين السحب بالماستر كارد بدون حد أدنى، وتستمرين بنشر المواد لمضاعفة أرباحج ونقاطج.',
        ctaLabel: 'افتحي محفظتي والسحب',
        ctaTo: '/partner/earnings',
        checklistKey: 'viewedEarnings',
        secondaryLabel: 'انشري مادة جديدة',
        secondaryTo: '/partner/marketing',
      };
    } else {
      primaryAction = {
        stepNumber: 2,
        badge: 'إنجاز مستمر · كرّري النجاح',
        title:
          rewardProgress.target && rewardProgress.remaining > 0
            ? `واصلي النشر — باقي ${formatNumber(rewardProgress.remaining)} نقطة على ${rewardProgress.target.title}`
            : 'كرّري نجاحج وانشري مادة جديدة لزيادة مبيعاتج',
        reason: `سجّلتي ${formatNumber(stats.deliveredCount)} طلب مسلّم حتى الآن. استمري بمشاركة رابطج وردودج أو شاركي رابط دعوة الفريق المباشر.`,
        ctaLabel: 'اختاري مادة للنشر التالي',
        ctaTo: '/partner/marketing',
        secondaryLabel: 'متابعة النقاط والمكافآت',
        secondaryTo: '/partner/rewards',
      };
    }
  }

  const stageMeta: Record<
    PartnerSuccessStage,
    { label: string; summary: string }
  > = {
    new: {
      label: 'بداية جديدة',
      summary:
        'سجّلتي بنجاح — ابدئي بالخطوة الأولى لتتعرّفي على الجهاز وتجهّزي أول منشور مع رابطج.',
    },
    not_started: {
      label: 'جاهزة لأول طلب',
      summary:
        'حسابج مفعّل ولم يتسجّل أول طلب بعد — ركّزي على اختيار مادة واحدة ومشاركة رابط البيع الخاص بيج.',
    },
    has_orders: {
      label: 'طلبات قيد المتابعة',
      summary: `عندج ${formatNumber(stats.personalOrdersCount)} طلب مسجّل حتى الآن — تابعي مسار التوصيل لحد «تم التسليم والتحصيل» واستعدي للطلب التالي.`,
    },
    first_sale_done: {
      label: 'أول بيع ناجح متحقق',
      summary: `تم تسليم وتحصيل ${formatNumber(stats.deliveredCount)} طلب شخصي بنجاح — تكدرين تسحبين أرباحج وتكرّرين المبيعات أو توسّعين فريقج.`,
    },
  };

  const steps: SuccessCenterStep[] = [
    {
      stepNumber: 1,
      id: 'product',
      title: 'تعرّفي على المنتج',
      description: `جهاز منزلي بتقنية IPL لتقليل نمو الشعر وكثافته تدريجياً (مو إزالة نهائية ولا وعود ١٠٠٪). السعر ${priceText}، الإجمالي ببغداد ${baghdadTotalText} وبالمحافظات ${provincesTotalText} والدفع عند الاستلام.`,
      realStatusLabel: step1Done
        ? 'تمت مراجعة دليل الجهاز'
        : 'مفتوح للمراجعة (بدون تخمين مواصفات)',
      done: step1Done,
      isCurrentFocus: focusStepId === 'product',
      primaryTo: '/how-to-use',
      primaryLabel: 'دليل الاستخدام والمواصفات',
      secondaryTo: '/store',
      secondaryLabel: 'معاينة المتجر الرسمي',
      checklistKey: 'viewedProductGuide',
    },
    {
      stepNumber: 2,
      id: 'marketing',
      title: 'اختاري مادة تسويقية',
      description:
        'اختاري صورة حقيقية أو فيديو قصير مع النص العراقي الجاهز وانشريه بحساباتج أو بالستوري. الالتزام بالأسعار والوصف الواقعي يبني ثقة الزبونات.',
      realStatusLabel: `متوفر الآن: ${formatNumber(libraryCounts.imagesCount)} صورة · ${formatNumber(libraryCounts.videoCount)} فيديو · ${formatNumber(libraryCounts.copyCount)} نص`,
      done: step2Done,
      isCurrentFocus: focusStepId === 'marketing',
      primaryTo: '/partner/marketing',
      primaryLabel: 'فتح مكتبة التسويق',
      checklistKey: 'openedMarketing',
    },
    {
      stepNumber: 3,
      id: 'selling_link',
      title: 'شاركي رابط البيع',
      description: `هذا رابط متجرج الشخصي (صالح بالمتصفح لمدة ${formatNumber(bundle.pricing.attributionDays)} يوم لأول إحالة). انسخيه أو شاركيه ويا كل منشور أو محادثة حتى ينربط الطلب باسمج تلقائياً.`,
      realStatusLabel:
        visitsCount > 0
          ? `${formatNumber(visitsCount)} زيارة مسجّلة لرابطج`
          : 'جاهز للنسخ والمشاركة (٠ زيارات مسجّلة بعد)',
      done: step3Done,
      isCurrentFocus: focusStepId === 'selling_link',
      primaryTo: '/partner/link',
      primaryLabel: 'صفحة الروابط وQR',
      secondaryTo: `/store/${partner.slug}`,
      secondaryLabel: 'فتح رابط المتجر',
      checklistKey: 'copiedStoreLink',
    },
    {
      stepNumber: 4,
      id: 'replies',
      title: 'تعلّمي الرد على المهتمات',
      description:
        'استخدمي قسم «ردود سريعة» داخل مكتبة التسويق: رد المحتويات لمن تسأل عن العلبة، رد IPL لمن تسأل عن الفرق عن الليزر، ورد الجدول (٨ جلسات أسبوعية) لمن تسأل عن المدة والنتائج.',
      realStatusLabel: `${formatNumber(libraryCounts.replyCount)} رد سريع جاهز داخل المكتبة`,
      done: step4Done,
      isCurrentFocus: focusStepId === 'replies',
      primaryTo: '/partner/marketing?category=reply',
      primaryLabel: 'فتح الردود السريعة بالمكتبة',
      checklistKey: 'reviewedRepliesGuide',
    },
    {
      stepNumber: 5,
      id: 'orders_commissions',
      title: 'تابعي الطلبات والعمولات',
      description: `كل طلب شخصي يوصل لحالة «تم التسليم والتحصيل» تنزل عليه ${personalCommText} + ${formatNumber(bundle.commissionsAndRewards.pointsPerOrder)} نقطة برصيدج. السحب بالماستر كارد مفتوح بدون حد أدنى لأي رصيد أكبر من صفر.`,
      realStatusLabel:
        stats.personalOrdersCount > 0
          ? `${formatNumber(stats.personalOrdersCount)} طلب (${formatNumber(stats.deliveredCount)} مسلّم · ${formatNumber(pendingOrdersCount)} قيد المتابعة)`
          : 'ماكو طلبات مسجّلة بعد — التتبع يبدأ فور أول طلب',
      done: step5Done,
      isCurrentFocus: focusStepId === 'orders_commissions',
      primaryTo: '/partner/orders',
      primaryLabel: 'متابعة طلباتي',
      secondaryTo: '/partner/earnings',
      secondaryLabel: 'محفظتي والسحب',
      checklistKey: 'viewedEarnings',
    },
  ];

  const completedStepsCount = steps.filter((s) => s.done).length;

  const honestDataNote = !libraryCounts.isRemoteSynced
    ? 'ملاحظة: أعداد المواد المعروضة حالياً تمثّل الحزمة التأسيسية المتوفرة بالمكتبة لحين تزامن أي إضافات جديدة من الإدارة.'
    : stats.personalOrdersCount === 0 && visitsCount === 0
      ? 'البيانات المعروضة حقيقية من حسابج: لا توجد زيارات أو طلبات مسجّلة بعد حتى لا نعرض أي أرقام غير فعلية.'
      : null;

  const celebration =
    stage === 'first_sale_done'
      ? {
          show: true,
          headline: `مبارك! أنجزتي ${formatNumber(stats.deliveredCount)} طلب ناجح ومحصّل`,
          detail: `إجمالي عمولتج الشخصية المحققة ${formatCurrency(stats.earnedPersonalCommission, currency)} ورصيد نقاطج الحالي ${formatNumber(stats.pointsBalance)} نقطة.`,
          repeatTip:
            rewardProgress.target && rewardProgress.remaining > 0
              ? `الهدف الجاي: كرّري النشر للوصول إلى ${rewardProgress.target.title} (باقي ${formatNumber(rewardProgress.remaining)} نقطة).`
              : 'حافظي على وتيرة النشر الأسبوعية واستفيدي من تنوّع الفيديوهات والصور بالمكتبة.',
          teamOptionAllowed: partner.status === 'active',
          teamOptionLabel: 'بناء فريقج المباشر (اختياري · مستوى ١)',
          teamOptionTo: '/partner/team',
        }
      : null;

  return {
    stage,
    stageLabel: stageMeta[stage].label,
    stageSummary: stageMeta[stage].summary,
    honestDataNote,
    completedStepsCount,
    totalStepsCount: 5,
    primaryAction,
    steps,
    libraryCounts,
    storeLink,
    inviteLink,
    celebration,
    metrics: {
      visitsCount,
      personalOrdersCount: stats.personalOrdersCount,
      pendingOrdersCount,
      deliveredCount: stats.deliveredCount,
      cancelledOrReturnedCount: stats.cancelledOrReturnedCount,
      availableBalance: stats.availableBalance,
      pendingCommissionTotal: stats.expectedPersonalCommission,
      pointsBalance: stats.pointsBalance,
      nextRewardRemainingPoints: rewardProgress.target ? rewardProgress.remaining : null,
      nextRewardTitle: rewardProgress.target?.title ?? null,
      teamMembersCount: stats.teamMembers.length,
    },
    knowledgeVersion: bundle.version,
  };
}

export function buildPartnerPhase2Context(
  partner: Pick<SalesPartner, 'status' | 'visits'>,
  plan: PartnerSuccessPlan,
): Phase2PartnerContext {
  return {
    role: 'partner',
    partnerStatus: partner.status,
    stage: plan.stage,
    completedStepsCount: plan.completedStepsCount,
    hasAnyVisits: (partner.visits ?? 0) > 0,
    hasAnyOrders: plan.metrics.personalOrdersCount > 0,
    hasDeliveredOrder: plan.metrics.deliveredCount > 0,
    knowledgeVersion: plan.knowledgeVersion,
  };
}
