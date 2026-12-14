import { useMemo, useState } from 'react';
import { ShieldCheck } from 'lucide-react';
import { useApp } from '../../context/AppContext';
import { buildSupervisorTeamOrderSummaries } from '../../utils/recruitment';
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

export function SupervisorTeamOrdersPage() {
  const {
    supervisorAccount,
    supervisorLedger,
    supervisorRecruits,
    publicSettings,
  } = useApp();

  const [query, setQuery] = useState('');
  const [statusFilter, setStatusFilter] = useState<'all' | 'successful' | 'reversed'>('all');

  const teamOrderSummaries = useMemo(() => {
    if (!supervisorAccount) return [];
    return buildSupervisorTeamOrderSummaries({
      supervisorUid: supervisorAccount.uid,
      ledger: supervisorLedger,
      recruits: supervisorRecruits,
    });
  }, [supervisorAccount, supervisorLedger, supervisorRecruits]);

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    return teamOrderSummaries.filter((item) => {
      if (statusFilter !== 'all' && item.status !== statusFilter) return false;
      if (!q) return true;
      return `${item.orderCode} ${item.partnerName} ${item.gov}`.toLowerCase().includes(q);
    });
  }, [teamOrderSummaries, statusFilter, query]);

  if (!supervisorAccount) return null;

  const successfulOrders = teamOrderSummaries.filter((o) => o.status === 'successful');
  const reversedOrders = teamOrderSummaries.filter((o) => o.status === 'reversed');
  const netCommission = successfulOrders.reduce((sum, o) => sum + o.commissionAmount, 0);
  const activeSellingPartners = new Set(
    successfulOrders.map((o) => o.partnerUid || o.partnerName).filter(Boolean),
  ).size;

  return (
    <div className="space-y-5">
      <Reveal>
        <SectionHeading
          overline="الطلبات المحصّلة للفريق"
          title="الطلبات الناجحة لفريقي"
          desc="يعرض هذا القسم فقط الطلبات التي وصلت إلى حالة «تم التسليم والتحصيل» من فريقج المباشر واحتُسبت عنها عمولة المشرف، بدون أي بيانات اتصال أو عنوان للزبونة."
          className="mb-0"
        />
      </Reveal>

      <SectionContextualTip sectionKey="orders" />

      <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        <KpiCard
          label="الطلبات الناجحة"
          value={formatNumber(successfulOrders.length)}
          icon="packageCheck"
          tone="plum"
          hint="تم التسليم والتحصيل"
        />
        <KpiCard
          label="صافي عمولة المشرف"
          value={formatCurrency(netCommission, publicSettings.currency)}
          icon="handCoins"
          tone="gold"
          hint="مضافة لمحفظتج"
        />
        <KpiCard
          label="شريكات محقّقات لمبيعات"
          value={formatNumber(activeSellingPartners)}
          icon="users"
          hint="من فريقج المباشر"
        />
        <KpiCard
          label="عكوسات بعد التسليم"
          value={formatNumber(reversedOrders.length)}
          icon="rotate"
          hint="طلبات مرتجعة لاحقاً"
        />
      </div>

      <Card className="space-y-3">
        <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
          <SearchInput
            value={query}
            onChange={setQuery}
            placeholder="بحث برقم الطلب أو اسم المسوّقة أو المحافظة..."
          />
          <FilterTabs
            value={statusFilter}
            onChange={(v) => setStatusFilter(v as typeof statusFilter)}
            options={[
              { value: 'all', label: 'الكل', count: teamOrderSummaries.length },
              { value: 'successful', label: 'ناجح ومحصّل', count: successfulOrders.length },
              { value: 'reversed', label: 'معكوس', count: reversedOrders.length },
            ]}
          />
        </div>

        {filtered.length === 0 ? (
          <EmptyState
            text={
              teamOrderSummaries.length === 0
                ? 'ماكو طلبات ناجحة مسجلة لفريقج بعد — بمجرد تسليم وتحصيل أي طلب لشريكة من فريقج يظهر هنا فوراً.'
                : 'ماكو طلبات مطابقة للبحث.'
            }
            icon="packageCheck"
          />
        ) : (
          <>
            <ul className="space-y-2 lg:hidden">
              {filtered.map((item) => (
                <li
                  key={item.id}
                  className="rounded-xl border border-sand bg-white/80 p-3 text-right"
                >
                  <div className="flex items-start justify-between gap-2">
                    <div className="min-w-0">
                      <p className="truncate text-[0.86rem] font-semibold text-plum">
                        {item.partnerName}
                      </p>
                      <p className="mt-0.5 text-[0.72rem] text-mist">
                        <span className="mark text-orchid-deep">{item.orderCode}</span>
                        <span aria-hidden="true"> · </span>
                        <span>{item.gov}</span>
                        {item.qty ? (
                          <>
                            <span aria-hidden="true"> · </span>
                            <span className="tabular-nums">الكمية: {formatNumber(item.qty)}</span>
                          </>
                        ) : null}
                      </p>
                    </div>
                    <span
                      className={cn(
                        'shrink-0 text-[0.72rem] font-semibold',
                        item.status === 'successful' ? 'text-[#1f6b45]' : 'text-[#a84a5f]',
                      )}
                    >
                      {item.status === 'successful' ? 'مكتمل ومحصّل' : 'معكوس'}
                    </span>
                  </div>
                  <div className="mt-2 flex items-center justify-between border-t border-dashed border-sand pt-2 text-[0.76rem]">
                    <span className="text-mist">{formatArabicDate(item.createdAt)}</span>
                    <span
                      className={cn(
                        'font-semibold tabular-nums',
                        item.status === 'successful' ? 'text-orchid-deep' : 'text-mist',
                      )}
                    >
                      {item.status === 'successful'
                        ? `+${formatCurrency(item.commissionAmount, publicSettings.currency)}`
                        : '0 د.ع (معكوس)'}
                    </span>
                  </div>
                </li>
              ))}
            </ul>

            <div className="no-bar hidden overflow-x-auto lg:block">
              <table className="w-full min-w-[680px] text-right">
                <thead>
                  <tr className="border-b border-sand text-[0.72rem] text-mist">
                    <th className="px-2 py-2.5 font-semibold">رقم الطلب</th>
                    <th className="px-2 py-2.5 font-semibold">مسوّقة المبيعات</th>
                    <th className="px-2 py-2.5 font-semibold">المحافظة</th>
                    <th className="px-2 py-2.5 font-semibold">الكمية</th>
                    <th className="px-2 py-2.5 font-semibold">عمولة المشرف</th>
                    <th className="px-2 py-2.5 font-semibold">الحالة</th>
                    <th className="px-2 py-2.5 font-semibold">التاريخ</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-sand/70">
                  {filtered.map((item) => (
                    <tr key={item.id} className="text-[0.8rem]">
                      <td className="mark px-2 py-3 text-[0.74rem] text-orchid-deep">
                        {item.orderCode}
                      </td>
                      <td className="px-2 py-3 font-semibold text-plum">{item.partnerName}</td>
                      <td className="px-2 py-3 text-plum">{item.gov}</td>
                      <td className="px-2 py-3 text-mist tabular-nums">
                        {item.qty ? formatNumber(item.qty) : '—'}
                      </td>
                      <td className="px-2 py-3 font-semibold text-orchid-deep tabular-nums">
                        {item.status === 'successful'
                          ? formatCurrency(item.commissionAmount, publicSettings.currency)
                          : '0 د.ع'}
                      </td>
                      <td className="px-2 py-3">
                        <span
                          className={cn(
                            'text-xs font-semibold',
                            item.status === 'successful' ? 'text-[#1f6b45]' : 'text-[#a84a5f]',
                          )}
                        >
                          {item.status === 'successful' ? 'تم التسليم والتحصيل' : 'معكوس'}
                        </span>
                      </td>
                      <td className="px-2 py-3 text-mist">{formatArabicDate(item.createdAt)}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </>
        )}

        <div className="flex items-center gap-2 border-t border-sand/70 pt-3 text-xs text-mist">
          <ShieldCheck className="size-4 shrink-0 text-[#1f6b45]" />
          <span>
            حماية الخصوصية مفعّلة: لا يتم عرض أسماء الزبائن أو أرقام هواتفهن أو عناوينهن في حساب
            مشرف الاستقطاب.
          </span>
        </div>
      </Card>
    </div>
  );
}
