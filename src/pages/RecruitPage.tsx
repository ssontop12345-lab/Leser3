import { useEffect, useState } from 'react';
import { Link, useNavigate, useParams, useSearchParams } from 'react-router-dom';
import {
  ArrowLeft,
  BadgeCheck,
  Check,
  Lock,
  Sparkles,
  Store,
  TriangleAlert,
  UserPlus,
  X,
} from 'lucide-react';
import { PRODUCT_IMAGES } from '../data/assets';
import { PARTNER_EARNINGS_DISCLAIMER } from '../data/defaults';
import { useApp } from '../context/AppContext';
import type { RecruitmentReferralAttempt, SupervisorPublic } from '../types';
import { formatCurrency } from '../utils/calculations';
import {
  Accordion,
  Button,
  Card,
  cn,
  Icon,
  Modal,
  Reveal,
  SectionHeading,
} from '../components/ui/Primitives';

const RECRUIT_STEPS = [
  {
    n: '١',
    title: 'افتحي حسابج مجاناً',
    text: 'سجّلي بحساب Google، واكتبي اسمج الكامل ورقم هاتفج العراقي ومحافظتج بدقيقتين بدون أي رسوم.',
  },
  {
    n: '٢',
    title: 'استلمي رابطج ومكتبتج',
    text: 'تطلع لج لوحة متابعة ورابط متجر خاص للزبونات ويا مكتبة جاهزة للصور والفيديوهات والنصوص.',
  },
  {
    n: '٣',
    title: 'انشري واشرحي بصدق',
    text: 'شاركي مواصفات جهاز IPL المنزلي على ستوري إنستغرام أو تيك توك أو واتساب بدون مبالغة أو وعود وهمية.',
  },
  {
    n: '٤',
    title: 'اربحِي على كل طلب مسلّم',
    text: 'إحنا نتأكد من الطلب ونوصله لكل العراق؛ ومن يتسلّم ويتحصّل ينزل لج ٧,٠٠٠ د.ع + نقطتين (٢) وتگدرين تسحبين بالماستر كارد.',
  },
];

const RECRUIT_FAQS = [
  {
    q: 'هل أكو راتب ثابت أو حد أدنى للمبيعات؟',
    a: 'لا، ماكو راتب ثابت ولا تارجت إلزامي. هذا عمل حر بالتسويق بالعمولة؛ كل دخلج يعتمد على عدد الطلبات الحقيقية اللي توصل للزبونة وتتحصّل فعلياً.',
  },
  {
    q: 'هل لازم أشتري الجهاز أو أدفع مبلغ بالبداية؟',
    a: 'أبداً، التسجيل مجاني ١٠٠٪ وما تحتاجين تشترين بضاعة ولا تخزنين أجهزة بالبيت ولا تتعاملين ويا شركات التوصيل.',
  },
  {
    q: 'شكد عمولتي على كل جهاز؟',
    a: 'تاخذين ٧,٠٠٠ د.ع عمولة ثابتة + نقطتين (٢) على كل طلب يكتمل ويتحوّل إلى «تم التسليم والتحصيل». الطلبات الملغية أو المرتجعة ما ينزل عليها عمولة.',
  },
  {
    q: 'شلون أستلم أرباحي بالماستر كارد؟',
    a: 'السحب مفتوح لأي رصيد متاح أكبر من صفر عبر الماستر كارد فقط (الاسم + الـ ١٦ رقم)، بدون CVV أو رمز سري أو OTP، والإدارة تحول المبلغ يدوياً بعد المراجعة.',
  },
];

function getReasonNotice(reason?: RecruitmentReferralAttempt['reason']): string {
  switch (reason) {
    case 'supervisor_paused':
      return 'حساب مشرف الاستقطاب لهذا الرابط متوقف مؤقتاً، بس تگدرين تكملين التسجيل المباشر في برنامج شريكات المبيعات.';
    case 'link_disabled':
      return 'رابط الاستقطاب هذا معطّل حالياً من الإدارة — تگدرين تسجلين مباشرة كشريكة مبيعات.';
    case 'self_referral':
      return 'هذا رابط الاستقطاب الخاص بحسابج أنتِ، ما يمكن استخدامه للإحالة الذاتية.';
    case 'already_registered':
      return 'حسابج مسجّل مسبقاً كشريكة مبيعات — تگدرين تدخلين مباشرة للوحة الشريكة.';
    case 'conflict_existing_attribution':
      return 'مربوط حالياً رابط استقطاب سابق صالح في هذا المتصفح (تعتمد المنظومة أول إحالة صالحة فقط).';
    default:
      return 'رابط الاستقطاب غير موجود أو غير مفعّل — تگدرين تكملين التسجيل المباشر كشريكة مبيعات.';
  }
}

export function RecruitPage() {
  const navigate = useNavigate();
  const { code: paramCode } = useParams<{ code?: string }>();
  const [searchParams] = useSearchParams();
  const {
    captureSupervisorLink,
    registerSupervisorVisit,
    resolveSupervisorByRef,
    recordRecruitmentFunnelEvent,
    pendingSupervisorUid,
    pendingSupervisorCode,
    publicSettings,
    partnerSettings,
    firebaseUser,
    partnerAccount,
    supervisorAccount,
  } = useApp();

  const rawCode =
    paramCode || searchParams.get('recruit') || searchParams.get('ref') || searchParams.get('code') || '';

  const [supervisor, setSupervisor] = useState<SupervisorPublic | null>(null);
  const [statusMessage, setStatusMessage] = useState<string>('');
  const [isWarning, setIsWarning] = useState(false);
  const [privacyOpen, setPrivacyOpen] = useState(false);
  const [termsOpen, setTermsOpen] = useState(false);

  useEffect(() => {
    let active = true;

    if (rawCode.trim()) {
      void captureSupervisorLink(rawCode.trim()).then((res) => {
        if (!active) return;
        if (res.supervisor) {
          setSupervisor(res.supervisor);
          setIsWarning(false);
          setStatusMessage('');
          void registerSupervisorVisit(res.supervisor.uid);
          void recordRecruitmentFunnelEvent({
            supervisorUid: res.supervisor.uid,
            stage: 'landing_view',
          });
        } else {
          setSupervisor(null);
          setIsWarning(true);
          setStatusMessage(getReasonNotice(res.reason));
        }
      });
    } else if (pendingSupervisorUid) {
      void resolveSupervisorByRef(pendingSupervisorUid).then((found) => {
        if (!active || !found) return;
        setSupervisor(found);
        setIsWarning(false);
        setStatusMessage('');
        void recordRecruitmentFunnelEvent({
          supervisorUid: found.uid,
          stage: 'landing_view',
        });
      });
    } else {
      setSupervisor(null);
      setIsWarning(false);
      setStatusMessage('');
    }

    return () => {
      active = false;
    };
  }, [
    rawCode,
    pendingSupervisorUid,
    captureSupervisorLink,
    registerSupervisorVisit,
    resolveSupervisorByRef,
    recordRecruitmentFunnelEvent,
  ]);

  const effectiveCode = supervisor?.code || pendingSupervisorCode || rawCode.trim();
  const signupPath = effectiveCode
    ? `/partner/signup?recruit=${encodeURIComponent(effectiveCode)}`
    : '/partner/signup';

  const isSignedInSupervisor = Boolean(firebaseUser && supervisorAccount && !partnerAccount);
  const ctaLabel =
    firebaseUser && partnerAccount
      ? 'لوحة الشريكة'
      : isSignedInSupervisor
        ? 'مركز مشرف الاستقطاب'
        : 'انضمي كمسوّقة مبيعات';

  const handleJoinCta = () => {
    if (supervisor?.uid) {
      void recordRecruitmentFunnelEvent({
        supervisorUid: supervisor.uid,
        stage: 'cta_click',
        partnerUid: partnerAccount?.uid ?? null,
      });
    }
    if (firebaseUser && partnerAccount) {
      navigate('/partner');
      return;
    }
    if (isSignedInSupervisor) {
      navigate('/supervisor');
      return;
    }
    navigate(signupPath);
  };

  return (
    <div className="relative min-h-screen pb-16">
      <div className="ambient" />

      <header className="sticky top-0 z-40 border-b border-sand/80 bg-cream/85 backdrop-blur-xl">
        <div className="mx-auto flex max-w-6xl items-center justify-between gap-4 px-4 py-3">
          <Link to="/store" className="flex shrink-0 items-center gap-2.5">
            <span className="grid size-9 place-items-center rounded-xl bg-gradient-to-br from-orchid-deep to-lilac text-white">
              <Sparkles className="size-4" />
            </span>
            <span className="mark whitespace-nowrap text-[0.9rem] text-plum">
              LASER BEAUTY 3.0
            </span>
          </Link>

          <nav className="hidden items-center gap-6 text-sm font-medium text-mist md:flex">
            <a href="#how-it-works" className="whitespace-nowrap hover:text-plum">
              آلية العمل
            </a>
            <a href="#requirements" className="whitespace-nowrap hover:text-plum">
              شنو تحتاجين
            </a>
            <a href="#commission-clarity" className="whitespace-nowrap hover:text-plum">
              العمولة والسحب
            </a>
            <a href="#recruit-faq" className="whitespace-nowrap hover:text-plum">
              الأسئلة الشائعة
            </a>
          </nav>

          <div className="flex shrink-0 items-center gap-2">
            <Link
              to="/store"
              className="btn btn-ghost hidden px-3.5 py-2 text-xs whitespace-nowrap sm:inline-flex"
            >
              <Store className="size-3.5 text-orchid" />
              المتجر
            </Link>
            <Button size="sm" onClick={handleJoinCta} className="whitespace-nowrap">
              {ctaLabel}
            </Button>
          </div>
        </div>
      </header>

      <main className="relative z-10 mx-auto max-w-6xl space-y-12 px-4 pt-6 sm:pt-10">
        {isSignedInSupervisor && (
          <Reveal>
            <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl2 border border-lilac bg-lilac-soft/60 px-4 py-3 text-xs text-plum sm:text-sm">
              <span>
                أنتِ مسجّلة دخولاً حالياً بحساب <b>مشرف استقطاب</b> ({supervisorAccount?.displayName}) —
                هذه الصفحة مخصّصة لاستقطاب مسوّقات المبيعات فقط ولا يمكن دمجها مع حساب شريكة.
              </span>
              <Link to="/supervisor" className="btn btn-primary px-3.5 py-1.5 text-xs">
                الرجوع لمركز مشرف الاستقطاب
              </Link>
            </div>
          </Reveal>
        )}

        {supervisor && (
          <Reveal>
            <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl2 border border-lilac bg-lilac-soft/55 px-4 py-3 text-xs text-plum sm:text-sm">
              <div className="flex items-center gap-2.5">
                <Lock className="size-4 shrink-0 text-orchid-deep" />
                <span>
                  دعوة استقطاب معتمدة عبر المشرف <b>{supervisor.displayName}</b> (
                  <span className="mark">{supervisor.code}</span>) — عند إكمال التسجيل يُفتح لج
                  حساب <b>مسوّقة مبيعات</b> مستقلة مباشرة.
                </span>
              </div>
              <Button size="sm" onClick={handleJoinCta}>
                {ctaLabel}
              </Button>
            </div>
          </Reveal>
        )}

        {isWarning && statusMessage && (
          <Reveal>
            <div className="flex items-center gap-2.5 rounded-xl2 border border-[#eaa9b7] bg-[#fbe4e9] px-4 py-3 text-xs text-[#8d3c50] sm:text-sm">
              <TriangleAlert className="size-4 shrink-0" />
              <span>{statusMessage}</span>
            </div>
          </Reveal>
        )}

        {/* Hero */}
        <section className="grid gap-6 lg:grid-cols-[1.15fr_0.85fr] lg:items-stretch">
          <Reveal>
            <div className="flex h-full flex-col justify-center space-y-5">
              <p className="text-xs font-semibold text-orchid-deep">
                عمل مرن من المنزل عبر الموبايل · تسجيل مجاني كمسوّقة مبيعات لكل العراق
              </p>

              <h1 className="text-3xl leading-[1.28] text-plum sm:text-[2.45rem]">
                ابدأي شغلج الحر بالتسويق أونلاين ويا{' '}
                <span className="mark text-orchid-deep">LASER BEAUTY 3.0</span>
              </h1>

              <p className="max-w-2xl text-[0.95rem] leading-[1.8] text-mist">
                تسوّقين جهاز إزالة الشعر المنزلي IPL بساعات عمل مرنة من البيت وبسعر{' '}
                <b className="text-plum">
                  {formatCurrency(publicSettings.price, publicSettings.currency)}
                </b>{' '}
                (الدفع عند الاستلام لكل العراق). إحنا نأكد الطلب ونوصل ونحصّل المبلغ، وأنتِ
                تاخذين <b className="text-orchid-deep">{formatCurrency(partnerSettings.commissionPersonal)}</b>{' '}
                + {partnerSettings.pointsPerOrder} نقطة عن كل طلب يكتمل ويتسلّم فعلياً.
              </p>

              <div className="flex flex-wrap items-center gap-3 pt-1">
                <Button size="lg" onClick={handleJoinCta} icon={<UserPlus className="size-4" />}>
                  {ctaLabel}
                </Button>
                <Link to="/store" className="btn btn-soft px-5 py-3 text-[0.88rem]">
                  معاينة صفحة الجهاز للزبونة
                  <ArrowLeft className="size-4" />
                </Link>
              </div>

              <div className="grid grid-cols-2 gap-3 pt-2 sm:grid-cols-3">
                {[
                  ['عمولة الطلب المسلّم', formatCurrency(partnerSettings.commissionPersonal)],
                  ['نقاط المكافآت للطلب', `${partnerSettings.pointsPerOrder} نقطة`],
                  ['الحد الأدنى للسحب', 'صفر — بالماستر كارد'],
                ].map(([label, val], idx) => (
                  <div
                    key={label}
                    className={cn(
                      'rounded-xl2 border border-sand bg-white/85 p-3 shadow-[var(--shadow-soft)]',
                      idx === 2 && 'col-span-2 sm:col-span-1',
                    )}
                  >
                    <p className="text-[0.7rem] text-mist">{label}</p>
                    <p className="mt-1 font-display text-[1rem] font-bold text-plum tabular-nums">
                      {val}
                    </p>
                  </div>
                ))}
              </div>
            </div>
          </Reveal>

          <Reveal delay={100}>
            <div className="panel-dark relative flex h-full flex-col justify-between overflow-hidden p-5 sm:p-6">
              <div className="absolute -left-20 -top-20 size-72 rounded-full bg-orchid/30 blur-3xl" />
              <div className="relative space-y-4">
                <div className="overflow-hidden rounded-xl2 border border-white/15 bg-white/95 p-3">
                  <img
                    src={PRODUCT_IMAGES.front}
                    alt={publicSettings.productName}
                    referrerPolicy="no-referrer"
                    className="mx-auto h-52 w-full object-contain sm:h-60"
                  />
                </div>
                <div className="space-y-2 text-cream">
                  <p className="mark text-[0.72rem] text-lilac">المنتج المعتمد للتسويق</p>
                  <p className="text-base font-semibold">{publicSettings.productName}</p>
                  <p className="text-xs leading-relaxed text-cream/75">
                    جهاز عناية منزلي مطلوب بسعر واضح ({formatCurrency(publicSettings.price)})،
                    توصيل بغداد {formatCurrency(publicSettings.shippingBaghdad)} وباقي المحافظات{' '}
                    {formatCurrency(publicSettings.shippingProvinces)} والدفع نقداً عند الاستلام.
                  </p>
                </div>
              </div>
            </div>
          </Reveal>
        </section>

        {/* Steps */}
        <section id="how-it-works">
          <Reveal>
            <SectionHeading
              overline="آلية العمل"
              title="٤ خطوات واضحة للانضمام والربح"
              desc="كل خطوة تبدي من موبايلج بدون تعقيد وبدون أي التزام مالي."
              className="mb-6"
            />
          </Reveal>
          <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
            {RECRUIT_STEPS.map((step, idx) => (
              <Reveal key={step.n} delay={idx * 40}>
                <Card className="h-full">
                  <div className="flex items-center justify-between gap-2 text-xs text-mist">
                    <span className="grid size-9 place-items-center rounded-xl bg-lilac-soft font-display text-base font-bold text-orchid-deep">
                      {step.n}
                    </span>
                    <span>الخطوة {step.n}</span>
                  </div>
                  <h3 className="mt-3 text-base text-plum">{step.title}</h3>
                  <p className="mt-1.5 text-[0.8rem] leading-relaxed text-mist">{step.text}</p>
                </Card>
              </Reveal>
            ))}
          </div>
        </section>

        {/* Needs vs Doesn't Need */}
        <section id="requirements" className="grid gap-4 md:grid-cols-2">
          <Reveal>
            <Card className="h-full border-[#9bd7b6]/70 bg-gradient-to-br from-white to-[#f2fbf6]">
              <div className="flex items-center gap-2 text-[#1f6b45]">
                <BadgeCheck className="size-5" />
                <h2 className="text-xl">شنو تحتاجين للبداية؟</h2>
              </div>
              <ul className="mt-4 space-y-2.5 text-[0.86rem] leading-relaxed text-plum">
                {[
                  'موبايل وإنترنت للنشر ومتابعة طلباتج من لوحة الشريكة.',
                  'حساب Google فعّال للتسجيل السريع والآمن بدقيقتين.',
                  'رقم هاتف عراقي شغال واسمج الكامل ومحافظتج عند فتح الحساب.',
                  'بطاقة ماستر كارد (الاسم + الـ ١٦ رقم فقط) وقت ما تطلبين سحب أرباحج.',
                ].map((item) => (
                  <li key={item} className="flex items-start gap-2.5">
                    <span className="mt-1 grid size-5 shrink-0 place-items-center rounded-full bg-[#dff3e7] text-[#1f6b45]">
                      <Check className="size-3.5" />
                    </span>
                    <span>{item}</span>
                  </li>
                ))}
              </ul>
            </Card>
          </Reveal>

          <Reveal delay={80}>
            <Card className="h-full border-sand-deep bg-gradient-to-br from-white to-shell/80">
              <div className="flex items-center gap-2 text-orchid-deep">
                <Icon name="shield" className="size-5" />
                <h2 className="text-xl">الشفافية وعدم وجود التزامات مالية</h2>
              </div>
              <ul className="mt-4 space-y-2.5 text-[0.86rem] leading-relaxed text-plum">
                {[
                  'ماكو راتب ثابت — الدخل يعتمد بالكامل على الطلبات المسلّمة والمحصّلة.',
                  'ماكو أي رسوم تسجيل أو شراء بضاعة أو تخزين أجهزة.',
                  'ما تتعاملين ويا التوصيل — فريقنا يتكفل بالتأكيد والشحن والتحصيل.',
                  'ما نطلب أبداً CVV أو رمز سري PIN أو OTP أو تاريخ انتهاء البطاقة.',
                ].map((item) => (
                  <li key={item} className="flex items-start gap-2.5">
                    <span className="mt-1 grid size-5 shrink-0 place-items-center rounded-full bg-lilac-soft text-orchid-deep">
                      <X className="size-3.5" />
                    </span>
                    <span>{item}</span>
                  </li>
                ))}
              </ul>
            </Card>
          </Reveal>
        </section>

        {/* Honest Commission Overview */}
        <section id="commission-clarity">
          <Reveal>
            <Card pad={false} className="panel-dark overflow-hidden p-6 sm:p-8">
              <div className="grid gap-6 lg:grid-cols-[1.1fr_0.9fr] lg:items-center">
                <div className="space-y-4">
                  <p className="mark text-[0.7rem] text-lilac">الأرقام الحقيقية للشريكة</p>
                  <h2 className="text-2xl leading-tight text-cream">
                    عمولة ثابتة لكل طلب مسلّم + نقاط مكافآت
                  </h2>
                  <div className="grid gap-3 sm:grid-cols-2">
                    <div className="rounded-xl border border-white/15 bg-white/8 p-4">
                      <p className="text-xs text-cream/70">عمولة الطلب الشخصي المسلّم</p>
                      <p className="mt-1 font-display text-2xl text-cream tabular-nums">
                        {formatCurrency(partnerSettings.commissionPersonal)}
                      </p>
                      <p className="mt-1 text-xs text-lilac">
                        + {partnerSettings.pointsPerOrder} نقطة لرصيد المكافآت
                      </p>
                    </div>
                    <div className="rounded-xl border border-white/15 bg-white/8 p-4">
                      <p className="text-xs text-cream/70">الحد الأدنى لسحب الأرباح</p>
                      <p className="mt-1 font-display text-2xl text-cream tabular-nums">٠ د.ع</p>
                      <p className="mt-1 text-xs text-lilac">
                        سحب بأي مبلغ متاح أكبر من صفر بالماستر كارد
                      </p>
                    </div>
                  </div>
                </div>

                <div className="space-y-3">
                  <div className="rounded-xl border border-white/15 bg-white/10 p-4 text-cream">
                    <p className="text-xs text-lilac">متى تنحسب العمولة؟</p>
                    <p className="mt-1.5 text-sm leading-relaxed">
                      فقط عندما يتحوّل الطلب في النظام إلى «تم التسليم والتحصيل» من الإدارة. الطلبات
                      الجديدة أو الملغية أو المرتجعة ما ينزل عليها أي رصيد.
                    </p>
                  </div>
                  <p className="text-[0.76rem] leading-relaxed text-cream/75">
                    {PARTNER_EARNINGS_DISCLAIMER}
                  </p>
                </div>
              </div>
            </Card>
          </Reveal>
        </section>

        {/* FAQ */}
        <section id="recruit-faq">
          <Reveal>
            <SectionHeading
              overline="أسئلة متكررة"
              title="كل اللي تحتاجين تعرفينه قبل التسجيل"
              className="mb-5"
            />
          </Reveal>
          <Card>
            <Accordion items={RECRUIT_FAQS} />
          </Card>
        </section>

        {/* Bottom CTA */}
        <section>
          <Reveal>
            <Card className="text-center sm:p-8">
              <h2 className="text-2xl text-plum">جاهزة تفتحين حسابج كشريكة مبيعات؟</h2>
              <p className="mx-auto mt-2 max-w-xl text-sm leading-relaxed text-mist">
                التسجيل مجاني بالكامل بحساب Google ورقم هاتفج العراقي، وبعد التفعيل تحصلين رابط
                متجرج الشخصي ومكتبة التسويق فوراً.
              </p>
              <div className="mt-5 flex flex-wrap justify-center gap-3">
                <Button size="lg" onClick={handleJoinCta} icon={<UserPlus className="size-4" />}>
                  {ctaLabel}
                </Button>
                <Link to="/partner/login" className="btn btn-ghost px-5 py-3 text-sm">
                  عندي حساب مسبقاً
                </Link>
              </div>
            </Card>
          </Reveal>
        </section>
      </main>

      <footer className="relative z-10 mx-auto mt-12 max-w-6xl border-t border-sand/80 px-4 pt-6 text-xs text-mist">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex flex-wrap items-center gap-3">
            <span className="mark font-semibold text-plum">LASER BEAUTY 3.0</span>
            <span aria-hidden="true">·</span>
            <span>برنامج شريكات المبيعات المستقلات</span>
          </div>

          <div className="flex flex-wrap items-center gap-4">
            <button
              type="button"
              onClick={() => setPrivacyOpen(true)}
              className="cursor-pointer font-medium text-plum hover:text-orchid-deep hover:underline"
            >
              سياسة الخصوصية
            </button>
            <button
              type="button"
              onClick={() => setTermsOpen(true)}
              className="cursor-pointer font-medium text-plum hover:text-orchid-deep hover:underline"
            >
              شروط برنامج المسوّقات
            </button>
            <a
              href={`tel:${(publicSettings.supportPhone || '07859918520').replace(/\s+/g, '')}`}
              className="ltr-inline font-semibold text-orchid-deep hover:underline"
            >
              الدعم: {publicSettings.supportPhone || '07859918520'}
            </a>
          </div>
        </div>
      </footer>

      <Modal
        open={privacyOpen}
        onClose={() => setPrivacyOpen(false)}
        title="سياسة الخصوصية"
        subtitle="LASER BEAUTY 3.0"
      >
        <div className="space-y-3 text-xs leading-relaxed text-plum sm:text-[0.84rem]">
          <p>
            {publicSettings.privacyNotice ||
              'بيانات الزبونة (الاسم، الهاتف، المحافظة والعنوان) تُستخدم حصرياً لتأكيد الطلب والتوصيل، ولا تُشارك مع أي جهة خارجية.'}
          </p>
          <p>
            حساب مسوّقة المبيعات يحافظ على سرية بياناته، ولا يمكن لأي مشرف أو شريكة أخرى رؤية
            أرقام هواتف الزبونات أو عناوينهن أو بيانات بطاقة الماستر كارد الخاصة بكِ.
          </p>
        </div>
      </Modal>

      <Modal
        open={termsOpen}
        onClose={() => setTermsOpen(false)}
        title="شروط برنامج المسوّقات"
        subtitle="التسويق بالعمولة من المنزل"
      >
        <div className="space-y-3 text-xs leading-relaxed text-plum sm:text-[0.84rem]">
          <p>
            ١. التسجيل مجاني بالكامل ويفتح لج حساب «مسوّقة مبيعات» مستقل؛ لا يوجد راتب ثابت ولا
            حد أدنى إلزامي للمبيعات.
          </p>
          <p>
            ٢. تُحتسب عمولة{' '}
            {formatCurrency(partnerSettings.commissionPersonal, publicSettings.currency)} +{' '}
            {partnerSettings.pointsPerOrder} نقطة عن كل طلب يتحوّل إلى حالة «تم التسليم والتحصيل»
            فعلياً، وتُلغى العمولة إذا تم إرجاع الطلب بعد التسليم.
          </p>
          <p>
            ٣. يتم السحب بالماستر كارد فقط (الاسم + رقم البطاقة المكون من ١٦ رقماً) دون طلب CVV أو
            أي رمز سري أو OTP.
          </p>
        </div>
      </Modal>
    </div>
  );
}
