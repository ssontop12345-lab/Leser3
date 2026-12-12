import { useMemo, useState } from 'react';
import { AlertTriangle, PauseCircle, PlayCircle } from 'lucide-react';
import { useApp } from '../../context/AppContext';
import type { SalesPartner } from '../../types';
import {
  calcPartnerPayoutSummary,
  computeDuplicatePhones,
  formatArabicDate,
  formatCurrency,
  formatNumber,
  isDeliveredOrder,
  normalizeIraqiPhone,
} from '../../utils/calculations';
import { HorizontalBarChart } from '../../components/charts/Charts';
import {
  Avatar,
  Button,
  Card,
  cn,
  CopyButton,
  EmptyState,
  FilterTabs,
  KeyValueRow,
  KpiCard,
  Modal,
  Reveal,
  SearchInput,
  SectionHeading,
} from '../../components/ui/Primitives';

export function AdminPartnersPage() {
  const {
    allPartners,
    allOrders,
    allPayouts,
    publicSettings,
    partnerSettings,
    togglePartnerStatus,
  } = useApp();

  const [query, setQuery] = useState('');
  const [statusFilter, setStatusFilter] = useState<'all' | 'active' | 'paused'>('all');
  const [selectedUid, setSelectedUid] = useState<string | null>(null);
  const [togglingUid, setTogglingUid] = useState<string | null>(null);

  const duplicatePhones = useMemo(() => computeDuplicatePhones(allOrders), [allOrders]);

  const rows = useMemo(
    () =>
      allPartners.map((partner) => {
        const myOrders = allOrders.filter((o) => o.partnerId === partner.uid);
        const delivered = myOrders.filter(isDeliveredOrder).length;
        const l1Members = allPartners.filter((p) => p.referredByUid === partner.uid);
        const myPayouts = allPayouts.filter((w) => w.partnerId === partner.uid);
        const payout = calcPartnerPayoutSummary(partner, myPayouts);
        const duplicateOrderCount = myOrders.filter(
          (o) => (duplicatePhones.get(normalizeIraqiPhone(o.customerPhone)) ?? 0) > 1,
        ).length;
        return {
          partner,
          ordersCount: myOrders.length,
          delivered,
          teamCount: l1Members.length,
          l1Members,
          duplicateOrderCount,
          payout,
        };
      }),
    [allPartners, allOrders, allPayouts, duplicatePhones],
  );

  const filtered = useMemo(
    () =>
      rows.filter(({ partner }) => {
        if (statusFilter !== 'all' && partner.status !== statusFilter) return false;
        const cleanQ = query.trim().toLowerCase();
        if (!cleanQ) return true;
        return `${partner.displayName} ${partner.phone} ${partner.code} ${partner.gov} ${partner.email}`
          .toLowerCase()
          .includes(cleanQ);
      }),
    [rows, statusFilter, query],
  );

  const totals = useMemo(() => {
    const activeCount = allPartners.filter((p) => p.status === 'active').length;
    const pausedCount = allPartners.filter((p) => p.status === 'paused').length;
    const availableLiability = rows.reduce((sum, r) => sum + r.payout.availableBalance, 0);
    const totalDelivered = rows.reduce((sum, r) => sum + r.delivered, 0);
    return { activeCount, pausedCount, availableLiability, totalDelivered };
  }, [allPartners, rows]);

  const topChart = useMemo(() => {
    const sorted = [...rows].sort((a, b) => b.delivered - a.delivered).slice(0, 6);
    return {
      labels: sorted.map((r) => r.partner.displayName.split(' ')[0]),
      values: sorted.map((r) => r.delivered),
    };
  }, [rows]);

  const selectedRow = useMemo(
    () => (selectedUid ? rows.find((r) => r.partner.uid === selectedUid) ?? null : null),
    [rows, selectedUid],
  );

  const handleToggle = async (p: SalesPartner) => {
    const next = p.status === 'active' ? 'paused' : 'active';
    setTogglingUid(p.uid);
    try {
      await togglePartnerStatus(p.uid, next);
    } finally {
      setTogglingUid(null);
    }
  };

  const originPrefix =
    typeof window !== 'undefined' ? `${window.location.origin}${window.location.pathname}` : '';

  return (
    <div className="space-y-5">
      <SectionHeading
        overline="إدارة شريكات المبيعات"
        title="الشريكات، الأرصدة، وحالة الحسابات"
        desc="تصفحي حسابات شريكات المبيعات، ارتباطات المستوى الأول، الرصيد المتاح للسحب، أو أوقفي/فعّلي أي حساب فوراً."
      />

      <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        <KpiCard
          label="إجمالي الشريكات"
          value={formatNumber(allPartners.length)}
          icon="users"
          tone="plum"
          hint={`${totals.activeCount} نشطة · ${totals.pausedCount} موقوفة`}
        />
        <KpiCard
          label="طلبات الشريكات المسلّمة"
          value={formatNumber(totals.totalDelivered)}
          icon="packageCheck"
          hint="تحصّلت فعلياً"
        />
        <KpiCard
          label="رصيد متاح للسحب"
          value={formatCurrency(totals.availableLiability, publicSettings.currency)}
          icon="handCoins"
          tone="gold"
          hint="التزامات مستحقة"
        />
        <KpiCard
          label="عمولة الطلب الشخصي"
          value={formatCurrency(partnerSettings.commissionPersonal, publicSettings.currency)}
          icon="coins"
          hint={`الفريق: ${formatCurrency(partnerSettings.commissionTeam)}`}
        />
      </div>

      {rows.length > 0 && (
        <Reveal>
          <Card>
            <SectionHeading
              overline="المقارنة"
              title="أكثر الشريكات تسليماً للطلبات"
              className="mb-3"
            />
            <HorizontalBarChart labels={topChart.labels} values={topChart.values} height={190} />
          </Card>
        </Reveal>
      )}

      <Reveal>
        <Card className="space-y-3">
          <SearchInput
            value={query}
            onChange={setQuery}
            placeholder="ابحثي بالاسم / الهاتف / الإيميل / الكود / المحافظة"
          />

          <FilterTabs
            value={statusFilter}
            onChange={(v) => setStatusFilter(v as 'all' | 'active' | 'paused')}
            options={[
              { value: 'all', label: 'الكل', count: allPartners.length },
              { value: 'active', label: 'نشطة', count: totals.activeCount },
              { value: 'paused', label: 'موقوفة', count: totals.pausedCount },
            ]}
          />

          {filtered.length === 0 ? (
            <EmptyState
              text={
                allPartners.length === 0
                  ? 'ماكو شريكات مبيعات مسجّلات لحد هسه.'
                  : 'ماكو شريكة مطابقة للبحث.'
              }
              icon="users"
            />
          ) : (
            <div className="no-bar overflow-x-auto">
              <table className="w-full min-w-[900px] text-right">
                <thead>
                  <tr className="border-b border-sand text-[0.72rem] text-mist">
                    {[
                      'الشريكة',
                      'الكود',
                      'المحافظة',
                      'الطلبات',
                      'المسلّم',
                      'الفريق (L1)',
                      'المتاح للسحب',
                      'النقاط',
                      'الحالة',
                      'إجراء',
                    ].map((col) => (
                      <th key={col} className="px-2 py-2.5 font-semibold">
                        {col}
                      </th>
                    ))}
                  </tr>
                </thead>
                <tbody className="divide-y divide-sand/70">
                  {filtered.map(
                    ({ partner, ordersCount, delivered, teamCount, duplicateOrderCount, payout }) => (
                    <tr
                      key={partner.uid}
                      onClick={() => setSelectedUid(partner.uid)}
                      className="cursor-pointer text-[0.78rem] transition hover:bg-lilac-soft/40"
                    >
                      <td className="px-2 py-3">
                        <span className="flex items-center gap-2.5">
                          <Avatar src={partner.avatar} name={partner.displayName} size={34} />
                          <span>
                            <span className="flex items-center gap-1.5 font-semibold text-plum">
                              {partner.displayName}
                              {duplicateOrderCount > 0 && (
                                <span
                                  title="يوجد تكرار برقم هاتف الزبونة — للمراجعة اليدوية"
                                  className="inline-flex items-center gap-0.5 rounded-full bg-[#fef3c7] px-1.5 py-0.5 text-[0.62rem] text-[#92400e]"
                                >
                                  <AlertTriangle className="size-3" />
                                  مراجعة
                                </span>
                              )}
                            </span>
                            <span className="ltr-inline mark block text-[0.68rem] text-mist">
                              {partner.phone}
                            </span>
                          </span>
                        </span>
                      </td>
                      <td className="mark px-2 py-3 text-[0.72rem] text-orchid-deep">
                        {partner.code}
                      </td>
                      <td className="px-2 py-3 text-plum">{partner.gov}</td>
                      <td className="px-2 py-3 text-mist tabular-nums">
                        {formatNumber(ordersCount)}
                      </td>
                      <td className="px-2 py-3 font-semibold text-[#1f6b45] tabular-nums">
                        {formatNumber(delivered)}
                      </td>
                      <td className="px-2 py-3 text-plum tabular-nums">
                        {formatNumber(teamCount)}
                      </td>
                      <td className="px-2 py-3 font-semibold text-orchid-deep tabular-nums">
                        {formatCurrency(payout.availableBalance, publicSettings.currency)}
                      </td>
                      <td className="px-2 py-3 text-plum tabular-nums">
                        {formatNumber(partner.pointsBalance)}
                      </td>
                      <td className="px-2 py-3">
                        <span
                          className={cn(
                            'chip',
                            partner.status === 'active'
                              ? 'bg-[#dff3e7] text-[#1f6b45]'
                              : 'bg-[#fbe4e9] text-[#a84a5f]',
                          )}
                        >
                          {partner.status === 'active' ? 'نشطة' : 'موقوفة'}
                        </span>
                      </td>
                      <td className="px-2 py-3" onClick={(e) => e.stopPropagation()}>
                        <Button
                          size="sm"
                          variant={partner.status === 'active' ? 'ghost' : 'soft'}
                          disabled={togglingUid === partner.uid}
                          onClick={() => void handleToggle(partner)}
                          icon={
                            partner.status === 'active' ? (
                              <PauseCircle className="size-4 text-[#a84a5f]" />
                            ) : (
                              <PlayCircle className="size-4 text-[#1f6b45]" />
                            )
                          }
                        >
                          {partner.status === 'active' ? 'إيقاف' : 'تفعيل'}
                        </Button>
                      </td>
                    </tr>
                    ),
                  )}
                </tbody>
              </table>
            </div>
          )}
        </Card>
      </Reveal>

      <Modal
        open={Boolean(selectedRow)}
        onClose={() => setSelectedUid(null)}
        wide
        title={selectedRow?.partner.displayName ?? ''}
        subtitle={
          selectedRow
            ? `${selectedRow.partner.code} · انضمت ${formatArabicDate(selectedRow.partner.createdAt)}`
            : ''
        }
        footer={
          selectedRow && (
            <Button
              variant={selectedRow.partner.status === 'active' ? 'ghost' : 'primary'}
              disabled={togglingUid === selectedRow.partner.uid}
              onClick={() => void handleToggle(selectedRow.partner)}
            >
              {selectedRow.partner.status === 'active'
                ? 'إيقاف الحساب مؤقتاً'
                : 'إعادة تفعيل الحساب'}
            </Button>
          )
        }
      >
        {selectedRow && (
          <div className="grid min-w-0 gap-4 sm:grid-cols-2">
            <div className="min-w-0 space-y-3">
              <div className="flex items-center gap-3 rounded-xl bg-shell/70 p-3">
                <Avatar
                  src={selectedRow.partner.avatar}
                  name={selectedRow.partner.displayName}
                  size={54}
                  ring
                />
                <div className="min-w-0 flex-1 text-[0.76rem] leading-relaxed text-plum">
                  <p className="ltr-inline mark">{selectedRow.partner.phone}</p>
                  <p className="ltr-inline break-all text-mist">{selectedRow.partner.email}</p>
                  <p className="text-mist">{selectedRow.partner.gov}</p>
                </div>
              </div>

              <div className="rounded-xl border border-dashed border-lilac bg-lilac-soft/35 p-3">
                <p className="text-[0.7rem] font-semibold text-mist">رابط المتجر الخاص بيها</p>
                <p className="mark ltr-inline mt-1 break-all text-right text-[0.74rem] text-orchid-deep">
                  {`${originPrefix}#/store/${selectedRow.partner.slug}`}
                </p>
                <CopyButton
                  className="mt-2"
                  text={`${originPrefix}#/store/${selectedRow.partner.slug}`}
                  label="نسخ رابط المتجر"
                  variant="ghost"
                />
              </div>

              <div className="rounded-xl border border-sand bg-white/75 p-3">
                <p className="text-[0.7rem] font-semibold text-mist">رابط دعوة الشريكات</p>
                <p className="mark ltr-inline mt-1 break-all text-right text-[0.74rem] text-plum">
                  {`${originPrefix}#/join?invite=${selectedRow.partner.code}`}
                </p>
                <CopyButton
                  className="mt-2"
                  text={`${originPrefix}#/join?invite=${selectedRow.partner.code}`}
                  label="نسخ رابط الدعوة"
                  variant="ghost"
                />
              </div>
            </div>

            <div className="min-w-0">
              <KeyValueRow
                k="الداعية (المستوى الأعلى)"
                v={
                  selectedRow.partner.referredByUid
                    ? allPartners.find((p) => p.uid === selectedRow.partner.referredByUid)
                        ?.displayName ?? selectedRow.partner.referredByUid
                    : 'تسجيل مباشر (بدون داعية)'
                }
              />
              <KeyValueRow k="شريكات فريقها (L1)" v={formatNumber(selectedRow.teamCount)} />
              <KeyValueRow k="إجمالي الطلبات" v={formatNumber(selectedRow.ordersCount)} />
              <KeyValueRow k="الطلبات المسلّمة" v={formatNumber(selectedRow.delivered)} />
              <KeyValueRow
                k="إجمالي العمولات المتحققة"
                v={formatCurrency(selectedRow.payout.totalCredited, publicSettings.currency)}
              />
              <KeyValueRow
                k="المتاح للسحب"
                v={formatCurrency(selectedRow.payout.availableBalance, publicSettings.currency)}
              />
              <KeyValueRow
                k="المحوّل فعلياً"
                v={formatCurrency(selectedRow.payout.paidPayouts, publicSettings.currency)}
              />
              <KeyValueRow k="رصيد النقاط" v={formatNumber(selectedRow.partner.pointsBalance)} />
              <KeyValueRow
                k="مكافآت معتمدة"
                v={formatCurrency(
                  selectedRow.partner.rewardClaimedTotal,
                  publicSettings.currency,
                )}
              />
              <KeyValueRow k="زيارات رابط المتجر" v={formatNumber(selectedRow.partner.visits)} />
              <KeyValueRow
                k="نقرات رابط الدعوة"
                v={formatNumber(selectedRow.partner.inviteVisits ?? 0)}
              />

              {selectedRow.duplicateOrderCount > 0 && (
                <div className="mt-3 flex items-start gap-2 rounded-xl border border-[#f59e0b]/40 bg-[#fef3c7] p-2.5 text-[0.72rem] text-[#92400e]">
                  <AlertTriangle className="mt-0.5 size-4 shrink-0" />
                  <span>
                    ملاحظة مراجعة يدوية: أكو {formatNumber(selectedRow.duplicateOrderCount)} طلب/طلبات
                    بهاتف زبونة مكرر — راجعيها بدون حظر تلقائي.
                  </span>
                </div>
              )}

              {selectedRow.l1Members.length > 0 && (
                <div className="mt-3 rounded-xl border border-sand bg-shell/50 p-3">
                  <p className="mb-1.5 text-[0.72rem] font-semibold text-plum">
                    أعضاء فريقها المباشر (المستوى ١)
                  </p>
                  <ul className="space-y-1 text-[0.74rem]">
                    {selectedRow.l1Members.map((member) => (
                      <li key={member.uid} className="flex items-center justify-between gap-2">
                        <span className="font-medium text-plum">{member.displayName}</span>
                        <span className="text-[0.68rem] text-mist">
                          {member.gov} · {member.status === 'active' ? 'نشطة' : 'موقوفة'}
                        </span>
                      </li>
                    ))}
                  </ul>
                </div>
              )}
            </div>
          </div>
        )}
      </Modal>
    </div>
  );
}
