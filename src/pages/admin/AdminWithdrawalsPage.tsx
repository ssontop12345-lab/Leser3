import { useEffect, useMemo, useState } from 'react';
import { CreditCard, Eye, X } from 'lucide-react';
import { useApp } from '../../context/AppContext';
import type { PayoutRequest, PayoutStatus } from '../../types';
import { formatArabicDate, formatCurrency } from '../../utils/calculations';
import {
  Button,
  Card,
  cn,
  CopyButton,
  EmptyState,
  Field,
  FilterTabs,
  Input,
  KeyValueRow,
  KpiCard,
  Modal,
  Reveal,
  SearchInput,
  SectionHeading,
  Textarea,
} from '../../components/ui/Primitives';

const PAYOUT_STATUSES: PayoutStatus[] = [
  'قيد المراجعة',
  'مقبول',
  'قيد التحويل',
  'تم التحويل',
  'مرفوض',
];

export function AdminWithdrawalsPage() {
  const { allPayouts, publicSettings, updatePayoutStatus, toast } = useApp();
  const [query, setQuery] = useState('');
  const [statusFilter, setStatusFilter] = useState('all');
  const [recipientFilter, setRecipientFilter] = useState<'all' | 'partner' | 'supervisor'>('all');
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [transferRefDraft, setTransferRefDraft] = useState('');
  const [adminNoteDraft, setAdminNoteDraft] = useState('');
  const [transferVerified, setTransferVerified] = useState(false);
  const [updating, setUpdating] = useState(false);

  const filtered = useMemo(
    () =>
      allPayouts
        .filter((w) => (statusFilter === 'all' ? true : w.status === statusFilter))
        .filter((w) =>
          recipientFilter === 'all'
            ? true
            : recipientFilter === 'supervisor'
              ? w.recipientType === 'supervisor'
              : w.recipientType !== 'supervisor',
        )
        .filter((w) => {
          if (!query.trim()) return true;
          return `${w.partnerName} ${w.cardHolder} ${w.cardLast4} ${w.maskedCard} ${w.transferRef ?? ''}`
            .toLowerCase()
            .includes(query.trim().toLowerCase());
        }),
    [allPayouts, statusFilter, recipientFilter, query],
  );

  const sumByStatus = (status: PayoutStatus) =>
    allPayouts.filter((w) => w.status === status).reduce((sum, w) => sum + w.amount, 0);

  const activeRequest: PayoutRequest | null = useMemo(
    () => (selectedId ? allPayouts.find((w) => w.id === selectedId) ?? null : null),
    [allPayouts, selectedId],
  );

  useEffect(() => {
    setTransferRefDraft(activeRequest?.transferRef ?? '');
    setAdminNoteDraft(activeRequest?.adminNote ?? '');
    setTransferVerified(false);
  }, [activeRequest?.id, activeRequest?.transferRef, activeRequest?.adminNote]);

  const handleStatusUpdate = async (
    reqId: string,
    status: PayoutStatus,
    options?: { cardIssueFlag?: boolean },
  ) => {
    if (status === 'مرفوض' && adminNoteDraft.trim().length < 3) {
      toast('لازم تكتب سبب الرفض بوضوح بخانة الملاحظة حتى يظهر للشريكة.', 'warn');
      return;
    }
    if (status === 'تم التحويل' && !transferVerified) {
      toast('لازم تأشر مربع تأكيد إتمام التحويل الفعلي قبل التحديث إلى «تم التحويل».', 'warn');
      return;
    }
    setUpdating(true);
    try {
      const ok = await updatePayoutStatus(
        reqId,
        status,
        transferRefDraft,
        adminNoteDraft,
        options,
      );
      if (ok) setSelectedId(null);
    } finally {
      setUpdating(false);
    }
  };

  return (
    <div className="space-y-5">
      <SectionHeading
        overline="المدفوعات"
        title="طلبات السحب بالماستر كارد"
        desc="التحويل الفعلي يتم يدوياً خارج الموقع على بطاقة الماستر كارد؛ غيّري الحالة إلى «تم التحويل» فقط بعد إتمام الحوالة وتثبيت رقم المرجع."
      />

      <div className="rounded-xl border border-lilac bg-lilac-soft/35 px-4 py-3 text-xs leading-relaxed text-plum">
        تنويه مهم للإدارة: ماكو ربط مصرفي آلي يسحب أموال — التحويل يتم يدوياً من تطبيق أو بوابة الماستر كارد الخاصة بالشركة، وهذه الصفحة لتوثيق الحالة ورقم المرجع وحساب الرصيد الصافي للشريكة بدقة.
      </div>

      <div className="grid grid-cols-2 gap-3 lg:grid-cols-5">
        <KpiCard
          label="قيد المراجعة"
          value={formatCurrency(sumByStatus('قيد المراجعة') + sumByStatus('طلب جديد'), publicSettings.currency)}
          icon="bell"
          tone="plum"
          hint="بانتظار التدقيق"
        />
        <KpiCard
          label="مقبول"
          value={formatCurrency(sumByStatus('مقبول'), publicSettings.currency)}
          icon="badgeCheck"
          hint="جاهز للتحويل"
        />
        <KpiCard
          label="قيد التحويل"
          value={formatCurrency(sumByStatus('قيد التحويل'), publicSettings.currency)}
          icon="refresh"
          hint="جاري التنفيذ المالي"
        />
        <KpiCard
          label="تم التحويل"
          value={formatCurrency(sumByStatus('تم التحويل'), publicSettings.currency)}
          icon="check"
          tone="gold"
          hint="حوالات مكتملة"
        />
        <KpiCard
          label="مرفوضة"
          value={formatCurrency(sumByStatus('مرفوض'), publicSettings.currency)}
          icon="alert"
          hint="انرجع المبلغ للرصيد"
        />
      </div>

      <Reveal>
        <Card className="space-y-3">
          <SearchInput
            value={query}
            onChange={setQuery}
            placeholder="ابحثي باسم الشريكة / اسم حاملة البطاقة / آخر ٤ أرقام"
          />

          <FilterTabs
            value={recipientFilter}
            onChange={(v) => setRecipientFilter(v as typeof recipientFilter)}
            options={[
              { value: 'all', label: 'كل المستفيدين', count: allPayouts.length },
              {
                value: 'partner',
                label: 'شريكات المبيعات',
                count: allPayouts.filter((w) => w.recipientType !== 'supervisor').length,
              },
              {
                value: 'supervisor',
                label: 'مشرفو الاستقطاب',
                count: allPayouts.filter((w) => w.recipientType === 'supervisor').length,
              },
            ]}
          />

          <FilterTabs
            value={statusFilter}
            onChange={setStatusFilter}
            options={[
              { value: 'all', label: 'الكل', count: allPayouts.length },
              ...PAYOUT_STATUSES.map((st) => ({
                value: st,
                label: st,
                count: allPayouts.filter((w) => w.status === st).length,
              })),
            ]}
          />

          {filtered.length === 0 ? (
            <EmptyState text="ماكو طلبات سحب بهذا التصنيف حالياً." icon="wallet" />
          ) : (
            <ul className="space-y-2">
              {filtered.map((wd) => (
                <li key={wd.id} className="rounded-xl border border-sand bg-white/75 p-3">
                  <div className="flex flex-wrap items-center gap-3">
                    <span className="grid size-10 shrink-0 place-items-center rounded-full bg-lilac-soft text-orchid-deep">
                      <CreditCard className="size-5" />
                    </span>

                    <div className="min-w-0 flex-1">
                      <p className="text-[0.84rem] font-semibold text-plum">
                        {wd.partnerName} ·{' '}
                        <span className="text-xs font-medium text-orchid-deep">
                          {wd.recipientType === 'supervisor' ? 'مشرف استقطاب' : 'شريكة مبيعات'}
                        </span>{' '}
                        ·{' '}
                        <span className="ltr-inline mark text-xs font-normal text-mist">
                          {wd.maskedCard}
                        </span>
                      </p>
                      <p className="mt-0.5 text-[0.72rem] text-mist">
                        حاملة البطاقة: {wd.cardHolder} · {formatArabicDate(wd.createdAt)}
                        {wd.transferRef && ` · مرجع: ${wd.transferRef}`}
                        {wd.executedAt ? ` · نُفّذ: ${formatArabicDate(wd.executedAt)}` : ''}
                      </p>
                      {wd.adminNote && (
                        <p className="mt-0.5 text-[0.7rem] text-orchid-deep">
                          {wd.adminNote}
                        </p>
                      )}
                    </div>

                    <p className="font-display text-[1.05rem] text-plum tabular-nums">
                      {formatCurrency(wd.amount, publicSettings.currency)}
                    </p>

                    <span
                      className={cn(
                        'chip text-[0.7rem]',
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

                    <div className="flex flex-wrap gap-2">
                      <Button
                        size="sm"
                        onClick={() => setSelectedId(wd.id)}
                        icon={<Eye className="size-4" />}
                      >
                        مراجعة وإجراء
                      </Button>
                    </div>
                  </div>
                </li>
              ))}
            </ul>
          )}
        </Card>
      </Reveal>

      <Modal
        open={Boolean(activeRequest)}
        onClose={() => setSelectedId(null)}
        title={activeRequest ? `طلب سحب — ${activeRequest.partnerName}` : ''}
        subtitle={
          activeRequest
            ? `${formatCurrency(activeRequest.amount, publicSettings.currency)} · ماستر كارد`
            : ''
        }
        footer={
          activeRequest && (
            <div className="flex flex-wrap gap-2">
              <Button
                size="sm"
                variant="ghost"
                disabled={updating}
                onClick={() => void handleStatusUpdate(activeRequest.id, 'قيد المراجعة')}
              >
                قيد المراجعة
              </Button>
              <Button
                size="sm"
                variant="soft"
                disabled={updating}
                onClick={() => void handleStatusUpdate(activeRequest.id, 'مقبول')}
              >
                قبول الطلب
              </Button>
              <Button
                size="sm"
                variant="soft"
                disabled={updating}
                onClick={() => void handleStatusUpdate(activeRequest.id, 'قيد التحويل')}
              >
                قيد التحويل
              </Button>
              <Button
                size="sm"
                disabled={updating}
                onClick={() => void handleStatusUpdate(activeRequest.id, 'تم التحويل')}
              >
                تأكيد التحويل
              </Button>
              <Button
                size="sm"
                variant="ghost"
                disabled={updating}
                onClick={() =>
                  void handleStatusUpdate(activeRequest.id, 'مرفوض', { cardIssueFlag: true })
                }
                icon={<X className="size-3.5 text-[#a84a5f]" />}
              >
                رفض لخطأ بالبطاقة
              </Button>
              <Button
                size="sm"
                variant="ghost"
                disabled={updating}
                onClick={() =>
                  void handleStatusUpdate(activeRequest.id, 'مرفوض', { cardIssueFlag: false })
                }
              >
                رفض الطلب
              </Button>
            </div>
          )
        }
      >
        {activeRequest && (
          <div className="space-y-3">
            <KeyValueRow
              k="نوع الحساب المستفيد"
              v={activeRequest.recipientType === 'supervisor' ? 'مشرف استقطاب' : 'شريكة مبيعات'}
            />
            <KeyValueRow k="المستفيد" v={activeRequest.partnerName} />
            <KeyValueRow
              k="المبلغ المطلوب"
              v={formatCurrency(activeRequest.amount, publicSettings.currency)}
            />
            <KeyValueRow k="اسم حاملة البطاقة" v={activeRequest.cardHolder} />
            <KeyValueRow
              k="رقم البطاقة المحفوظ"
              v={<span className="ltr-inline">{activeRequest.maskedCard}</span>}
            />
            <KeyValueRow k="تاريخ الطلب" v={formatArabicDate(activeRequest.createdAt)} />
            <KeyValueRow k="الحالة الحالية" v={activeRequest.status} />
            {activeRequest.executedAt ? (
              <KeyValueRow k="تاريخ تنفيذ التحويل" v={formatArabicDate(activeRequest.executedAt)} />
            ) : null}

            <Field label="رقم مرجع الحوالة (مُوصى به عند التحويل)">
              <Input
                value={transferRefDraft}
                onChange={(e) => setTransferRefDraft(e.target.value)}
                placeholder="مثال: MC-2026-8841"
              />
            </Field>

            <Field
              label="ملاحظة الإدارة / سبب الرفض (إلزامي عند الرفض)"
              hint="يظهر للشريكة في محفظتها وإشعاراتها"
            >
              <Textarea
                value={adminNoteDraft}
                onChange={(e) => setAdminNoteDraft(e.target.value)}
                placeholder="مثال: تم التحويل على الماستر كارد بنجاح — أو سبب الرفض بوضوح"
              />
            </Field>

            <label className="flex cursor-pointer items-start gap-2 rounded-xl border border-sand bg-shell/65 p-3 text-xs leading-relaxed text-plum">
              <input
                type="checkbox"
                checked={transferVerified}
                onChange={(e) => setTransferVerified(e.target.checked)}
                className="mt-0.5 size-4 accent-[#7b5ea7]"
              />
              <span>
                أؤكد إتمام التحويل المالي يدوياً خارج النظام وتطابق المبلغ وبطاقة الماستر كارد قبل
                تثبيت الحالة «تم التحويل».
              </span>
            </label>

            <CopyButton
              text={`${activeRequest.partnerName} — ${formatCurrency(activeRequest.amount, publicSettings.currency)} — ${activeRequest.cardHolder} (${activeRequest.maskedCard})`}
              label="نسخ بيانات الحوالة"
              variant="ghost"
            />
          </div>
        )}
      </Modal>
    </div>
  );
}
