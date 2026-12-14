import { useMemo, useState } from 'react';
import { useApp } from '../../context/AppContext';
import type { RecruitmentPeriodFilter } from '../../types';
import {
  computeSupervisorFunnelStats,
  computeSupervisorPeriodStats,
} from '../../utils/recruitment';
import { formatCurrency, formatNumber } from '../../utils/calculations';
import {
  Card,
  FilterTabs,
  KpiCard,
  ProgressBar,
  Reveal,
  SectionHeading,
} from '../../components/ui/Primitives';
import { SectionContextualTip } from '../../components/supervisor/SectionContextualTip';

const PERIOD_OPTIONS: Array<{ value: RecruitmentPeriodFilter; label: string }> = [
  { value: 'today', label: 'اليوم' },
  { value: '7d', label: 'آخر 7 أيام' },
  { value: 'month', label: 'هذا الشهر' },
  { value: 'all', label: 'الإجمالي' },
];

export function SupervisorFunnelPage() {
  const {
    supervisorAccount,
    supervisorRecruits,
    supervisorReferrals,
    supervisorLedger,
    supervisorPayouts,
    supervisorFunnelEvents,
    publicSettings,
  } = useApp();
  const [period, setPeriod] = useState<RecruitmentPeriodFilter>('all');

  const funnel = useMemo(() => {
    if (!supervisorAccount) return null;
    return computeSupervisorFunnelStats({
      supervisorUid: supervisorAccount.uid,
      supervisorLinkVisits: supervisorAccount.linkVisits ?? 0,
      recruits: supervisorRecruits,
      funnelEvents: supervisorFunnelEvents,
      period,
    });
  }, [supervisorAccount, supervisorRecruits, supervisorFunnelEvents, period]);

  const periodStats = useMemo(() => {
    if (!supervisorAccount) return null;
    return computeSupervisorPeriodStats({
      supervisor: supervisorAccount,
      recruits: supervisorRecruits,
      referrals: supervisorReferrals,
      ledger: supervisorLedger,
      payouts: supervisorPayouts,
      funnelEvents: supervisorFunnelEvents,
      period,
    });
  }, [
    supervisorAccount,
    supervisorRecruits,
    supervisorReferrals,
    supervisorLedger,
    supervisorPayouts,
    supervisorFunnelEvents,
    period,
  ]);

  if (!supervisorAccount || !funnel || !periodStats) return null;

  const maxCount = Math.max(1, ...funnel.stages.map((s) => s.count));

  const summaryMetrics = [
    { label: 'زيارات الرابط', value: formatNumber(periodStats.linkVisitsCount) },
    { label: 'مشاهدات صفحة الهبوط', value: formatNumber(periodStats.landingViewsCount) },
    { label: 'بدء التسجيل', value: formatNumber(periodStats.signupStartsCount) },
    { label: 'إكمال التسجيل', value: formatNumber(periodStats.signupCompletesCount) },
    { label: 'الشريكات المباشرات', value: formatNumber(periodStats.recruitedPartnersCount) },
    { label: 'الشريكات النشطات', value: formatNumber(periodStats.activePartnersCount) },
    { label: 'شريكات بأول طلب مسلّم', value: formatNumber(periodStats.partnersWithFirstDeliveredCount) },
    { label: 'الطلبات الناجحة للفريق', value: formatNumber(periodStats.deliveredOrdersCount) },
    {
      label: 'إجمالي العمولة المكتسبة',
      value: formatCurrency(periodStats.earnedCommission, publicSettings.currency),
    },
    {
      label: 'المدفوعة والمعلّقة',
      value: `${formatCurrency(periodStats.paidPayouts, publicSettings.currency)} مدفوعة · ${formatCurrency(periodStats.pendingPayouts, publicSettings.currency)} معلّقة`,
    },
  ];

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <SectionHeading
          overline="إحصائيات الاستقطاب"
          title="رحلة المرشحة من فتح الرابط إلى أول طلب مسلّم"
          desc="تتبع المؤشرات العشرة والمراحل التسع لاكتشاف نقاط التسرّب وتحسين المتابعة من غير أي تخمين."
          className="mb-0"
        />
        <FilterTabs
          value={period}
          onChange={(v) => setPeriod(v as RecruitmentPeriodFilter)}
          options={PERIOD_OPTIONS}
        />
      </div>

      <SectionContextualTip sectionKey="funnel" />

      <Card>
        <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-5">
          {summaryMetrics.map((metric) => (
            <div
              key={metric.label}
              className="rounded-xl border border-sand bg-white/80 p-3 text-right"
            >
              <p className="text-[0.72rem] text-mist">{metric.label}</p>
              <p className="mt-1 font-display text-base font-bold text-plum tabular-nums">
                {metric.value}
              </p>
            </div>
          ))}
        </div>
      </Card>

      <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
        <KpiCard
          label="من فتح الرابط إلى إكمال التسجيل"
          value={funnel.linkToSignupRate !== null ? `${funnel.linkToSignupRate}%` : 'لا توجد بيانات'}
          icon="user"
          tone="plum"
          hint="المقياس الحقيقي لجودة الرابط"
        />
        <KpiCard
          label="من التسجيل إلى دخول اللوحة"
          value={
            funnel.signupToDashboardRate !== null
              ? `${funnel.signupToDashboardRate}%`
              : 'لا توجد بيانات'
          }
          icon="store"
          hint="تفعيل الخطوة الأولى"
        />
        <KpiCard
          label="من التسجيل إلى أول طلب مسلّم"
          value={
            funnel.signupToFirstDeliveredRate !== null
              ? `${funnel.signupToFirstDeliveredRate}%`
              : 'لا توجد بيانات'
          }
          icon="packageCheck"
          tone="gold"
          hint="تحويل الفريق إلى مبيعات فعلية"
        />
      </div>

      <Reveal>
        <Card className="space-y-4">
          <SectionHeading
            overline="المراحل التسع"
            title="تفصيل كل خطوة"
            className="mb-1"
          />
          <div className="space-y-3">
            {funnel.stages.map((stage) => {
              const barPct = stage.count > 0 ? Math.round((stage.count / maxCount) * 100) : 0;
              return (
                <div
                  key={stage.stage}
                  className="rounded-xl border border-sand bg-white/75 p-3.5"
                >
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div className="min-w-0 flex-1">
                      <p className="text-[0.86rem] font-semibold text-plum">
                        {stage.step}. {stage.title}
                      </p>
                      <p className="text-[0.72rem] text-mist">{stage.subtitle}</p>
                    </div>
                    <div className="flex items-center gap-4 text-left text-xs">
                      <div>
                        <p className="text-mist">العدد</p>
                        <p className="font-display text-base font-bold text-plum tabular-nums">
                          {formatNumber(stage.count)}
                        </p>
                      </div>
                      <div>
                        <p className="text-mist">عن السابقة</p>
                        <p className="font-semibold text-orchid-deep tabular-nums">
                          {stage.conversionFromPrevRate !== null
                            ? `${stage.conversionFromPrevRate}%`
                            : 'لا توجد بيانات'}
                        </p>
                      </div>
                      <div>
                        <p className="text-mist">من البداية</p>
                        <p className="font-semibold text-plum tabular-nums">
                          {stage.conversionFromStartRate !== null
                            ? `${stage.conversionFromStartRate}%`
                            : 'لا توجد بيانات'}
                        </p>
                      </div>
                    </div>
                  </div>
                  <div className="mt-2.5">
                    <ProgressBar value={barPct} height={8} />
                  </div>
                </div>
              );
            })}
          </div>
        </Card>
      </Reveal>

      <Reveal delay={60}>
        <Card className="bg-gradient-to-br from-white via-shell/60 to-sand/40">
          <h3 className="text-lg text-plum">خطوات عملية لتحسين التحويل</h3>
          <div className="mt-3 grid gap-2.5 sm:grid-cols-3">
            {[
              {
                title: 'تحسين نسبة الضغط على الانضمام',
                body: 'استخدمي نصوص مكتبة الاستقطاب التي تشرح عمولة ٧,٠٠٠ د.ع ومجانية التسجيل بوضوح بدون مبالغة.',
              },
              {
                title: 'متابعة المسجلات في أول ٢٤ ساعة',
                body: 'وجهي الشريكة فور التسجيل لفتح «مكتبة التسويق» ونسخ رابط متجرها للبدء بنشر أول ستوري.',
              },
              {
                title: 'تسريع أول طلب مسلّم',
                body: 'ذكري الشريكة بشرح ميزة الدفع عند الاستلام وسعر ٥٠,٠٠٠ د.ع الثابت لبناء ثقة الزبونات.',
              },
            ].map((tip) => (
              <div key={tip.title} className="rounded-xl border border-sand bg-white/80 p-3">
                <p className="text-xs font-semibold text-orchid-deep">{tip.title}</p>
                <p className="mt-1 text-[0.76rem] leading-relaxed text-mist">{tip.body}</p>
              </div>
            ))}
          </div>
        </Card>
      </Reveal>
    </div>
  );
}
