import { useMemo } from 'react';
import { Link } from 'react-router-dom';
import { CHART_COLORS, ORDER_SOURCES, ORDER_STATUS_META, ORDER_STATUSES } from '../../data/seed';
import { useApp } from '../../context/AppContext';
import {
  computeAdminProfitMetrics,
  computeDuplicatePhones,
  formatArabicDate,
  formatCurrency,
  formatNumber,
  isActiveOrder,
} from '../../utils/calculations';
import { OrdersTable } from '../../components/OrdersTable';
import { DonutChart, VerticalBarChart } from '../../components/charts/Charts';
import {
  Avatar,
  Card,
  EmptyState,
  Icon,
  KeyValueRow,
  KpiCard,
  Reveal,
  SectionHeading,
} from '../../components/ui/Primitives';

export function AdminOverview() {
  const {
    allOrders,
    allPartners,
    allPayouts,
    allRewardRequests,
    auditLogs,
    publicSettings,
    privateSettings,
  } = useApp();

  const partnerNamesById = useMemo(() => {
    const map = new Map<string, string>();
    allPartners.forEach((p) => map.set(p.uid, p.displayName));
    return map;
  }, [allPartners]);

  const duplicatePhones = useMemo(() => computeDuplicatePhones(allOrders), [allOrders]);

  const rewardsPaidTotal = useMemo(
    () =>
      allRewardRequests
        .filter((r) => r.status === 'approved')
        .reduce((sum, r) => sum + r.rewardAmount, 0),
    [allRewardRequests],
  );

  const profit = useMemo(
    () =>
      computeAdminProfitMetrics({
        orders: allOrders,
        privateSettings,
        rewardsPaidTotal,
      }),
    [allOrders, privateSettings, rewardsPaidTotal],
  );

  const summary = useMemo(() => {
    const activeOrders = allOrders.filter(isActiveOrder);
    const activeRevenue = activeOrders.reduce((sum, o) => sum + o.totalAmount, 0);
    const byStatus = ORDER_STATUSES.map(
      (st) => allOrders.filter((o) => o.status === st).length,
    );

    const sourceMap = new Map<string, number>();
    allOrders.forEach((o) => {
      const label = ORDER_SOURCES[o.sourceType]?.label ?? 'الموقع';
      sourceMap.set(label, (sourceMap.get(label) ?? 0) + 1);
    });

    const pendingPayoutsAmount = allPayouts
      .filter(
        (w) =>
          w.status === 'قيد المراجعة' ||
          w.status === 'مقبول' ||
          w.status === 'قيد التحويل' ||
          w.status === 'طلب جديد',
      )
      .reduce((sum, w) => sum + w.amount, 0);

    const pendingRewardsCount = allRewardRequests.filter((r) => r.status === 'pending').length;

    const topPartners = allPartners
      .map((p) => {
        const mine = allOrders.filter((o) => o.partnerId === p.uid);
        const delivered = mine.filter((o) => o.status === 'delivered').length;
        return { p, count: mine.length, delivered };
      })
      .sort((a, b) => b.delivered - a.delivered || b.count - a.count)
      .slice(0, 5);

    return {
      activeRevenue,
      byStatus,
      srcLabels: [...sourceMap.keys()],
      srcValues: [...sourceMap.values()],
      pendingPayoutsAmount,
      pendingRewardsCount,
      activePartners: allPartners.filter((p) => p.status === 'active').length,
      pausedPartners: allPartners.filter((p) => p.status === 'paused').length,
      topPartners,
    };
  }, [allOrders, allPartners, allPayouts, allRewardRequests]);

  return (
    <div className="space-y-5">
      <Reveal>
        <Card pad={false} className="panel-dark overflow-hidden">
          <div className="grid gap-4 p-5 lg:grid-cols-[1.2fr_0.8fr] lg:items-center">
            <div>
              <p className="mark text-[0.66rem] text-lilac">ملخص الإدارة الحقيقي</p>
              <h1 className="mt-2 text-[1.65rem] leading-tight text-cream">
                نظرة شاملة على المبيعات وصافي الربح التشغيلي
              </h1>
              <p className="mt-2 max-w-prose text-[0.83rem] leading-relaxed text-cream/75">
                الأرقام هنا كلها مباشرة من قاعدة البيانات وتشمل التكلفة الداخلية للجهاز والعمولات
                والمكافآت والطلبات المعلّقة.
              </p>
              <div className="mt-4 flex flex-wrap gap-2">
                {[
                  ['/admin/orders', 'إدارة الطلبات', 'packageCheck'],
                  ['/admin/recruitment', 'استقطاب الشريكات', 'badgeCheck'],
                  ['/admin/withdrawals', 'طلبات السحب', 'wallet'],
                  ['/admin/commissions', 'العمولات والمكافآت', 'handCoins'],
                  ['/admin/settings', 'الإعدادات', 'settings'],
                ].map(([to, label, icon]) => (
                  <Link
                    key={to}
                    to={to}
                    className="btn bg-white/10 px-4 py-2 text-[0.8rem] text-cream hover:bg-white/20"
                  >
                    <Icon name={icon} className="size-4" />
                    {label}
                  </Link>
                ))}
              </div>
            </div>

            <div className="grid grid-cols-2 gap-3">
              {[
                [
                  'صافي الربح التشغيلي',
                  formatCurrency(profit.netOperatingProfit, publicSettings.currency),
                ],
                [
                  'إيراد الطلبات المسلّمة',
                  formatCurrency(profit.productRevenue, publicSettings.currency),
                ],
                [
                  'التكلفة الداخلية الكلية',
                  formatCurrency(profit.internalCostTotal, publicSettings.currency),
                ],
                ['الطلبات الكلية', formatNumber(allOrders.length)],
              ].map(([label, val]) => (
                <div key={label} className="rounded-xl border border-white/12 bg-white/6 p-3">
                  <p className="text-[0.68rem] text-cream/65">{label}</p>
                  <p className="mt-1.5 font-display text-[1.1rem] text-cream tabular-nums">{val}</p>
                </div>
              ))}
            </div>
          </div>
        </Card>
      </Reveal>

      <div className="grid grid-cols-2 gap-3 md:grid-cols-4">
        <KpiCard
          label="صافي الربح التشغيلي"
          value={formatCurrency(profit.netOperatingProfit, publicSettings.currency)}
          icon="trending"
          tone="plum"
          hint="بعد خصم التكلفة والعمولات والمكافآت"
        />
        <KpiCard
          label="طلبات مسلّمة ومحصّلة"
          value={formatNumber(profit.deliveredOrdersCount)}
          icon="packageCheck"
          hint={`${formatNumber(profit.deliveredQty)} جهاز مسلّم`}
        />
        <KpiCard
          label="طلبات جديدة / تأكيد"
          value={formatNumber(summary.byStatus[0] + summary.byStatus[1])}
          icon="bell"
          hint="تحتاج متابعة هاتفيّة"
        />
        <KpiCard
          label="قيد التجهيز والشحن"
          value={formatNumber(summary.byStatus[2] + summary.byStatus[3] + summary.byStatus[4])}
          icon="refresh"
          hint="تأكيد + تجهيز + شحن"
        />
        <KpiCard
          label="عمولات مسلّمة (شخصي + فريق)"
          value={formatCurrency(
            profit.personalCommissionsTotal + profit.teamCommissionsTotal,
            publicSettings.currency,
          )}
          icon="handCoins"
          tone="gold"
          hint={`شخصي ${formatCurrency(profit.personalCommissionsTotal)}`}
        />
        <KpiCard
          label="سحب بانتظار المراجعة"
          value={formatCurrency(summary.pendingPayoutsAmount, publicSettings.currency)}
          icon="wallet"
          hint="تحويلات ماستر كارد"
        />
        <KpiCard
          label="طلبات مكافآت معلّقة"
          value={formatNumber(summary.pendingRewardsCount)}
          icon="trophy"
          hint="بانتظار الموافقة"
        />
        <KpiCard
          label="شريكات المبيعات"
          value={formatNumber(allPartners.length)}
          icon="users"
          hint={`${summary.activePartners} نشطة · ${summary.pausedPartners} موقوفة`}
        />
      </div>

      <Reveal>
        <Card>
          <SectionHeading
            overline="خاص بالإدارة فقط"
            title="تفصيل الربحية والتكاليف (لا يظهر للشريكة أو الزبونة)"
            className="mb-3"
          />
          <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-5">
            {[
              ['إيراد الجهاز (بدون توصيل)', profit.productRevenue, 'text-plum'],
              [
                `التكلفة الداخلية (${formatCurrency(privateSettings.internalCost)}/جهاز)`,
                profit.internalCostTotal,
                'text-[#a84a5f]',
              ],
              ['عمولات شخصية مصروفة', profit.personalCommissionsTotal, 'text-[#8a6616]'],
              ['عمولات فريق مصروفة', profit.teamCommissionsTotal, 'text-[#8a6616]'],
              ['صافي الربح التشغيلي', profit.netOperatingProfit, 'text-[#1f6b45]'],
            ].map(([label, val, cls]) => (
              <div key={String(label)} className="rounded-xl border border-sand bg-white/75 p-3">
                <p className="text-[0.72rem] text-mist">{label}</p>
                <p className={`mt-1.5 font-display text-lg tabular-nums ${cls}`}>
                  {formatCurrency(Number(val), publicSettings.currency)}
                </p>
              </div>
            ))}
          </div>
        </Card>
      </Reveal>

      <div className="grid gap-4 lg:grid-cols-[1.25fr_0.75fr]">
        <Reveal>
          <Card className="h-full">
            <SectionHeading overline="حالات الطلبات" title="التوزيع الحالي" className="mb-3" />
            {allOrders.length === 0 ? (
              <EmptyState text="ماكو طلبات مسجّلة لحد هسه." icon="receipt" />
            ) : (
              <VerticalBarChart
                labels={ORDER_STATUSES.map((st) => ORDER_STATUS_META[st].label)}
                values={summary.byStatus}
                height={220}
                color="#563d78"
              />
            )}
          </Card>
        </Reveal>

        <Reveal delay={80}>
          <Card className="h-full">
            <SectionHeading overline="المصادر" title="قنوات وصول الطلبات" className="mb-3" />
            {allOrders.length === 0 ? (
              <EmptyState text="ماكو بيانات مصادر بعد." icon="link" />
            ) : (
              <DonutChart
                labels={summary.srcLabels}
                values={summary.srcValues}
                colors={CHART_COLORS}
                center={`${allOrders.length} طلب`}
              />
            )}
          </Card>
        </Reveal>
      </div>

      <div className="grid gap-4 lg:grid-cols-2">
        <Reveal>
          <Card className="h-full">
            <SectionHeading overline="أداء الشريكات" title="أنشط الشريكات" className="mb-3" />
            {allPartners.length === 0 ? (
              <EmptyState text="بعد ماكو شريكات مبيعات مسجّلات." icon="users" />
            ) : (
              <ul className="space-y-2">
                {summary.topPartners.map(({ p, count, delivered }, idx) => (
                  <li
                    key={p.uid}
                    className="flex items-center gap-3 rounded-xl border border-sand bg-white/70 p-3"
                  >
                    <span className="grid size-7 shrink-0 place-items-center rounded-full bg-plum text-[0.7rem] font-bold text-cream">
                      {idx + 1}
                    </span>
                    <Avatar src={p.avatar} name={p.displayName} size={36} />
                    <span className="min-w-0 flex-1">
                      <span className="block truncate text-[0.82rem] font-semibold text-plum">
                        {p.displayName}
                      </span>
                      <span className="block text-[0.7rem] text-mist">
                        {p.gov} · {p.code}
                      </span>
                    </span>
                    <span className="text-left">
                      <span className="block font-display text-sm text-orchid-deep tabular-nums">
                        {formatNumber(delivered)} مسلّم
                      </span>
                      <span className="block text-[0.68rem] text-mist">
                        من أصل {formatNumber(count)} طلب
                      </span>
                    </span>
                  </li>
                ))}
              </ul>
            )}
          </Card>
        </Reveal>

        <Reveal delay={80}>
          <Card className="h-full">
            <SectionHeading overline="سجل الإدارة" title="آخر الحركات الإدارية" className="mb-3" />
            {auditLogs.length === 0 ? (
              <EmptyState text="ماكو حركات مسجّلة بسجل المراقبة بعد." icon="receipt" />
            ) : (
              <div className="space-y-2">
                {auditLogs.slice(0, 6).map((log) => (
                  <div
                    key={log.id}
                    className="rounded-xl border border-sand bg-white/70 p-3 text-xs"
                  >
                    <p className="font-semibold text-plum">{log.summary}</p>
                    <p className="mt-0.5 text-[0.7rem] text-mist">
                      <span className="ltr-inline">{log.actorEmail || log.actorUid}</span> ·{' '}
                      {formatArabicDate(log.createdAt)}
                    </p>
                  </div>
                ))}
              </div>
            )}
          </Card>
        </Reveal>
      </div>

      <Reveal>
        <Card>
          <SectionHeading
            overline="أحدث الطلبات"
            title="آخر ٨ طلبات واردة"
            className="mb-3"
            action={
              <Link
                to="/admin/orders"
                className="link-underline text-[0.78rem] font-semibold text-orchid-deep"
              >
                عرض كل الطلبات
              </Link>
            }
          />
          <OrdersTable
            rows={allOrders.slice(0, 8)}
            partnerNamesById={partnerNamesById}
            duplicatePhones={duplicatePhones}
            filterable={false}
            showPartner
            showEditor
          />
          <div className="mt-3 grid gap-2 sm:grid-cols-3">
            <KeyValueRow
              k="مبيعات الطلبات النشطة"
              v={formatCurrency(summary.activeRevenue, publicSettings.currency)}
            />
            <KeyValueRow
              k="التوصيل المحصّل (طلبات مسلّمة)"
              v={formatCurrency(profit.shippingCollected, publicSettings.currency)}
            />
            <KeyValueRow
              k="مكافآت معتمدة للشريكات"
              v={formatCurrency(profit.rewardsPaidTotal, publicSettings.currency)}
            />
          </div>
        </Card>
      </Reveal>
    </div>
  );
}
