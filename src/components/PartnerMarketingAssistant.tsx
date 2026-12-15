import { useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  AlertTriangle,
  ArrowLeft,
  Check,
  Copy,
  Info,
  Loader2,
  Send,
  ShieldCheck,
} from 'lucide-react';
import { useApp, useCopy } from '../context/AppContext';
import { DEFAULT_MARKETING_ASSETS } from '../data/seed';
import { buildOfficialKnowledgeBundle } from '../data/knowledgeBase';
import { formatCurrency } from '../utils/calculations';
import {
  ASSISTANT_LENGTHS,
  ASSISTANT_MODES,
  ASSISTANT_PLATFORMS,
  resolveMarketingAssistantAccess,
  validateAssistantPayload,
  type AssistantLength,
  type AssistantMode,
  type AssistantPlatform,
} from '../utils/marketingAssistant';
import { Button, cn, Field, Select, Textarea } from './ui/Primitives';

const QUICK_STARTERS: Record<AssistantMode, string[]> = {
  post: [
    'منشور عن الخصوصية والراحة بالبيت وسهولة الجلسة الأسبوعية',
    'منشور ستوري يوضح السعر والتوصيل والدفع عند الاستلام',
    'منشور يوضح محتويات العلبة الكاملة بدون مبالغة',
  ],
  video_copy: [
    'ركّزي على السعر الرسمي والدفع عند الاستلام',
    'ركّزي على جدول ٨ جلسات وفرق IPL عن العيادات',
    'اجعلي نص الشاشة قصير جداً يناسب تيك توك وريلز',
  ],
  diversify: [
    '٣ منشورات بزوايا مختلفة عن الجهاز بدون تكرار نفس البداية',
    '٣ نصوص مختلفة لستوري واتساب وإنستغرام وتيك توك',
    '٣ طرق مختلفة لشرح السعر والتوصيل لبغداد والمحافظات',
  ],
  customer_reply: [
    'الزبونة تسأل: هل الجهاز يزيل الشعر نهائياً للأبد؟',
    'الزبونة تسأل: شگد السعر مع التوصيل لمحافظتي؟ وهل أكدر أدفع عند الاستلام؟',
    'الزبونة مترددة وتگول: أخاف ما أعرف أستخدمه بالبيت أو يختلف عن ليزر العيادات',
    'الزبونة تسأل: شوكت يبين الفرق وكم جلسة أحتاج؟',
  ],
  how_it_works: [
    'من وين أبدأ خطوة بخطوة كمسوّقة جديدة؟',
    'شلون يشتغل رابط البيع ومتى تنزل عمولتي بالمحفظة؟',
    'شلون أسحب أرباحي بالماستر كارد وشنو الفرق بين الرابط والطلب اليدوي؟',
    'شلون أستفيد من دعوة مسوّقة مباشرة (مستوى ١)؟',
  ],
  rewrite: [
    'خلّيه باللهجة العراقية القريبة وبدون أي مبالغة',
    'اختصريه حتى يصير مناسب لستوري أو رسالة واتساب',
    'رتّبيه بشكل نقاط واضحة ويا دعوة مباشرة للطلب',
  ],
};

const ANGLE_OPTIONS = [
  'الراحة والخصوصية بالبيت',
  'وضوح السعر والدفع عند الاستلام',
  'محتويات العلبة الحقيقية',
  'جدول ٨ جلسات أسبوعية',
  'الفرق الواقعي بين IPL والعيادات',
];

export function PartnerMarketingAssistant() {
  const {
    firebaseUser,
    isAdmin,
    partnerAccount,
    supervisorAccount,
    marketingAssets,
    publicSettings,
    partnerSettings,
  } = useApp();
  const { copy, copied } = useCopy();

  const access = useMemo(
    () =>
      resolveMarketingAssistantAccess({
        isAuthenticated: Boolean(firebaseUser),
        isAdmin,
        partnerAccount: partnerAccount
          ? { uid: partnerAccount.uid, status: partnerAccount.status }
          : null,
        supervisorAccount: supervisorAccount
          ? { uid: supervisorAccount.uid, status: supervisorAccount.status }
          : null,
      }),
    [firebaseUser, isAdmin, partnerAccount, supervisorAccount],
  );

  const knowledge = useMemo(
    () => buildOfficialKnowledgeBundle(publicSettings, partnerSettings),
    [publicSettings, partnerSettings],
  );

  const availableVideos = useMemo(() => {
    const normalized =
      marketingAssets.length > 0
        ? marketingAssets.map((item) => ({
            id: item.id,
            title: item.title,
            description: item.description,
            subTag: item.subTag,
            category: item.category,
            active: item.active,
          }))
        : DEFAULT_MARKETING_ASSETS.map((item, idx) => ({
            id: `default_asset_${idx}`,
            title: item.title,
            description: item.description,
            subTag: item.subTag,
            category: item.category,
            active: item.active,
          }));
    return normalized.filter((item) => item.active && item.category === 'video');
  }, [marketingAssets]);

  const [mode, setMode] = useState<AssistantMode>('post');
  const [platform, setPlatform] = useState<AssistantPlatform>('general');
  const [length, setLength] = useState<AssistantLength>('medium');
  const [angle, setAngle] = useState<string>(ANGLE_OPTIONS[0]);
  const [selectedVideoId, setSelectedVideoId] = useState<string>('');
  const [videoNotes, setVideoNotes] = useState('');
  const [prompt, setPrompt] = useState('');
  const [sourceText, setSourceText] = useState('');

  const [loading, setLoading] = useState(false);
  const [errorMsg, setErrorMsg] = useState('');
  const [resultText, setResultText] = useState('');
  const [resultWarnings, setResultWarnings] = useState<string[]>([]);
  const [resultModel, setResultModel] = useState('');

  const selectedVideo = useMemo(() => {
    if (!availableVideos.length) return null;
    return (
      availableVideos.find((v) => v.id === selectedVideoId) ??
      availableVideos[0]
    );
  }, [availableVideos, selectedVideoId]);

  if (!access.canAccess) {
    return (
      <section className="rounded-[10px] border border-sand bg-white p-5">
        <h2 className="text-base font-bold text-plum">المساعد التسويقي الذكي</h2>
        <p className="mt-1.5 text-[0.84rem] leading-relaxed text-mist">
          {access.statusMessage}
        </p>
        <div className="mt-4">
          <Link
            to={access.effectiveRole === 'supervisor' ? '/supervisor' : '/partner/login'}
            className="btn btn-primary inline-flex min-h-[40px] items-center gap-2 rounded-lg px-4 py-2 text-sm"
          >
            الانتقال للصفحة المناسبة
            <ArrowLeft className="size-4" />
          </Link>
        </div>
      </section>
    );
  }

  const activeModeMeta =
    ASSISTANT_MODES.find((m) => m.id === mode) ?? ASSISTANT_MODES[0];

  const handleGenerate = async (e: React.FormEvent) => {
    e.preventDefault();
    if (loading || !firebaseUser) return;

    const payload = {
      mode,
      prompt: prompt.trim(),
      platform,
      length,
      angle: mode === 'post' ? angle : undefined,
      sourceText: mode === 'rewrite' ? sourceText.trim() : undefined,
      videoContext:
        mode === 'video_copy' && selectedVideo
          ? {
              id: selectedVideo.id,
              title: selectedVideo.title,
              description: selectedVideo.description ?? undefined,
              subTag: selectedVideo.subTag ?? undefined,
              partnerNotes: videoNotes.trim() || undefined,
            }
          : mode === 'video_copy' && videoNotes.trim()
            ? {
                title: 'فيديو تسويقي ترويجي',
                partnerNotes: videoNotes.trim(),
              }
            : undefined,
    };

    const localCheck = validateAssistantPayload(payload);
    if (!localCheck.ok) {
      setErrorMsg(localCheck.error ?? 'يرجى التحقق من المدخلات أولاً.');
      return;
    }

    setErrorMsg('');
    setLoading(true);
    try {
      const idToken = await firebaseUser.getIdToken();
      const res = await fetch('/api/assistant/generate', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${idToken}`,
        },
        body: JSON.stringify(payload),
      });

      const contentType = res.headers.get('content-type') || '';
      const rawBody = await res.text();
      let data: { text?: string; warnings?: string[]; model?: string; error?: string } | null = null;
      if (rawBody.trim() && !rawBody.trimStart().startsWith('<')) {
        try {
          data = JSON.parse(rawBody) as {
            text?: string;
            warnings?: string[];
            model?: string;
            error?: string;
          };
        } catch {
          data = null;
        }
      }

      if (!res.ok) {
        setErrorMsg(
          data?.error ||
            'تعذّر الحصول على رد من المساعد الذكي حالياً. تبقى مكتبة التسويق والردود الجاهزة متوفرة بالكامل.',
        );
        return;
      }

      if (!contentType.includes('application/json') || !data) {
        setErrorMsg(
          'نقطة خدمة المساعد (/api/assistant/generate) غير مفعّلة على هذا الرابط أو أعادت صفحة بدلاً من رد الخادم. شغّلي الخادم الكامل للنظام أو أعيدي فتح رابط التطبيق الفعلي.',
        );
        return;
      }

      if (typeof data.text !== 'string' || !data.text.trim()) {
        setErrorMsg('تعذّر إخراج نص جاهز لهذا الطلب. حاولي تحديد المطلوب بجملة أوضح أو أعيدي المحاولة.');
        return;
      }

      setResultText(data.text);
      setResultWarnings(Array.isArray(data.warnings) ? data.warnings : []);
      setResultModel(data.model ?? '');
    } catch {
      setErrorMsg(
        'تعذّر الاتصال بخدمة المساعد الذكي بالخادم. تحققي من الإنترنت، وتبقى باقي أقسام حسابج تعمل طبيعي.',
      );
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="space-y-4">
      <header className="rounded-[10px] border border-sand bg-white p-4 sm:p-5">
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div className="min-w-0 flex-1">
            <span className="inline-flex items-center rounded-md border border-lilac bg-lilac-soft/50 px-2.5 py-0.5 text-[0.72rem] font-semibold text-orchid-deep">
              مربوط بالمعرفة الرسمية لـ {knowledge.brandName}
            </span>
            <h1 className="mt-2 text-[1.35rem] font-bold leading-snug text-plum sm:text-[1.6rem]">
              المساعد التسويقي الذكي
            </h1>
            <p className="mt-1 text-[0.83rem] leading-relaxed text-mist">
              أداة عملية لكتابة منشورات عراقية صادقة، نصوص مرافقة لفيديوهات المكتبة، تنويع
              الصياغات، الرد على الزبونات، وفهم آلية العمل بدون أي مبالغة أو وعود غير مثبتة.
            </p>
          </div>

          <div className="rounded-lg border border-sand bg-shell/55 px-3 py-2 text-[0.74rem] text-plum">
            <p className="font-semibold">المرجع السعري الفوري:</p>
            <p className="mt-0.5 text-mist tabular-nums">
              الجهاز {formatCurrency(knowledge.pricing.price, knowledge.pricing.currency)} · بغداد{' '}
              {formatCurrency(knowledge.pricing.shippingBaghdad, knowledge.pricing.currency)} ·
              المحافظات{' '}
              {formatCurrency(knowledge.pricing.shippingProvinces, knowledge.pricing.currency)}
            </p>
          </div>
        </div>
      </header>

      {access.statusMessage && (
        <div
          role="status"
          className="flex items-start gap-2 rounded-[10px] border border-sand-deep bg-shell/65 p-3 text-[0.79rem] leading-relaxed text-plum"
        >
          <Info className="mt-0.5 size-4 shrink-0 text-orchid-deep" />
          <p>{access.statusMessage}</p>
        </div>
      )}

      {/* Mode Switcher */}
      <section aria-label="أوضاع المساعد التسويقي" className="rounded-[10px] border border-sand bg-white p-3.5 sm:p-4">
        <p className="mb-2.5 text-[0.78rem] font-semibold text-plum">اختاري نوع المساعدة:</p>
        <div className="grid grid-cols-2 gap-2 sm:grid-cols-3 lg:grid-cols-6">
          {ASSISTANT_MODES.map((m) => {
            const active = mode === m.id;
            return (
              <button
                key={m.id}
                type="button"
                onClick={() => {
                  setMode(m.id);
                  setErrorMsg('');
                }}
                aria-pressed={active}
                className={cn(
                  'cursor-pointer rounded-lg border p-2.5 text-right transition',
                  active
                    ? 'border-orchid-deep bg-orchid-deep text-white'
                    : 'border-sand bg-shell/35 text-plum hover:border-orchid',
                )}
              >
                <span className="block text-[0.8rem] font-bold leading-snug">{m.label}</span>
              </button>
            );
          })}
        </div>
        <p className="mt-2.5 text-[0.76rem] text-mist">{activeModeMeta.shortDesc}</p>
      </section>

      {/* Main Prompt Form */}
      <form
        onSubmit={handleGenerate}
        className="space-y-4 rounded-[10px] border border-sand bg-white p-4 sm:p-5"
      >
        {/* Video Selector when in video_copy mode */}
        {mode === 'video_copy' && (
          <div className="space-y-3 rounded-lg border border-sand bg-shell/40 p-3.5">
            <div className="flex items-start gap-2 text-[0.76rem] leading-relaxed text-plum">
              <Info className="mt-0.5 size-4 shrink-0 text-orchid-deep" />
              <p>
                <b>توضيح مهم:</b> يعتمد المساعد على <b>عنوان ووصف الفيديو المحدّد</b> وملاحظاتج
                النصية فقط (لا يحلّل الفيديو بصرياً ولا يدّعي مشاهدة اللقطات).
              </p>
            </div>

            <Field label="اختاري الفيديو من مكتبة التسويق">
              <Select
                value={selectedVideo?.id ?? ''}
                onChange={(e) => setSelectedVideoId(e.target.value)}
                disabled={loading || availableVideos.length === 0}
              >
                {availableVideos.length === 0 && (
                  <option value="">لا توجد فيديوهات نشطة — اكتبي وصفاً أدناه</option>
                )}
                {availableVideos.map((vid) => (
                  <option key={vid.id} value={vid.id}>
                    {vid.title} {vid.subTag ? `(${vid.subTag})` : ''}
                  </option>
                ))}
              </Select>
            </Field>

            {selectedVideo && (
              <div className="rounded-lg border border-sand bg-white px-3 py-2 text-[0.75rem] text-mist">
                <span className="font-semibold text-plum">وصف الفيديو بالمكتبة: </span>
                {selectedVideo.description || 'بدون وصف إضافي'}
              </div>
            )}

            <Field
              label="تفاصيل إضافية عن الفيديو (اختياري)"
              hint="مثلاً: اللقطة الأولى تفتح العلبة وتعرض النظارة والمحوّل"
            >
              <Textarea
                rows={2}
                value={videoNotes}
                onChange={(e) => setVideoNotes(e.target.value)}
                placeholder="اكتبي شنو تحبين نبرز بهذا الفيديو..."
                disabled={loading}
              />
            </Field>
          </div>
        )}

        {/* Source text paste when in rewrite mode */}
        {mode === 'rewrite' && (
          <Field label="النص الحالي اللي تريدين إعادة صياغته" required>
            <Textarea
              rows={4}
              value={sourceText}
              onChange={(e) => setSourceText(e.target.value)}
              placeholder="الصقي هنا نص المنشور أو رسالة الرد اللي تريدين تعديلها..."
              disabled={loading}
            />
          </Field>
        )}

        {/* Options Row */}
        <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
          {mode !== 'how_it_works' && (
            <Field label="المنصة المستهدفة">
              <Select
                value={platform}
                onChange={(e) => setPlatform(e.target.value as AssistantPlatform)}
                disabled={loading}
              >
                {ASSISTANT_PLATFORMS.map((p) => (
                  <option key={p.id} value={p.id}>
                    {p.label}
                  </option>
                ))}
              </Select>
            </Field>
          )}

          <Field label="طول النص">
            <Select
              value={length}
              onChange={(e) => setLength(e.target.value as AssistantLength)}
              disabled={loading}
            >
              {ASSISTANT_LENGTHS.map((l) => (
                <option key={l.id} value={l.id}>
                  {l.label}
                </option>
              ))}
            </Select>
          </Field>

          {mode === 'post' && (
            <Field label="الزاوية التسويقية">
              <Select
                value={angle}
                onChange={(e) => setAngle(e.target.value)}
                disabled={loading}
              >
                {ANGLE_OPTIONS.map((a) => (
                  <option key={a} value={a}>
                    {a}
                  </option>
                ))}
              </Select>
            </Field>
          )}
        </div>

        {/* Quick Starter Chips */}
        <div>
          <p className="mb-1.5 text-[0.74rem] font-semibold text-mist">أفكار سريعة (اضغطي للاختيار):</p>
          <div className="flex flex-wrap gap-1.5">
            {QUICK_STARTERS[mode].map((starter) => (
              <button
                key={starter}
                type="button"
                disabled={loading}
                onClick={() => setPrompt(starter)}
                className="cursor-pointer rounded-md border border-sand bg-shell/45 px-2.5 py-1.5 text-right text-[0.74rem] font-medium text-plum transition hover:border-orchid hover:bg-white"
              >
                {starter}
              </button>
            ))}
          </div>
        </div>

        {/* Prompt Input */}
        <Field
          label={
            mode === 'customer_reply'
              ? 'سؤال الزبونة أو الاعتراض'
              : mode === 'how_it_works'
                ? 'سؤالج عن نظام العمل'
                : mode === 'rewrite'
                  ? 'توجيه إضافي للصياغة (اختياري)'
                  : 'توجيهج للمساعد'
          }
          required={mode === 'customer_reply' || mode === 'how_it_works'}
        >
          <Textarea
            rows={3}
            value={prompt}
            onChange={(e) => setPrompt(e.target.value)}
            placeholder={activeModeMeta.placeholder}
            disabled={loading}
          />
        </Field>

        {/* Compliance Reminder */}
        <div className="flex items-start gap-2 rounded-lg border border-sand bg-shell/45 px-3 py-2.5 text-[0.75rem] leading-relaxed text-mist">
          <ShieldCheck className="mt-0.5 size-4 shrink-0 text-orchid-deep" />
          <p>
            يلتزم المساعد تلقائياً بالأسعار الرسمية والوصف الصادق لتقنية IPL (بدون «إزالة نهائية
            ١٠٠٪» أو وعود مبالغ فيها).
            {mode === 'diversify' &&
              ' تنويع النص يقلل التكرار البصري واللفظي أمام الجمهور، لكنه لا يغيّر ملف الفيديو تقنياً ولا يضمن الانتشار.'}
          </p>
        </div>

        {errorMsg && (
          <div
            role="alert"
            className="flex items-start gap-2 rounded-lg border border-[#eaa9b7] bg-[#fbe4e9]/80 p-3 text-[0.8rem] leading-relaxed text-[#8d3c50]"
          >
            <AlertTriangle className="mt-0.5 size-4 shrink-0" />
            <p>{errorMsg}</p>
          </div>
        )}

        <div className="flex flex-wrap items-center gap-2.5">
          <Button
            type="submit"
            disabled={loading}
            icon={loading ? <Loader2 className="size-4 animate-spin" /> : <Send className="size-4" />}
            className="min-h-[42px] rounded-lg"
          >
            {loading ? 'جارٍ الصياغة...' : 'توليد النص الآن'}
          </Button>
          {resultText && (
            <Button
              type="button"
              variant="ghost"
              disabled={loading}
              onClick={() => void copy(resultText, 'اننسخ النص بالكامل')}
              icon={
                copied === resultText ? <Check className="size-4" /> : <Copy className="size-4" />
              }
              className="min-h-[42px] rounded-lg"
            >
              {copied === resultText ? 'تم النسخ' : 'نسخ النتيجة'}
            </Button>
          )}
        </div>
      </form>

      {/* Output Card */}
      {resultText && (
        <section
          aria-label="النتيجة المقترحة"
          className="rounded-[10px] border border-orchid/40 bg-white p-4 sm:p-5"
        >
          <div className="flex flex-wrap items-center justify-between gap-2 border-b border-sand pb-3">
            <div>
              <h2 className="text-[1rem] font-bold text-plum">النص الجاهز للاستخدام</h2>
              {resultModel && (
                <p className="text-[0.71rem] text-mist">
                  راجعي النص وأضيفي رابط متجرج الشخصي قبل النشر
                </p>
              )}
            </div>
            <Button
              size="sm"
              variant="soft"
              onClick={() => void copy(resultText, 'اننسخ النص للحافظة')}
              icon={
                copied === resultText ? <Check className="size-3.5" /> : <Copy className="size-3.5" />
              }
              className="min-h-[38px] rounded-lg"
            >
              {copied === resultText ? 'اننسخ ✓' : 'نسخ النص'}
            </Button>
          </div>

          {resultWarnings.length > 0 && (
            <div className="mt-3 rounded-lg border border-[#e6cf95] bg-[#faf0d8]/75 px-3 py-2 text-[0.75rem] text-plum">
              {resultWarnings.map((w) => (
                <p key={w}>{w}</p>
              ))}
            </div>
          )}

          <div className="mt-3 whitespace-pre-wrap rounded-lg border border-sand bg-shell/35 p-3.5 text-[0.86rem] leading-[1.8] text-plum">
            {resultText}
          </div>

          <div className="mt-3 flex flex-wrap gap-2">
            <Link
              to="/partner/link"
              className="btn btn-ghost inline-flex min-h-[38px] items-center gap-1.5 rounded-lg px-3 py-1.5 text-[0.78rem]"
            >
              نسخ رابط متجري لإرفاقه بالنشر
            </Link>
            <Link
              to="/partner/marketing"
              className="btn btn-ghost inline-flex min-h-[38px] items-center gap-1.5 rounded-lg px-3 py-1.5 text-[0.78rem]"
            >
              اختيار صورة أو فيديو من المكتبة
            </Link>
          </div>
        </section>
      )}
    </div>
  );
}
