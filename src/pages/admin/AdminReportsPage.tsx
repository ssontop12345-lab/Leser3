import { useMemo, useState } from 'react';
import { Download } from 'lucide-react';
import { CHART_COLORS, ORDER_SOURCES, ORDER_STATUS_META, ORDER_STATUSES } from '../../data/seed';
import { useApp } from '../../context/AppContext';
import {
  computeAdminProfitMetrics,
  formatCurrency,
  formatNumber,
  isDeliveredOrder,
  normalizeDateValue,
} from '../../utils/calculations';
import {
  DonutChart,
  HorizontalBarChart,
  VerticalBarChart,
} from '../../components/charts/Charts';
import {
  Button,
  Card,
  EmptyState,
  FilterTabs,
  KeyValueRow,
  KpiCard,
  Reveal,
  SectionHeading,
} from '../../components/ui/Primitives';

export function AdminReportsPage() {
  const {
    allOrders,
    allPartners,
    allRewardRequests,
    publicSettings,
    partnerSettings,
    privateSettings,
    toast,
  } = useApp();

  const [period, setPeriod] = useState<'7d' | '30d' | 'all'>('all');

  const scopedOrders = useMemo(() => {
    if (period === 'all') return allOrders;
    const days = period === '7d' ? 7 : 30;
    const cutoffMs = Date.now() - days * 24 * 60 * 60 * 1000;
    return allOrders.filter((o) => normalizeDateValue(o.createdAt).getTime() >= cutoffMs);
  }, [allOrders, period]);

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
        orders: scopedOrders,
        privateSettings,
        rewardsPaidTotal: period === 'all' ? rewardsPaidTotal : 0,
      }),
    [scopedOrders, privateSettings, period, rewardsPaidTotal],
  );

  const analytics = useMemo(() => {
    const govMap = new Map<string, { count: number; total: number }>();
    scopedOrders.forEach((o) => {
      const cur = govMap.get(o.gov) ?? { count: 0, total: 0 };
      govMap.set(o.gov, { count: cur.count + 1, total: cur.total + o.totalAmount });
    });
    const govList = [...govMap.entries()].sort((a, b) => b[1].total - a[1].total);

    const srcMap = new Map<string, number>();
    scopedOrders.forEach((o) => {
      const label = ORDER_SOURCES[o.sourceType]?.label ?? 'الموقع';
      srcMap.set(label, (srcMap.get(label) ?? 0) + 1);
    });

    const byStatus = ORDER_STATUSES.map(
      (st) => scopedOrders.filter((o) => o.status === st).length,
    );

    const partnerRanking = allPartners
      .map((p) => {
        const mine = scopedOrders.filter((o) => o.partnerId === p.uid);
        const delivered = mine.filter(isDeliveredOrder);
        return {
          partner: p,
          ordersCount: mine.length,
          deliveredCount: delivered.length,
          commissionEarned: delivered.reduce((sum, o) => sum + o.settledPersonalAmount, 0),
          rate: Math.round((delivered.length / Math.max(1, mine.length)) * 100),
        };
      })
      .filter((item) => item.ordersCount > 0)
      .sort((a, b) => b.deliveredCount - a.deliveredCount);

    const linkPerformance = [...allPartners]
      .map((p) => {
        const mine = scopedOrders.filter((o) => o.partnerId === p.uid);
        const deliveredCount = mine.filter(isDeliveredOrder).length;
        const l1Signups = allPartners.filter((m) => m.referredByUid === p.uid).length;
        const storeClicks = p.visits ?? 0;
        const inviteClicks = p.inviteVisits ?? 0;
        return {
          partner: p,
          storeClicks,
          inviteClicks,
          ordersCount: mine.length,
          deliveredCount,
          l1Signups,
          convPct: storeClicks > 0 ? Math.round((mine.length / storeClicks) * 100) : 0,
        };
      })
      .sort((a, b) => b.storeClicks + b.inviteClicks - (a.storeClicks + a.inviteClicks));

    return {
      govList,
      srcLabels: [...srcMap.keys()],
      srcValues: [...srcMap.values()],
      byStatus,
      partnerRanking,
      linkPerformance,
    };
  }, [scopedOrders, allPartners]);

  const exportGovCsv = () => {
    const headers = ['governorate', 'orders', 'totalAmount'];
    const rows = analytics.govList.map(([govName, info]) =>
      [`"${govName}"`, info.count, info.total].join(','),
    );
    const blob = new Blob([`\uFEFF${[headers.join(','), ...rows].join('\n')}`], {
      type: 'text/csv;charset=utf-8',
    });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = 'laser-beauty-3-governorates.csv';
    link.click();
    URL.revokeObjectURL(url);
    toast('نزل تقرير المحافظات بصيغة CSV.');
  };

  return (
    <div className="space-y-5">
      <SectionHeading
        overline="تقارير الإدارة"
        title="تحليلات المبيعات والأرباح الحقيقية"
        desc="كل الأرقام هنا محسوبة مباشرة من الطلبات المسجّلة بقاعدة البيانات بدون أي بيانات تجريبية."
        action={
          <Button
            size="sm"
            variant="ghost"
            disabled={analytics.govList.length === 0}
            onClick={exportGovCsv}
            icon={<Download className="size-4" />}
          >
            تنزيل تقرير المحافظات
          </Button>
        }
      />

      <FilterTabs
        value={period}
        onChange={(val) => setPeriod(val as '7d' | '30d' | 'all')}
        options={[
          { value: '7d', label: 'آخر ٧ أيام' },
          { value: '30d', label: 'آخر ٣٠ يوم' },
          { value: 'all', label: 'كل الفترة', count: allOrders.length },
        ]}
      />

      <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        <KpiCard
          label="إجمالي الطلبات بالفترة"
          value={formatNumber(scopedOrders.length)}
          icon="receipt"
          tone="plum"
          hint={`${formatNumber(profit.deliveredOrdersCount)} مسلّم`}
        />
        <KpiCard
          label="إيراد المنتج (بدون توصيل)"
          value={formatCurrency(profit.productRevenue, publicSettings.currency)}
          icon="coins"
          hint={`${formatNumber(profit.deliveredQty)} جهاز`}
        />
        <KpiCard
          label="التكلفة + العمولات"
          value={formatCurrency(
            profit.internalCostTotal +
              profit.personalCommissionsTotal +
              profit.teamCommissionsTotal,
            publicSettings.currency,
          )}
          icon="handCoins"
          hint={`تكلفة ${formatCurrency(profit.internalCostTotal)}`}
        />
        <KpiCard
          label="صافي الربح التشغيلي"
          value={formatCurrency(profit.netOperatingProfit, publicSettings.currency)}
          icon="trending"
          tone="gold"
          hint="خاص بالإدارة"
        />
      </div>

      <div className="grid gap-4 lg:grid-cols-2">
        <Reveal>
          <Card className="h-full">
            <SectionHeading overline="مسار الطلبات" title="توزيع الحالات" className="mb-3" />
            {scopedOrders.length === 0 ? (
              <EmptyState text="ماكو بيانات كافية بعد — بمجرد وصول طلبات راح يظهر التوزيع هنا." icon="receipt" />
            ) : (
              <VerticalBarChart
                labels={ORDER_STATUSES.map((st) => ORDER_STATUS_META[st].label)}
                values={analytics.byStatus}
                height={210}
                color="#563d78"
              />
            )}
          </Card>
        </Reveal>

        <Reveal delay={80}>
          <Card className="h-full">
            <SectionHeading overline="القنوات" title="مصادر الطلبات" className="mb-3" />
            {scopedOrders.length === 0 ? (
              <EmptyState text="ماكو بيانات مصادر بعد." icon="link" />
            ) : (
              <DonutChart
                labels={analytics.srcLabels}
                values={analytics.srcValues}
                colors={CHART_COLORS}
                center={`${scopedOrders.length} طلب`}
              />
            )}
          </Card>
        </Reveal>
      </div>

      <div className="grid gap-4 lg:grid-cols-2">
        <Reveal>
          <Card className="h-full">
            <SectionHeading overline="المحافظات" title="توزيع الطلبات حسب المحافظة" className="mb-3" />
            {analytics.govList.length === 0 ? (
              <EmptyState text="ماكو بيانات كافية بعد." icon="pin" />
            ) : (
              <HorizontalBarChart
                labels={analytics.govList.slice(0, 8).map(([name]) => name)}
                values={analytics.govList.slice(0, 8).map(([, info]) => info.total)}
                height={220}
              />
            )}
          </Card>
        </Reveal>

        <Reveal delay={80}>
          <Card className="h-full">
            <SectionHeading overline="ربحية الوحدة" title="هامش الربح لكل طلب (للإدارة فقط)" className="mb-3" />
            <div className="space-y-1">
              <KeyValueRow
                k="سعر الجهاز"
                v={formatCurrency(publicSettings.price, publicSettings.currency)}
              />
              <KeyValueRow
                k="التكلفة الداخلية للشركة"
                v={formatCurrency(privateSettings.internalCost, publicSettings.currency)}
              />
              <KeyValueRow
                k="الربح بطلب مباشر (بدون شريكة)"
                v={formatCurrency(
                  publicSettings.price - privateSettings.internalCost,
                  publicSettings.currency,
                )}
              />
              <KeyValueRow
                k="الربح بطلب شريكة منفردة"
                v={formatCurrency(
                  publicSettings.price -
                    privateSettings.internalCost -
                    partnerSettings.commissionPersonal,
                  publicSettings.currency,
                )}
              />
              <KeyValueRow
                k="الربح بطلب شريكة + فريق مستوى ١"
                v={formatCurrency(
                  publicSettings.price -
                    privateSettings.internalCost -
                    partnerSettings.commissionPersonal -
                    partnerSettings.commissionTeam,
                  publicSettings.currency,
                )}
              />
            </div>
          </Card>
        </Reveal>
      </div>

      <Reveal>
        <Card>
          <SectionHeading overline="ترتيب الشريكات" title="أداء الشريكات بالفترة" className="mb-3" />
          {analytics.partnerRanking.length === 0 ? (
            <EmptyState text="ماكو بيانات كافية بعد لترتيب الشريكات." icon="users" />
          ) : (
            <div className="no-bar overflow-x-auto">
              <table className="w-full min-w-[680px] text-right">
                <thead>
                  <tr className="border-b border-sand text-[0.72rem] text-mist">
                    {['#', 'الشريكة', 'المحافظة', 'الطلبات', 'المسلّم', 'العمولة المتحققة', 'نسبة التسليم'].map(
                      (col) => (
                        <th key={col} className="px-2 py-2.5 font-semibold">
                          {col}
                        </th>
                      ),
                    )}
                  </tr>
                </thead>
                <tbody className="divide-y divide-sand/70">
                  {analytics.partnerRanking.map((item, idx) => (
                    <tr key={item.partner.uid} className="text-[0.78rem]">
                      <td className="px-2 py-2.5">
                        <span className="grid size-6 place-items-center rounded-full bg-plum text-[0.66rem] font-bold text-cream">
                          {idx + 1}
                        </span>
                      </td>
                      <td className="px-2 py-2.5 font-semibold text-plum">
                        {item.partner.displayName}
                      </td>
                      <td className="px-2 py-2.5 text-mist">{item.partner.gov}</td>
                      <td className="px-2 py-2.5 text-mist tabular-nums">
                        {formatNumber(item.ordersCount)}
                      </td>
                      <td className="px-2 py-2.5 font-semibold text-[#1f6b45] tabular-nums">
                        {formatNumber(item.deliveredCount)}
                      </td>
                      <td className="px-2 py-2.5 text-orchid-deep tabular-nums">
                        {formatCurrency(item.commissionEarned, publicSettings.currency)}
                      </td>
                      <td className="px-2 py-2.5 text-mist tabular-nums">{item.rate}٪</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </Card>
      </Reveal>
      <Reveal>
        <Card>
          <SectionHeading
            overline="أداء الروابط"
            title="زيارات المتجر مقابل نقرات رابط الدعوة"
            desc="محسوبة مباشرة من عدادات الزيارات والطلبات والتسجيلات بقاعدة البيانات."
            className="mb-3"
          />
          {analytics.linkPerformance.length === 0 ? (
            <EmptyState text="ماكو شريكات مبيعات مسجّلات لحد هسه." icon="link" />
          ) : (
            <div className="no-bar overflow-x-auto">
              <table className="w-full min-w-[700px] text-right">
                <thead>
                  <tr className="border-b border-sand text-[0.72rem] text-mist">
                    {[
                      'الشريكة',
                      'زيارات رابط المتجر',
                      'طلبات المتجر',
                      'تحويل المتجر',
                      'نقرات رابط الدعوة',
                      'تسجيلات L1',
                    ].map((col) => (
                      <th key={col} className="px-2 py-2.5 font-semibold">
                        {col}
                      </th>
                    ))}
                  </tr>
                </thead>
                <tbody className="divide-y divide-sand/70">
                  {analytics.linkPerformance.map((row) => (
                    <tr key={row.partner.uid} className="text-[0.78rem]">
                      <td className="px-2 py-2.5 font-semibold text-plum">
                        {row.partner.displayName}
                      </td>
                      <td className="px-2 py-2.5 text-mist tabular-nums">
                        {formatNumber(row.storeClicks)}
                      </td>
                      <td className="px-2 py-2.5 text-plum tabular-nums">
                        {formatNumber(row.ordersCount)} ({formatNumber(row.deliveredCount)} مسلّم)
                      </td>
                      <td className="px-2 py-2.5 text-orchid-deep tabular-nums">
                        {row.storeClicks > 0 ? `${row.convPct}٪` : '—'}
                      </td>
                      <td className="px-2 py-2.5 text-mist tabular-nums">
                        {formatNumber(row.inviteClicks)}
                      </td>
                      <td className="px-2 py-2.5 font-semibold text-[#1f6b45] tabular-nums">
                        {formatNumber(row.l1Signups)}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </Card>
      </Reveal>
    </div>
  );
}
