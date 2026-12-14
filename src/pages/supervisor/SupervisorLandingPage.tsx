import { useMemo } from 'react';
import { Link } from 'react-router-dom';
import { ExternalLink, Globe, Share2, Sparkles } from 'lucide-react';
import { useApp } from '../../context/AppContext';
import { computeSupervisorPeriodStats } from '../../utils/recruitment';
import { formatCurrency, formatNumber } from '../../utils/calculations';
import {
  Card,
  CopyButton,
  KpiCard,
  Reveal,
  SectionHeading,
} from '../../components/ui/Primitives';
import { SectionContextualTip } from '../../components/supervisor/SectionContextualTip';

export function SupervisorLandingPage() {
  const {
    supervisorAccount,
    supervisorRecruits,
    supervisorReferrals,
    supervisorFunnelEvents,
    supervisorLedger,
    supervisorPayouts,
    publicSettings,
    partnerSettings,
    toast,
  } = useApp();

  const stats = useMemo(() => {
    if (!supervisorAccount) return null;
    return computeSupervisorPeriodStats({
      supervisor: supervisorAccount,
      recruits: supervisorRecruits,
      referrals: supervisorReferrals,
      ledger: supervisorLedger,
      payouts: supervisorPayouts,
      funnelEvents: supervisorFunnelEvents,
      period: 'all',
    });
  }, [
    supervisorAccount,
    supervisorRecruits,
    supervisorReferrals,
    supervisorLedger,
    supervisorPayouts,
    supervisorFunnelEvents,
  ]);

  if (!supervisorAccount || !stats) return null;

  const originPrefix =
    typeof window !== 'undefined' ? `${window.location.origin}${window.location.pathname}` : '';
  const recruitPath = `/recruit/${supervisorAccount.code}`;
  const recruitUrl = `${originPrefix}#${recruitPath}`;

  const shareLanding = async () => {
    const text = `فرصة عمل حر بالتسويق بالعمولة من المنزل مع LASER BEAUTY 3.0 — انضمي كمسوّقة مبيعات عبر الرابط:\n${recruitUrl}`;
    try {
      if (navigator.share) {
        await navigator.share({
          title: 'انضمي كمسوّقة مبيعات — LASER BEAUTY 3.0',
          text,
          url: recruitUrl,
        });
      } else {
        await navigator.clipboard?.writeText(recruitUrl);
        toast('تم نسخ رابط صفحة الهبوط.', 'info');
      }
    } catch {
      toast('تم إلغاء المشاركة.', 'info');
    }
  };

  return (
    <div className="space-y-6">
      <SectionHeading
        overline="صفحة الهبوط العامة"
        title="صفحة الهبوط الخاصة بي لاستقطاب المسوّقات"
        desc="هذه الصفحة المخصّصة باسمك تُفتح لأي مرشحة تضغط على رابطك، وتشرح عمل مسوّقة المبيعات بوضوح وشفافية بدون عرض أي بيانات داخلية أو عمولة المشرف."
        className="mb-0"
      />

      <SectionContextualTip sectionKey="landing" />

      <Reveal>
        <Card pad={false} className="panel-dark relative overflow-hidden p-5 sm:p-6">
          <div className="absolute -left-16 -top-20 size-64 rounded-full bg-orchid/35 blur-3xl" />
          <div className="relative space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-cream/80">
              <div className="flex items-center gap-2">
                <Globe className="size-4 text-lilac" />
                <span>رابط صفحة الهبوط المباشر</span>
                <span aria-hidden="true">·</span>
                <span className="mark text-lilac">{supervisorAccount.code}</span>
              </div>
              <span>
                {supervisorAccount.status === 'active' && supervisorAccount.linkActive
                  ? 'الحالة: منشورة وتستقبل مسوّقات جدد'
                  : 'الحالة: موقوفة مؤقتاً من الإدارة'}
              </span>
            </div>

            <div className="rounded-xl border border-white/15 bg-black/25 px-3.5 py-2.5 text-xs text-cream">
              <p className="ltr-inline select-all break-all font-mono">{recruitUrl}</p>
            </div>

            <div className="flex flex-wrap gap-2">
              <CopyButton text={recruitUrl} label="نسخ رابط الصفحة" variant="primary" size="sm" />
              <button
                type="button"
                onClick={() => void shareLanding()}
                className="btn bg-white/15 px-3.5 py-2 text-[0.8rem] text-cream hover:bg-white/25"
              >
                <Share2 className="size-4" />
                مشاركة
              </button>
              <Link
                to={recruitPath}
                className="btn bg-white/10 px-3.5 py-2 text-[0.8rem] text-cream hover:bg-white/20"
              >
                <ExternalLink className="size-4" />
                معاينة صفحة الهبوط المباشرة
              </Link>
            </div>
          </div>
        </Card>
      </Reveal>

      <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        <KpiCard
          label="زيارات رابط الاستقطاب"
          value={formatNumber(stats.linkVisitsCount)}
          icon="mouseClick"
          tone="plum"
          hint="إجمالي فتحات الرابط"
        />
        <KpiCard
          label="مشاهدات صفحة الهبوط"
          value={formatNumber(stats.landingViewsCount)}
          icon="eye"
          hint="زائرات اطّلعن على التفاصيل"
        />
        <KpiCard
          label="بدء خطوة التسجيل"
          value={formatNumber(stats.signupStartsCount)}
          icon="user"
          hint="دخلن نموذج إنشاء حساب"
        />
        <KpiCard
          label="التسجيلات المكتملة"
          value={formatNumber(stats.signupCompletesCount)}
          icon="badgeCheck"
          tone="gold"
          hint={
            stats.conversionSignupRate !== null
              ? `نسبة التحويل: ${stats.conversionSignupRate}%`
              : 'بانتظار أول تسجيل'
          }
        />
      </div>

      <Reveal delay={60}>
        <Card className="space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-2 border-b border-sand/80 pb-3">
            <div>
              <p className="text-xs font-semibold text-orchid-deep">معاينة محتوى الصفحة للزائرة</p>
              <h3 className="text-lg text-plum">ماذا ترى المرشحة عند فتح رابطك؟</h3>
            </div>
            <Link to={recruitPath} className="btn btn-soft px-3.5 py-2 text-xs">
              فتح الصفحة الكاملة
            </Link>
          </div>

          <div className="rounded-xl2 border border-sand bg-gradient-to-br from-shell/60 via-white to-lilac-soft/30 p-4 sm:p-5">
            <div className="flex flex-wrap items-center gap-2 text-xs text-orchid-deep">
              <Sparkles className="size-4" />
              <span>
                دعوة استقطاب معتمدة عبر المشرف <b>{supervisorAccount.displayName}</b> (
                <span className="mark">{supervisorAccount.code}</span>)
              </span>
            </div>

            <h4 className="mt-3 text-xl text-plum">
              ابدأي شغلج الحر بالتسويق أونلاين من المنزل ويا LASER BEAUTY 3.0
            </h4>
            <p className="mt-2 text-xs leading-relaxed text-mist sm:text-[0.82rem]">
              ساعات عمل مرنة من البيت والموبايل: تسوّقين جهاز IPL المنزلي بسعر{' '}
              <b className="text-plum">
                {formatCurrency(publicSettings.price, publicSettings.currency)}
              </b>{' '}
              (توصيل بغداد {formatCurrency(publicSettings.shippingBaghdad, publicSettings.currency)}،
              المحافظات {formatCurrency(publicSettings.shippingProvinces, publicSettings.currency)}،
              الدفع عند الاستلام)، وتاخذين عمولة{' '}
              <b className="text-orchid-deep">
                {formatCurrency(partnerSettings.commissionPersonal, publicSettings.currency)}
              </b>{' '}
              + {formatNumber(partnerSettings.pointsPerOrder)} نقطة عن كل طلب يتسلّم ويتحصّل فعلياً.
            </p>

            <div className="mt-4 flex flex-wrap items-center justify-between gap-3 border-t border-sand/70 pt-3">
              <div className="flex flex-wrap items-center gap-2 text-xs text-mist">
                <span>التسجيل مجاني 100%</span>
                <span aria-hidden="true">·</span>
                <span>يفتح حساب مسوّقة مبيعات</span>
                <span aria-hidden="true">·</span>
                <span>السحب بالماستر كارد فقط</span>
              </div>
              <span className="btn btn-primary pointer-events-none px-4 py-2 text-xs">
                انضمي كمسوّقة مبيعات
              </span>
            </div>
          </div>

          <p className="text-xs leading-relaxed text-mist">
            ملاحظة: يتم إخفاء بيانات الزبونات وعمولة مشرف الاستقطاب وسعر التكلفة الداخلي بالكامل عن
            صفحة الهبوط العامة.
          </p>
        </Card>
      </Reveal>
    </div>
  );
}
