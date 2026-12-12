import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { ChevronDown, PhoneCall, RotateCcw } from 'lucide-react';
import {
  PARTNER_COMMISSION_EXAMPLES,
  PARTNER_EARNINGS_DISCLAIMER,
  PARTNER_TRAINING_STEPS,
} from '../../data/seed';
import { useApp } from '../../context/AppContext';
import { formatCurrency, formatNumber } from '../../utils/calculations';
import { Button, Card, cn, Icon, Reveal, SectionHeading } from '../../components/ui/Primitives';

const GUIDE_ANCHORS = [
  { id: 'steps', t: 'خطوات البدء (٩ خطوات)', icon: 'lightbulb' },
  { id: 'commissions', t: 'العمولات والأمثلة', icon: 'handCoins' },
  { id: 'withdraw', t: 'السحب والمكافآت', icon: 'wallet' },
  { id: 'faq', t: 'أسئلة الشريكات', icon: 'info' },
];

const PARTNER_QA = [
  {
    q: 'شكد عمولتي على كل طلب شخصي؟',
    a: 'عمولتج ثابتة لكل طلب شخصي يتسلّم ويتحصّل فعلياً من الزبونة (حالياً ٧,٠٠٠ د.ع)، وتنضاف وياها نقطتين (٢) برصيد النقاط.',
  },
  {
    q: 'شلون أربح من الفريق؟ وهل أكو مستوى ثاني؟',
    a: 'تربحين من المستوى الأول فقط — يعني فقط الشريكات اللي يسجّلن برابط دعوتج المباشر. تاخذين عمولة ثابتة (حالياً ٣,٠٠٠ د.ع) عن كل طلب مسلّم من فريقهن، وماكو مستوى ثاني أو هرمية.',
  },
  {
    q: 'شنو الفرق بين رابط المتجر ورابط الدعوة؟',
    a: 'رابط المتجر ترسلينه للزبونات يطلبون منه الجهاز، أما رابط الدعوة فترسلينه للبنات اللي يحبون ينضمون وياج كشريكات مبيعات.',
  },
  {
    q: 'ليش العمولة تظهر معلّقة قبل التسليم؟',
    a: 'لأن الدفع عند الاستلام؛ العمولة تنفتح لرصيدج المتاح للسحب مرة وحدة فقط بعد ما تستلم الزبونة الطلب وتتحصّل فلوسه.',
  },
  {
    q: 'شنو مطلوب من أسحب أرباحي بالماستر كارد؟',
    a: 'فقط اسم صاحبة البطاقة ورقم الماستر كارد (١٦ رقم) من غير أي رمز أمان CVV أو تاريخ انتهاء أو PIN، والتحويل يتم يدوياً من الإدارة.',
  },
  {
    q: 'شلون أضيف طلب يدوي إذا الزبونة راسلتني مباشرة؟',
    a: 'من زر «إضافة طلب يدوي» بالصفحة الرئيسية أو بصفحة طلباتي، اكتبي اسم الزبونة ورقم موبايلها ومحافظتها ومنطقتها وأقرب نقطة دالة بموافقتها. ينحسب الطلب باسمج فوراً ويظهر عند الإدارة بحالة «طلب جديد».',
  },
  {
    q: 'وين ألقى الصور والفيديوهات الجاهزة للنشر؟',
    a: 'بصفحة «مكتبة التسويق» قسم موحّد لـ «الصور» وقسم خاص لـ «الفيديوهات» و«نصوص جاهزة» و«ردود سريعة». تكدرين تنزّلين الفيديو أو الصورة وتنسخين النص وتشاركيهم بحساباتج.',
  },
];

export function PartnerGuidePage() {
  const { partnerSettings, publicSettings, markChecklistAction } = useApp();
  const [openFaq, setOpenFaq] = useState<number | null>(0);
  const [activeAnchor, setActiveAnchor] = useState('steps');

  useEffect(() => {
    markChecklistAction('viewedProductGuide');
  }, [markChecklistAction]);

  const scrollToSection = (id: string) => {
    setActiveAnchor(id);
    document.getElementById(id)?.scrollIntoView({ behavior: 'smooth', block: 'start' });
  };

  return (
    <div className="space-y-5">
      <Reveal>
        <Card pad={false} className="panel-dark overflow-hidden">
          <div className="p-5">
            <div className="flex flex-wrap items-start justify-between gap-3">
              <div>
                <p className="mark text-[0.66rem] text-lilac">تحتاجين مساعدة؟ · دليل شريكة المبيعات</p>
                <h1 className="mt-2 text-[1.65rem] leading-tight text-cream">
                  شلون تبدين شغلج خطوة بخطوة؟
                </h1>
              </div>
              <Button
                size="sm"
                className="!bg-cream !text-orchid-deep hover:!bg-white"
                onClick={() => window.dispatchEvent(new Event('lb3-replay-tour'))}
                icon={<RotateCcw className="size-4" />}
              >
                أعيدي شرح الموقع
              </Button>
            </div>
            <p className="mt-2 max-w-prose text-[0.84rem] leading-relaxed text-cream/75">
              كل شي تحتاجينه بهالمكان: إعادة الجولة التعريفية، الفصل بين رابط البيع ورابط الفريق،
              نظام العمولات الثابتة بالدينار، السحب بالماستر كارد، والمكافآت.
            </p>
            <div className="no-bar mt-4 flex gap-2 overflow-x-auto pb-1">
              {GUIDE_ANCHORS.map((anchor) => (
                <button
                  key={anchor.id}
                  type="button"
                  onClick={() => scrollToSection(anchor.id)}
                  className={cn(
                    'chip shrink-0 cursor-pointer border px-3.5 py-2 text-[0.76rem] transition',
                    activeAnchor === anchor.id
                      ? 'border-transparent bg-cream text-orchid-deep'
                      : 'border-white/15 bg-white/8 text-cream/85 hover:bg-white/16',
                  )}
                >
                  <Icon name={anchor.icon} className="size-3.5" />
                  {anchor.t}
                </button>
              ))}
            </div>
          </div>
        </Card>
      </Reveal>

      <Reveal>
        <Card className="bg-gradient-to-br from-white via-shell/60 to-lilac-soft/30">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div>
              <h2 className="text-lg text-plum">تحتاجين مساعدة سريعة؟</h2>
              <p className="mt-0.5 text-xs text-mist">
                اختاري الموضوع أو عيدي الجولة التفاعلية بأي وقت.
              </p>
            </div>
            {publicSettings.supportPhone && (
              <a
                href={`tel:${publicSettings.supportPhone.replace(/\s+/g, '')}`}
                className="btn btn-soft px-4 py-2 text-xs"
              >
                <PhoneCall className="size-4" />
                <span className="ltr-inline">{publicSettings.supportPhone}</span>
              </a>
            )}
          </div>
          <div className="mt-3 grid grid-cols-2 gap-2 sm:grid-cols-3 lg:grid-cols-6">
            {[
              { label: 'طريقة استخدام الجهاز', to: '/how-to-use' },
              { label: 'مشاركة رابط البيع', to: '/partner/link' },
              { label: 'دعوة المسوّقات', to: '/partner/team' },
              { label: 'مركز نمو فريقي', to: '/partner/growth' },
              { label: 'مكتبة التسويق', to: '/partner/marketing' },
              { label: 'السحب بالماستر كارد', to: '/partner/earnings' },
            ].map((item) => (
              <Link
                key={item.to}
                to={item.to}
                className="rounded-xl border border-sand bg-white/85 px-3 py-2.5 text-center text-[0.74rem] font-semibold text-plum transition hover:border-orchid hover:text-orchid-deep"
              >
                {item.label}
              </Link>
            ))}
          </div>
        </Card>
      </Reveal>

      <section id="steps" className="scroll-mt-24">
        <SectionHeading overline="دليل العمل الكامل" title="٩ خطوات واضحة حتى تبدين صح" />
        <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
          {PARTNER_TRAINING_STEPS.map((step, idx) => (
            <Reveal key={step.n} delay={idx * 35}>
              <Card hover className="relative h-full overflow-hidden">
                <span className="absolute -left-2 -top-3 font-display text-5xl text-lilac/40">
                  {step.n}
                </span>
                <span className="grid size-11 place-items-center rounded-xl bg-lilac-soft text-orchid-deep">
                  <Icon name={step.icon} />
                </span>
                <h3 className="mt-3 text-base leading-snug">{step.title}</h3>
                <p className="mt-1.5 text-[0.8rem] leading-relaxed text-mist">{step.text}</p>
              </Card>
            </Reveal>
          ))}
        </div>
      </section>

      <section id="commissions" className="scroll-mt-24 grid gap-4 lg:grid-cols-2">
        <Card className="bg-gradient-to-br from-white via-lilac-soft/45 to-shell">
          <h3 className="flex items-center gap-2 text-lg">
            <Icon name="handCoins" className="size-5 text-orchid-deep" />
            العمولات والنقاط الحالية
          </h3>
          <ul className="mt-3 space-y-2 text-[0.82rem] leading-relaxed text-plum">
            <li className="flex gap-2">
              <Icon name="check" className="mt-0.5 size-4 shrink-0 text-[#1f6b45]" />
              <span>
                الطلب الشخصي المسلّم والمحصّل:{' '}
                <b>{formatCurrency(partnerSettings.commissionPersonal, publicSettings.currency)}</b>{' '}
                + <b>{formatNumber(partnerSettings.pointsPerOrder)} نقطة</b>.
              </span>
            </li>
            <li className="flex gap-2">
              <Icon name="check" className="mt-0.5 size-4 shrink-0 text-[#1f6b45]" />
              <span>
                طلب الفريق المسلّم (المستوى الأول فقط):{' '}
                <b>{formatCurrency(partnerSettings.commissionTeam, publicSettings.currency)}</b>.
              </span>
            </li>
            <li className="flex gap-2">
              <Icon name="check" className="mt-0.5 size-4 shrink-0 text-[#1f6b45]" />
              <span>
                العمولة تنزل للرصيد مرة وحدة فقط عند تحوّل الحالة إلى «تم التسليم والتحصيل».
              </span>
            </li>
            <li className="flex gap-2">
              <Icon name="check" className="mt-0.5 size-4 shrink-0 text-[#1f6b45]" />
              <span>الطلبات الملغاة أو المرتجعة تنلغي عمولتها وما تنحسب.</span>
            </li>
          </ul>
        </Card>

        <Card>
          <h3 className="flex items-center gap-2 text-lg">
            <Icon name="trending" className="size-5 text-orchid" />
            أمثلة توضيحية على عمولة الفريق
          </h3>
          <div className="mt-3 space-y-2.5">
            {PARTNER_COMMISSION_EXAMPLES.map((ex) => (
              <div key={ex.title} className="rounded-xl border border-sand bg-white/80 p-3">
                <p className="text-[0.8rem] font-semibold text-plum">{ex.title}</p>
                <p className="mt-1 text-[0.76rem] text-mist">{ex.formula}</p>
                <p className="mt-1 font-display text-base text-orchid-deep">{ex.result}</p>
              </div>
            ))}
          </div>
          <p className="mt-3 rounded-xl border border-dashed border-[#e6cf95] bg-[#faf0d8]/60 p-3 text-[0.75rem] leading-relaxed text-[#6b4f13]">
            {PARTNER_EARNINGS_DISCLAIMER}
          </p>
        </Card>
      </section>

      <section id="withdraw" className="scroll-mt-24 grid gap-4 lg:grid-cols-2">
        <Card>
          <h3 className="flex items-center gap-2 text-lg">
            <Icon name="wallet" className="size-5 text-orchid" />
            طريقة سحب الأرباح (ماستر كارد فقط)
          </h3>
          <ol className="mt-3 space-y-2 text-[0.8rem] leading-relaxed text-plum">
            {[
              'تأكدي رصيدج المتاح بالسحب أكبر من صفر — ماكو أي حد أدنى للسحب.',
              'افتحي صفحة «محفظتي والسحب» واضغطي طلب سحب بالماستر كارد.',
              'اكتبي اسم صاحبة البطاقة ورقم الماستر كارد (١٦ رقم) فقط — بدون أي CVV أو رمز سري.',
              'الإدارة تراجع الطلب وتحوّل المبلغ يدوياً وتحدّث الحالة بصفحتج.',
            ].map((line, idx) => (
              <li key={line} className="flex gap-2.5">
                <span className="grid size-6 shrink-0 place-items-center rounded-full bg-lilac-soft text-[0.7rem] font-bold text-orchid-deep">
                  {idx + 1}
                </span>
                {line}
              </li>
            ))}
          </ol>
          <Link to="/partner/earnings" className="btn btn-primary mt-4 w-full py-2.5 text-sm">
            الذهاب إلى محفظتي والسحب
          </Link>
        </Card>

        <Card>
          <h3 className="flex items-center gap-2 text-lg">
            <Icon name="trophy" className="size-5 text-orchid-deep" />
            فئات النقاط والمكافآت
          </h3>
          <div className="mt-3 grid grid-cols-2 gap-2">
            {partnerSettings.rewardTiers.map((tier) => (
              <div key={tier.id} className="rounded-xl border border-sand bg-white/80 p-3">
                <p className="text-xs font-semibold text-mist">{formatNumber(tier.points)} نقطة</p>
                <p className="mt-1 font-display text-base text-orchid-deep">
                  {formatCurrency(tier.rewardAmount, publicSettings.currency)}
                </p>
              </div>
            ))}
          </div>
          <p className="mt-3 text-[0.76rem] text-mist">
            السقف الأعلى لمجموع المكافآت:{' '}
            <b className="text-plum">
              {formatCurrency(partnerSettings.rewardCap, publicSettings.currency)}
            </b>
            ، وكل مطالبة تتطلب موافقة الإدارة.
          </p>
          <Link to="/partner/rewards" className="btn btn-ghost mt-3 w-full py-2 text-xs">
            صفحة نقاطي والمكافآت
          </Link>
        </Card>
      </section>

      <section id="faq" className="scroll-mt-24">
        <SectionHeading overline="أسئلة شائعة" title="إجابات سريعة للشريكات" />
        <div className="grid gap-2 lg:grid-cols-2">
          {PARTNER_QA.map((faq, idx) => {
            const isOpen = openFaq === idx;
            return (
              <div
                key={faq.q}
                className={cn('card overflow-hidden transition', isOpen && 'border-lilac bg-white')}
              >
                <button
                  type="button"
                  onClick={() => setOpenFaq(isOpen ? null : idx)}
                  className="flex w-full cursor-pointer items-center justify-between gap-3 p-4 text-right"
                >
                  <span className="text-[0.86rem] font-semibold text-plum">{faq.q}</span>
                  <ChevronDown
                    className={cn(
                      'size-4 shrink-0 text-orchid transition-transform duration-300',
                      isOpen && 'rotate-180',
                    )}
                  />
                </button>
                <div
                  className={cn(
                    'grid transition-all duration-500',
                    isOpen ? 'grid-rows-[1fr]' : 'grid-rows-[0fr]',
                  )}
                >
                  <div className="overflow-hidden">
                    <p className="px-4 pb-4 text-[0.8rem] leading-relaxed text-mist">{faq.a}</p>
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      </section>
    </div>
  );
}
