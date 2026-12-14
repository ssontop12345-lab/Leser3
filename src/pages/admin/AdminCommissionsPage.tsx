import { useMemo, useState } from 'react';
import { Check, X } from 'lucide-react';
import { useApp } from '../../context/AppContext';
import type { LedgerKind } from '../../types';
import { formatArabicDate, formatCurrency, formatNumber } from '../../utils/calculations';
import {
  Button,
  Card,
  cn,
  EmptyState,
  FilterTabs,
  Input,
  KpiCard,
  Reveal,
  SectionHeading,
  Select,
} from '../../components/ui/Primitives';

const KIND_LABEL: Record<LedgerKind, string> = {
  personal_commission: 'عمولة شخصية',
  team_commission: 'عمولة فريق (L1)',
  supervisor_commission: 'عمولة مشرف استقطاب',
  supervisor_reversal: 'عكس عمولة مشرف',
  reward_payout: 'مكافأة نقاط',
  reversal: 'عكس عمولة',
};

export function AdminCommissionsPage() {
  const {
    allLedger,
    allRewardRequests,
    allPartners,
    allSupervisors,
    publicSettings,
    reviewRewardRequest,
  } = useApp();

  const [partnerFilter, setPartnerFilter] = useState('all');
  const [kindFilter, setKindFilter] = useState('all');
  const [noteById, setNoteById] = useState<Record<string, string>>({});
  const [reviewingId, setReviewingId] = useState<string | null>(null);

  const partnerNameByUid = useMemo(() => {
    const map = new Map<string, string>();
    allPartners.forEach((p) => map.set(p.uid, p.displayName));
    allSupervisors.forEach((s) => {
      if (!map.has(s.uid)) map.set(s.uid, `${s.displayName} (مشرف)`);
    });
    return map;
  }, [allPartners, allSupervisors]);

  const filteredLedger = useMemo(
    () =>
      allLedger
        .filter((l) => (partnerFilter === 'all' ? true : l.partnerId === partnerFilter))
        .filter((l) => (kindFilter === 'all' ? true : l.kind === kindFilter)),
    [allLedger, partnerFilter, kindFilter],
  );

  const summary = useMemo(() => {
    const personal = allLedger
      .filter((l) => l.kind === 'personal_commission')
      .reduce((sum, l) => sum + l.amount, 0);
    const team = allLedger
      .filter((l) => l.kind === 'team_commission')
      .reduce((sum, l) => sum + l.amount, 0);
    const supervisor = allLedger
      .filter((l) => l.kind === 'supervisor_commission')
      .reduce((sum, l) => sum + l.amount, 0);
    const rewards = allLedger
      .filter((l) => l.kind === 'reward_payout')
      .reduce((sum, l) => sum + l.amount, 0);
    const reversals = allLedger
      .filter((l) => l.kind === 'reversal' || l.kind === 'supervisor_reversal')
      .reduce((sum, l) => sum + Math.abs(l.amount), 0);
    return { personal, team, supervisor, rewards, reversals };
  }, [allLedger]);

  const handleRewardDecision = async (requestId: string, decision: 'approved' | 'rejected') => {
    setReviewingId(requestId);
    try {
      await reviewRewardRequest(requestId, decision, noteById[requestId] ?? '');
    } finally {
      setReviewingId(null);
    }
  };

  return (
    <div className="space-y-5">
      <SectionHeading
        overline="المالية والمكافآت"
        title="سجل العمولات وطلبات المكافآت"
        desc="مراجعة كل الحركات المالية اللي تسجّلت تلقائياً عند تسليم الطلبات، والموافقة أو الرفض على طلبات صرف مكافآت النقاط."
      />

      <div className="grid grid-cols-2 gap-3 lg:grid-cols-5">
        <KpiCard
          label="عمولات شخصية مسجّلة"
          value={formatCurrency(summary.personal, publicSettings.currency)}
          icon="handCoins"
          tone="plum"
        />
        <KpiCard
          label="عمولات فريق (L1)"
          value={formatCurrency(summary.team, publicSettings.currency)}
          icon="users"
          tone="gold"
        />
        <KpiCard
          label="عمولات مشرفي الاستقطاب"
          value={formatCurrency(summary.supervisor, publicSettings.currency)}
          icon="badgeCheck"
        />
        <KpiCard
          label="مكافآت معتمدة"
          value={formatCurrency(summary.rewards, publicSettings.currency)}
          icon="trophy"
        />
        <KpiCard
          label="عكوسات (إلغاء/ارتجاع)"
          value={formatCurrency(summary.reversals, publicSettings.currency)}
          icon="alert"
        />
      </div>

      <div className="grid gap-4 lg:grid-cols-[1.2fr_0.8fr]">
        <Reveal>
          <Card className="space-y-3">
            <SectionHeading overline="دفتر الأستاذ" title="الحركات المالية" className="mb-1" />
            <div className="flex flex-col gap-3 sm:flex-row">
              <Select
                value={partnerFilter}
                onChange={(e) => setPartnerFilter(e.target.value)}
                className="sm:w-52"
              >
                <option value="all">كل الشريكات والمشرفين</option>
                {allPartners.map((p) => (
                  <option key={p.uid} value={p.uid}>
                    {p.displayName}
                  </option>
                ))}
                {allSupervisors
                  .filter((s) => !allPartners.some((p) => p.uid === s.uid))
                  .map((s) => (
                    <option key={s.uid} value={s.uid}>
                      {s.displayName} (مشرف)
                    </option>
                  ))}
              </Select>

              <FilterTabs
                value={kindFilter}
                onChange={setKindFilter}
                options={[
                  { value: 'all', label: 'الكل', count: allLedger.length },
                  { value: 'personal_commission', label: 'شخصي' },
                  { value: 'team_commission', label: 'فريق' },
                  { value: 'supervisor_commission', label: 'مشرف' },
                  { value: 'supervisor_reversal', label: 'عكس مشرف' },
                  { value: 'reward_payout', label: 'مكافآت' },
                  { value: 'reversal', label: 'عكس' },
                ]}
                className="flex-1"
              />
            </div>

            {filteredLedger.length === 0 ? (
              <EmptyState text="ماكو حركات مالية مطابقة حالياً." icon="handCoins" />
            ) : (
              <div className="no-bar max-h-[30rem] overflow-y-auto pl-1">
                <table className="w-full min-w-[680px] text-right">
                  <thead className="sticky top-0 bg-cream/95 backdrop-blur">
                    <tr className="border-b border-sand text-[0.7rem] text-mist">
                      {['الشريكة', 'النوع', 'البيان', 'المبلغ', 'النقاط', 'التاريخ'].map((col) => (
                        <th key={col} className="px-2 py-2 font-semibold">
                          {col}
                        </th>
                      ))}
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-sand/70">
                    {filteredLedger.map((item) => {
                      const isNeg = item.amount < 0;
                      return (
                        <tr key={item.id} className="text-[0.76rem]">
                          <td className="px-2 py-2.5 font-semibold text-plum">
                            {partnerNameByUid.get(item.partnerId) ?? item.partnerId}
                          </td>
                          <td className="px-2 py-2.5">
                            <span
                              className={cn(
                                'chip text-[0.68rem]',
                                isNeg
                                  ? 'bg-[#fbe4e9] text-[#a84a5f]'
                                  : 'bg-lilac-soft text-orchid-deep',
                              )}
                            >
                              {KIND_LABEL[item.kind] ?? item.kind}
                            </span>
                          </td>
                          <td className="px-2 py-2.5 text-mist">{item.reason}</td>
                          <td
                            className={cn(
                              'px-2 py-2.5 font-semibold tabular-nums',
                              isNeg ? 'text-[#a84a5f]' : 'text-[#1f6b45]',
                            )}
                          >
                            {isNeg ? '' : '+'}
                            {formatCurrency(item.amount, publicSettings.currency)}
                          </td>
                          <td className="px-2 py-2.5 text-plum tabular-nums">
                            {item.pointsDelta !== 0
                              ? `${item.pointsDelta > 0 ? '+' : ''}${item.pointsDelta}`
                              : '—'}
                          </td>
                          <td className="px-2 py-2.5 text-mist">
                            {formatArabicDate(item.createdAt)}
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            )}
          </Card>
        </Reveal>

        <Reveal delay={80}>
          <Card className="space-y-3">
            <SectionHeading
              overline="طلبات المكافآت"
              title={`اعتماد أو رفض (${formatNumber(allRewardRequests.filter((r) => r.status === 'pending').length)} معلّق)`}
              className="mb-1"
            />
            {allRewardRequests.length === 0 ? (
              <EmptyState text="ماكو طلبات مكافأة مقدّمة بعد." icon="trophy" />
            ) : (
              <ul className="space-y-2.5">
                {allRewardRequests.map((req) => (
                  <li key={req.id} className="rounded-xl border border-sand bg-white/75 p-3">
                    <div className="flex items-start justify-between gap-2">
                      <div>
                        <p className="text-[0.84rem] font-semibold text-plum">{req.partnerName}</p>
                        <p className="text-[0.74rem] text-orchid-deep tabular-nums">
                          {formatNumber(req.tierPoints)} نقطة ←{' '}
                          {formatCurrency(req.rewardAmount, publicSettings.currency)}
                        </p>
                      </div>
                      <span
                        className={cn(
                          'chip text-[0.68rem]',
                          req.status === 'approved' && 'bg-[#dff3e7] text-[#1f6b45]',
                          req.status === 'pending' && 'bg-[#faf0d8] text-[#8a6616]',
                          req.status === 'rejected' && 'bg-[#fbe4e9] text-[#a84a5f]',
                        )}
                      >
                        {req.status === 'approved'
                          ? 'تمت الموافقة'
                          : req.status === 'pending'
                            ? 'بانتظار الإدارة'
                            : 'مرفوض'}
                      </span>
                    </div>
                    <p className="mt-1 text-[0.7rem] text-mist">{formatArabicDate(req.createdAt)}</p>
                    {req.adminNote && (
                      <p className="mt-1 text-[0.72rem] text-plum">ملاحظة: {req.adminNote}</p>
                    )}

                    {req.status === 'pending' && (
                      <div className="mt-2.5 space-y-2">
                        <Input
                          value={noteById[req.id] ?? ''}
                          onChange={(e) =>
                            setNoteById((prev) => ({ ...prev, [req.id]: e.target.value }))
                          }
                          placeholder="ملاحظة اختيارية للشريكة..."
                          className="!py-1.5 !text-xs"
                        />
                        <div className="flex gap-2">
                          <Button
                            size="sm"
                            disabled={reviewingId === req.id}
                            onClick={() => void handleRewardDecision(req.id, 'approved')}
                            icon={<Check className="size-3.5" />}
                          >
                            موافقة وصرف
                          </Button>
                          <Button
                            size="sm"
                            variant="ghost"
                            disabled={reviewingId === req.id}
                            onClick={() => void handleRewardDecision(req.id, 'rejected')}
                            icon={<X className="size-3.5 text-[#a84a5f]" />}
                          >
                            رفض
                          </Button>
                        </div>
                      </div>
                    )}
                  </li>
                ))}
              </ul>
            )}
          </Card>
        </Reveal>
      </div>
    </div>
  );
}
