import { useMemo, useState } from 'react';
import { MessageCircle, PackagePlus, Phone } from 'lucide-react';
import { ORDER_STATUS_META, ORDER_STATUSES } from '../../data/seed';
import { useApp } from '../../context/AppContext';
import type { Order } from '../../types';
import {
  computePartnerComputedStats,
  formatArabicDate,
  formatCurrency,
  formatNumber,
  isDeliveredOrder,
} from '../../utils/calculations';
import {
  Button,
  Card,
  CopyButton,
  Icon,
  KeyValueRow,
  Modal,
  Reveal,
  SectionHeading,
  SourceBadge,
  StatusBadge,
} from '../../components/ui/Primitives';
import { ManualOrderModal } from '../../components/ManualOrderModal';
import { OrdersTable } from '../../components/OrdersTable';

const TRACK_STEPS = ORDER_STATUSES.slice(0, 6);

export function PartnerOrdersPage() {
  const {
    partnerAccount,
    partnerOrders,
    teamOrders,
    teamMembers,
    partnerPayouts,
    publicSettings,
    partnerSettings,
  } = useApp();
  const [selectedOrder, setSelectedOrder] = useState<Order | null>(null);
  const [manualOrderOpen, setManualOrderOpen] = useState(false);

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

  if (!partnerAccount || !stats) return null;

  const pendingOrdersCount = partnerOrders.filter(
    (o) => !isDeliveredOrder(o) && o.status !== 'cancelled' && o.status !== 'returned',
  ).length;

  return (
    <div className="space-y-5">
      <Reveal>
        <Card pad={false} className="overflow-hidden">
          <div className="grid gap-3 p-4 sm:grid-cols-2 lg:grid-cols-4">
            <div className="flex items-start gap-3 rounded-xl bg-shell/70 p-3 sm:col-span-2">
              <Icon name="alert" className="mt-0.5 size-5 shrink-0 text-[#a2791f]" />
              <p className="text-[0.78rem] leading-relaxed text-plum">
                <b className="font-semibold">قاعدة العمولة:</b> كل طلب شخصي يوصّل ويتحصّل تاخذين
                عليه{' '}
                <b className="text-orchid-deep">
                  {formatCurrency(partnerSettings.commissionPersonal, publicSettings.currency)}
                </b>{' '}
                + <b className="text-orchid-deep">{partnerSettings.pointsPerOrder} نقطة</b>. العمولة
                تنضاف للرصيد مرة وحدة فقط من تحدّث الإدارة الحالة إلى «تم التسليم والتحصيل».
              </p>
            </div>

            {[
              [
                'عمولة معلّقة',
                formatCurrency(stats.expectedPersonalCommission, publicSettings.currency),
                `${formatNumber(pendingOrdersCount)} طلب قيد المتابعة`,
                'text-[#8a6616]',
              ],
              [
                'عمولة متحققة',
                formatCurrency(stats.earnedPersonalCommission, publicSettings.currency),
                `${formatNumber(stats.deliveredCount)} طلب مسلّم`,
                'text-[#1f6b45]',
              ],
            ].map(([label, val, hint, cls]) => (
              <div key={label} className="rounded-xl border border-sand bg-white/70 p-3">
                <p className="text-[0.7rem] text-mist">{label}</p>
                <p className={`mt-1 font-display text-xl tabular-nums ${cls}`}>{val}</p>
                <p className="mt-1 text-[0.68rem] text-mist/80">{hint}</p>
              </div>
            ))}
          </div>
        </Card>
      </Reveal>

      <SectionHeading
        overline="الطلبات والمبيعات"
        title={`طلباتي المباشرة (${formatNumber(partnerOrders.length)})`}
        desc={`منها ${formatNumber(stats.cancelledOrReturnedCount)} طلب ملغي أو مرتجع بدون عمولة.`}
        action={
          <Button
            size="md"
            onClick={() => setManualOrderOpen(true)}
            icon={<PackagePlus className="size-4" />}
          >
            إضافة طلب يدوي
          </Button>
        }
      />

      <Card>
        <OrdersTable
          rows={partnerOrders}
          onRowClick={setSelectedOrder}
          emptyText="ماكو طلبات وصلت من رابطج بعد — شاركي رابط المتجر حتى تبدأ الطلبات."
        />
      </Card>

      <Modal
        open={!!selectedOrder}
        onClose={() => setSelectedOrder(null)}
        title={selectedOrder ? `طلب ${selectedOrder.orderCode}` : ''}
        subtitle={
          selectedOrder
            ? `${selectedOrder.customerName} · ${formatArabicDate(selectedOrder.createdAt)}`
            : ''
        }
        wide
        footer={
          selectedOrder && (
            <div className="flex flex-wrap gap-2">
              <a
                href={`tel:${selectedOrder.customerPhone.replace(/\s/g, '')}`}
                className="btn btn-ghost px-4 py-2.5 text-[0.82rem]"
              >
                <Phone className="size-4" />
                اتصال
              </a>
              <a
                href={`https://wa.me/964${selectedOrder.customerPhone.replace(/\D/g, '').replace(/^0/, '')}`}
                target="_blank"
                rel="noopener noreferrer"
                className="btn btn-ghost px-4 py-2.5 text-[0.82rem]"
              >
                <MessageCircle className="size-4" />
                واتساب
              </a>
              <CopyButton
                text={selectedOrder.customerPhone}
                label="نسخ الرقم"
                variant="soft"
                size="md"
              />
            </div>
          )
        }
      >
        {selectedOrder && (
          <div className="grid min-w-0 gap-4 sm:grid-cols-2">
            <div className="min-w-0">
              <h4 className="mb-1 text-sm font-semibold text-plum">بيانات الزبونة والتوصيل</h4>
              <KeyValueRow k="الاسم الكامل" v={selectedOrder.customerName} />
              <KeyValueRow
                k="رقم الهاتف"
                v={<span className="ltr-inline">{selectedOrder.customerPhone}</span>}
              />
              <KeyValueRow
                k="رقم بديل"
                v={
                  selectedOrder.altPhone ? (
                    <span className="ltr-inline">{selectedOrder.altPhone}</span>
                  ) : (
                    '—'
                  )
                }
              />
              <KeyValueRow k="المحافظة" v={selectedOrder.gov} />
              <KeyValueRow k="المنطقة" v={selectedOrder.area} />
              <KeyValueRow k="أقرب نقطة دالة" v={selectedOrder.landmark} />
              <KeyValueRow k="ملاحظة الزبونة" v={selectedOrder.note || '—'} />
              {selectedOrder.adminNote && (
                <KeyValueRow k="ملاحظة الإدارة" v={selectedOrder.adminNote} />
              )}
            </div>

            <div className="min-w-0">
              <h4 className="mb-1 text-sm font-semibold text-plum">المالية والمصدر</h4>
              <KeyValueRow k="الكمية" v={formatNumber(selectedOrder.qty)} />
              <KeyValueRow
                k="سعر الجهاز"
                v={formatCurrency(selectedOrder.unitPrice * selectedOrder.qty, publicSettings.currency)}
              />
              <KeyValueRow
                k="أجور التوصيل"
                v={formatCurrency(selectedOrder.shippingFee, publicSettings.currency)}
              />
              <KeyValueRow
                k="الإجمالي الكلي"
                v={formatCurrency(selectedOrder.totalAmount, publicSettings.currency)}
              />
              <KeyValueRow
                k="عمولتي"
                v={
                  selectedOrder.status === 'delivered'
                    ? formatCurrency(
                        selectedOrder.commissionSettled
                          ? selectedOrder.settledPersonalAmount
                          : partnerSettings.commissionPersonal,
                        publicSettings.currency,
                      )
                    : selectedOrder.status === 'cancelled' || selectedOrder.status === 'returned'
                      ? 'ماكو عمولة'
                      : `${formatCurrency(partnerSettings.commissionPersonal, publicSettings.currency)} (معلّقة)`
                }
              />

              <div className="mt-2 rounded-xl bg-shell/70 p-3">
                <p className="mb-1.5 text-[0.72rem] font-semibold text-mist">مصدر الطلب</p>
                <SourceBadge
                  type={selectedOrder.sourceType}
                  label={selectedOrder.sourceLabel}
                  code={selectedOrder.sourceCode}
                />
              </div>

              <div className="mt-3 flex items-center justify-between">
                <h4 className="text-sm font-semibold text-plum">مسار الحالة</h4>
                <StatusBadge status={selectedOrder.status} />
              </div>

              {selectedOrder.status === 'cancelled' || selectedOrder.status === 'returned' ? (
                <p className="mt-2 rounded-xl border border-[#eaa9b7] bg-[#fbe4e9]/70 p-3 text-xs text-[#8d3c50]">
                  هذا الطلب {ORDER_STATUS_META[selectedOrder.status].label} — ما تنحسب عليه عمولة أو
                  نقاط.
                </p>
              ) : (
                <ol className="mt-2 space-y-1.5">
                  {TRACK_STEPS.map((st, idx) => {
                    const currentStep = TRACK_STEPS.indexOf(selectedOrder.status);
                    const reached = idx <= currentStep;
                    return (
                      <li key={st} className="flex items-center gap-2 text-[0.75rem]">
                        <span
                          className="size-2 rounded-full"
                          style={{
                            background: reached
                              ? ORDER_STATUS_META[st].dot
                              : 'rgba(111,100,128,.3)',
                          }}
                        />
                        <span className={reached ? 'font-semibold text-plum' : 'text-mist/70'}>
                          {ORDER_STATUS_META[st].label}
                        </span>
                      </li>
                    );
                  })}
                </ol>
              )}

              {selectedOrder.statusHistory && selectedOrder.statusHistory.length > 0 && (
                <div className="mt-3 rounded-xl border border-sand bg-white/75 p-3">
                  <p className="mb-1.5 text-[0.72rem] font-semibold text-plum">سجل التغييرات والحالة</p>
                  <ul className="space-y-1.5">
                    {selectedOrder.statusHistory.map((entry, idx) => (
                      <li
                        key={`${entry.status}-${entry.at}-${idx}`}
                        className="flex items-start justify-between gap-2 text-[0.7rem] text-mist"
                      >
                        <span className="font-semibold text-plum">
                          {ORDER_STATUS_META[entry.status]?.label ?? entry.status}
                          {entry.note ? ` — ${entry.note}` : ''}
                        </span>
                        <span className="shrink-0">{formatArabicDate(entry.at)}</span>
                      </li>
                    ))}
                  </ul>
                </div>
              )}

              <p className="mt-3 rounded-lg border border-dashed border-sand-deep bg-white/60 p-2.5 text-[0.72rem] leading-relaxed text-mist">
                التأكيد الهاتفي والشحن والتحصيل تديره الإدارة مباشرة، والعمولة تنزل لرصيدج فور
                التسليم والتحصيل.
              </p>
            </div>
          </div>
        )}
      </Modal>

      <ManualOrderModal open={manualOrderOpen} onClose={() => setManualOrderOpen(false)} />
    </div>
  );
}
