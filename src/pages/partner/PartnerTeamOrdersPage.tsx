import { useMemo, useState } from 'react';
import { ORDER_STATUS_META, ORDER_STATUSES } from '../../data/seed';
import { useApp } from '../../context/AppContext';
import {
  computePartnerComputedStats,
  formatArabicDate,
  formatCurrency,
  formatNumber,
  isDeliveredOrder,
} from '../../utils/calculations';
import {
  Card,
  cn,
  EmptyState,
  FilterTabs,
  KpiCard,
  Reveal,
  SearchInput,
  SectionHeading,
  StatusBadge,
} from '../../components/ui/Primitives';

export function PartnerTeamOrdersPage() {
  const {
    partnerAccount,
    partnerOrders,
    teamOrders,
    teamMembers,
    partnerPayouts,
    publicSettings,
    partnerSettings,
  } = useApp();

  const [query, setQuery] = useState('');
  const [statusFilter, setStatusFilter] = useState('all');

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

  const memberNameByUid = useMemo(() => {
    const map = new Map<string, string>();
    teamMembers.forEach((m) => map.set(m.uid, m.displayName));
    return map;
  }, [teamMembers]);

  const filteredOrders = useMemo(() => {
    const cleanQ = query.trim().toLowerCase();
    return teamOrders.filter((order) => {
      if (statusFilter !== 'all' && order.status !== statusFilter) return false;
      if (!cleanQ) return true;
      const partnerName =
        (order.partnerId && memberNameByUid.get(order.partnerId)) || order.sourceLabel || '';
      return `${order.orderCode} ${order.gov} ${partnerName}`.toLowerCase().includes(cleanQ);
    });
  }, [teamOrders, statusFilter, query, memberNameByUid]);

  if (!partnerAccount || !stats) return null;

  const pendingTeamCommission =
    teamOrders.filter(
      (o) => !isDeliveredOrder(o) && o.status !== 'cancelled' && o.status !== 'returned',
    ).length * partnerSettings.commissionTeam;

  const getTeamCommissionCell = (order: (typeof teamOrders)[number]) => {
    if (order.status === 'delivered') {
      const amount = order.commissionSettled
        ? order.settledTeamAmount
        : partnerSettings.commissionTeam;
      return {
        text: formatCurrency(amount, publicSettings.currency),
        hint: 'متحققة',
        cls: 'text-[#1f6b45]',
      };
    }
    if (order.status === 'cancelled' || order.status === 'returned') {
      return { text: '—', hint: 'ماكو عمولة', cls: 'text-mist/70' };
    }
    return {
      text: formatCurrency(partnerSettings.commissionTeam, publicSettings.currency),
      hint: 'معلّقة',
      cls: 'text-[#8a6616]',
    };
  };

  return (
    <div className="space-y-5">
      <Reveal>
        <Card className="bg-gradient-to-br from-white via-lilac-soft/35 to-shell/70">
          <SectionHeading
            overline="المستوى الأول فقط"
            title="طلبات فريقج (الشريكات المسجّلات بدعوتج)"
            desc={`أي شريكة سجّلت من رابط دعوتج ووصلتها طلبية مسلّمة ومحصّلة تاخذين عليها ${formatCurrency(partnerSettings.commissionTeam, publicSettings.currency)} عمولة فريق.`}
            className="mb-0"
          />
        </Card>
      </Reveal>

      <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        <KpiCard
          label="إجمالي طلبات الفريق"
          value={formatNumber(stats.teamOrdersCount)}
          icon="receipt"
          hint="كل الحالات"
        />
        <KpiCard
          label="طلبات الفريق المسلّمة"
          value={formatNumber(stats.teamDeliveredCount)}
          icon="packageCheck"
          tone="plum"
          hint="انفتحت عمولتها"
        />
        <KpiCard
          label="عمولة الفريق المتحققة"
          value={formatCurrency(stats.earnedTeamCommission, publicSettings.currency)}
          icon="handCoins"
          tone="gold"
          hint="مضافة لرصيدج"
        />
        <KpiCard
          label="عمولة فريق معلّقة"
          value={formatCurrency(pendingTeamCommission, publicSettings.currency)}
          icon="refresh"
          hint="بانتظار التسليم والتحصيل"
        />
      </div>

      <Card className="space-y-3">
        <SearchInput
          value={query}
          onChange={setQuery}
          placeholder="ابحثي باسم الشريكة أو رقم الطلب أو المحافظة"
        />

        <FilterTabs
          value={statusFilter}
          onChange={setStatusFilter}
          options={[
            { value: 'all', label: 'الكل', count: teamOrders.length },
            ...ORDER_STATUSES.map((st) => ({
              value: st,
              label: ORDER_STATUS_META[st].label,
              count: teamOrders.filter((o) => o.status === st).length,
            })),
          ]}
        />

        {filteredOrders.length === 0 ? (
          <EmptyState
            text={
              teamOrders.length === 0
                ? 'ماكو طلبات من فريقج بعد — ادعي شريكات جدد برابط الدعوة حتى تبدين تبنين فريقج.'
                : 'ماكو طلبات مطابقة للبحث.'
            }
            icon="users"
          />
        ) : (
          <>
            <ul className="space-y-2 lg:hidden">
              {filteredOrders.map((order) => {
                const subName =
                  (order.partnerId && memberNameByUid.get(order.partnerId)) ||
                  order.sourceLabel ||
                  'شريكة فريقج';
                const comm = getTeamCommissionCell(order);
                return (
                  <li
                    key={order.id}
                    className="rounded-xl border border-sand bg-white/80 p-3 text-right"
                  >
                    <div className="flex items-start justify-between gap-2">
                      <div>
                        <p className="text-[0.86rem] font-semibold text-plum">{subName}</p>
                        <p className="mark mt-0.5 text-[0.7rem] text-mist">
                          {order.orderCode} · {order.gov} · {formatArabicDate(order.createdAt)}
                        </p>
                      </div>
                      <StatusBadge status={order.status} />
                    </div>
                    <div className="mt-2 flex items-center justify-between border-t border-dashed border-sand pt-2 text-[0.76rem]">
                      <span className="text-mist">عمولتج من الطلب ({comm.hint})</span>
                      <span className={cn('font-semibold tabular-nums', comm.cls)}>
                        {comm.text}
                      </span>
                    </div>
                  </li>
                );
              })}
            </ul>

            <div className="no-bar hidden overflow-x-auto lg:block">
              <table className="w-full min-w-[720px] text-right">
                <thead>
                  <tr className="border-b border-sand text-[0.72rem] text-mist">
                    <th className="px-2 py-2.5 font-semibold">رقم الطلب</th>
                    <th className="px-2 py-2.5 font-semibold">الشريكة (مستوى ١)</th>
                    <th className="px-2 py-2.5 font-semibold">المحافظة</th>
                    <th className="px-2 py-2.5 font-semibold">التاريخ</th>
                    <th className="px-2 py-2.5 font-semibold">الكمية</th>
                    <th className="px-2 py-2.5 font-semibold">الحالة</th>
                    <th className="px-2 py-2.5 font-semibold">عمولة الفريق</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-sand/70">
                  {filteredOrders.map((order) => {
                    const subName =
                      (order.partnerId && memberNameByUid.get(order.partnerId)) ||
                      order.sourceLabel ||
                      'شريكة فريقج';
                    const comm = getTeamCommissionCell(order);
                    return (
                      <tr key={order.id} className="text-[0.78rem]">
                        <td className="mark px-2 py-3 text-[0.74rem] text-orchid-deep">
                          {order.orderCode}
                        </td>
                        <td className="px-2 py-3 font-semibold text-plum">{subName}</td>
                        <td className="px-2 py-3 text-plum">{order.gov}</td>
                        <td className="px-2 py-3 text-mist">{formatArabicDate(order.createdAt)}</td>
                        <td className="px-2 py-3 text-mist tabular-nums">{order.qty}</td>
                        <td className="px-2 py-3">
                          <StatusBadge status={order.status} />
                        </td>
                        <td className={cn('px-2 py-3 font-semibold tabular-nums', comm.cls)}>
                          {comm.text}
                          <span className="block text-[0.64rem] font-normal">{comm.hint}</span>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          </>
        )}

        <p className="text-[0.72rem] text-mist">
          لحماية خصوصية الزبونات، تفاصيل الاتصال والعنوان الدقيق للطلبات تبقى عند الشريكة صاحبة
          الطلب والإدارة فقط.
        </p>
      </Card>
    </div>
  );
}
