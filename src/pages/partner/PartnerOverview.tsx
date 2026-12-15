import { useEffect, useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { ArrowLeft, Layers, PackagePlus, Share2, Store } from 'lucide-react';
import { CHART_COLORS, DEFAULT_MARKETING_ASSETS, ORDER_SOURCES } from '../../data/seed';
import { useApp } from '../../context/AppContext';
import {
  computeNextRewardProgress,
  computePartnerComputedStats,
  formatArabicDate,
  formatCurrency,
  formatNumber,
} from '../../utils/calculations';
import { buildPartnerSuccessPlan } from '../../utils/partnerSuccess';
import {
  Avatar,
  Button,
  Card,
  CopyButton,
  EmptyState,
  Icon,
  KeyValueRow,
  KpiCard,
  ProgressBar,
  Reveal,
  SectionHeading,
  StatusBadge,
} from '../../components/ui/Primitives';
import { DonutChart } from '../../components/charts/Charts';
import { ManualOrderModal } from '../../components/ManualOrderModal';
import { PartnerStartHereSection } from '../../components/PartnerStartHereSection';

export function PartnerOverview() {
  const {
    partnerAccount,
    partnerOrders,
    teamOrders,
    teamMembers,
    partnerPayouts,
    marketingAssets,
    checklistFlags,
    publicSettings,
    partnerSettings,
    recordRecruitmentFunnelEvent,
    toast,
  } = useApp();
  const [manualOrderOpen, setManualOrderOpen] = useState(false);

  useEffect(() => {
    if (partnerAccount?.supervisorUid) {
      void recordRecruitmentFunnelEvent({
        supervisorUid: partnerAccount.supervisorUid,
        stage: 'dashboard_visit',
        partnerUid: partnerAccount.uid,
        actorKey: partnerAccount.uid,
      });
    }
  }, [partnerAccount?.uid, partnerAccount?.supervisorUid, recordRecruitmentFunnelEvent]);

  const stats = useMemo(() => {
    if (!partnerAccount) return null;
    return computePartnerComputedStats({
      partner: partnerAccount,
      personalOrders: partnerOrders,
      teamOrders,
      teamMembers,
      payouts: partnerPayouts,
      partnerSettings,
    });
  }, [partnerAccount, partnerOrders, teamOrders, teamMembers, partnerPayouts, partnerSettings]);

  const rewardProgress = useMemo(
    () =>
      computeNextRewardProgress(
        partnerAccount?.pointsBalance ?? 0,
        partnerSettings.rewardTiers,
      ),
    [partnerAccount?.pointsBalance, partnerSettings.rewardTiers],
  );

  const sourceChartData = useMemo(() => {
    const map = new Map<string, number>();
    partnerOrders.forEach((o) => {
      const label = ORDER_SOURCES[o.sourceType]?.label ?? 'الموقع';
      map.set(label, (map.get(label) ?? 0) + 1);
    });
    return {
      labels: [...map.keys()],
      values: [...map.values()],
    };
  }, [partnerOrders]);

  const successPlan = useMemo(() => {
    if (!partnerAccount) return null;
    return buildPartnerSuccessPlan({
      partner: partnerAccount,
      personalOrders: partnerOrders,
      teamOrders,
      teamMembers,
      payouts: partnerPayouts,
      checklistFlags,
      marketingAssets,
      fallbackMarketingAssets: DEFAULT_MARKETING_ASSETS,
      publicSettings,
      partnerSettings,
    });
  }, [
    partnerAccount,
    partnerOrders,
    teamOrders,
    teamMembers,
    partnerPayouts,
    checklistFlags,
    marketingAssets,
    publicSettings,
    partnerSettings,
  ]);

  if (!partnerAccount || !stats) return null;

  const originPrefix =
    typeof window !== 'undefined' ? `${window.location.origin}${window.location.pathname}` : '';
  const storeLink = `${originPrefix}#/store/${partnerAccount.slug}`;

  const shareLink = async () => {
    const payload = {
      title: publicSettings.productName,
      text: `${publicSettings.productName} (${formatCurrency(publicSettings.price, publicSettings.currency)}) — الدفع عند الاستلام\n${storeLink}`,
      url: storeLink,
    };
    try {
      if (navigator.share) {
        await navigator.share(payload);
      } else {
        toast('انسخي رابط المتجر وشاركيه بأي مكان تحبينه.', 'info');
      }
    } catch {
      toast('انلغت المشاركة.', 'info');
    }
  };

  return (
    <div className="space-y-6">
      <Reveal>
        <Card pad={false} className="panel-dark relative overflow-hidden p-0">
          <div className="absolute -left-16 -top-20 size-64 rounded-full bg-orchid/40 blur-3xl" />
          <div className="relative grid gap-4 p-5 sm:grid-cols-[1fr_auto] sm:items-center">
            <div>
              <p className="mark text-[0.68rem] text-lilac">شريكة مبيعات · LASER BEAUTY 3.0</p>
              <h1 className="mt-2 text-[1.65rem] leading-tight text-cream">
                هلا {partnerAccount.displayName.split(' ')[0]} 👋
              </h1>
              <p className="mt-1.5 max-w-lg text-[0.84rem] leading-relaxed text-cream/75">
                عندج <b className="text-lilac">{stats.newOrdersCount} طلبات جديدة</b> بانتظار
                التأكيد، و <b className="text-lilac">{stats.inDeliveryCount}</b> طلب بطريق
                التوصيل.
              </p>
              <div className="mt-4 flex flex-wrap gap-2">
                <button
                  type="button"
                  onClick={() => setManualOrderOpen(true)}
                  className="btn btn-primary px-4 py-2 text-[0.8rem]"
                >
                  <PackagePlus className="size-4" />
                  إضافة طلب يدوي
                </button>
                <Link
                  to="/partner/marketing"
                  className="btn bg-white/15 px-4 py-2 text-[0.8rem] text-cream hover:bg-white/25"
                >
                  <Layers className="size-4" />
                  مكتبة التسويق
                </Link>
                <Link
                  to="/partner/orders"
                  className="btn bg-white/10 px-4 py-2 text-[0.8rem] text-cream hover:bg-white/20"
                >
                  <Icon name="packageCheck" className="size-4" />
                  طلباتي
                </Link>
                <button
                  type="button"
                  onClick={shareLink}
                  className="btn bg-white/10 px-4 py-2 text-[0.8rem] text-cream hover:bg-white/20"
                >
                  <Share2 className="size-4" />
                  مشاركة رابط المتجر
                </button>
              </div>
            </div>

            <div className="flex items-center gap-3 rounded-xl border border-white/12 bg-white/6 p-3">
              <Avatar src={partnerAccount.avatar} name={partnerAccount.displayName} size={54} ring />
              <div className="text-[0.76rem] leading-tight text-cream/80">
                <p className="mark font-semibold text-cream">{partnerAccount.code}</p>
                <p className="mt-1">{formatNumber(stats.teamMembers.length)} شريكات بفريقج</p>
                <p className="mt-1">{formatNumber(partnerAccount.visits)} زيارة لرابطج</p>
              </div>
            </div>
          </div>
        </Card>
      </Reveal>

      {successPlan && (
        <section
          aria-label="مركز نجاح المسوّقة"
          className="rounded-[10px] border border-sand border-r-4 border-r-orchid-deep bg-white p-4"
        >
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="min-w-0 flex-1">
              <div className="flex flex-wrap items-center gap-2 text-[0.72rem]">
                <span className="font-bold text-orchid-deep">مركز نجاحك</span>
                <span className="text-mist">· {successPlan.stageLabel}</span>
                <span className="text-mist tabular-nums">
                  ({formatNumber(successPlan.completedStepsCount)} /{' '}
                  {formatNumber(successPlan.totalStepsCount)} خطوات)
                </span>
              </div>
              <p className="mt-1 text-[0.95rem] font-bold text-plum">
                الخطوة الأهم الآن: {successPlan.primaryAction.title}
              </p>
            </div>
            <div className="flex shrink-0 flex-wrap gap-2">
              <Link
                to="/partner/success"
                className="btn btn-primary inline-flex min-h-[40px] items-center gap-1.5 rounded-lg px-4 py-2 text-[0.8rem]"
              >
                افتحي مركز نجاحك
                <ArrowLeft className="size-4" />
              </Link>
              <Link
                to={successPlan.primaryAction.ctaTo}
                className="btn btn-ghost inline-flex min-h-[40px] items-center gap-1.5 rounded-lg px-3.5 py-2 text-[0.8rem]"
              >
                {successPlan.primaryAction.ctaLabel}
              </Link>
            </div>
          </div>
        </section>
      )}

      <PartnerStartHereSection onOpenManualOrder={() => setManualOrderOpen(true)} />

      <div className="grid grid-cols-2 gap-3 md:grid-cols-4">
        <KpiCard
          label="الرصيد الجاهز للسحب"
          value={formatCurrency(stats.availableBalance, publicSettings.currency)}
          icon="handCoins"
          tone="gold"
          hint="من الطلبات المسلّمة"
        />
        <KpiCard
          label="طلباتي المسلّمة"
          value={formatNumber(stats.deliveredCount)}
          icon="packageCheck"
          tone="plum"
          hint={`من أصل ${formatNumber(stats.personalOrdersCount)} طلب`}
        />
        <KpiCard
          label="عمولة الفريق (مستوى ١)"
          value={formatCurrency(stats.earnedTeamCommission, publicSettings.currency)}
          icon="users"
          hint={`${formatNumber(stats.teamDeliveredCount)} طلب مسلّم من فريقج`}
        />
        <KpiCard
          label="نقاطي الحالية"
          value={`${formatNumber(stats.pointsBalance)} نقطة`}
          icon="trophy"
          hint={
            rewardProgress.remaining
              ? `باقي ${formatNumber(rewardProgress.remaining)} للمكافأة الجاية`
              : 'مفتوحة للمطالبة'
          }
        />
        <KpiCard
          label="طلبات جديدة / تأكيد"
          value={formatNumber(stats.newOrdersCount)}
          icon="bell"
          hint="بانتظار تأكيد الإدارة"
        />
        <KpiCard
          label="بطريق التوصيل"
          value={formatNumber(stats.inDeliveryCount)}
          icon="refresh"
          hint="تأكيد + تجهيز + شحن"
        />
        <KpiCard
          label="شريكات فريقي"
          value={formatNumber(stats.teamMembers.length)}
          icon="users"
          hint="المستوى الأول فقط"
        />
        <KpiCard
          label="المسحوب فعلياً"
          value={formatCurrency(stats.paidPayouts, publicSettings.currency)}
          icon="wallet"
          hint="محوّل على الماستر كارد"
        />
      </div>

      <div className="grid gap-4 lg:grid-cols-[1fr_1fr]">
        <Reveal>
          <Card className="h-full">
            <SectionHeading
              overline="مصادر طلباتي"
              title="توزيع الطلبات حسب المصدر"
              className="mb-3"
            />
            {partnerOrders.length === 0 ? (
              <EmptyState
                text="بعد ما وصلت طلبات من رابطج — شاركي رابط المتجر من الأسفل حتى يبدأ التتبع."
                icon="link"
              />
            ) : (
              <DonutChart
                labels={sourceChartData.labels}
                values={sourceChartData.values}
                colors={CHART_COLORS}
                center={`${partnerOrders.length} طلب`}
              />
            )}
          </Card>
        </Reveal>

        <Reveal delay={80}>
          <Card className="h-full">
            <SectionHeading
              overline="رابط البيع السريع"
              title="انسخي رابطج وانشريه"
              className="mb-3"
            />
            <div className="rounded-xl border border-dashed border-lilac bg-lilac-soft/40 p-3">
              <p className="mark ltr-inline break-all text-right text-[0.78rem] text-orchid-deep">
                {storeLink}
              </p>
              <p className="mt-1.5 text-[0.74rem] text-plum/80">
                أي زبونة تطلب من هذا الرابط ينحسب الطلب باسمج فوراً، وعمولتج{' '}
                {formatCurrency(partnerSettings.commissionPersonal)} عن كل طلب ينسلّم ويتحصّل.
              </p>
            </div>
            <div className="mt-3 flex flex-wrap gap-2">
              <CopyButton text={storeLink} label="نسخ رابط المتجر" variant="primary" size="md" />
              <Button variant="ghost" onClick={shareLink} icon={<Share2 className="size-4" />}>
                مشاركة
              </Button>
              <Link to="/partner/link" className="btn btn-ghost px-4 py-2 text-[0.8rem]">
                كل الروابط وQR
                <ArrowLeft className="size-4" />
              </Link>
            </div>

            <div className="mt-4 grid grid-cols-3 gap-2 text-center">
              {[
                ['الزيارات', formatNumber(partnerAccount.visits)],
                ['الطلبات', formatNumber(stats.personalOrdersCount)],
                ['المسلّمة', formatNumber(stats.deliveredCount)],
              ].map(([label, val]) => (
                <div key={label} className="rounded-xl bg-shell/70 p-2.5">
                  <p className="text-[0.7rem] text-mist">{label}</p>
                  <p className="mt-1 font-display text-lg text-plum tabular-nums">{val}</p>
                </div>
              ))}
            </div>
          </Card>
        </Reveal>
      </div>

      <div className="grid gap-4 lg:grid-cols-[1.05fr_0.95fr]">
        <Reveal>
          <Card>
            <SectionHeading
              overline="آخر الطلبات"
              title="أحدث طلبات من رابطج"
              className="mb-3"
              action={
                <Link
                  to="/partner/orders"
                  className="text-[0.8rem] font-semibold text-orchid-deep link-underline"
                >
                  عرض الكل
                </Link>
              }
            />
            {partnerOrders.length === 0 ? (
              <EmptyState text="ماكو طلبات مسجّلة لج لحد هسه." icon="receipt" />
            ) : (
              <ul className="divide-y divide-sand/70">
                {partnerOrders.slice(0, 5).map((order) => (
                  <li key={order.id} className="flex items-center gap-3 py-2.5">
                    <span className="grid size-9 shrink-0 place-items-center rounded-full bg-white text-orchid ring-1 ring-sand">
                      <Icon name="receipt" className="size-4" />
                    </span>
                    <span className="min-w-0 flex-1">
                      <span className="block truncate text-[0.82rem] font-semibold text-plum">
                        {order.customerName}
                      </span>
                      <span className="block text-[0.72rem] text-mist">
                        {order.orderCode} · {order.gov} · {formatArabicDate(order.createdAt)}
                      </span>
                    </span>
                    <span className="text-left">
                      <StatusBadge status={order.status} />
                      <span className="mt-1 block text-[0.76rem] font-semibold tabular-nums text-orchid-deep">
                        {order.status === 'delivered'
                          ? formatCurrency(
                              order.commissionSettled
                                ? order.settledPersonalAmount
                                : partnerSettings.commissionPersonal,
                            )
                          : order.status === 'cancelled' || order.status === 'returned'
                            ? 'ماكو عمولة'
                            : `${formatCurrency(partnerSettings.commissionPersonal)} معلّقة`}
                      </span>
                    </span>
                  </li>
                ))}
              </ul>
            )}
          </Card>
        </Reveal>

        <Reveal delay={80}>
          <Card className="bg-gradient-to-br from-white via-shell/60 to-sand/50">
            {rewardProgress.target && (
              <>
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <SectionHeading
                    overline="المكافآت والنقاط"
                    title={`الهدف الجاي: ${rewardProgress.target.title}`}
                    className="mb-0"
                  />
                  <span className="chip bg-orchid-deep text-white">
                    {formatCurrency(rewardProgress.target.rewardAmount)}
                  </span>
                </div>
                <div className="mt-4">
                  <ProgressBar value={rewardProgress.progress} height={12} />
                  <div className="mt-2 flex items-center justify-between text-xs">
                    <span className="text-mist tabular-nums">
                      {formatNumber(stats.pointsBalance)} /{' '}
                      {formatNumber(rewardProgress.target.points)} نقطة
                    </span>
                    <span className="font-semibold text-orchid-deep">
                      {rewardProgress.remaining
                        ? `باقي ${formatNumber(rewardProgress.remaining)} نقطة`
                        : 'تكدرين تطلبين المكافأة هسه'}
                    </span>
                  </div>
                </div>
              </>
            )}

            <div className="mt-4 space-y-1 border-t border-sand/70 pt-3">
              <KeyValueRow
                k="عمولة الطلب المباشر"
                v={formatCurrency(partnerSettings.commissionPersonal)}
              />
              <KeyValueRow
                k="عمولة طلب الفريق (مستوى ١)"
                v={formatCurrency(partnerSettings.commissionTeam)}
              />
              <KeyValueRow
                k="معلّقة (بانتظار التسليم)"
                v={formatCurrency(stats.expectedPersonalCommission)}
              />
            </div>

            <div className="mt-4 flex flex-wrap gap-2">
              <Link to="/partner/earnings" className="btn btn-primary px-4 py-2 text-[0.8rem]">
                <Icon name="wallet" className="size-4" />
                محفظتي والسحب
              </Link>
              <Link to="/store" className="btn btn-ghost px-4 py-2 text-[0.8rem]">
                <Store className="size-4" />
                معاينة المتجر
              </Link>
            </div>
          </Card>
        </Reveal>
      </div>

      <ManualOrderModal open={manualOrderOpen} onClose={() => setManualOrderOpen(false)} />
    </div>
  );
}
