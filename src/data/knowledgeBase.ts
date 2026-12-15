import type { PartnerProgramSettings, PublicSettings } from '../types';

export type KnowledgeUserRole = 'partner' | 'supervisor' | 'admin' | 'guest';
import {
  DEFAULT_PARTNER_PROGRAM_SETTINGS,
  DEFAULT_PUBLIC_SETTINGS,
  HOW_TO_USE_AFTER,
  HOW_TO_USE_BEFORE,
  HOW_TO_USE_DURING,
} from './defaults.ts';
import { formatCurrency, formatNumber } from '../utils/calculations.ts';

export type KnowledgeDomain =
  | 'product'
  | 'usage'
  | 'pricing_delivery'
  | 'compliance'
  | 'commissions_payouts'
  | 'replies_guidance'
  | 'roles';

export type KnowledgeAudience = 'all' | 'customer' | 'partner' | 'supervisor';

export interface KnowledgeTopic {
  id: string;
  domain: KnowledgeDomain;
  audience: KnowledgeAudience;
  title: string;
  summary: string;
  facts: string[];
  keywords: string[];
  sourceRef: string;
}

export interface ReplyGuidanceEntry {
  id: string;
  categoryLabel: string;
  whenToUse: string;
  recommendedPoints: string[];
  avoidSaying: string;
  libraryCategory: 'reply';
  targetRoute: '/partner/marketing?category=reply';
}

export interface ComplianceRule {
  id: string;
  title: string;
  mustDo: string;
  mustAvoid: string;
}

export interface OfficialKnowledgeBundle {
  version: string;
  brandName: string;
  productName: string;
  pricing: {
    price: number;
    currency: string;
    shippingBaghdad: number;
    shippingProvinces: number;
    baghdadSingleUnitTotal: number;
    provincesSingleUnitTotal: number;
    deliveryDays: string;
    attributionDays: number;
    paymentMethod: string;
    productAvailable: boolean;
  };
  productFacts: {
    technologySummary: string;
    realisticFraming: string;
    confirmedSpecs: Array<{ key: string; label: string; value: string }>;
    unconfirmedSpecLabels: string[];
  };
  usageGuide: {
    scheduleSummary: string;
    scheduleEnabled: boolean;
    schedulePauseMessage: string;
    beforeSteps: readonly string[];
    duringSteps: readonly string[];
    afterSteps: readonly string[];
    safetyNotes: readonly string[];
  };
  commissionsAndRewards: {
    commissionPersonal: number;
    commissionTeam: number;
    commissionSupervisor: number;
    pointsPerOrder: number;
    minWithdrawal: number;
    rewardCap: number;
    rewardTiers: PartnerProgramSettings['rewardTiers'];
    settlementRule: string;
    payoutSecurityRule: string;
  };
  complianceRules: ComplianceRule[];
  replyGuidance: ReplyGuidanceEntry[];
  faqs: Array<{ q: string; a: string }>;
  topics: KnowledgeTopic[];
}

export const KNOWLEDGE_SOURCE_METADATA = {
  version: '2026.1-phase1',
  sourceFiles: [
    'src/data/defaults.ts',
    'src/data/seed.ts',
    'src/pages/StorePage.tsx',
    'src/pages/HowToUsePage.tsx',
    'src/pages/partner/PartnerGuidePage.tsx',
    'src/utils/calculations.ts',
  ],
  excludesSensitiveFields: ['privateSettings.internalCost', 'customerPII', 'otherPartnerData'],
} as const;

export const COMPLIANCE_RULES: ComplianceRule[] = [
  {
    id: 'ipl_realistic_framing',
    title: 'وصف تقنية IPL بصدق بدون تهويل',
    mustDo: 'توضيح أن الجهاز يشتغل بتقنية IPL المنزلية لتقليل نمو الشعر وكثافته تدريجياً مع الالتزام بالجدول.',
    mustAvoid: 'يُمنع الوعد بـ «إزالة نهائية ١٠٠٪ للأبد» أو النتائج الفورية من أول جلسة أو تسميته ليزر عيادات طبي.',
  },
  {
    id: 'no_100_percent_guarantees',
    title: 'عدم تقديم ضمانات مطلقة',
    mustDo: 'ذكر أن الاستجابة تختلف من شخص لثاني حسب لون البشرة والشعر والانتظام بالجلسات.',
    mustAvoid: 'يُمنع كتابة «مضمون ١٠٠٪ للجميع» أو «آمن ١٠٠٪ بدون أي استثناءات».',
  },
  {
    id: 'no_invented_specs',
    title: 'الالتزام بالمواصفات المثبتة فقط',
    mustDo: 'ذكر الملحقات وطريقة التشغيل المثبتة بالمتجر فقط؛ وإذا سألت الزبونة عن رقم غير مثبت يُحال للدليل الورقي أو الإدارة.',
    mustAvoid: 'يُمنع اختلاق عدد ومضات أو مستويات طاقة أو مواصفات تقنية غير موجودة ببطاقة المتجر.',
  },
  {
    id: 'transparent_pricing_cod',
    title: 'وضوح السعر والتوصيل والدفع عند الاستلام',
    mustDo: 'ذكر سعر الجهاز وأجور التوصيل لبغداد والمحافظات بوضوح، وأن الدفع نقداً عند الاستلام بعد التأكيد الهاتفي.',
    mustAvoid: 'يُمنع إخفاء أجور التوصيل أو طلب تحويل مالي مسبق خارج آلية المتجر الرسمية.',
  },
  {
    id: 'commission_and_payout_honesty',
    title: 'الشفافية في العمولات والسحب',
    mustDo: 'العمل بالعمولة على الطلبات المسلّمة والمحصّلة فقط، والسحب بالماستر كارد باسم صاحبة البطاقة ورقمها فقط.',
    mustAvoid: 'يُمنع الوعد براتب ثابت أو أرباح مضمونة، ويُمنع طلب CVV أو PIN أو OTP.',
  },
];

export const REPLY_GUIDANCE_ENTRIES: ReplyGuidanceEntry[] = [
  {
    id: 'reply_box_contents',
    categoryLabel: 'محتويات العلبة والمواصفات',
    whenToUse: 'عندما تسأل الزبونة: شنو يجي داخل العلبة أو شلون يشتغل الجهاز بالبيت؟',
    recommendedPoints: [
      'الجهاز بتقنية IPL المنزلية، محوّل الطاقة الكهربائي، نظارة حماية للعين، شفرة حلاقة، ودليل المستخدم.',
      'التشغيل كهربائي سلكي مباشر عبر المحوّل المرفق بدون بطارية شحن.',
    ],
    avoidSaying: 'لا تضيفين ملحقات غير موجودة أو أرقام ومضات غير مثبتة في المتجر.',
    libraryCategory: 'reply',
    targetRoute: '/partner/marketing?category=reply',
  },
  {
    id: 'reply_results_timeline',
    categoryLabel: 'النتائج ومدة الاستخدام',
    whenToUse: 'عندما تسأل الزبونة: شگد يطوّل حتى يبين الفرق؟ أو هل يزيل الشعر نهائياً؟',
    recommendedPoints: [
      'يساعد على تقليل نمو الشعر وكثافته تدريجياً مع الالتزام بجلسة أسبوعية لمدة ٨ جلسات (تقريباً شهرين).',
      'تختلف الاستجابة حسب طبيعة البشرة والشعر، وبعد إكمال الجدول قد تحتاج جلسات متابعة متباعدة.',
    ],
    avoidSaying: 'لا توعدين بإزالة نهائية للأبد أو نتيجة مضمونة ١٠٠٪ من أول جلسة.',
    libraryCategory: 'reply',
    targetRoute: '/partner/marketing?category=reply',
  },
  {
    id: 'reply_ipl_vs_laser',
    categoryLabel: 'الفرق بين IPL والليزر',
    whenToUse: 'عندما تسأل الزبونة: هل هذا الجهاز ليزر نفس العيادات لو يختلف؟',
    recommendedPoints: [
      'يشتغل بتقنية IPL (الضوء النبضي المكثف) المصممة للاستخدام المنزلي وتختلف عن ليزر العيادات الطبي.',
      'استخدامه مريح بخصوصية البيت ضمن تعليمات السلامة (قبل وأثناء وبعد الجلسة).',
    ],
    avoidSaying: 'لا تصفينه كليزر عيادات طبي أو بديل طبي مضمون.',
    libraryCategory: 'reply',
    targetRoute: '/partner/marketing?category=reply',
  },
  {
    id: 'reply_price_and_order',
    categoryLabel: 'السعر والتوصيل وتثبيت الطلب',
    whenToUse: 'عندما تصبح الزبونة مهتمة بالطلب وتريد معرفة السعر أو طريقة الإرسال.',
    recommendedPoints: [
      'توضيح السعر الرسمي والتوصيل (بغداد / المحافظات) وأن الدفع نقداً عند الاستلام بعد التأكيد الهاتفي.',
      'إما ترسلين لها رابط متجرج الشخصي لتطلب مباشرة، أو تاخذين موافقتها وتسجلين بياناتها بطلب يدوي.',
    ],
    avoidSaying: 'لا تطلبين دفع مسبق ولا تنسين كتابة أقرب نقطة دالة واضحة بالعنوان.',
    libraryCategory: 'reply',
    targetRoute: '/partner/marketing?category=reply',
  },
];

export function buildOfficialKnowledgeBundle(
  publicSettings: PublicSettings = DEFAULT_PUBLIC_SETTINGS,
  partnerSettings: PartnerProgramSettings = DEFAULT_PARTNER_PROGRAM_SETTINGS,
): OfficialKnowledgeBundle {
  const currency = publicSettings.currency || DEFAULT_PUBLIC_SETTINGS.currency;
  const price = Number.isFinite(publicSettings.price)
    ? publicSettings.price
    : DEFAULT_PUBLIC_SETTINGS.price;
  const shippingBaghdad = Number.isFinite(publicSettings.shippingBaghdad)
    ? publicSettings.shippingBaghdad
    : DEFAULT_PUBLIC_SETTINGS.shippingBaghdad;
  const shippingProvinces = Number.isFinite(publicSettings.shippingProvinces)
    ? publicSettings.shippingProvinces
    : DEFAULT_PUBLIC_SETTINGS.shippingProvinces;
  const attributionDays = publicSettings.attributionDays || DEFAULT_PUBLIC_SETTINGS.attributionDays;
  const deliveryDays = publicSettings.deliveryDays || DEFAULT_PUBLIC_SETTINGS.deliveryDays;

  const specs = publicSettings.specs ?? DEFAULT_PUBLIC_SETTINGS.specs;
  const confirmedSpecs: Array<{ key: string; label: string; value: string }> = [
    {
      key: 'technology',
      label: 'التقنية',
      value: 'IPL (الضوء النبضي المكثف) للاستخدام المنزلي — تختلف عن الليزر الطبي بالعيادات',
    },
  ];
  const unconfirmedSpecLabels: string[] = [];

  if (specs.accessories?.trim()) {
    confirmedSpecs.push({
      key: 'accessories',
      label: 'الملحقات داخل العلبة',
      value: specs.accessories.trim(),
    });
  }
  if (specs.powerMethod?.trim()) {
    confirmedSpecs.push({
      key: 'powerMethod',
      label: 'طريقة الطاقة والتشغيل',
      value: specs.powerMethod.trim(),
    });
  }
  if (specs.extraSpecs?.trim()) {
    confirmedSpecs.push({
      key: 'extraSpecs',
      label: 'الشكل والتصميم المثبت',
      value: specs.extraSpecs.trim(),
    });
  }

  const optionalNumericSpecs: Array<{ key: keyof typeof specs; label: string }> = [
    { key: 'flashCount', label: 'عدد الومضات' },
    { key: 'energyLevels', label: 'مستويات الطاقة' },
    { key: 'skinSensor', label: 'مستشعر ملامسة البشرة' },
    { key: 'flashWindowArea', label: 'مساحة نافذة الوميض' },
  ];

  optionalNumericSpecs.forEach(({ key, label }) => {
    const val = specs[key]?.trim();
    if (val) {
      confirmedSpecs.push({ key, label, value: val });
    } else {
      unconfirmedSpecLabels.push(label);
    }
  });

  const commissionPersonal = partnerSettings.commissionPersonal ?? DEFAULT_PARTNER_PROGRAM_SETTINGS.commissionPersonal;
  const commissionTeam = partnerSettings.commissionTeam ?? DEFAULT_PARTNER_PROGRAM_SETTINGS.commissionTeam;
  const commissionSupervisor =
    partnerSettings.commissionSupervisor ?? DEFAULT_PARTNER_PROGRAM_SETTINGS.commissionSupervisor ?? 5000;
  const pointsPerOrder = partnerSettings.pointsPerOrder ?? DEFAULT_PARTNER_PROGRAM_SETTINGS.pointsPerOrder;
  const rewardCap = partnerSettings.rewardCap ?? DEFAULT_PARTNER_PROGRAM_SETTINGS.rewardCap;
  const rewardTiers =
    partnerSettings.rewardTiers?.length > 0
      ? partnerSettings.rewardTiers
      : DEFAULT_PARTNER_PROGRAM_SETTINGS.rewardTiers;

  const pricing = {
    price,
    currency,
    shippingBaghdad,
    shippingProvinces,
    baghdadSingleUnitTotal: price + shippingBaghdad,
    provincesSingleUnitTotal: price + shippingProvinces,
    deliveryDays,
    attributionDays,
    paymentMethod: 'الدفع نقداً عند الاستلام لكل محافظات العراق بعد التأكيد الهاتفي',
    productAvailable: publicSettings.productAvailable,
  };

  const productFacts = {
    technologySummary:
      'جهاز منزلي يشتغل بتقنية الضوء النبضي المكثف (IPL)، مصمم للاستخدام الشخصي بالبيت ويساعد في تقليل نمو الشعر وكثافته تدريجياً.',
    realisticFraming:
      'تقنية IPL تقلل نمو الشعر وكثافته تدريجياً مع الالتزام بالجدول الأسبوعي (٨ جلسات)، وتختلف الاستجابة من شخص لثاني حسب لون البشرة والشعر.',
    confirmedSpecs,
    unconfirmedSpecLabels,
  };

  const usageGuide = {
    scheduleSummary:
      'جلسة واحدة كل أسبوع لمدة ٨ جلسات (تقريباً شهرين)، وبعد إكمال الجدول تكدرين تسوّين جلسات متابعة متباعدة حسب الحاجة.',
    scheduleEnabled: publicSettings.scheduleEnabled,
    schedulePauseMessage: publicSettings.schedulePauseMessage,
    beforeSteps: HOW_TO_USE_BEFORE,
    duringSteps: HOW_TO_USE_DURING,
    afterSteps: HOW_TO_USE_AFTER,
    safetyNotes: [
      'يُمنع استخدام الجهاز على الجروح، الالتهابات، حروق الشمس، الحساسية، الشامات الداكنة، أو الوشم.',
      'يُحفظ بعيداً عن العين وتُلبس نظارة الحماية المرفقة أثناء الجلسة.',
      'تُجرّب أول ومضة بأقل مستوى على جزء صغير من البشرة للتأكد من الراحة قبل إكمال الجلسة.',
    ],
  };

  const commissionsAndRewards = {
    commissionPersonal,
    commissionTeam,
    commissionSupervisor,
    pointsPerOrder,
    minWithdrawal: 0,
    rewardCap,
    rewardTiers,
    settlementRule:
      'تُحتسب العمولة والنقاط مرة واحدة فقط عندما تتحول حالة الطلب إلى «تم التسليم والتحصيل» من الإدارة. الطلبات الملغاة أو المرتجعة لا تُحتسب عليها عمولة.',
    payoutSecurityRule:
      'السحب متاح بالماستر كارد بدون حد أدنى لأي رصيد أكبر من صفر؛ يُطلب اسم صاحبة البطاقة ورقم البطاقة (١٦ رقم) فقط وتُحفظ آخر ٤ أرقام فقط، ولا يُطلب نهائياً CVV أو PIN أو OTP.',
  };

  const faqs =
    Array.isArray(publicSettings.faqs) && publicSettings.faqs.length > 0
      ? publicSettings.faqs
      : DEFAULT_PUBLIC_SETTINGS.faqs;

  const topics: KnowledgeTopic[] = [
    {
      id: 'topic_product_overview',
      domain: 'product',
      audience: 'all',
      title: `التعريف الرسمي بـ ${publicSettings.productName}`,
      summary: productFacts.technologySummary,
      facts: [
        productFacts.realisticFraming,
        ...confirmedSpecs.map((item) => `${item.label}: ${item.value}`),
        unconfirmedSpecLabels.length > 0
          ? `تفاصيل غير مثبتة حالياً بالإعدادات (يُمنع تخمينها): ${unconfirmedSpecLabels.join('، ')}`
          : 'كل المواصفات الرقمية محدثة ومثبتة من الإدارة.',
      ],
      keywords: ['جهاز', 'مواصفات', 'IPL', 'ليزر', 'علبة', 'ملحقات', 'ضوء نبضي'],
      sourceRef: 'src/data/defaults.ts & StorePage.tsx',
    },
    {
      id: 'topic_pricing_delivery',
      domain: 'pricing_delivery',
      audience: 'all',
      title: 'الأسعار، التوصيل، والدفع عند الاستلام',
      summary: `سعر الجهاز ${formatCurrency(price, currency)}، توصيل بغداد ${formatCurrency(shippingBaghdad, currency)}، والمحافظات ${formatCurrency(shippingProvinces, currency)}.`,
      facts: [
        `الإجمالي داخل بغداد للجهاز الواحد: ${formatCurrency(pricing.baghdadSingleUnitTotal, currency)}.`,
        `الإجمالي لباقي المحافظات للجهاز الواحد: ${formatCurrency(pricing.provincesSingleUnitTotal, currency)}.`,
        `مدة التوصيل التقديرية: ${deliveryDays} بعد التأكيد الهاتفي.`,
        `نافذة حفظ إحالة رابط البيع بالمتصفح: ${formatNumber(attributionDays)} يوم (أول إحالة صالحة).`,
        pricing.productAvailable
          ? 'حالة التوفر الحالية: متوفر للطلب.'
          : 'حالة التوفر الحالية: متوقف مؤقتاً من الإدارة.',
      ],
      keywords: ['سعر', 'توصيل', 'بغداد', 'محافظات', 'دفع عند الاستلام', 'شحن', 'توفر'],
      sourceRef: 'systemSettings/public',
    },
    {
      id: 'topic_usage_protocol',
      domain: 'usage',
      audience: 'all',
      title: 'طريقة الاستخدام والجدول الأسبوعي والسلامة',
      summary: usageGuide.scheduleSummary,
      facts: [
        `قبل الاستخدام (${HOW_TO_USE_BEFORE.length} خطوات): تنظيف البشرة وحلْق الشعر بالشفرة العادية (بدون شمع أو نتف) وتجفيف الجلد وتجربة ومضة بأقل مستوى.`,
        `أثناء الاستخدام (${HOW_TO_USE_DURING.length} خطوات): لبس نظارة الحماية، البدء بأقل مستوى، وتثبيت رأس الوميض عمودياً وملاصقاً للبشرة بدون تكرار نفس البقعة بنفس الجلسة.`,
        `بعد الاستخدام (${HOW_TO_USE_AFTER.length} خطوات): ترطيب لطيف خالٍ من العطور والكحول، وتجنب الشمس المباشرة والماء الحار والساونا ٢٤–٤٨ ساعة.`,
        ...usageGuide.safetyNotes,
      ],
      keywords: ['استخدام', 'جلسة', 'جدول', 'شفرة', 'شمع', 'حلاقة', 'سلامة', 'نظارة'],
      sourceRef: 'src/pages/HowToUsePage.tsx',
    },
    {
      id: 'topic_partner_commissions',
      domain: 'commissions_payouts',
      audience: 'partner',
      title: 'عمولات شريكة المبيعات، النقاط، والمكافآت، والسحب',
      summary: `الطلب الشخصي المسلّم يمنح ${formatCurrency(commissionPersonal, currency)} + ${formatNumber(pointsPerOrder)} نقطة، وطلب الفريق المباشر (المستوى ١) يمنح ${formatCurrency(commissionTeam, currency)}.`,
      facts: [
        commissionsAndRewards.settlementRule,
        `سقف مجموع المكافآت المعتمدة: ${formatCurrency(rewardCap, currency)} عبر فئات (${rewardTiers.map((t) => `${formatNumber(t.points)} نقطة = ${formatCurrency(t.rewardAmount, currency)}`).join('، ')}).`,
        commissionsAndRewards.payoutSecurityRule,
      ],
      keywords: ['عمولة', 'نقاط', 'مكافأة', 'سحب', 'ماستر كارد', 'رصيد', 'فريق', 'مستوى أول'],
      sourceRef: 'systemSettings/partnerProgram & calculations.ts',
    },
    {
      id: 'topic_compliance_rules',
      domain: 'compliance',
      audience: 'all',
      title: 'ضوابط التسويق الصادق والالتزام',
      summary: 'الالتزام بالحقائق الرسمية فقط دون وعود طبية مبالغ فيها أو اختلاق مواصفات.',
      facts: COMPLIANCE_RULES.map((r) => `${r.title}: ${r.mustDo} (${r.mustAvoid})`),
      keywords: ['ضوابط', 'قواعد', 'ممنوع', 'التزام', 'وعد', 'إزالة نهائية', 'ضمان'],
      sourceRef: 'PartnerMarketingPage.tsx & defaults.ts',
    },
    {
      id: 'topic_role_boundaries',
      domain: 'roles',
      audience: 'all',
      title: 'حدود الأدوار في المنظومة (شريكة / مشرفة استقطاب / إدارة)',
      summary: 'كل دور مستقل بمساراته وصلاحياته في النظام وقاعدة البيانات.',
      facts: [
        'حساب شريكة المبيعات وحساب مشرفة الاستقطاب منفصلان تماماً في قاعدة البيانات ولا يمكن الجمع بينهما لنفس الحساب.',
        'شريكة المبيعات تروّج وتبيع الجهاز عبر رابط متجرها الشخصي أو الطلب اليدوي وتبني فريقاً مباشراً (المستوى ١).',
        'مشرفة الاستقطاب تستقطب النساء للانضمام كمسوّقات عبر رابط الاستقطاب الخاص ولا تملك رابط بيع مباشر للمنتج.',
        'التكلفة الداخلية والبيانات المالية الحساسة تقتصر على الإدارة فقط ولا تُعرض في بوابات الشريكات أو المشرفات.',
      ],
      keywords: ['صلاحيات', 'دور', 'شريكة', 'مشرفة', 'إدارة', 'فصل'],
      sourceRef: 'firestore.rules & AppContext.tsx',
    },
    {
      id: 'topic_reply_guidance',
      domain: 'replies_guidance',
      audience: 'partner',
      title: 'توجيهات الرد على استفسارات الزبونات',
      summary: 'الردود السريعة الجاهزة موجودة في مكتبة التسويق قسم «ردود سريعة».',
      facts: REPLY_GUIDANCE_ENTRIES.map((e) => `${e.categoryLabel}: ${e.whenToUse}`),
      keywords: ['رد', 'ردود', 'استفسار', 'زبونة', 'سؤال', 'متابعة'],
      sourceRef: 'src/data/seed.ts (category: reply)',
    },
  ];

  return {
    version: KNOWLEDGE_SOURCE_METADATA.version,
    brandName: publicSettings.brandName || DEFAULT_PUBLIC_SETTINGS.brandName,
    productName: publicSettings.productName || DEFAULT_PUBLIC_SETTINGS.productName,
    pricing,
    productFacts,
    usageGuide,
    commissionsAndRewards,
    complianceRules: COMPLIANCE_RULES,
    replyGuidance: REPLY_GUIDANCE_ENTRIES,
    faqs,
    topics,
  };
}

/**
 * Pure deterministic lookup hook prepared for Phase 2 consumers (AI Assistant / Evaluations).
 * Respects audience/role scope so supervisor/partner/customer boundaries remain explicit.
 */
export function queryKnowledgeTopics(
  bundle: OfficialKnowledgeBundle,
  options: {
    domain?: KnowledgeDomain;
    role?: KnowledgeUserRole;
    keyword?: string;
  } = {},
): KnowledgeTopic[] {
  const { domain, role = 'partner', keyword = '' } = options;
  const cleanKw = keyword.trim().toLowerCase();

  return bundle.topics.filter((topic) => {
    if (domain && topic.domain !== domain) return false;
    if (role === 'guest' && topic.audience === 'supervisor') return false;
    if (role === 'partner' && topic.audience === 'supervisor') return false;
    if (role === 'supervisor' && topic.audience === 'customer') return false;
    if (!cleanKw) return true;
    const haystack = [topic.title, topic.summary, ...topic.facts, ...topic.keywords]
      .join(' ')
      .toLowerCase();
    return haystack.includes(cleanKw);
  });
}
