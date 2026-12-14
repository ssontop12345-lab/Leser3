import { useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { ArrowLeft, GraduationCap, QrCode, Share2, TrendingUp, Users, Wallet } from 'lucide-react';
import { useApp } from '../../context/AppContext';
import type { RecruitmentPeriodFilter } from '../../types';
import {
  buildSupervisorDirectPartnerSummaries,
  computeSupervisorPeriodStats,
} from '../../utils/recruitment';
import { formatArabicDate, formatCurrency, formatNumber } from '../../utils/calculations';
import { SectionContextualTip } from '../../components/supervisor/SectionContextualTip';
import {
  Card,
  CopyButton,
  EmptyState,
  FilterTabs,
  KeyValueRow,
  KpiCard,
  Reveal,
  SectionHeading,
} from '../../components/ui/Primitives';

const PERIOD_OPTIONS: Array<{ value: RecruitmentPeriodFilter; label: string }> = [
  { value: 'today', label: 'اليوم' },
  { value: '7d', label: 'آخر 7 أيام' },
  { value: 'month', label: 'هذا الشهر' },
  { value: 'all', label: 'الإجمالي' },
];

export function SupervisorOverview() {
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

  const [period, setPeriod] = useState<RecruitmentPeriodFilter>('all');

  const stats = useMemo(() => {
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

  const directSummaries = useMemo(() => {
    if (!supervisorAccount) return [];
    return buildSupervisorDirectPartnerSummaries({
      supervisorUid: supervisorAccount.uid,
      recruits: supervisorRecruits,
      referrals: supervisorReferrals,
      ledger: supervisorLedger,
    });
  }, [supervisorAccount, supervisorRecruits, supervisorReferrals, supervisorLedger]);

  if (!supervisorAccount || !stats) return null;

  const originPrefix =
    typeof window !== 'undefined' ? `${window.location.origin}${window.location.pathname}` : '';
  const recruitUrl = `${originPrefix}#/recruit/${supervisorAccount.code}`;
  const commissionRate = partnerSettings.commissionSupervisor ?? 5000;

  const shareLink = async () => {
    const text = `انضمي للعمل بالتسويق بالعمولة من المنزل مع LASER BEAUTY 3.0:\n${recruitUrl}`;
    try {
      if (navigator.share) {
        await navigator.share({
          title: 'انضمام شريكات LASER BEAUTY 3.0',
          text,
          url: recruitUrl,
        });
      } else {
        await navigator.clipboard?.writeText(recruitUrl);
        toast('تم نسخ رابط الاستقطاب.', 'info');
      }
    } catch {
      toast('تم إلغاء المشاركة.', 'info');
    }
  };

  return (
    <div className="space-y-6">
      <Reveal>
        <Card pad={false} className="panel-dark relative overflow-hidden p-0">
          <div className="absolute -left-16 -top-20 size-64 rounded-full bg-orchid/40 blur-3xl" />
          <div className="relative grid gap-4 p-5 sm:grid-cols-[1fr_auto] sm:items-center">
            <div>
              <p className="mark text-[0.68rem] text-lilac">مركز مشرف الاستقطاب · {supervisorAccount.code}</p>
              <h1 className="mt-2 text-[1.6rem] leading-tight text-cream">
                هلا {supervisorAccount.displayName}
              </h1>
              <p className="mt-1.5 max-w-xl text-[0.84rem] leading-relaxed text-cream/75">
                المتاح للسحب هسه{' '}
                <b className="text-lilac">
                  {formatCurrency(stats.availableBalance, publicSettings.currency)}
                </b>
                ، والعمولة الثابتة هي{' '}
                <b className="text-lilac">{formatCurrency(commissionRate, publicSettings.currency)}</b>{' '}
                عن كل طلب مسلّم ومحصّل من الشريكات المسجلات عبر رابطج المباشر.
              </p>
              <div className="mt-4 flex flex-wrap gap-2">
                <CopyButton
                  text={recruitUrl}
                  label="نسخ رابط الاستقطاب"
                  variant="primary"
                  size="sm"
                />
                <button
                  type="button"
                  onClick={() => void shareLink()}
                  className="btn bg-white/15 px-3.5 py-2 text-[0.8rem] text-cream hover:bg-white/25"
                >
                  <Share2 className="size-4" />
                  مشاركة
                </button>
                <Link
                  to="/supervisor/landing"
                  className="btn bg-white/10 px-3.5 py-2 text-[0.8rem] text-cream hover:bg-white/20"
                >
                  <QrCode className="size-4" />
                  صفحة الهبوط والـ QR
                </Link>
                <Link
                  to="/supervisor/orders"
                  className="btn bg-white/10 px-3.5 py-2 text-[0.8rem] text-cream hover:bg-white/20"
                >
                  <Wallet className="size-4" />
                  الطلبات الناجحة للفريق
                </Link>
                <Link
                  to="/supervisor/training"
                  className="btn border border-lilac/40 bg-white/15 px-3.5 py-2 text-[0.8rem] text-lilac hover:bg-white/25"
                >
                  <GraduationCap className="size-4" />
                  دليل العمل والتدريب
                </Link>
              </div>
            </div>

            <div className="rounded-xl border border-white/15 bg-white/8 p-4 text-xs leading-relaxed text-cream/85">
              <p className="text-cream/65">حالة الحساب والرابط</p>
              <p className="mt-1 font-semibold">
                الحساب: {supervisorAccount.status === 'active' ? 'نشط' : 'موقوف مؤقتاً'}
              </p>
              <p className="mt-0.5 font-semibold">
                الرابط: {supervisorAccount.linkActive ? 'مفعّل للاستقطاب' : 'معطّل مؤقتاً'}
              </p>
              <p className="mt-2 font-display text-lg text-lilac tabular-nums">
                {formatNumber(supervisorRecruits.length)} شريكة مباشرة
              </p>
            </div>
          </div>
        </Card>
      </Reveal>

      <SectionContextualTip sectionKey="overview" />

      <div className="flex flex-wrap items-center justify-between gap-3">
        <SectionHeading
          overline="مؤشرات الأداء"
          title="ملخص الاستقطاب والعمولات"
          className="mb-0"
        />
        <FilterTabs value={period} onChange={(v) => setPeriod(v as RecruitmentPeriodFilter)} options={PERIOD_OPTIONS} />
      </div>

      {/* 1 Primary KPI + 3 Secondary KPIs */}
      <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        <KpiCard
          label="إجمالي العمولات المستحقة"
          value={formatCurrency(stats.availableBalance, publicSettings.currency)}
          icon="handCoins"
          tone="gold"
          hint={`صافي المكتسب بالفترة: ${formatCurrency(stats.netCommission, publicSettings.currency)}`}
        />
        <KpiCard
          label="التسجيلات المكتملة"
          value={formatNumber(stats.recruitedPartnersCount)}
          icon="badgeCheck"
          tone="plum"
          hint={
            stats.conversionSignupRate !== null
              ? `زيارات الرابط: ${formatNumber(stats.linkVisitsCount)} · تحويل ${stats.conversionSignupRate}%`
              : `زيارات الرابط: ${formatNumber(stats.linkVisitsCount)}`
          }
        />
        <KpiCard
          label="الشريكات النشطات بالفترة"
          value={formatNumber(stats.activePartnersCount)}
          icon="users"
          hint={`${formatNumber(stats.partnersWithFirstDeliveredCount)} أتمّت أول طلب`}
        />
        <KpiCard
          label="الطلبات الناجحة لفريقي"
          value={formatNumber(stats.deliveredOrdersCount)}
          icon="packageCheck"
          hint={
            stats.reversedCommission > 0
              ? `عكوسات: ${formatCurrency(stats.reversedCommission)}`
              : 'مكتمل ومحصّل فقط'
          }
        />
      </div>

      <div className="grid gap-4 lg:grid-cols-[1.1fr_0.9fr]">
        <Reveal>
          <Card className="h-full">
            <SectionHeading
              overline="أحدث الشريكات المباشرات"
              title={`الفريق المستقطب (${formatNumber(directSummaries.length)})`}
              className="mb-3"
              action={
                <Link
                  to="/supervisor/team"
                  className="text-[0.8rem] font-semibold text-orchid-deep hover:underline"
                >
                  عرض الكل
                </Link>
              }
            />
            {directSummaries.length === 0 ? (
              <EmptyState
                text="ماكو شريكات مسجّلات من رابطج بعد — شاركي رابط الاستقطاب أو استخدمي مواد المكتبة الجاهزة."
                icon="users"
              />
            ) : (
              <ul className="divide-y divide-sand/70">
                {directSummaries.slice(0, 6).map((item) => (
                  <li key={item.partnerUid} className="flex items-center justify-between gap-3 py-2.5">
                    <div className="min-w-0">
                      <p className="truncate text-[0.84rem] font-semibold text-plum">
                        {item.displayName}
                      </p>
                      <p className="text-[0.72rem] text-mist">
                        {item.gov} · انضمت {formatArabicDate(item.joinedAt)}
                      </p>
                    </div>
                    <div className="text-left">
                      <p className="text-[0.78rem] font-semibold text-orchid-deep tabular-nums">
                        {formatNumber(item.deliveredOrdersCount)} مسلّم
                      </p>
                      <p className="text-[0.72rem] text-mist tabular-nums">
                        {formatCurrency(item.earnedSupervisorCommission, publicSettings.currency)}
                      </p>
                    </div>
                  </li>
                ))}
              </ul>
            )}
          </Card>
        </Reveal>

        <Reveal delay={80}>
          <Card className="h-full space-y-3">
            <SectionHeading
              overline="التحويل والرصيد"
              title="ملخص الفترة المختارة"
              className="mb-1"
            />
            <div className="space-y-1">
              <KeyValueRow k="نسبة تحويل الرابط إلى تسجيل" v={stats.conversionSignupRate !== null ? `${stats.conversionSignupRate}%` : 'لا توجد بيانات'} />
              <KeyValueRow k="نسبة إتمام أول طلب مسلّم" v={stats.conversionFirstOrderRate !== null ? `${stats.conversionFirstOrderRate}%` : 'لا توجد بيانات'} />
              <KeyValueRow k="الشريكات النشطات بالفترة" v={formatNumber(stats.activePartnersCount)} />
              <KeyValueRow k="عمولات مسجّلة بالفترة" v={formatCurrency(stats.earnedCommission, publicSettings.currency)} />
              <KeyValueRow k="مبالغ قيد المراجعة / التحويل" v={formatCurrency(stats.pendingPayouts, publicSettings.currency)} />
              <KeyValueRow k="المحوّل فعلياً" v={formatCurrency(stats.paidPayouts, publicSettings.currency)} />
            </div>

            <div className="grid gap-2 pt-2 sm:grid-cols-2">
              <Link to="/supervisor/funnel" className="btn btn-soft px-3.5 py-2.5 text-xs">
                <TrendingUp className="size-4" />
                تحليل قمع الاستقطاب
                <ArrowLeft className="size-3.5" />
              </Link>
              <Link to="/supervisor/library" className="btn btn-ghost px-3.5 py-2.5 text-xs">
                <Users className="size-4" />
                مكتبة مواد الاستقطاب
                <ArrowLeft className="size-3.5" />
              </Link>
            </div>
          </Card>
        </Reveal>
      </div>
    </div>
  );
}
