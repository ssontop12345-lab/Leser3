import { useEffect, useMemo, useState } from 'react';
import { AlertTriangle, Download, MessageCircle, PhoneCall, Printer } from 'lucide-react';
import {
  NEXT_ORDER_STATUS,
  ORDER_SOURCES,
  ORDER_STATUS_META,
  ORDER_STATUSES,
} from '../../data/seed';
import { useApp } from '../../context/AppContext';
import type { Order, OrderStatus, SourceType } from '../../types';
import {
  computeDuplicatePhones,
  formatArabicDate,
  formatCurrency,
  formatNumber,
  normalizeIraqiPhone,
} from '../../utils/calculations';
import { OrdersTable } from '../../components/OrdersTable';
import {
  Button,
  Card,
  Field,
  FilterTabs,
  Icon,
  Input,
  KeyValueRow,
  KpiCard,
  Modal,
  Reveal,
  SectionHeading,
  Select,
  StatusBadge,
  Textarea,
} from '../../components/ui/Primitives';

export function AdminOrdersPage() {
  const {
    allOrders,
    allPartners,
    publicSettings,
    partnerSettings,
    privateSettings,
    updateOrderStatus,
    updateOrderAdminNote,
    correctOrderSource,
    toast,
  } = useApp();

  const [selectedOrderId, setSelectedOrderId] = useState<string | null>(null);
  const [sourceFilter, setSourceFilter] = useState<string>('all');
  const [adminNoteDraft, setAdminNoteDraft] = useState('');
  const [savingStatus, setSavingStatus] = useState(false);
  const [editingSource, setEditingSource] = useState(false);
  const [srcTypeDraft, setSrcTypeDraft] = useState<SourceType>('website');
  const [partnerIdDraft, setPartnerIdDraft] = useState<string>('');
  const [srcReasonDraft, setSrcReasonDraft] = useState('');
  const [savingSource, setSavingSource] = useState(false);

  const partnerNamesById = useMemo(() => {
    const map = new Map<string, string>();
    allPartners.forEach((p) => map.set(p.uid, p.displayName));
    return map;
  }, [allPartners]);

  const duplicatePhones = useMemo(() => computeDuplicatePhones(allOrders), [allOrders]);

  const filteredOrders = useMemo(
    () =>
      sourceFilter === 'all'
        ? allOrders
        : allOrders.filter((o) => o.sourceType === sourceFilter),
    [allOrders, sourceFilter],
  );

  const activeModalOrder = useMemo(
    () => (selectedOrderId ? allOrders.find((o) => o.id === selectedOrderId) ?? null : null),
    [allOrders, selectedOrderId],
  );

  useEffect(() => {
    setAdminNoteDraft(activeModalOrder?.adminNote ?? '');
    setEditingSource(false);
    setSrcTypeDraft(activeModalOrder?.sourceType ?? 'website');
    setPartnerIdDraft(activeModalOrder?.partnerId ?? '');
    setSrcReasonDraft('');
  }, [activeModalOrder?.id, activeModalOrder?.adminNote, activeModalOrder?.sourceType, activeModalOrder?.partnerId]);

  const metrics = useMemo(() => {
    const delivered = filteredOrders.filter((o) => o.status === 'delivered');
    return {
      total: filteredOrders.length,
      cod: delivered.reduce((sum, o) => sum + o.totalAmount, 0),
      open: filteredOrders.filter((o) =>
        ['new', 'awaiting_confirm', 'confirmed', 'preparing', 'shipped'].includes(o.status),
      ).length,
      lost: filteredOrders.filter((o) => ['cancelled', 'returned'].includes(o.status)).length,
    };
  }, [filteredOrders]);

  const exportCsv = () => {
    const headers = [
      'orderCode',
      'customerName',
      'customerPhone',
      'gov',
      'area',
      'landmark',
      'qty',
      'totalAmount',
      'status',
      'source',
      'createdAt',
    ];
    const rows = filteredOrders.map((o) =>
      [
        o.orderCode,
        o.customerName,
        o.customerPhone,
        o.gov,
        o.area,
        o.landmark,
        o.qty,
        o.totalAmount,
        ORDER_STATUS_META[o.status].label,
        `${ORDER_SOURCES[o.sourceType]?.label ?? 'الموقع'} (${o.sourceCode})`,
        formatArabicDate(o.createdAt),
      ]
        .map((cell) => `"${String(cell).replace(/"/g, '""')}"`)
        .join(','),
    );
    const blob = new Blob([`\uFEFF${[headers.join(','), ...rows].join('\n')}`], {
      type: 'text/csv;charset=utf-8',
    });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = `laser-beauty-3-orders-${filteredOrders.length}.csv`;
    link.click();
    URL.revokeObjectURL(url);
    toast(`تصدّر ${filteredOrders.length} طلب بصيغة CSV.`);
  };

  const changeOrderStatus = async (order: Order, nextStatus: OrderStatus) => {
    setSavingStatus(true);
    try {
      await updateOrderStatus(order.id, nextStatus, adminNoteDraft);
    } finally {
      setSavingStatus(false);
    }
  };

  const handleSaveSourceCorrection = async (order: Order) => {
    const cleanReason = srcReasonDraft.trim();
    if (!cleanReason) {
      toast('اكتبي سبب تصحيح مصدر الطلب لتوثيقه بسجل المراجعة.', 'warn');
      return;
    }
    if (srcTypeDraft === 'partner_link' && !partnerIdDraft) {
      toast('اختاري الشريكة المرتبطة أو غيّري المصدر لـ «الموقع المباشر».', 'warn');
      return;
    }
    setSavingSource(true);
    try {
      const ok = await correctOrderSource(order.id, {
        sourceType: srcTypeDraft,
        partnerId: partnerIdDraft || null,
        reason: cleanReason,
      });
      if (ok) {
        setEditingSource(false);
        setSrcReasonDraft('');
      }
    } finally {
      setSavingSource(false);
    }
  };

  const formatSummary = (order: Order) =>
    [
      `طلب ${order.orderCode}`,
      `الزبونة: ${order.customerName}`,
      `الهاتف: ${order.customerPhone}${order.altPhone ? ` / بديل: ${order.altPhone}` : ''}`,
      `العنوان: ${order.gov} — ${order.area} — ${order.landmark}`,
      `الكمية: ${order.qty}`,
      `الإجمالي: ${formatCurrency(order.totalAmount, publicSettings.currency)} (الدفع عند الاستلام)`,
      `الحالة: ${ORDER_STATUS_META[order.status].label}`,
      `المصدر: ${order.sourceLabel} (${order.sourceCode})`,
    ].join('\n');

  const sourceKeys = Object.keys(ORDER_SOURCES) as SourceType[];
  const activeDupeCount = activeModalOrder
    ? duplicatePhones.get(normalizeIraqiPhone(activeModalOrder.customerPhone)) ?? 0
    : 0;

  return (
    <div className="space-y-5">
      <SectionHeading
        overline="إدارة الطلبات"
        title="متابعة وتحديث كل الطلبات"
        desc="تحديث الطلب إلى «تم التسليم والتحصيل» يضيف العمولة والنقاط مرة وحدة فقط؛ والإلغاء أو الإرجاع بعد التسليم يعكسها تلقائياً."
        action={
          <div className="flex gap-2">
            <Button
              size="sm"
              variant="ghost"
              onClick={exportCsv}
              icon={<Download className="size-4" />}
            >
              تصدير CSV
            </Button>
            <Button
              size="sm"
              variant="ghost"
              onClick={() => window.print()}
              icon={<Printer className="size-4" />}
            >
              طباعة
            </Button>
          </div>
        }
      />

      <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        <KpiCard
          label="الطلبات المعروضة"
          value={formatNumber(metrics.total)}
          icon="receipt"
          tone="plum"
          hint={
            sourceFilter === 'all'
              ? 'كل المصادر'
              : ORDER_SOURCES[sourceFilter as SourceType].label
          }
        />
        <KpiCard
          label="مبلغ محصّل (COD)"
          value={formatCurrency(metrics.cod, publicSettings.currency)}
          icon="coins"
          hint="المسلّمة فقط"
        />
        <KpiCard
          label="طلبات بالمسار"
          value={formatNumber(metrics.open)}
          icon="refresh"
          hint="جديد إلى مشحون"
        />
        <KpiCard
          label="ملغي / مرتجع"
          value={formatNumber(metrics.lost)}
          icon="alert"
          hint="بدون عمولة"
        />
      </div>

      <Reveal>
        <Card>
          <FilterTabs
            value={sourceFilter}
            onChange={setSourceFilter}
            options={[
              { value: 'all', label: 'كل المصادر', count: allOrders.length },
              ...sourceKeys.map((key) => ({
                value: key,
                label: ORDER_SOURCES[key].label,
                count: allOrders.filter((o) => o.sourceType === key).length,
              })),
            ]}
            className="mb-3"
          />
          <OrdersTable
            rows={filteredOrders}
            partnerNamesById={partnerNamesById}
            duplicatePhones={duplicatePhones}
            showPartner
            showEditor
            onRowClick={(o) => setSelectedOrderId(o.id)}
          />
        </Card>
      </Reveal>

      <Modal
        open={Boolean(activeModalOrder)}
        onClose={() => setSelectedOrderId(null)}
        wide
        title={activeModalOrder ? `طلب ${activeModalOrder.orderCode}` : ''}
        subtitle={
          activeModalOrder
            ? `${activeModalOrder.customerName} · ${formatArabicDate(activeModalOrder.createdAt)} · ${formatCurrency(activeModalOrder.totalAmount, publicSettings.currency)}`
            : ''
        }
        footer={
          activeModalOrder && (
            <div className="flex flex-wrap gap-2">
              {NEXT_ORDER_STATUS[activeModalOrder.status] && (
                <Button
                  disabled={savingStatus}
                  onClick={() =>
                    void changeOrderStatus(
                      activeModalOrder,
                      NEXT_ORDER_STATUS[activeModalOrder.status]!,
                    )
                  }
                  icon={<Icon name="check" className="size-4" />}
                >
                  نقل إلى «
                  {ORDER_STATUS_META[NEXT_ORDER_STATUS[activeModalOrder.status]!].label}»
                </Button>
              )}
              {activeModalOrder.status !== 'cancelled' && (
                <Button
                  variant="soft"
                  disabled={savingStatus}
                  onClick={() => void changeOrderStatus(activeModalOrder, 'cancelled')}
                >
                  إلغاء الطلب
                </Button>
              )}
              {activeModalOrder.status !== 'returned' && (
                <Button
                  variant="ghost"
                  disabled={savingStatus}
                  onClick={() => void changeOrderStatus(activeModalOrder, 'returned')}
                >
                  تسجيل مرتجع
                </Button>
              )}
              <a
                href={`tel:${activeModalOrder.customerPhone.replace(/\s/g, '')}`}
                className="btn btn-ghost px-4 py-2.5 text-[0.82rem]"
              >
                <PhoneCall className="size-4" />
                اتصال
              </a>
              <a
                href={`https://wa.me/964${activeModalOrder.customerPhone.replace(/\D/g, '').replace(/^0/, '')}`}
                target="_blank"
                rel="noopener noreferrer"
                className="btn btn-ghost px-4 py-2.5 text-[0.82rem]"
              >
                <MessageCircle className="size-4" />
                واتساب
              </a>
            </div>
          )
        }
      >
        {activeModalOrder && (
          <div className="grid min-w-0 gap-4 sm:grid-cols-2">
            <div className="min-w-0">
              <h4 className="mb-1 text-sm font-semibold text-plum">بيانات الزبونة والعنوان</h4>
              {activeDupeCount > 1 && (
                <div className="mb-2 flex items-center gap-2 rounded-xl border border-[#f59e0b]/40 bg-[#fef3c7] px-3 py-2 text-xs text-[#92400e]">
                  <AlertTriangle className="size-4 shrink-0" />
                  <span>
                    تنبيه تكرار: هذا الرقم ظاهر بـ {formatNumber(activeDupeCount)} طلبات بالنظام.
                  </span>
                </div>
              )}
              <KeyValueRow k="الاسم الكامل" v={activeModalOrder.customerName} />
              <KeyValueRow
                k="رقم الهاتف"
                v={<span className="ltr-inline">{activeModalOrder.customerPhone}</span>}
              />
              <KeyValueRow
                k="رقم بديل"
                v={
                  activeModalOrder.altPhone ? (
                    <span className="ltr-inline">{activeModalOrder.altPhone}</span>
                  ) : (
                    '—'
                  )
                }
              />
              <KeyValueRow k="المحافظة" v={activeModalOrder.gov} />
              <KeyValueRow k="المنطقة" v={activeModalOrder.area} />
              <KeyValueRow k="أقرب نقطة دالة" v={activeModalOrder.landmark} />
              <KeyValueRow k="ملاحظة الزبونة" v={activeModalOrder.note || '—'} />

              <div className="mt-3 space-y-2">
                <p className="text-xs font-semibold text-plum">ملاحظة الإدارة الداخلية</p>
                <Textarea
                  value={adminNoteDraft}
                  onChange={(e) => setAdminNoteDraft(e.target.value)}
                  placeholder="ملاحظة للمتابعة أو التأكيد الهاتفي..."
                />
                <Button
                  size="sm"
                  variant="ghost"
                  onClick={() => void updateOrderAdminNote(activeModalOrder.id, adminNoteDraft)}
                >
                  حفظ الملاحظة
                </Button>
              </div>
            </div>

            <div className="min-w-0">
              <h4 className="mb-1 text-sm font-semibold text-plum">المالية والربح الداخلي (للإدارة)</h4>
              <KeyValueRow
                k="سعر الجهاز × الكمية"
                v={formatCurrency(
                  activeModalOrder.unitPrice * activeModalOrder.qty,
                  publicSettings.currency,
                )}
              />
              <KeyValueRow
                k="أجور التوصيل"
                v={formatCurrency(activeModalOrder.shippingFee, publicSettings.currency)}
              />
              <KeyValueRow
                k="الإجمالي للزبونة"
                v={formatCurrency(activeModalOrder.totalAmount, publicSettings.currency)}
              />
              <KeyValueRow
                k="التكلفة الداخلية (إداري)"
                v={formatCurrency(
                  privateSettings.internalCost * activeModalOrder.qty,
                  publicSettings.currency,
                )}
              />
              <KeyValueRow
                k="عمولة الشريكة"
                v={
                  !activeModalOrder.partnerId
                    ? 'بدون شريكة (طلب مباشر)'
                    : activeModalOrder.status === 'delivered'
                      ? formatCurrency(
                          activeModalOrder.settledPersonalAmount,
                          publicSettings.currency,
                        )
                      : `${formatCurrency(partnerSettings.commissionPersonal)} (عند التسليم)`
                }
              />
              <KeyValueRow
                k="عمولة الفريق (مستوى ١)"
                v={
                  !activeModalOrder.inviterUid || activeModalOrder.supervisorUid
                    ? '—'
                    : activeModalOrder.status === 'delivered'
                      ? formatCurrency(
                          activeModalOrder.settledTeamAmount,
                          publicSettings.currency,
                        )
                      : `${formatCurrency(partnerSettings.commissionTeam)} (عند التسليم)`
                }
              />
              <KeyValueRow
                k="عمولة مشرف الاستقطاب"
                v={
                  !activeModalOrder.supervisorUid
                    ? '—'
                    : activeModalOrder.status === 'delivered'
                      ? formatCurrency(
                          activeModalOrder.settledSupervisorAmount ?? 0,
                          publicSettings.currency,
                        )
                      : `${formatCurrency(partnerSettings.commissionSupervisor ?? 5000)} (عند التسليم)`
                }
              />
              <KeyValueRow
                k="صافي الربح التقديري للطلب"
                v={formatCurrency(
                  activeModalOrder.unitPrice * activeModalOrder.qty -
                    privateSettings.internalCost * activeModalOrder.qty -
                    (activeModalOrder.partnerId ? partnerSettings.commissionPersonal : 0) -
                    (activeModalOrder.supervisorUid
                      ? activeModalOrder.status === 'delivered'
                        ? activeModalOrder.settledSupervisorAmount ?? 0
                        : partnerSettings.commissionSupervisor ?? 5000
                      : activeModalOrder.inviterUid
                        ? partnerSettings.commissionTeam
                        : 0),
                  publicSettings.currency,
                )}
              />

              <div className="mt-2 rounded-xl bg-shell/70 p-3">
                <div className="flex items-center justify-between gap-2">
                  <p className="text-[0.72rem] font-semibold text-mist">الشريكة والمصدر</p>
                  <button
                    type="button"
                    onClick={() => setEditingSource((v) => !v)}
                    className="cursor-pointer text-[0.72rem] font-semibold text-orchid-deep hover:underline"
                  >
                    {editingSource ? 'إغلاق التعديل' : 'تصحيح مصدر الطلب'}
                  </button>
                </div>
                {(activeModalOrder.isManualOrder || activeModalOrder.sourceType === 'manual_partner') && (
                  <div className="mt-1.5 inline-flex items-center gap-1.5 rounded-full bg-lilac-soft px-2.5 py-0.5 text-[0.7rem] font-semibold text-orchid-deep ring-1 ring-lilac/70">
                    طلب يدوي (أدخلته الشريكة:{' '}
                    {activeModalOrder.createdByName ||
                      (activeModalOrder.partnerId
                        ? partnerNamesById.get(activeModalOrder.partnerId) ?? 'شريكة مبيعات'
                        : 'شريكة مبيعات')}
                    )
                  </div>
                )}
                <p className="mt-1 text-[0.8rem] font-semibold text-plum">
                  {activeModalOrder.partnerId
                    ? partnerNamesById.get(activeModalOrder.partnerId) ?? 'شريكة مبيعات'
                    : 'الموقع المباشر'}
                </p>
                <p className="mark mt-0.5 text-[0.7rem] text-orchid-deep">
                  {ORDER_SOURCES[activeModalOrder.sourceType]?.label ?? 'الموقع'} ·{' '}
                  {activeModalOrder.sourceCode}
                </p>
                {activeModalOrder.lastStatusBy && (
                  <p className="mt-1 text-[0.68rem] text-mist">
                    آخر تحديث حالة بواسطة: <span className="ltr-inline">{activeModalOrder.lastStatusBy}</span>
                  </p>
                )}
                {activeModalOrder.statusHistory && activeModalOrder.statusHistory.length > 0 && (
                  <div className="mt-2 rounded-lg border border-sand bg-white/80 p-2">
                    <p className="mb-1 text-[0.68rem] font-semibold text-plum">سجل التغييرات ({activeModalOrder.statusHistory.length})</p>
                    <ul className="space-y-1">
                      {activeModalOrder.statusHistory.map((entry, idx) => (
                        <li
                          key={`${entry.status}-${entry.at}-${idx}`}
                          className="flex items-start justify-between gap-2 text-[0.68rem] text-mist"
                        >
                          <span>
                            <b className="text-plum">{ORDER_STATUS_META[entry.status]?.label ?? entry.status}</b>
                            {entry.by ? ` · ${entry.by}` : ''}
                            {entry.note ? ` — ${entry.note}` : ''}
                          </span>
                          <span className="shrink-0">{formatArabicDate(entry.at)}</span>
                        </li>
                      ))}
                    </ul>
                  </div>
                )}
                {activeModalOrder.sourceCorrectionReason && (
                  <div className="mt-2 rounded-lg border border-lilac/60 bg-white/80 p-2 text-[0.7rem] text-plum">
                    <p className="font-semibold text-orchid-deep">آخر تصحيح مصدر موثّق:</p>
                    <p>{activeModalOrder.sourceCorrectionReason}</p>
                    {activeModalOrder.sourceCorrectedBy && (
                      <p className="ltr-inline text-mist">{activeModalOrder.sourceCorrectedBy}</p>
                    )}
                  </div>
                )}

                {editingSource && (
                  <div className="mt-3 space-y-2.5 border-t border-sand pt-3">
                    <Field label="نوع المصدر الجديد">
                      <Select
                        value={srcTypeDraft}
                        onChange={(e) => {
                          const next = e.target.value as SourceType;
                          setSrcTypeDraft(next);
                          if (next === 'website') setPartnerIdDraft('');
                        }}
                      >
                        {sourceKeys.map((k) => (
                          <option key={k} value={k}>
                            {ORDER_SOURCES[k].label}
                          </option>
                        ))}
                      </Select>
                    </Field>
                    <Field label="ربط بشريكة (اختياري)">
                      <Select
                        value={partnerIdDraft}
                        onChange={(e) => setPartnerIdDraft(e.target.value)}
                      >
                        <option value="">بدون شريكة (طلب مباشر)</option>
                        {allPartners.map((p) => (
                          <option key={p.uid} value={p.uid}>
                            {p.displayName} ({p.code})
                          </option>
                        ))}
                      </Select>
                    </Field>
                    <Field label="سبب التصحيح (إلزامي لسجل المراجعة)" required>
                      <Input
                        value={srcReasonDraft}
                        onChange={(e) => setSrcReasonDraft(e.target.value)}
                        placeholder="مثال: الزبونة طلبت من رابط الشريكة بعد خطأ تقني..."
                      />
                    </Field>
                    <Button
                      size="sm"
                      disabled={savingSource}
                      onClick={() => void handleSaveSourceCorrection(activeModalOrder)}
                    >
                      {savingSource ? 'دا نصحح المصدر...' : 'تثبيت تصحيح المصدر'}
                    </Button>
                  </div>
                )}
              </div>

              <div className="mt-3 space-y-1.5">
                <p className="text-[0.72rem] font-semibold text-mist">تحديث الحالة مباشرة</p>
                <div className="flex flex-wrap gap-1.5">
                  {ORDER_STATUSES.map((statusKey) => (
                    <button
                      key={statusKey}
                      type="button"
                      disabled={savingStatus}
                      onClick={() => void changeOrderStatus(activeModalOrder, statusKey)}
                      className={
                        activeModalOrder.status === statusKey
                          ? 'chip cursor-pointer bg-orchid-deep text-white'
                          : 'chip cursor-pointer border border-sand bg-white/80 text-plum hover:border-orchid'
                      }
                    >
                      {ORDER_STATUS_META[statusKey].label}
                    </button>
                  ))}
                </div>
              </div>
            </div>

            <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-dashed border-sand-deep bg-white/60 p-3 sm:col-span-2">
              <span className="flex items-center gap-2 text-[0.78rem] text-mist">
                <StatusBadge status={activeModalOrder.status} />
                نسخ ملخص الطلب لإرساله للمندوب
              </span>
              <Button
                size="sm"
                variant="ghost"
                icon={<Icon name="copy" className="size-4" />}
                onClick={() => {
                  navigator.clipboard?.writeText(formatSummary(activeModalOrder)).then(
                    () => toast('اننسخ ملخص الطلب.'),
                    () => toast('تعذّر النسخ', 'warn'),
                  );
                }}
              >
                نسخ الملخص
              </Button>
            </div>
          </div>
        )}
      </Modal>
    </div>
  );
}
