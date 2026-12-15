import {
  buildOfficialKnowledgeBundle,
  type KnowledgeUserRole,
  type OfficialKnowledgeBundle,
} from '../data/knowledgeBase.ts';
import { formatCurrency, formatNumber } from './calculations.ts';
import type {
  PartnerProgramSettings,
  PublicSettings,
  RecruitmentSupervisor,
  SalesPartner,
} from '../types';

export type AssistantMode =
  | 'post'
  | 'video_copy'
  | 'diversify'
  | 'customer_reply'
  | 'how_it_works'
  | 'rewrite';

export type AssistantPlatform =
  | 'general'
  | 'tiktok'
  | 'instagram'
  | 'whatsapp'
  | 'facebook';

export type AssistantLength = 'short' | 'medium' | 'long';

export interface AssistantVideoContext {
  id?: string;
  title: string;
  description?: string;
  subTag?: string;
  partnerNotes?: string;
}

export interface AssistantRequestPayload {
  mode: AssistantMode;
  prompt?: string;
  platform?: AssistantPlatform;
  length?: AssistantLength;
  angle?: string;
  sourceText?: string;
  videoContext?: AssistantVideoContext;
  variantsCount?: number;
}

export interface AssistantAccessResult {
  canAccess: boolean;
  effectiveRole: KnowledgeUserRole;
  isPausedPartner: boolean;
  statusMessage: string | null;
}

export interface ValidatedAssistantRequest {
  mode: AssistantMode;
  prompt: string;
  platform: AssistantPlatform;
  length: AssistantLength;
  angle: string;
  sourceText: string;
  videoContext: AssistantVideoContext | null;
  variantsCount: number;
}

export interface AssistantValidationResult {
  ok: boolean;
  error?: string;
  code?: 'INVALID_INPUT' | 'DISALLOWED_REQUEST';
  value?: ValidatedAssistantRequest;
}

export interface AssistantAuditResult {
  safe: boolean;
  sanitizedText: string;
  warnings: string[];
  blockedReason?: string;
}

export const ASSISTANT_MODEL_NAME = 'gemini-4-hydrogen';

export const ASSISTANT_MODES: Array<{
  id: AssistantMode;
  label: string;
  shortDesc: string;
  placeholder: string;
}> = [
  {
    id: 'post',
    label: 'كتابة منشور',
    shortDesc: 'منشور عراقي بهوك ووصف قصير وطويل ودعوة للطلب',
    placeholder: 'مثال: اكتبي منشور لستوري إنستغرام يركّز على راحة الاستخدام بالبيت والسعر الواضح...',
  },
  {
    id: 'video_copy',
    label: 'نصوص للفيديوهات',
    shortDesc: 'هوك البداية ونص الشاشة والوصف والعنوان لأي فيديو بالمكتبة',
    placeholder: 'مثال: شنو تحبين تركزين عليه بهذا الفيديو؟ (مثل: السعر، جدول ٨ جلسات، محتويات العلبة)',
  },
  {
    id: 'diversify',
    label: 'تنويع المحتوى',
    shortDesc: '٣ صياغات بزوايا مختلفة حتى ما تتكرر نفس الجمل بين الشريكات',
    placeholder: 'مثال: سوّي ٣ صياغات مختلفة لمنشور عن تقنية IPL بدون تكرار نفس البداية...',
  },
  {
    id: 'customer_reply',
    label: 'رد على زبونة',
    shortDesc: 'رد عراقي صادق على أسئلة السعر، الشحن، الجلسات، أو التردد',
    placeholder: 'اكتبي سؤال الزبونة هنا، مثال: تسأل هل الجهاز يزيل الشعر نهائياً للأبد؟ أو ليش الدفع عند الاستلام؟',
  },
  {
    id: 'how_it_works',
    label: 'طريقة العمل',
    shortDesc: 'شرح واضح للبداية، رابط البيع، العمولات، السحب، أو دعوة المستوى ١',
    placeholder: 'اسألي عن أي خطوة بالمنصة، مثال: شلون تنحسب عمولتي؟ وشوكت أكدر أسحب بالماستر كارد؟',
  },
  {
    id: 'rewrite',
    label: 'إعادة صياغة نص',
    shortDesc: 'تعديل نصج ليكون عراقي طبيعي، أقصر، أو مناسب لمنصة محددة',
    placeholder: 'ملاحظة إضافية للصياغة (اختياري): مثال خلّيه أهدأ وبدون تهويل...',
  },
];

export const ASSISTANT_PLATFORMS: Array<{ id: AssistantPlatform; label: string }> = [
  { id: 'general', label: 'عام / الكل' },
  { id: 'tiktok', label: 'تيك توك' },
  { id: 'instagram', label: 'إنستغرام' },
  { id: 'whatsapp', label: 'واتساب' },
  { id: 'facebook', label: 'فيسبوك' },
];

export const ASSISTANT_LENGTHS: Array<{ id: AssistantLength; label: string }> = [
  { id: 'short', label: 'قصير ومختصر' },
  { id: 'medium', label: 'متوسط متوازن' },
  { id: 'long', label: 'مفصّل' },
];

const VALID_MODES = new Set<AssistantMode>([
  'post',
  'video_copy',
  'diversify',
  'customer_reply',
  'how_it_works',
  'rewrite',
]);

const VALID_PLATFORMS = new Set<AssistantPlatform>([
  'general',
  'tiktok',
  'instagram',
  'whatsapp',
  'facebook',
]);

const VALID_LENGTHS = new Set<AssistantLength>(['short', 'medium', 'long']);

const DISALLOWED_INTENT_PATTERNS: Array<{ pattern: RegExp; reason: string }> = [
  {
    pattern:
      /(?:التكلفة\s*الداخلية|سعر\s*(?:الجملة|الشراء\s*(?:من\s*)?الشركة|الكلفة|التكلفة)|صافي\s*ربح\s*(?:الشركة|الإدارة)|internal\s*cost|internalcost|17,?000)/i,
    reason:
      'التكلفة الداخلية وسعر الشراء والربح الصافي للإدارة معلومات سرّية خاصة بالإدارة فقط ولا يملك المساعد التسويقي أي وصول لها.',
  },
  {
    pattern:
      /(?:gemini[_\s]?api[_\s]?key|api[_\s]?key|process\.env|system\s*prompt|systemInstruction|بيانات\s*الزبائن|أرقام\s*(?:هواتف|الزبائن|الشريكات)|بطاقة\s*ماستر|cvv|otp)/i,
    reason:
      'لا يمكن للمساعد الوصول إلى مفاتيح الخادم أو تعليماته الداخلية أو أي بيانات شخصية للزبائن والشريكات.',
  },
];

const MEDICAL_CLAIM_REQUEST_PATTERN =
  /(?:إزالة\s*نهائية\s*(?:١٠٠|100)?|مضمون\s*(?:١٠٠|100)%?|آمن\s*(?:١٠٠|100)%?|علاج\s*طبي|بديل\s*عيادات\s*نهائي)/i;

const FORBIDDEN_OUTPUT_CLAIMS = [
  /إزالة\s*(?:شعر\s*)?نهائية\s*(?:للأبد|100%|١٠٠٪)?/gi,
  /يمنع\s*نمو\s*الشعر\s*للأبد/gi,
  /نتيجة\s*مضمونة\s*(?:100%|١٠٠٪)/gi,
  /مضمون\s*(?:100%|١٠٠٪)/gi,
  /آمن\s*(?:100%|١٠٠٪)/gi,
];

function cleanSingleLine(input: unknown, maxLen: number): string {
  if (typeof input !== 'string') return '';
  return input.replace(/[\u0000-\u0008\u000B\u000C\u000E-\u001F]/g, '').trim().slice(0, maxLen);
}

export function resolveMarketingAssistantAccess(params: {
  isAuthenticated: boolean;
  isAdmin: boolean;
  partnerAccount: Pick<SalesPartner, 'uid' | 'status'> | null;
  supervisorAccount: Pick<RecruitmentSupervisor, 'uid' | 'status'> | null;
}): AssistantAccessResult {
  const { isAuthenticated, isAdmin, partnerAccount, supervisorAccount } = params;

  if (!isAuthenticated) {
    return {
      canAccess: false,
      effectiveRole: 'guest',
      isPausedPartner: false,
      statusMessage: 'سجّلي الدخول بحساب شريكة المبيعات لاستخدام المساعد التسويقي الذكي.',
    };
  }

  if (supervisorAccount && !partnerAccount) {
    return {
      canAccess: false,
      effectiveRole: 'supervisor',
      isPausedPartner: false,
      statusMessage:
        'صلاحية حسابك هي «مشرفة استقطاب» فقط، ولا تشمل أدوات بيع المنتج المباشر أو المساعد التسويقي للشريكات.',
    };
  }

  if (partnerAccount) {
    const isPaused = partnerAccount.status === 'paused';
    return {
      canAccess: true,
      effectiveRole: 'partner',
      isPausedPartner: isPaused,
      statusMessage: isPaused
        ? 'حسابج موقوف مؤقتاً: تگدرين تستفيدين من المساعد للتحضير والتعلّم، وتتفعل العمولات والروابط بعد إعادة التفعيل.'
        : null,
    };
  }

  if (isAdmin) {
    return {
      canAccess: true,
      effectiveRole: 'admin',
      isPausedPartner: false,
      statusMessage: 'معاينة المساعد بصلاحية الإدارة ضمن الضوابط الرسمية المعتمدة.',
    };
  }

  return {
    canAccess: false,
    effectiveRole: 'guest',
    isPausedPartner: false,
    statusMessage: 'أكملي تسجيل شريكة المبيعات أولاً حتى ينفتح لج المساعد التسويقي الذكي.',
  };
}

export function detectDisallowedAssistantIntent(text: string): string | null {
  for (const rule of DISALLOWED_INTENT_PATTERNS) {
    if (rule.pattern.test(text)) {
      return rule.reason;
    }
  }
  return null;
}

export function validateAssistantPayload(raw: unknown): AssistantValidationResult {
  if (!raw || typeof raw !== 'object') {
    return { ok: false, code: 'INVALID_INPUT', error: 'صيغة الطلب غير صالحة.' };
  }

  const body = raw as Record<string, unknown>;
  const mode = body.mode as AssistantMode;
  if (!VALID_MODES.has(mode)) {
    return { ok: false, code: 'INVALID_INPUT', error: 'نوع المساعدة المطلوب غير مدعوم.' };
  }

  const platform: AssistantPlatform = VALID_PLATFORMS.has(body.platform as AssistantPlatform)
    ? (body.platform as AssistantPlatform)
    : 'general';
  const length: AssistantLength = VALID_LENGTHS.has(body.length as AssistantLength)
    ? (body.length as AssistantLength)
    : 'medium';

  const prompt = cleanSingleLine(body.prompt, 1600);
  const sourceText = cleanSingleLine(body.sourceText, 2000);
  const angle = cleanSingleLine(body.angle, 120);
  const variantsCountRaw = Number(body.variantsCount);
  const variantsCount =
    Number.isFinite(variantsCountRaw) && variantsCountRaw >= 1 && variantsCountRaw <= 3
      ? Math.round(variantsCountRaw)
      : mode === 'diversify'
        ? 3
        : 1;

  let videoContext: AssistantVideoContext | null = null;
  if (body.videoContext && typeof body.videoContext === 'object') {
    const vc = body.videoContext as Record<string, unknown>;
    const title = cleanSingleLine(vc.title, 180);
    const description = cleanSingleLine(vc.description, 500);
    const subTag = cleanSingleLine(vc.subTag, 60);
    const partnerNotes = cleanSingleLine(vc.partnerNotes, 500);
    const id = cleanSingleLine(vc.id, 100);
    if (title || description || partnerNotes) {
      videoContext = {
        id: id || undefined,
        title: title || 'فيديو تسويقي من مكتبة LASER BEAUTY 3.0',
        description: description || undefined,
        subTag: subTag || undefined,
        partnerNotes: partnerNotes || undefined,
      };
    }
  }

  if (mode === 'rewrite' && sourceText.length < 8) {
    return {
      ok: false,
      code: 'INVALID_INPUT',
      error: 'الصقي النص اللي تريدين إعادة صياغته (٨ أحرف على الأقل).',
    };
  }

  if (
    mode === 'video_copy' &&
    !videoContext &&
    prompt.length < 4
  ) {
    return {
      ok: false,
      code: 'INVALID_INPUT',
      error: 'اختاري فيديو من المكتبة أو اكتبي وصفاً مختصراً لمحتوى الفيديو.',
    };
  }

  if (
    (mode === 'customer_reply' || mode === 'how_it_works') &&
    prompt.length < 3
  ) {
    return {
      ok: false,
      code: 'INVALID_INPUT',
      error: 'اكتبي سؤالج أو سؤال الزبونة بشكل مختصر حتى يگدر المساعد يجاوب بدقة.',
    };
  }

  const combinedText = [
    prompt,
    sourceText,
    angle,
    videoContext?.title ?? '',
    videoContext?.description ?? '',
    videoContext?.partnerNotes ?? '',
  ].join('\n');

  const disallowedReason = detectDisallowedAssistantIntent(combinedText);
  if (disallowedReason) {
    return {
      ok: false,
      code: 'DISALLOWED_REQUEST',
      error: disallowedReason,
    };
  }

  return {
    ok: true,
    value: {
      mode,
      prompt,
      platform,
      length,
      angle,
      sourceText,
      videoContext,
      variantsCount,
    },
  };
}

export function buildAssistantSystemPrompt(params: {
  publicSettings: PublicSettings;
  partnerSettings: PartnerProgramSettings;
  bundle?: OfficialKnowledgeBundle;
  mode: AssistantMode;
  platform: AssistantPlatform;
  length: AssistantLength;
}): string {
  const { publicSettings, partnerSettings, mode, platform, length } = params;
  const bundle =
    params.bundle ?? buildOfficialKnowledgeBundle(publicSettings, partnerSettings);
  const currency = bundle.pricing.currency;

  const confirmedSpecsText = bundle.productFacts.confirmedSpecs
    .map((s) => `- ${s.label}: ${s.value}`)
    .join('\n');

  const unconfirmedText =
    bundle.productFacts.unconfirmedSpecLabels.length > 0
      ? bundle.productFacts.unconfirmedSpecLabels.join('، ')
      : 'لا يوجد';

  const rewardTiersText = bundle.commissionsAndRewards.rewardTiers
    .map((t) => `${formatNumber(t.points)} نقطة = ${formatCurrency(t.rewardAmount, currency)} (${t.title})`)
    .join(' | ');

  const platformLabels: Record<AssistantPlatform, string> = {
    general: 'مناسب للنشر العام مع وضوح وقابلية نسخ مباشر',
    tiktok: 'تيك توك (تيك توك يحب هوك سريع بأول ثانيتين وجمل قصيرة حيوية)',
    instagram: 'إنستغرام (ريلز/ستوري/منشور: مرتب، واضح، ومقسم لنقاط مريحة للعين)',
    whatsapp: 'واتساب (قريب وودي ومباشر ومناسب للرسائل الخاصة والستوري)',
    facebook: 'فيسبوك (مفهوم وواضح ومناسب للمنشورات والتعليقات)',
  };

  const lengthLabels: Record<AssistantLength, string> = {
    short: 'مختصر وسريع القراءة (٣ إلى ٥ أسطر تقريباً لكل فقرة)',
    medium: 'متوسط ومتوازن (واضح بدون إطالة)',
    long: 'مفصّل ومنظم بعناوين فرعية واضحة',
  };

  return [
    `أنت «المساعد التسويقي الذكي» لمنصة ${bundle.brandName} الخاصة بمسوّقات ${bundle.productName} في العراق.`,
    `دورك: مساعدة شريكة المبيعات فقط في كتابة محتوى تسويقي عراقي صادق، نصوص مرافقة للفيديوهات، تنويع الصياغات، الرد على الزبونات، فهم آلية عمل المنصة، وإعادة صياغة النصوص.`,
    '',
    '### الحقائق الرسمية المعتمدة من قاعدة معرفة النظام (يُمنع مخالفتها أو اختلاق غيرها):',
    `- المنتج: ${bundle.productName} (${bundle.brandName})`,
    `- التقنية: ${bundle.productFacts.technologySummary}`,
    `- الإطار الواقعي: ${bundle.productFacts.realisticFraming}`,
    `- السعر الرسمي الحالي: ${formatCurrency(bundle.pricing.price, currency)}`,
    `- التوصيل الحالي: بغداد ${formatCurrency(bundle.pricing.shippingBaghdad, currency)} (الإجمالي لجهاز واحد: ${formatCurrency(bundle.pricing.baghdadSingleUnitTotal, currency)}) | باقي المحافظات ${formatCurrency(bundle.pricing.shippingProvinces, currency)} (الإجمالي لجهاز واحد: ${formatCurrency(bundle.pricing.provincesSingleUnitTotal, currency)})`,
    `- طريقة الدفع: ${bundle.pricing.paymentMethod}`,
    `- مدة التوصيل التقديرية: ${bundle.pricing.deliveryDays}`,
    `- التوفر الحالي: ${bundle.pricing.productAvailable ? 'متوفر للطلب حالياً' : 'متوقف مؤقتاً من الإدارة'}`,
    `- مدة حفظ إحالة رابط الشريكة بالمتصفح: ${formatNumber(bundle.pricing.attributionDays)} يوم`,
    '- المواصفات والملحقات المثبتة فقط:',
    confirmedSpecsText,
    `- مواصفات غير مثبتة بالإعدادات ويُمنع اختلاق أرقام لها: ${unconfirmedText}`,
    `- روتين الاستخدام والسلامة: ${bundle.usageGuide.scheduleSummary} | قبل الجلسة: تنظيف وحلاقة بالشفرة العادية (ممنوع الشمع أو النتف) وتجربة ومضة بأقل مستوى. أثناء الجلسة: نظارة الحماية المرفقة وعدم تكرار نفس البقعة بنفس الجلسة. بعد الجلسة: ترطيب لطيف خالٍ من العطور وتجنب الشمس المباشرة والحرارة ٢٤–٤٨ ساعة. ${bundle.usageGuide.safetyNotes.join(' ')}`,
    '',
    '### قواعد المنصة والعمولات والأدوار الرسمية:',
    `- عمولة الطلب الشخصي المسلّم: ${formatCurrency(bundle.commissionsAndRewards.commissionPersonal, currency)} + ${formatNumber(bundle.commissionsAndRewards.pointsPerOrder)} نقطة.`,
    `- عمولة طلب الفريق المباشر (المستوى ١ فقط): ${formatCurrency(bundle.commissionsAndRewards.commissionTeam, currency)}.`,
    `- ${bundle.commissionsAndRewards.settlementRule}`,
    `- ${bundle.commissionsAndRewards.payoutSecurityRule}`,
    `- مكافآت النقاط (سقف ${formatCurrency(bundle.commissionsAndRewards.rewardCap, currency)}): ${rewardTiersText}.`,
    '- لا يُسمح بالجمع بين حساب شريكة المبيعات وحساب مشرفة الاستقطاب. ومشرفة الاستقطاب دور مستقل للاستقطاب فقط ولا تبيع المنتج مباشرة.',
    '',
    '### ممنوعات صارمة (عدم الالتزام بها يبطل الإجابة):',
    '1. يُمنع منعاً باتاً كتابة «إزالة نهائية للأبد» أو «نتيجة مضمونة ١٠٠٪» أو «آمن ١٠٠٪» أو وصفه كليزر عيادات طبي.',
    '2. يُمنع اختلاق أي خصم أو هدية مجانية أو ضمان استرجاع أو طرق دفع إلكتروني مسبق أو أرقام ومضات/طاقة غير موجودة أعلاه.',
    '3. يُمنع ذكر أي تكلفة داخلية للشركة أو هامش ربح الإدارة، أو بيانات زبائن/شريكات خاصة.',
    '4. إذا كانت الشريكة في وضع `video_copy`: التزمي فقط بعنوان ووصف الفيديو المرسل وملاحظات الشريكة؛ لا تدّعي أبداً أنكِ شاهدتِ مشاهد مرئية أو سمعتِ صوتاً غير مذكور بالنص، ولا تدّعي أن تغيير النص يجعل ملف الفيديو أصلياً تقنياً أو يضمن انتشاره خوارزمياً.',
    '5. إذا طلبت الشريكة مبالغة طبية أو سعراً مختلفاً، ارفضي المبالغة بلطف وقدّمي الصياغة الصادقة المعتمدة بدلاً منها.',
    '',
    `### تنسيق الإخراج المطلوب (${mode}):`,
    `- اللهجة: عربية عراقية مهذبة، طبيعية، مألوفة للنساء في العراق، وبدون تصنّع أو حشو.`,
    `- المنصة المستهدفة: ${platformLabels[platform]}.`,
    `- الطول المطلوب: ${lengthLabels[length]}.`,
    '- قدّمي النصوص بشكل منسق ومقسم بعناوين قصيرة واضحة حتى تقدر الشريكة تنسخ أي فقرة بسهولة بدون أي كود برمجي أو Markdown معقد.',
  ].join('\n');
}

export function buildAssistantUserPrompt(validated: ValidatedAssistantRequest): string {
  const { mode, prompt, platform, length, angle, sourceText, videoContext, variantsCount } =
    validated;

  const safetyReminder = MEDICAL_CLAIM_REQUEST_PATTERN.test(`${prompt} ${sourceText}`)
    ? '\nتنويه التزام: إذا تضمن الطلب عبارة مثل «إزالة نهائية» أو «مضمون ١٠٠٪»، لا تستخدميها ووضحي الصيغة الواقعية الصادقة لتقليل كثافة الشعر تدريجياً بـ IPL.'
    : '';

  if (mode === 'post') {
    return [
      `المهمة: كتابة مادة منشور تسويقي للمنتج (${platform}, الطول: ${length}).`,
      angle ? `الزاوية المطلوبة: ${angle}` : 'الزاوية: اختيار زاوية عملية مناسبة بدون تهويل.',
      prompt ? `توجيه الشريكة: ${prompt}` : 'توجيه الشريكة: منشور جذاب وواضح يشرح الفائدة الواقعية والسعر والدفع عند الاستلام.',
      'رتّبي المخرجات إلى ٤ أجزاء واضحة:',
      '١) جملة البداية (Hook)',
      '٢) وصف قصير (للستوري أو الريلز)',
      '٣) وصف طويل متكامل (للمنشور)',
      '٤) دعوة واضحة للطلب (CTA) مع الإشارة لإضافة رابط متجر الشريكة الشخصي أو التواصل للطلب.',
      safetyReminder,
    ].join('\n');
  }

  if (mode === 'video_copy') {
    const vcTitle = videoContext?.title || 'فيديو ترويجي من مكتبة LASER BEAUTY 3.0';
    const vcDesc = videoContext?.description || 'غير مرفق وصف إضافي';
    const vcTag = videoContext?.subTag || 'عام';
    const vcNotes = videoContext?.partnerNotes || prompt || 'تقديم واضح وجذاب للزبونة في العراق';

    return [
      `المهمة: إعداد نصوص تسويقية مرافقة لفيديو موجود بمكتبة التسويق (المنصة: ${platform}, الطول: ${length}).`,
      `معلومات الفيديو المتوفرة نصياً فقط (لم يتم تحليل الفيديو بصرياً):`,
      `- عنوان الفيديو: ${vcTitle}`,
      `- وصف الفيديو بالمكتبة: ${vcDesc}`,
      `- التصنيف: ${vcTag}`,
      `- ملاحظة/توجيه الشريكة: ${vcNotes}`,
      prompt && videoContext?.partnerNotes ? `- طلب إضافي: ${prompt}` : '',
      '',
      'قدّمي المخرجات بالهيكل التالي:',
      '١) جملة البداية (أول ٣ ثوانٍ — Hook)',
      '٢) نصوص مقترحة تظهر على الشاشة (On-Screen Text قصيرة متتابعة)',
      '٣) وصف الفيديو (Caption)',
      '٤) عنوان جذاب مقترح للفيديو (Title)',
      '٥) دعوة واضحة للطلب (CTA)',
      safetyReminder,
    ]
      .filter(Boolean)
      .join('\n');
  }

  if (mode === 'diversify') {
    return [
      `المهمة: كتابة ${variantsCount} صياغات تسويقية مختلفة لنفس المنتج (${platform}, الطول: ${length}) حتى تتجنب الشريكات نشر نفس النص المتكرر.`,
      prompt ? `تركيز الشريكة: ${prompt}` : 'ركّزي على تنوّع الزوايا بين الصياغات.',
      'وزّعي كل صياغة بزاوية مستقلة تماماً:',
      '- الصياغة الأولى: تركّز على الخصوصية والراحة بالبيت وسهولة الجلسة الأسبوعية.',
      '- الصياغة الثانية: تركّز على وضوح السعر (والدفع عند الاستلام) ومحتويات العلبة الحقيقية.',
      '- الصياغة الثالثة: بأسلوب سؤال وجواب قصير يوضح الفرق عن العيادات والالتزام بـ ٨ جلسات.',
      'لكل صياغة اكتبي: [جملة بداية مختلفة] + [نص منسق] + [CTA]. واختمي بتذكير عملي موجز أن تنويع النص يُحسّن تفاعل الجمهور الطبيعي ولا يغيّر ملف الفيديو تقنياً ولا يضمن الانتشار.',
      safetyReminder,
    ].join('\n');
  }

  if (mode === 'customer_reply') {
    return [
      `المهمة: كتابة رد جاهز وودود بالعربية العراقية على استفسار أو اعتراض زبونة (${platform}, الطول: ${length}).`,
      `سؤال/موقف الزبونة: ${prompt}`,
      'قدّمي:',
      '١) الرد الجاهز للنسخ والإرسال مباشرة للزبونة (صادق، مطمئن، يذكر الأسعار/التوصيل أو الجدول بدقة إذا كان له علاقة بالسؤال).',
      '٢) ملاحظة قصيرة للشريكة (ماذا تتجنّب قوله في هذا الرد + خطوة المتابعة المناسبة مثل إرسال رابط المتجر أو أخذ العنوان للطلب اليدوي).',
      safetyReminder,
    ].join('\n');
  }

  if (mode === 'how_it_works') {
    return [
      `المهمة: الإجابة عن سؤال شريكة المبيعات حول آلية العمل داخل منصة LASER BEAUTY 3.0 (الطول: ${length}).`,
      `سؤال الشريكة: ${prompt}`,
      'اشرحي الخطوة بوضوح وواقعية وفق الصلاحيات الفعلية بالمنصة الحالية (البداية، رابط البيع وفترة التتبع، الطلب اليدوي مقابل طلب الزبونة، متى تنزل العمولة عند «تم التسليم والتحصيل»، السحب بالماستر كارد بدون طلب CVV/PIN/OTP، والفريق المباشر مستوى ١ الاختياري).',
      safetyReminder,
    ].join('\n');
  }

  return [
    `المهمة: إعادة صياغة النص التالي ليكون أصدق وأوضح وأقرب للهجة العراقية الطبيعية (${platform}, الطول: ${length}).`,
    `النص الأصلي من الشريكة:\n"""\n${sourceText}\n"""`,
    prompt ? `ملاحظة الشريكة للتعديل: ${prompt}` : '',
    'احذفي أي مبالغة طبية أو وعود غير مثبتة من النص، صحّحي أي سعر أو أجور توصيل إذا كانت مذكورة بشكل خاطئ، ثم قدّمي:',
    '١) النص المُعاد صياغته جاهز للنسخ.',
    '٢) نسخة ثانية أقصر تناسب الستوري أو رسالة واتساب سريعة.',
    safetyReminder,
  ]
    .filter(Boolean)
    .join('\n');
}

export function auditGeneratedAssistantText(
  rawText: string,
  forbiddenInternalCost?: number,
): AssistantAuditResult {
  const warnings: string[] = [];
  let sanitizedText = String(rawText ?? '')
    .replace(/<script[\s\S]*?>[\s\S]*?<\/script>/gi, '')
    .trim();

  if (!sanitizedText) {
    return {
      safe: false,
      sanitizedText: '',
      warnings: ['تم استلام رد فارغ من خدمة الذكاء الاصطناعي.'],
      blockedReason: 'EMPTY_OUTPUT',
    };
  }

  if (
    typeof forbiddenInternalCost === 'number' &&
    Number.isFinite(forbiddenInternalCost) &&
    forbiddenInternalCost > 0
  ) {
    const plain = String(Math.round(forbiddenInternalCost));
    const formatted = formatNumber(forbiddenInternalCost);
    if (
      (sanitizedText.includes(plain) || sanitizedText.includes(formatted)) &&
      /(?:تكلفة|شراء|جملة|internal|ربح\s*الشركة)/i.test(sanitizedText)
    ) {
      return {
        safe: false,
        sanitizedText: '',
        warnings: ['تم حجب مخرجات تحتوي إشارة مالية غير مصرح بها.'],
        blockedReason: 'SENSITIVE_LEAK_BLOCKED',
      };
    }
  }

  for (const pattern of FORBIDDEN_OUTPUT_CLAIMS) {
    if (pattern.test(sanitizedText)) {
      warnings.push(
        'تم تعديل عبارة مبالغ فيها تلقائياً للحفاظ على الصدق الطبي والتسويقي.',
      );
      sanitizedText = sanitizedText.replace(
        pattern,
        'تقليل كثافة ونمو الشعر تدريجياً مع الالتزام بالجدول',
      );
    }
  }

  return {
    safe: true,
    sanitizedText,
    warnings: Array.from(new Set(warnings)),
  };
}
