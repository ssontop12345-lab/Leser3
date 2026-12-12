import { useEffect, useMemo, useState } from 'react';
import { CreditCard, ShieldAlert, Wallet } from 'lucide-react';
import { useApp } from '../../context/AppContext';
import {
  calcPartnerPayoutSummary,
  computePartnerComputedStats,
  formatArabicDate,
  formatCurrency,
  formatNumber,
  normalizeDateValue,
  toLatinDigits,
  validateMasterCardInput,
} from '../../utils/calculations';
import {
  Button,
  Card,
  cn,
  EmptyState,
  Field,
  FilterTabs,
  Icon,
  Input,
  KeyValueRow,
  KpiCard,
  Modal,
  Reveal,
  SectionHeading,
} from '../../components/ui/Primitives';
import { VerticalBarChart } from '../../components/charts/Charts';

export function PartnerWalletPage() {
  const {
    partnerAccount,
    partnerOrders,
    teamOrders,
    teamMembers,
    partnerLedger,
    partnerPayouts,
    publicSettings,
    partnerSettings,
    requestMasterCardPayout,
    correctPayoutCardDetails,
    markChecklistAction,
  } = useApp();

  useEffect(() => {
    markChecklistAction('viewedEarnings');
  }, [markChecklistAction]);

  const [ledgerFilter, setLedgerFilter] = useState('all');
  const [withdrawModalOpen, setWithdrawModalOpen] = useState(false);
  const [amountInput, setAmountInput] = useState('');
  const [cardHolder, setCardHolder] = useState('');
  const [cardNumber, setCardNumber] = useState('');
  const [cardConfirmChecked, setCardConfirmChecked] = useState(false);
  const [formError, setFormError] = useState('');
  const [submitting, setSubmitting] = useState(false);

  const [fixRequestId, setFixRequestId] = useState<string | null>(null);
  const [fixCardHolder, setFixCardHolder] = useState('');
  const [fixCardNumber, setFixCardNumber] = useState('');
  const [fixConfirmChecked, setFixConfirmChecked] = useState(false);
  const [fixError, setFixError] = useState('');
  const [fixing, setFixing] = useState(false);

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

  const payoutSummary = useMemo(() => {
    if (!partnerAccount) return null;
    return calcPartnerPayoutSummary(partnerAccount, partnerPayouts);
  }, [partnerAccount, partnerPayouts]);

  const filteredLedger = useMemo(
    () =>
      partnerLedger.filter((item) =>
        ledgerFilter === 'all' ? true : item.kind === ledgerFilter,
      ),
    [partnerLedger, ledgerFilter],
  );

  const monthlyEarnings = useMemo(() => {
    const map = new Map<string, number>();
    partnerLedger
      .filter((item) => item.amount > 0)
      .forEach((item) => {
        const d = normalizeDateValue(item.createdAt);
        if (d.getTime() === 0) return;
        const monthKey = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}`;
        map.set(monthKey, (map.get(monthKey) ?? 0) + item.amount);
      });
    const keys = [...map.keys()].sort();
    return {
      labels: keys,
      values: keys.map((k) => map.get(k) ?? 0),
    };
  }, [partnerLedger]);

  if (!partnerAccount || !stats || !payoutSummary) return null;

  const isPaused = partnerAccount.status === 'paused';

  const handleWithdrawSubmit = async () => {
    const parsed = Number(toLatinDigits(amountInput).replace(/[^\d]/g, ''));
    if (!parsed || parsed <= 0) {
      setFormError('اكتبي مبلغ سحب صحيح أكبر من صفر.');
      return;
    }
    if (parsed > payoutSummary.availableBalance) {
      setFormError('المبلغ أكبر من رصيدج المتاح للسحب حالياً.');
      return;
    }
    if (!cardConfirmChecked) {
      setFormError('لازم تأشرين مربع التأكيد على صحة بيانات الماستر كارد قبل الإرسال.');
      return;
    }
    const check = validateMasterCardInput({ cardHolder, cardNumber });
    if (!check.valid) {
      setFormError(check.error ?? 'تأكدي من اسم ورقم الماستر كارد.');
      return;
    }

    setFormError('');
    setSubmitting(true);
    try {
      const ok = await requestMasterCardPayout({
        amount: parsed,
        cardHolder,
        cardNumber,
      });
      if (ok) {
        setWithdrawModalOpen(false);
        setAmountInput('');
        setCardNumber('');
        setCardConfirmChecked(false);
      }
    } finally {
      setSubmitting(false);
    }
  };

  const handleCardCorrectionSubmit = async () => {
    if (!fixRequestId) return;
    if (!fixConfirmChecked) {
      setFixError('لازم تأشرين مربع التأكيد على صحة بيانات الماستر كارد الجديدة.');
      return;
    }
    const check = validateMasterCardInput({
      cardHolder: fixCardHolder,
      cardNumber: fixCardNumber,
    });
    if (!check.valid) {
      setFixError(check.error ?? 'تأكدي من اسم ورقم الماستر كارد.');
      return;
    }

    setFixError('');
    setFixing(true);
    try {
      const ok = await correctPayoutCardDetails(fixRequestId, {
        cardHolder: fixCardHolder,
        cardNumber: fixCardNumber,
      });
      if (ok) {
        setFixRequestId(null);
        setFixCardNumber('');
        setFixConfirmChecked(false);
      }
    } finally {
      setFixing(false);
    }
  };

  const kindLabel: Record<string, string> = {
    personal_commission: 'عمولة شخصية',
    team_commission: 'عمولة فريق',
    reward_payout: 'مكافأة نقاط',
    reversal: 'عكس عمولة',
  };

  const halfAvailable = Math.floor(payoutSummary.availableBalance / 2);

  return (
    <div className="space-y-5">
      <Reveal>
        <Card pad={false} className="panel-dark overflow-hidden p-0">
          <div className="grid gap-4 p-5 sm:grid-cols-[1fr_auto] sm:items-center">
            <div>
              <p className="mark text-[0.66rem] text-lilac">محفظة الأرباح · التحويل بالماستر كارد</p>
              <h1 className="mt-2 text-[1.6rem] leading-tight text-cream">محفظتي والسحب</h1>
              <p className="mt-1.5 text-[0.82rem] text-cream/75">
                المتاح للسحب هسه:{' '}
                <b className="text-lilac">
                  {formatCurrency(payoutSummary.availableBalance, publicSettings.currency)}
                </b>{' '}
                — تكدرين تطلبين سحب أي مبلغ أكبر من صفر بدون حد أدنى.
              </p>
            </div>
            <Button
              size="lg"
              disabled={isPaused || payoutSummary.availableBalance <= 0}
              className="!bg-cream !text-orchid-deep hover:!bg-white disabled:opacity-50"
              onClick={() => {
                setCardHolder(partnerAccount.displayName);
                setAmountInput(String(payoutSummary.availableBalance));
                setCardConfirmChecked(false);
                setFormError('');
                setWithdrawModalOpen(true);
              }}
              icon={<Wallet className="size-5" />}
            >
              طلب سحب بالماستر كارد
            </Button>
          </div>
        </Card>
      </Reveal>

      <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        <KpiCard
          label="الرصيد المتاح للسحب"
          value={formatCurrency(payoutSummary.availableBalance, publicSettings.currency)}
          icon="handCoins"
          tone="gold"
          hint="بعد خصم الطلبات المعلّقة"
        />
        <KpiCard
          label="إجمالي العمولات المتحققة"
          value={formatCurrency(payoutSummary.totalCredited, publicSettings.currency)}
          icon="coins"
          tone="plum"
          hint="شخصي + فريق + مكافآت"
        />
        <KpiCard
          label="عمولات معلّقة بالمسار"
          value={formatCurrency(stats.expectedPersonalCommission, publicSettings.currency)}
          icon="refresh"
          hint="بانتظار التسليم والتحصيل"
        />
        <KpiCard
          label="المحوّل فعلياً"
          value={formatCurrency(payoutSummary.paidPayouts, publicSettings.currency)}
          icon="wallet"
          hint={
            payoutSummary.pendingPayouts > 0
              ? `${formatCurrency(payoutSummary.pendingPayouts)} قيد المراجعة`
              : 'مجموع الحوالات'
          }
        />
      </div>

      <div className="grid gap-4 lg:grid-cols-[1.05fr_0.95fr]">
        <Reveal>
          <Card>
            <SectionHeading overline="سجل الحركات" title="دفتر العمولات والمكافآت" className="mb-3" />
            <FilterTabs
              value={ledgerFilter}
              onChange={setLedgerFilter}
              options={[
                { value: 'all', label: 'الكل', count: partnerLedger.length },
                {
                  value: 'personal_commission',
                  label: 'شخصي',
                  count: partnerLedger.filter((l) => l.kind === 'personal_commission').length,
                },
                {
                  value: 'team_commission',
                  label: 'فريق',
                  count: partnerLedger.filter((l) => l.kind === 'team_commission').length,
                },
                {
                  value: 'reward_payout',
                  label: 'مكافآت',
                  count: partnerLedger.filter((l) => l.kind === 'reward_payout').length,
                },
                {
                  value: 'reversal',
                  label: 'عكس',
                  count: partnerLedger.filter((l) => l.kind === 'reversal').length,
                },
              ]}
              className="mb-3"
            />
            <div className="no-bar max-h-96 space-y-2 overflow-y-auto pl-1">
              {filteredLedger.length === 0 ? (
                <EmptyState text="ماكو حركات مالية بهذا التصنيف بعد." icon="receipt" />
              ) : (
                filteredLedger.map((item) => {
                  const isNegative = item.amount < 0;
                  return (
                    <div
                      key={item.id}
                      className={cn(
                        'flex items-center gap-3 rounded-xl border p-3',
                        isNegative
                          ? 'border-[#eaa9b7]/80 bg-[#fbe4e9]/60'
                          : 'border-[#9bd7b6]/70 bg-[#f2fbf6]',
                      )}
                    >
                      <span
                        className={cn(
                          'grid size-9 shrink-0 place-items-center rounded-full',
                          isNegative
                            ? 'bg-[#fbe4e9] text-[#a84a5f]'
                            : 'bg-[#dff3e7] text-[#1f6b45]',
                        )}
                      >
                        <Icon name={isNegative ? 'alert' : 'check'} className="size-4" />
                      </span>
                      <div className="min-w-0 flex-1">
                        <p className="truncate text-[0.82rem] font-semibold text-plum">
                          {item.reason}
                        </p>
                        <p className="mt-0.5 text-[0.7rem] text-mist">
                          {kindLabel[item.kind] ?? item.kind} · {formatArabicDate(item.createdAt)}
                          {item.pointsDelta !== 0 &&
                            ` · ${item.pointsDelta > 0 ? '+' : ''}${item.pointsDelta} نقطة`}
                        </p>
                      </div>
                      <div className="text-left">
                        <p
                          className={cn(
                            'font-display text-[0.95rem] tabular-nums',
                            isNegative ? 'text-[#a84a5f]' : 'text-[#1f6b45]',
                          )}
                        >
                          {isNegative ? '' : '+'}
                          {formatCurrency(item.amount, publicSettings.currency)}
                        </p>
                      </div>
                    </div>
                  );
                })
              )}
            </div>
          </Card>
        </Reveal>

        <div className="space-y-4">
          <Reveal delay={60}>
            <Card>
              <SectionHeading
                overline="التحصيل الشهري"
                title="العمولات المتحققة شهرياً"
                className="mb-2"
              />
              {monthlyEarnings.labels.length === 0 ? (
                <EmptyState text="ماكو عمولات متحققة بعد حتى يظهر الرسم الشهري." icon="coins" />
              ) : (
                <VerticalBarChart
                  labels={monthlyEarnings.labels}
                  values={monthlyEarnings.values}
                  height={170}
                  color="#bf9b6c"
                />
              )}
            </Card>
          </Reveal>

          <Reveal delay={120}>
            <Card>
              <h3 className="text-lg">ملخّص حسابج</h3>
              <div className="mt-2 space-y-1">
                <KeyValueRow
                  k="عدد طلباتج الشخصية"
                  v={formatNumber(stats.personalOrdersCount)}
                />
                <KeyValueRow k="المسلّم والمحصّل" v={formatNumber(stats.deliveredCount)} />
                <KeyValueRow
                  k="ملغي / مرتجع"
                  v={formatNumber(stats.cancelledOrReturnedCount)}
                />
                <KeyValueRow
                  k="عمولة الفريق المتحققة"
                  v={formatCurrency(stats.earnedTeamCommission, publicSettings.currency)}
                />
                <KeyValueRow
                  k="طلبات سحب قيد المراجعة"
                  v={formatCurrency(payoutSummary.pendingPayouts, publicSettings.currency)}
                />
              </div>
              <p className="mt-3 rounded-xl bg-shell/70 p-3 text-[0.74rem] leading-relaxed text-plum">
                السحب يتم حصراً على بطاقة الماستر كارد ومراجعته وتحويله يكون يدوياً من الإدارة
                (الموقع ما يخصم أو يحوّل آلياً)، وما يُحفظ بالنظام غير آخر ٤ أرقام فقط.
              </p>
            </Card>
          </Reveal>
        </div>
      </div>

      <Reveal>
        <Card>
          <SectionHeading overline="سجل السحب" title="طلبات التحويل للماستر كارد" className="mb-3" />
          {partnerPayouts.length === 0 ? (
            <EmptyState text="ماكو طلبات سحب مقدّمة لحد هسه." icon="wallet" />
          ) : (
            <ul className="space-y-2">
              {partnerPayouts.map((wd) => (
                <li
                  key={wd.id}
                  className="flex flex-wrap items-center gap-3 rounded-xl border border-sand bg-white/75 p-3"
                >
                  <span className="grid size-9 place-items-center rounded-full bg-lilac-soft text-orchid-deep">
                    <CreditCard className="size-4" />
                  </span>
                  <div className="min-w-0 flex-1">
                    <p className="text-[0.84rem] font-semibold text-plum">
                      {formatCurrency(wd.amount, publicSettings.currency)} ·{' '}
                      <span className="ltr-inline mark text-xs font-normal text-mist">
                        {wd.maskedCard}
                      </span>
                    </p>
                    <p className="mt-0.5 text-[0.72rem] text-mist">
                      {wd.cardHolder} · {formatArabicDate(wd.createdAt)}
                      {wd.transferRef && ` · مرجع التحويل: ${wd.transferRef}`}
                      {wd.executedAt ? ` · نُفّذ ${formatArabicDate(wd.executedAt)}` : ''}
                    </p>
                    {wd.adminNote && (
                      <p
                        className={cn(
                          'mt-0.5 text-[0.74rem] font-medium',
                          wd.status === 'مرفوض' || wd.cardIssueFlag
                            ? 'text-[#a84a5f]'
                            : 'text-orchid-deep',
                        )}
                      >
                        {wd.status === 'مرفوض' ? 'سبب الرفض: ' : 'ملاحظة الإدارة: '}
                        {wd.adminNote}
                      </p>
                    )}
                    {wd.cardIssueFlag && wd.status !== 'تم التحويل' && (
                      <div className="mt-2 flex flex-wrap items-center gap-2">
                        <Button
                          size="sm"
                          variant="soft"
                          onClick={() => {
                            setFixRequestId(wd.id);
                            setFixCardHolder(wd.cardHolder);
                            setFixCardNumber('');
                            setFixConfirmChecked(false);
                            setFixError('');
                          }}
                        >
                          تصحيح بيانات البطاقة
                        </Button>
                        <span className="text-[0.7rem] text-[#a84a5f]">
                          الطلب يحتاج تعديل بيانات الماستر كارد حتى ينعاد تفعيله للمراجعة.
                        </span>
                      </div>
                    )}
                  </div>
                  <span
                    className={cn(
                      'chip',
                      wd.status === 'تم التحويل' && 'bg-[#dff3e7] text-[#1f6b45]',
                      wd.status === 'قيد التحويل' && 'bg-[#faf0d8] text-[#8a6616]',
                      wd.status === 'مقبول' && 'bg-[#dff1eb] text-[#2f7d68]',
                      wd.status === 'قيد المراجعة' && 'bg-[#e4e8fa] text-[#43539a]',
                      wd.status === 'طلب جديد' && 'bg-lilac-soft text-orchid-deep',
                      wd.status === 'مرفوض' && 'bg-[#fbe4e9] text-[#a84a5f]',
                    )}
                  >
                    {wd.status}
                  </span>
                </li>
              ))}
            </ul>
          )}
        </Card>
      </Reveal>

      <Modal
        open={withdrawModalOpen}
        onClose={() => setWithdrawModalOpen(false)}
        title="طلب سحب الأرباح بالماستر كارد"
        subtitle={`المتاح حالياً: ${formatCurrency(payoutSummary.availableBalance, publicSettings.currency)}`}
        footer={
          <div className="flex flex-wrap gap-2">
            <Button
              className="flex-1 sm:flex-initial"
              disabled={submitting || isPaused}
              onClick={handleWithdrawSubmit}
              icon={<Icon name="send" className="size-4" />}
            >
              {submitting ? 'دا نرسل الطلب...' : 'إرسال طلب السحب'}
            </Button>
            <Button variant="ghost" onClick={() => setWithdrawModalOpen(false)}>
              إلغاء
            </Button>
          </div>
        }
      >
        <div className="space-y-3">
          <div className="grid gap-2 sm:grid-cols-2">
            {[
              { label: `نصف المتاح (${formatCurrency(halfAvailable, publicSettings.currency)})`, value: halfAvailable },
              { label: `كل المتاح (${formatCurrency(payoutSummary.availableBalance, publicSettings.currency)})`, value: payoutSummary.availableBalance },
            ].map((preset, idx) => (
              <button
                key={idx}
                type="button"
                disabled={preset.value <= 0 || preset.value > payoutSummary.availableBalance}
                onClick={() => {
                  setAmountInput(String(preset.value));
                  setFormError('');
                }}
                className={cn(
                  'cursor-pointer rounded-xl border p-2.5 text-[0.78rem] transition disabled:opacity-40',
                  Number(amountInput) === preset.value
                    ? 'border-orchid bg-lilac-soft text-orchid-deep'
                    : 'border-sand bg-white/70 text-plum hover:border-lilac',
                )}
              >
                {preset.label}
              </button>
            ))}
          </div>

          <Field
            label="المبلغ المطلوب (د.ع)"
            required
            hint="ماكو حد أدنى — أي مبلغ أكبر من صفر ضمن رصيدج المتاح"
          >
            <Input
              value={amountInput}
              onChange={(e) => {
                setAmountInput(e.target.value);
                setFormError('');
              }}
              inputMode="numeric"
              placeholder="مثال: 7000"
            />
          </Field>

          <Field label="الاسم المكتوب على بطاقة الماستر كارد" required>
            <Input
              value={cardHolder}
              onChange={(e) => {
                setCardHolder(e.target.value);
                setFormError('');
              }}
              placeholder="الاسم الكامل كما في البطاقة"
            />
          </Field>

          <Field label="رقم بطاقة الماستر كارد (١٦ رقم)" required>
            <Input
              value={cardNumber}
              onChange={(e) => {
                setCardNumber(e.target.value);
                setFormError('');
              }}
              inputMode="numeric"
              maxLength={19}
              className="ltr-inline text-right"
              placeholder="5297 XXXX XXXX XXXX"
            />
          </Field>

          <div className="flex items-start gap-2 rounded-xl border border-[#e6cf95] bg-[#faf0d8]/70 p-3 text-[0.74rem] leading-relaxed text-plum">
            <ShieldAlert className="mt-0.5 size-4 shrink-0 text-[#8a6616]" />
            <div>
              <b>تنبيه أمان مهم:</b> نطلب اسم صاحبة البطاقة ورقم الماستر كارد (١٦ رقم) فقط للتحويل،
              ويُحفظ بالنظام آخر ٤ أرقام فقط. لا نطلب نهائياً رمز الأمان CVV أو تاريخ الانتهاء أو
              الرمز السري PIN أو OTP.
            </div>
          </div>

          <label className="flex cursor-pointer items-start gap-2.5 rounded-xl border border-sand bg-shell/65 p-3 text-[0.76rem] leading-relaxed text-plum">
            <input
              type="checkbox"
              checked={cardConfirmChecked}
              onChange={(e) => {
                setCardConfirmChecked(e.target.checked);
                setFormError('');
              }}
              className="mt-0.5 size-4 accent-[#7b5ea7]"
            />
            <span>
              أؤكد أن رقم بطاقة الماستر كارد واسم صاحبة البطاقة صحيحان ومطابقان، وأتحمل مسؤولية أي
              خطأ بالبيانات.
            </span>
          </label>

          {formError && (
            <p className="rounded-xl border border-[#eaa9b7] bg-[#fbe4e9] px-3 py-2 text-xs font-medium text-[#8d3c50]">
              {formError}
            </p>
          )}
        </div>
      </Modal>

      <Modal
        open={Boolean(fixRequestId)}
        onClose={() => setFixRequestId(null)}
        title="تصحيح بيانات الماستر كارد"
        subtitle="ينحفظ الاسم وآخر ٤ أرقام فقط ويرجع الطلب للمراجعة بدون ما يضيع رصيدج"
        footer={
          <div className="flex flex-wrap gap-2">
            <Button
              className="flex-1 sm:flex-initial"
              disabled={fixing}
              onClick={() => void handleCardCorrectionSubmit()}
            >
              {fixing ? 'دا نحفظ التعديل...' : 'حفظ التصحيح وإرجاع للمراجعة'}
            </Button>
            <Button variant="ghost" onClick={() => setFixRequestId(null)}>
              إلغاء
            </Button>
          </div>
        }
      >
        <div className="space-y-3">
          <Field label="الاسم المكتوب على بطاقة الماستر كارد" required>
            <Input
              value={fixCardHolder}
              onChange={(e) => {
                setFixCardHolder(e.target.value);
                setFixError('');
              }}
              placeholder="الاسم الكامل كما في البطاقة"
            />
          </Field>

          <Field label="رقم بطاقة الماستر كارد الصحيح (١٦ رقم)" required>
            <Input
              value={fixCardNumber}
              onChange={(e) => {
                setFixCardNumber(e.target.value);
                setFixError('');
              }}
              inputMode="numeric"
              maxLength={19}
              className="ltr-inline text-right"
              placeholder="5297 XXXX XXXX XXXX"
            />
          </Field>

          <label className="flex cursor-pointer items-start gap-2.5 rounded-xl border border-sand bg-shell/65 p-3 text-[0.76rem] leading-relaxed text-plum">
            <input
              type="checkbox"
              checked={fixConfirmChecked}
              onChange={(e) => {
                setFixConfirmChecked(e.target.checked);
                setFixError('');
              }}
              className="mt-0.5 size-4 accent-[#7b5ea7]"
            />
            <span>
              أؤكد أن رقم بطاقة الماستر كارد واسم صاحبة البطاقة صحيحان ومطابقان، وأتحمل مسؤولية أي
              خطأ بالبيانات.
            </span>
          </label>

          {fixError && (
            <p className="rounded-xl border border-[#eaa9b7] bg-[#fbe4e9] px-3 py-2 text-xs font-medium text-[#8d3c50]">
              {fixError}
            </p>
          )}
        </div>
      </Modal>
    </div>
  );
}
