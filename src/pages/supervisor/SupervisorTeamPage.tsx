import { useMemo, useState } from 'react';
import { useApp } from '../../context/AppContext';
import { buildSupervisorDirectPartnerSummaries } from '../../utils/recruitment';
import { formatArabicDate, formatCurrency, formatNumber } from '../../utils/calculations';
import {
  Card,
  cn,
  EmptyState,
  FilterTabs,
  KpiCard,
  Reveal,
  SearchInput,
  SectionHeading,
} from '../../components/ui/Primitives';
import { SectionContextualTip } from '../../components/supervisor/SectionContextualTip';

export function SupervisorTeamPage() {
  const {
    supervisorAccount,
    supervisorRecruits,
    supervisorReferrals,
    supervisorLedger,
    publicSettings,
  } = useApp();

  const [query, setQuery] = useState('');
  const [filter, setFilter] = useState('all');

  const summaries = useMemo(() => {
    if (!supervisorAccount) return [];
    return buildSupervisorDirectPartnerSummaries({
      supervisorUid: supervisorAccount.uid,
      recruits: supervisorRecruits,
      referrals: supervisorReferrals,
      ledger: supervisorLedger,
    });
  }, [supervisorAccount, supervisorRecruits, supervisorReferrals, supervisorLedger]);

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    return summaries
      .filter((row) => {
        if (filter === 'active') return row.status === 'active';
        if (filter === 'delivered') return row.firstOrderDelivered;
        if (filter === 'no_order') return !row.firstOrderDelivered;
        return true;
      })
      .filter((row) => {
        if (!q) return true;
        return `${row.displayName} ${row.gov}`.toLowerCase().includes(q);
      });
  }, [summaries, filter, query]);

  if (!supervisorAccount) return null;

  const activeCount = summaries.filter((r) => r.status === 'active').length;
  const withDeliveredCount = summaries.filter((r) => r.firstOrderDelivered).length;
  const totalCommission = summaries.reduce((s, r) => s + r.earnedSupervisorCommission, 0);

  return (
    <div className="space-y-5">
      <SectionHeading
        overline="فريقي المباشر"
        title="الشريكات المستقطبات عبر رابطج"
        desc="عرض ملخصات الأداء الأساسية للشريكات المرتبطات بج مباشرة مع حفظ خصوصية بيانات الزبائن ومعلومات التواصل الخاصة."
      />

      <SectionContextualTip sectionKey="team" />

      <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        <KpiCard label="إجمالي الفريق" value={formatNumber(summaries.length)} icon="users" tone="plum" />
        <KpiCard label="حسابات نشطة" value={formatNumber(activeCount)} icon="badgeCheck" />
        <KpiCard
          label="أتمّت أول طلب مسلّم"
          value={formatNumber(withDeliveredCount)}
          icon="packageCheck"
        />
        <KpiCard
          label="صافي عمولات المشرف"
          value={formatCurrency(totalCommission, publicSettings.currency)}
          icon="handCoins"
          tone="gold"
        />
      </div>

      <Reveal>
        <Card className="space-y-3">
          <div className="flex flex-col gap-3 sm:flex-row">
            <SearchInput
              value={query}
              onChange={setQuery}
              placeholder="ابحثي باسم الشريكة أو المحافظة..."
            />
            <FilterTabs
              value={filter}
              onChange={setFilter}
              options={[
                { value: 'all', label: 'الكل', count: summaries.length },
                { value: 'delivered', label: 'أتمّت أول طلب', count: withDeliveredCount },
                {
                  value: 'no_order',
                  label: 'بانتظار أول طلب',
                  count: summaries.length - withDeliveredCount,
                },
                { value: 'active', label: 'نشطة', count: activeCount },
              ]}
            />
          </div>

          {filtered.length === 0 ? (
            <EmptyState text="ماكو شريكات مطابقات للبحث أو الفلتر الحالي." icon="users" />
          ) : (
            <div className="no-bar overflow-x-auto">
              <table className="w-full min-w-[720px] text-right">
                <thead>
                  <tr className="border-b border-sand text-[0.72rem] text-mist">
                    {[
                      'الشريكة',
                      'المحافظة',
                      'تاريخ الانضمام',
                      'الحالة',
                      'أول طلب مسلّم',
                      'الطلبات المسلّمة',
                      'عمولة المشرف',
                      'آخر نشاط عام',
                    ].map((col) => (
                      <th key={col} className="px-2.5 py-2 font-semibold">
                        {col}
                      </th>
                    ))}
                  </tr>
                </thead>
                <tbody className="divide-y divide-sand/70">
                  {filtered.map((row) => (
                    <tr key={row.partnerUid} className="text-[0.8rem]">
                      <td className="px-2.5 py-3 font-semibold text-plum">{row.displayName}</td>
                      <td className="px-2.5 py-3 text-mist">{row.gov}</td>
                      <td className="px-2.5 py-3 text-mist tabular-nums">
                        {formatArabicDate(row.joinedAt)}
                      </td>
                      <td className="px-2.5 py-3">
                        <span
                          className={cn(
                            'text-xs font-semibold',
                            row.status === 'active' ? 'text-[#1f6b45]' : 'text-[#a84a5f]',
                          )}
                        >
                          {row.status === 'active' ? 'نشطة' : 'موقوفة'}
                        </span>
                      </td>
                      <td className="px-2.5 py-3">
                        <span
                          className={cn(
                            'text-xs font-semibold',
                            row.firstOrderDelivered ? 'text-[#1f6b45]' : 'text-mist',
                          )}
                        >
                          {row.firstOrderDelivered ? 'تم التسليم' : 'لم يُسجّل بعد'}
                        </span>
                      </td>
                      <td className="px-2.5 py-3 font-semibold text-plum tabular-nums">
                        {formatNumber(row.deliveredOrdersCount)}
                      </td>
                      <td className="px-2.5 py-3 font-semibold text-orchid-deep tabular-nums">
                        {formatCurrency(row.earnedSupervisorCommission, publicSettings.currency)}
                      </td>
                      <td className="px-2.5 py-3 text-mist tabular-nums">
                        {formatArabicDate(row.lastActivityAt)}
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
