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
import {
  PARTNER_COMMISSION_EXAMPLES,
  PARTNER_EARNINGS_DISCLAIMER,
} from '../data/defaults';
import { useApp } from '../context/AppContext';
import type { PartnerPublic } from '../types';
import { formatCurrency } from '../utils/calculations';
import {
  Accordion,
  Button,
  Card,
  Icon,
  Reveal,
  SectionHeading,
} from '../components/ui/Primitives';

const RECRUITMENT_STEPS = [
  {
    n: '١',
    title: 'سجّلي حسابج مجاناً',
    text: 'دخلي بحساب Google، واكتبي اسمج الكامل ورقم موبايلج العراقي ومحافظتج بدقيقتين.',
  },
  {
    n: '٢',
    title: 'استلمي روابطج ولوحتج',
    text: 'يطلع لج رابط متجر خاص للزبونات ورابط دعوة منفصل للشريكات، كل واحد بإحصائياته الواضحة.',
  },
  {
    n: '٣',
    title: 'اخذي المواد الجاهزة',
    text: 'افتحي مكتبة التسويق وحمّلي صور الجهاز والفيديوهات والبوستات والردود العراقية الجاهزة.',
  },
  {
    n: '٤',
    title: 'انشري وتواصلي بطريقتج',
    text: 'انشري على ستوري إنستغرام، واتساب، أو تيك توك، واشرحي مواصفات جهاز IPL الحقيقية بدون مبالغة.',
  },
  {
    n: '٥',
    title: 'الزبونة تطلب وإحنا نوصل',
    text: 'الزبونة تسجل طلبها من رابطج، وفريقنا يأكد وياها هاتفياً ويوصل لكل محافظات العراق والدفع عند الاستلام.',
  },
  {
    n: '٦',
    title: 'تنزل عمولتج ونقاطج',
    text: 'أول ما يتحوّل الطلب إلى «تم التسليم والتحصيل»، ينضاف برصيدج ٧,٠٠٠ د.ع + نقطتين (٢).',
  },
  {
    n: '٧',
    title: 'اسحبي أرباحج وافتحي المكافآت',
    text: 'تگدرين تطلبين سحب أي رصيد متاح أكبر من صفر بالماستر كارد بدون حد أدنى، وتجمعين نقاط لمكافآت لحد ٢٥٠,٠٠٠ د.ع.',
  },
];

const JOIN_FAQS = [
  {
    q: 'هل يوجد راتب ثابت؟',
    a: 'لا، ماكو راتب ثابت ولا وعود بدخل مضمون. الدخل يعتمد بالكامل على نشاطج وعدد الطلبات اللي تكتمل وتتحصل فعلياً: ٧,٠٠٠ د.ع عن كل طلب شخصي مسلّم، و ٣,٠٠٠ د.ع عن كل طلب مسلّم من شريكة مسجلة بدعوتج (المستوى الأول فقط)، إضافة لمكافآت النقاط.',
  },
  {
    q: 'هل الشغل كله من البيت؟',
    a: 'إي نعم، شغلج بالكامل أونلاين من موبايلج ومن بيتج بدون دوام مكتبي، وبدون ما تشترين بضاعة أو تتعاملين ويا التوصيل.',
  },
  {
    q: 'إذا ما أعرف أبيع أو أكتب منشورات شلون؟',
    a: 'داخل لوحتج موجودة «مكتبة التسويق» و«دليل الشريكة» و«طريقة الاستخدام»؛ بيهم صور واضحة، منشورات ستوري وبوستات مكتوبة بالعراقي، وردود جاهزة على أسئلة الزبونات حتى تبدين خطوة بخطوة.',
  },
  {
    q: 'شلون تنحسب عمولة الفريق والمكافآت؟',
    a: 'إذا دعيتي شريكة وسجّلت من رابط دعوتج، تنربط بالمستوى الأول فقط. تاخذين ٣,٠٠٠ د.ع عن كل طلب ناجح الها بدون ما ينقص من عمولتها شي. وكل طلب شخصي الج ينطيج نقطتين (٢) تفتح مستويات المكافآت (٢٠ / ٥٠ / ١٠٠ / ٢٠٠ نقطة) بسقف ٢٥٠,٠٠٠ د.ع.',
  },
  {
    q: 'شلون أستلم أرباحي وهل لازم أجمع مبلغ كبير قبل السحب؟',
    a: 'ماكو حد أدنى للسحب — تكدرين تطلبين سحب بأي مبلغ متاح أكبر من صفر بالماستر كارد. تدخلين فقط اسم صاحبة البطاقة ورقم البطاقة الـ ١٦ رقم (بدون CVV أو رمز سري أو تاريخ انتهاء أو OTP)، والإدارة تراجع الطلب وتحول المبلغ يدوياً.',
  },
];

export function JoinPage() {
  const navigate = useNavigate();
  const { invite: paramInvite } = useParams<{ invite?: string }>();
  const [searchParams] = useSearchParams();
  const {
    captureInviteCode,
    registerInviteVisit,
    registerAdminInviteVisit,
    resolvePartnerByRef,
    pendingInviteUid,
    publicSettings,
    partnerSettings,
    firebaseUser,
    partnerAccount,
  } = useApp();

  const rawInvite = paramInvite || searchParams.get('invite') || searchParams.get('ref') || '';
  const [inviter, setInviter] = useState<PartnerPublic | null>(null);
  const [inviteStatusText, setInviteStatusText] = useState<string>('');
  const [inviteIsWarning, setInviteIsWarning] = useState(false);

  useEffect(() => {
    let active = true;

    if (rawInvite.trim()) {
      void captureInviteCode(rawInvite.trim()).then((res) => {
        if (!active) return;
        if (res.partner) {
          setInviter(res.partner);
          setInviteIsWarning(false);
          setInviteStatusText('');
          void registerInviteVisit(res.partner.uid);
        } else {
          setInviter(null);
          setInviteIsWarning(true);
          if (res.reason === 'paused') {
            setInviteStatusText(
              'رابط الدعوة هذا يعود لحساب متوقف مؤقتاً، بس تكدرين تنضمين مباشرة لبرنامج شريكات المبيعات.',
            );
          } else if (res.reason === 'self') {
            setInviteStatusText('هذا رابط دعوتج أنتِ — تكدرين تفتحين لوحتج مباشرة.');
          } else {
            setInviteStatusText(
              'رابط الدعوة غير مكتمل أو غير مفعّل — إذا عندج كود ثاني تكدرين تكتبيه بصفحة التسجيل أو تنضمين مباشرة.',
            );
          }
        }
      });
    } else {
      void registerAdminInviteVisit();
      if (pendingInviteUid) {
        void resolvePartnerByRef(pendingInviteUid).then((found) => {
          if (!active || !found) return;
          setInviter(found);
          setInviteIsWarning(false);
          setInviteStatusText('');
        });
      }
    }

    return () => {
      active = false;
    };
  }, [
    rawInvite,
    pendingInviteUid,
    captureInviteCode,
    registerInviteVisit,
    registerAdminInviteVisit,
    resolvePartnerByRef,
  ]);

  const signupPath = rawInvite.trim()
    ? `/partner/signup?invite=${encodeURIComponent(rawInvite.trim())}`
    : inviter?.code
      ? `/partner/signup?invite=${encodeURIComponent(inviter.code)}`
      : '/partner/signup';

  const handleJoinCta = () => {
    if (firebaseUser && partnerAccount) {
      navigate('/partner');
      return;
    }
    navigate(signupPath);
  };

  return (
    <div className="relative min-h-screen pb-16">
      <div className="ambient" />

      <header className="sticky top-0 z-40 border-b border-sand/80 bg-cream/85 backdrop-blur-xl">
        <div className="mx-auto flex max-w-6xl items-center justify-between gap-3 px-4 py-3">
          <Link to="/store" className="flex items-center gap-2.5">
            <span className="grid size-9 place-items-center rounded-xl bg-gradient-to-br from-orchid-deep to-lilac text-white">
              <Sparkles className="size-4" />
            </span>
            <span className="leading-none">
              <span className="mark block text-[0.86rem] text-plum">LASER BEAUTY 3.0</span>
              <span className="mt-1 block text-[0.68rem] text-orchid">انضمام شريكات المبيعات</span>
            </span>
          </Link>

          <div className="flex items-center gap-2">
            <Link
              to="/store"
              className="chip border border-sand bg-white/80 text-plum hover:border-orchid"
            >
              <Store className="size-3.5 text-orchid" />
              المتجر
            </Link>
            <Link
              to="/partner/login"
              className="chip border border-sand bg-white/80 text-plum hover:border-orchid"
            >
              دخول الشريكات
            </Link>
            <Button size="sm" onClick={handleJoinCta}>
              {firebaseUser && partnerAccount ? 'لوحتي' : 'قدّمي الآن'}
            </Button>
          </div>
        </div>
      </header>

      <main className="relative z-10 mx-auto max-w-6xl space-y-12 px-4 pt-6 sm:pt-10">
        {inviter && (
          <Reveal>
            <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl2 border border-lilac bg-lilac-soft/55 px-4 py-3 text-xs sm:text-sm text-plum">
              <div className="flex items-center gap-2.5">
                <Lock className="size-4 shrink-0 text-orchid-deep" />
                <span>
                  هاي الدعوة وصلتج من الشريكة <b>{inviter.displayName}</b> ({inviter.code}) — من
                  تكملين التسجيل راح تنربطين تلقائياً بفريقها المباشر.
                </span>
              </div>
              <Button size="sm" onClick={handleJoinCta}>
                كمّلي التسجيل مجاناً
              </Button>
            </div>
          </Reveal>
        )}

        {inviteIsWarning && inviteStatusText && (
          <Reveal>
            <div className="flex items-center gap-2.5 rounded-xl2 border border-[#eaa9b7] bg-[#fbe4e9] px-4 py-3 text-xs sm:text-sm text-[#8d3c50]">
              <TriangleAlert className="size-4 shrink-0" />
              <span>{inviteStatusText}</span>
            </div>
          </Reveal>
        )}

        {/* Hero Section */}
        <section className="grid gap-6 lg:grid-cols-[1.15fr_0.85fr] lg:items-center">
          <Reveal>
            <div className="space-y-5">
              <span className="chip bg-lilac-soft text-orchid-deep ring-1 ring-lilac/70">
                <UserPlus className="size-3.5" />
                العمل الحر من البيت · بدون رأس مال
              </span>

              <h1 className="text-3xl leading-[1.28] text-plum sm:text-[2.45rem]">
                اشتغلي من بيتج كمندوبة مبيعات أونلاين ويا{' '}
                <span className="mark text-orchid-deep">LASER BEAUTY 3.0</span>
              </h1>

              <p className="max-w-2xl text-[0.95rem] leading-[1.8] text-mist">
                شاركي رابط تسويق جهاز إزالة الشعر المنزلي IPL بسعر{' '}
                <b className="text-plum">
                  {formatCurrency(publicSettings.price, publicSettings.currency)}
                </b>{' '}
                (الدفع عند الاستلام لكل العراق). إحنا نتكفل بتأكيد الطلب والتوصيل والتحصيل، وأنتِ
                تاخذين <b className="text-orchid-deep">{formatCurrency(partnerSettings.commissionPersonal)}</b>{' '}
                + نقطتين على كل طلب ينجح ويتحصّل فعلياً.
              </p>

              <div className="flex flex-wrap items-center gap-3 pt-1">
                <Button size="lg" onClick={handleJoinCta} icon={<UserPlus className="size-4" />}>
                  {firebaseUser && partnerAccount ? 'ادخلي لوحة شريكة المبيعات' : 'قدّمي وانضمي مجاناً'}
                </Button>
                <Link
                  to="/store"
                  className="btn btn-soft px-5 py-3 text-[0.88rem]"
                >
                  تصفحي صفحة الجهاز للزبونة
                  <ArrowLeft className="size-4" />
                </Link>
              </div>

              <div className="grid grid-cols-2 gap-3 pt-2 sm:grid-cols-3">
                {[
                  ['عمولة الطلب الشخصي', formatCurrency(partnerSettings.commissionPersonal)],
                  ['عمولة طلب الفريق (L1)', formatCurrency(partnerSettings.commissionTeam)],
                  ['الحد الأدنى للسحب', 'صفر — بأي مبلغ متاح'],
                ].map(([label, val]) => (
                  <div
                    key={label}
                    className="rounded-xl2 border border-sand bg-white/80 p-3 shadow-[var(--shadow-soft)]"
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

          <Reveal delay={120}>
            <div className="panel-dark relative overflow-hidden p-5 sm:p-6">
              <div className="absolute -left-20 -top-20 size-72 rounded-full bg-orchid/30 blur-3xl" />
              <div className="relative space-y-4">
                <div className="overflow-hidden rounded-xl2 border border-white/15 bg-white/95 p-3">
                  <img
                    src={PRODUCT_IMAGES.front}
                    alt={publicSettings.productName}
                    className="mx-auto h-52 w-full object-contain sm:h-60"
                  />
                </div>
                <div className="space-y-2 text-cream">
                  <p className="mark text-[0.72rem] text-lilac">المنتج اللي راح تسوّقينه</p>
                  <p className="text-base font-semibold">{publicSettings.productName}</p>
                  <p className="text-xs leading-relaxed text-cream/75">
                    منتج عملي ومطلوب للعناية المنزلية، بسعر واضح ومناسب، والدفع نقداً عند الاستلام
                    حتى تطمئن الزبونة بكل محافظات العراق.
                  </p>
                </div>
              </div>
            </div>
          </Reveal>
        </section>

        {/* 7 Steps */}
        <section>
          <Reveal>
            <SectionHeading
              overline="شلون تبدين؟"
              title="٧ خطوات واضحة من التسجيل لحد السحب"
              desc="ماكو تعقيد — كل خطوة مفهومة وتشتغلين بيها مباشرة من موبايلج."
              className="mb-6"
            />
          </Reveal>
          <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
            {RECRUITMENT_STEPS.map((step, idx) => (
              <Reveal key={step.n} delay={idx * 40}>
                <Card className="h-full">
                  <div className="flex items-center justify-between gap-2">
                    <span className="grid size-9 place-items-center rounded-xl bg-lilac-soft font-display text-base font-bold text-orchid-deep">
                      {step.n}
                    </span>
                    <span className="text-[0.68rem] font-semibold text-mist">الخطوة {step.n}</span>
                  </div>
                  <h3 className="mt-3 text-base text-plum">{step.title}</h3>
                  <p className="mt-1.5 text-[0.8rem] leading-relaxed text-mist">{step.text}</p>
                </Card>
              </Reveal>
            ))}
          </div>
        </section>

        {/* Needs vs Doesn't Need */}
        <section className="grid gap-4 md:grid-cols-2">
          <Reveal>
            <Card className="h-full border-[#9bd7b6]/70 bg-gradient-to-br from-white to-[#f2fbf6]">
              <div className="flex items-center gap-2 text-[#1f6b45]">
                <BadgeCheck className="size-5" />
                <h2 className="text-xl">شنو تحتاجين؟</h2>
              </div>
              <ul className="mt-4 space-y-2.5 text-[0.86rem] leading-relaxed text-plum">
                {[
                  'موبايل وإنترنت حتى تشاركين رابطج وتتابعين لوحتج.',
                  'حساب Google فعّال للتسجيل الآمن بدقيقتين.',
                  'رقم هاتف عراقي شغال ومحافظتج عند فتح الحساب.',
                  'استمرار ونشر منظم من مكتبة الصور والنصوص الجاهزة.',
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
                <h2 className="text-xl">شنو ما تحتاجين؟</h2>
              </div>
              <ul className="mt-4 space-y-2.5 text-[0.86rem] leading-relaxed text-plum">
                {[
                  'ما تحتاجين رأس مال ولا رسوم اشتراك للتسجيل.',
                  'ما تشترين بضاعة ولا تخزنين أجهزة بالبيت.',
                  'ما تطلعين للتوصيل ولا تتعاملين ويا شركات الشحن.',
                  'ماكو تارجت إلزامي أو عقوبات إذا قلّ نشاطج بأي أسبوع.',
                  'ما نطلب منج أبد لا CVV ولا رمز سري ولا OTP ولا تاريخ انتهاء بطاقة.',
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

        {/* Commission & Rewards Transparency */}
        <section>
          <Reveal>
            <Card pad={false} className="panel-dark overflow-hidden p-6 sm:p-8">
              <div className="grid gap-6 lg:grid-cols-[1.1fr_0.9fr] lg:items-center">
                <div className="space-y-4">
                  <p className="mark text-[0.7rem] text-lilac">الأرقام الحقيقية للعمولة والمكافآت</p>
                  <h2 className="text-2xl leading-tight text-cream">
                    نظام حساب واضح: عمولة ثابتة + نقاط + مستوى فريق واحد فقط
                  </h2>
                  <div className="grid gap-3 sm:grid-cols-2">
                    <div className="rounded-xl border border-white/15 bg-white/8 p-4">
                      <p className="text-xs text-cream/70">عن كل طلب شخصي مسلّم</p>
                      <p className="mt-1 font-display text-2xl text-cream tabular-nums">
                        {formatCurrency(partnerSettings.commissionPersonal)}
                      </p>
                      <p className="mt-1 text-xs text-lilac">
                        + {partnerSettings.pointsPerOrder} نقطة لرصيد المكافآت
                      </p>
                    </div>
                    <div className="rounded-xl border border-white/15 bg-white/8 p-4">
                      <p className="text-xs text-cream/70">عن كل طلب مسلّم من فريقج (المستوى ١)</p>
                      <p className="mt-1 font-display text-2xl text-cream tabular-nums">
                        {formatCurrency(partnerSettings.commissionTeam)}
                      </p>
                      <p className="mt-1 text-xs text-lilac">
                        المستوى الأول فقط — ما تنقص عمولتها
                      </p>
                    </div>
                  </div>
                  <p className="rounded-xl border border-white/12 bg-white/6 p-3 text-xs leading-relaxed text-cream/80">
                    سحب الأرباح مفتوح على الماستر كارد بأي مبلغ متاح أكبر من صفر (دون حد أدنى)،
                    والتحويل يصير يدوياً من الإدارة بعد المراجعة والتدقيق.
                  </p>
                </div>

                <div className="space-y-3">
                  {PARTNER_COMMISSION_EXAMPLES.map((ex) => (
                    <div
                      key={ex.title}
                      className="rounded-xl border border-white/15 bg-white/10 p-4 text-cream"
                    >
                      <p className="text-xs text-lilac">{ex.title}</p>
                      <p className="mt-1 text-sm">{ex.formula}</p>
                      <p className="mt-1.5 font-display text-xl font-bold text-cream">
                        = {ex.result}
                      </p>
                    </div>
                  ))}
                  <p className="text-[0.74rem] leading-relaxed text-cream/70">
                    {PARTNER_EARNINGS_DISCLAIMER}
                  </p>
                </div>
              </div>
            </Card>
          </Reveal>
        </section>

        {/* FAQs */}
        <section>
          <Reveal>
            <SectionHeading
              overline="الشفافية قبل الانضمام"
              title="أكثر الأسئلة اللي تنسأل قبل ما تبدين"
              className="mb-5"
            />
          </Reveal>
          <Card>
            <Accordion items={JOIN_FAQS} />
          </Card>
        </section>

        {/* Bottom CTA */}
        <section>
          <Reveal>
            <Card className="text-center sm:p-8">
              <h2 className="text-2xl text-plum">جاهزة تبدين بخطوتج الأولى؟</h2>
              <p className="mx-auto mt-2 max-w-xl text-sm leading-relaxed text-mist">
                التسجيل مجاني ويأخذ أقل من دقيقتين بحساب Google ورقم هاتفج العراقي، وتنفتح لج لوحة
                شريكة المبيعات والمواد التسويقية فوراً.
              </p>
              <div className="mt-5 flex flex-wrap justify-center gap-3">
                <Button size="lg" onClick={handleJoinCta} icon={<UserPlus className="size-4" />}>
                  {firebaseUser && partnerAccount ? 'الانتقال إلى لوحتي' : 'قدّمي وانضمي مجاناً'}
                </Button>
                <Link to="/partner/login" className="btn btn-ghost px-5 py-3 text-sm">
                  عندي حساب مسبقاً
                </Link>
              </div>
            </Card>
          </Reveal>
        </section>
      </main>
    </div>
  );
}
