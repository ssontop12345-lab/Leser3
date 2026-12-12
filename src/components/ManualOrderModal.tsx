import { useEffect, useMemo, useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  AlertTriangle,
  CheckCircle2,
  ClipboardCopy,
  PackagePlus,
  Plus,
  ShoppingBag,
} from 'lucide-react';
import { AREAS_BY_GOV, GOVERNORATES } from '../data/defaults';
import { useApp, type SubmittedOrderSummary } from '../context/AppContext';
import {
  calcOrderTotalAmount,
  formatCurrency,
  formatNumber,
  validateManualOrderInput,
} from '../utils/calculations';
import {
  createOrderAttemptTokens,
  isUncertainOrderError,
  mapOrderErrorToArabic,
  type OrderAttemptTokens,
} from '../utils/orderErrors';
import { Button, Field, Icon, Input, KeyValueRow, Modal, Select, Textarea } from './ui/Primitives';

interface ManualOrderModalProps {
  open: boolean;
  onClose: () => void;
  onSuccess?: (summary: SubmittedOrderSummary) => void;
}

export function ManualOrderModal({ open, onClose, onSuccess }: ManualOrderModalProps) {
  const { firebaseUser, partnerAccount, publicSettings, partnerSettings, submitManualOrder, toast } =
    useApp();

  const [customerName, setCustomerName] = useState('');
  const [customerPhone, setCustomerPhone] = useState('');
  const [altPhone, setAltPhone] = useState('');
  const [gov, setGov] = useState('بغداد');
  const [area, setArea] = useState('');
  const [landmark, setLandmark] = useState('');
  const [qty, setQty] = useState(1);
  const [note, setNote] = useState('');
  const [consentChecked, setConsentChecked] = useState(false);

  const [errors, setErrors] = useState<
    Partial<
      Record<
        'customerName' | 'customerPhone' | 'altPhone' | 'gov' | 'area' | 'landmark' | 'qty' | 'consent',
        string
      >
    >
  >({});
  const [submitError, setSubmitError] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const submitGuardRef = useRef(false);
  const attemptRef = useRef<{ tokens: OrderAttemptTokens; hadUncertainError: boolean } | null>(null);
  const [createdSummary, setCreatedSummary] = useState<SubmittedOrderSummary | null>(null);

  const areaSuggestions = useMemo(
    () => AREAS_BY_GOV[gov] ?? AREAS_BY_GOV.default,
    [gov],
  );

  const pricing = useMemo(
    () => calcOrderTotalAmount(qty, gov, publicSettings),
    [qty, gov, publicSettings],
  );

  const resetForm = () => {
    setCustomerName('');
    setCustomerPhone('');
    setAltPhone('');
    setGov('بغداد');
    setArea('');
    setLandmark('');
    setQty(1);
    setNote('');
    setConsentChecked(false);
    setErrors({});
    setSubmitError('');
    setCreatedSummary(null);
    attemptRef.current = null;
  };

  useEffect(() => {
    if (!open) {
      setSubmitting(false);
      submitGuardRef.current = false;
    }
  }, [open]);

  if (!partnerAccount) return null;

  const isPaused = partnerAccount.status !== 'active';
  const isProductUnavailable = !publicSettings.productAvailable;
  const blockedReason = isPaused
    ? 'حسابج موقوف مؤقتاً من الإدارة، ما تكدرين تسجلين طلبات يدوية حالياً.'
    : isProductUnavailable
      ? 'المنتج غير متوفر للطلب حالياً حسب إعدادات المتجر.'
      : '';

  const handleClose = () => {
    if (submitting) return;
    resetForm();
    onClose();
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (submitting || submitGuardRef.current || blockedReason) return;

    const validation = validateManualOrderInput({
      customerName,
      customerPhone,
      altPhone,
      gov,
      area,
      landmark,
      qty,
    });

    const nextErrors: typeof errors = { ...validation.errors };
    if (!consentChecked) {
      nextErrors.consent = 'لازم تأكدين إن الزبونة موافقة على تثبيت الطلب والدفع عند الاستلام.';
    }

    if (Object.keys(nextErrors).length > 0) {
      setErrors(nextErrors);
      return;
    }

    const currentAttempt = attemptRef.current ?? {
      tokens: createOrderAttemptTokens(),
      hadUncertainError: false,
    };
    attemptRef.current = currentAttempt;
    const prevUncertain = currentAttempt.hadUncertainError;

    setErrors({});
    setSubmitError('');
    setSubmitting(true);
    submitGuardRef.current = true;

    try {
      const result = await submitManualOrder({
        customerName: customerName.trim(),
        customerPhone: validation.normalizedPhone,
        altPhone: validation.normalizedAltPhone ?? undefined,
        gov,
        area: area.trim(),
        landmark: landmark.trim(),
        qty,
        note: note.trim() || undefined,
        clientOrderId: currentAttempt.tokens.orderId,
        clientOrderCode: currentAttempt.tokens.orderCode,
        clientRequestId: currentAttempt.tokens.clientRequestId,
        isRetry: prevUncertain,
      });

      if (result) {
        attemptRef.current = null;
        setCreatedSummary(result);
        onSuccess?.(result);
      } else {
        setSubmitError('تعذّر تثبيت الطلب، تأكدي من البيانات وحاولي مرة ثانية.');
      }
    } catch (err) {
      const uncertain = isUncertainOrderError(err);
      if (attemptRef.current) {
        attemptRef.current.hadUncertainError = attemptRef.current.hadUncertainError || uncertain;
      }
      const msg = mapOrderErrorToArabic(err, {
        isManual: true,
        partnerStatus: partnerAccount.status,
        emailVerified: firebaseUser?.emailVerified,
        retryAfterUncertainNetwork: prevUncertain,
      });
      setSubmitError(msg);
      toast(msg, 'warn');
    } finally {
      setSubmitting(false);
      submitGuardRef.current = false;
    }
  };

  const copySummaryText = () => {
    if (!createdSummary) return;
    const text = [
      `تم تثبيت طلب جديد — ${publicSettings.brandName}`,
      `رقم الطلب: ${createdSummary.orderCode}`,
      `الزبونة: ${createdSummary.customerName}`,
      `الهاتف: ${createdSummary.customerPhone}`,
      `العنوان: ${createdSummary.gov} — ${createdSummary.area} — ${createdSummary.landmark}`,
      `المنتج: ${publicSettings.productName} × ${createdSummary.qty}`,
      `الإجمالي عند الاستلام: ${formatCurrency(createdSummary.totalAmount, publicSettings.currency)}`,
      `مدة التوصيل: ${createdSummary.deliveryDays}`,
    ].join('\n');

    navigator.clipboard?.writeText(text).then(
      () => toast('اننسخ ملخص الطلب حتى تدزّينه للزبونة.'),
      () => toast('تعذّر النسخ التلقائي.', 'warn'),
    );
  };

  return (
    <Modal
      open={open}
      onClose={handleClose}
      wide
      title={createdSummary ? `تم تسجيل الطلب اليدوي (${createdSummary.orderCode})` : 'إضافة طلب يدوي جديد'}
      subtitle={
        createdSummary
          ? 'الطلب وصل فوراً لقسم الإدارة وبانتظار التأكيد الهاتفي والشحن'
          : `سجّلي طلب الزبونة مباشرة باسمج (${partnerAccount.displayName}) — يظهر فوراً بجدول طلباتج وعند الإدارة`
      }
      footer={
        createdSummary ? (
          <div className="flex flex-wrap gap-2">
            <Button
              variant="soft"
              onClick={copySummaryText}
              icon={<ClipboardCopy className="size-4" />}
            >
              نسخ ملخص الطلب للزبونة
            </Button>
            <Button
              variant="ghost"
              onClick={resetForm}
              icon={<Plus className="size-4" />}
            >
              إضافة طلب يدوي ثاني
            </Button>
            <Link
              to="/partner/orders"
              onClick={handleClose}
              className="btn btn-primary px-5 py-2.5 text-sm"
            >
              <ShoppingBag className="size-4" />
              متابعة طلباتي
            </Link>
          </div>
        ) : (
          <div className="flex flex-wrap items-center justify-end gap-2">
            <Button type="button" variant="ghost" onClick={handleClose} disabled={submitting}>
              إلغاء
            </Button>
            <Button
              type="submit"
              form="manual-order-form"
              disabled={submitting || Boolean(blockedReason)}
              icon={<PackagePlus className="size-4" />}
            >
              {submitting ? 'جارٍ إرسال الطلب...' : 'تثبيت الطلب اليدوي'}
            </Button>
          </div>
        )
      }
    >
      {createdSummary ? (
        <div className="space-y-4">
          <div className="flex items-start gap-3 rounded-xl2 border border-[#9bd7b6] bg-[#dff3e7]/75 p-4 text-[#1f6b45]">
            <CheckCircle2 className="mt-0.5 size-6 shrink-0" />
            <div>
              <p className="text-sm font-bold">انحفظ الطلب اليدوي بنجاح برقم {createdSummary.orderCode}</p>
              <p className="mt-1 text-xs leading-relaxed">
                الطلب تسجّل بحالة «طلب جديد» ومصدر «طلب يدوي» باسمج. الإدارة راح تتواصل ويا الزبونة
                للتأكيد والشحن، وتنزل عمولتج ({formatCurrency(partnerSettings.commissionPersonal, publicSettings.currency)} +{' '}
                {formatNumber(partnerSettings.pointsPerOrder)} نقطة) تلقائياً فور تحوّل الطلب إلى «تم التسليم والتحصيل».
              </p>
            </div>
          </div>

          <div className="rounded-xl2 border border-sand bg-white/80 p-4">
            <KeyValueRow k="رقم الطلب" v={<span className="mark">{createdSummary.orderCode}</span>} />
            <KeyValueRow k="الزبونة" v={createdSummary.customerName} />
            <KeyValueRow
              k="الهاتف"
              v={<span className="ltr-inline">{createdSummary.customerPhone}</span>}
            />
            <KeyValueRow
              k="العنوان"
              v={`${createdSummary.gov} — ${createdSummary.area} (${createdSummary.landmark})`}
            />
            <KeyValueRow
              k="المنتج والكمية"
              v={`${publicSettings.productName} × ${formatNumber(createdSummary.qty)}`}
            />
            <KeyValueRow
              k="الإجمالي (الدفع عند الاستلام)"
              v={formatCurrency(createdSummary.totalAmount, publicSettings.currency)}
            />
          </div>
        </div>
      ) : (
        <form id="manual-order-form" onSubmit={handleSubmit} className="space-y-4">
          {blockedReason && (
            <div className="flex items-start gap-2.5 rounded-xl border border-[#eaa9b7] bg-[#fbe4e9] p-3 text-xs leading-relaxed text-[#8d3c50]">
              <AlertTriangle className="mt-0.5 size-4 shrink-0" />
              <span>{blockedReason}</span>
            </div>
          )}

          {submitError && (
            <div
              role="alert"
              className="flex items-start gap-2.5 rounded-xl border border-[#eaa9b7] bg-[#fbe4e9] p-3 text-xs leading-relaxed text-[#8d3c50]"
            >
              <Icon name="alert" className="mt-0.5 size-4 shrink-0" />
              <span>{submitError}</span>
            </div>
          )}

          <div className="grid min-w-0 gap-3 sm:grid-cols-2">
            <Field label="الاسم الكامل للزبونة" required error={errors.customerName}>
              <Input
                value={customerName}
                onChange={(e) => setCustomerName(e.target.value)}
                placeholder="مثال: زينب علي حسين"
                error={Boolean(errors.customerName)}
                disabled={submitting || Boolean(blockedReason)}
              />
            </Field>

            <Field
              label="رقم الموبايل الأساسي"
              hint="07XXXXXXXXX"
              required
              error={errors.customerPhone}
            >
              <Input
                dir="ltr"
                inputMode="tel"
                value={customerPhone}
                onChange={(e) => setCustomerPhone(e.target.value)}
                placeholder="07701234567"
                error={Boolean(errors.customerPhone)}
                disabled={submitting || Boolean(blockedReason)}
              />
            </Field>

            <Field label="رقم بديل (اختياري)" hint="07XXXXXXXXX" error={errors.altPhone}>
              <Input
                dir="ltr"
                inputMode="tel"
                value={altPhone}
                onChange={(e) => setAltPhone(e.target.value)}
                placeholder="07801234567"
                error={Boolean(errors.altPhone)}
                disabled={submitting || Boolean(blockedReason)}
              />
            </Field>

            <Field label="المحافظة" required error={errors.gov}>
              <Select
                value={gov}
                onChange={(e) => setGov(e.target.value)}
                error={Boolean(errors.gov)}
                disabled={submitting || Boolean(blockedReason)}
              >
                {GOVERNORATES.map((g) => (
                  <option key={g} value={g}>
                    {g} — توصيل{' '}
                    {formatCurrency(
                      g === 'بغداد' ? publicSettings.shippingBaghdad : publicSettings.shippingProvinces,
                      publicSettings.currency,
                    )}
                  </option>
                ))}
              </Select>
            </Field>

            <div className="sm:col-span-2">
              <Field label="المنطقة أو القضاء" required error={errors.area}>
                <Input
                  value={area}
                  onChange={(e) => setArea(e.target.value)}
                  placeholder="مثال: الكرادة، المنصور، العشار..."
                  error={Boolean(errors.area)}
                  disabled={submitting || Boolean(blockedReason)}
                />
              </Field>
              <div className="mt-1.5 flex flex-wrap gap-1.5">
                {areaSuggestions.map((suggested) => (
                  <button
                    key={suggested}
                    type="button"
                    disabled={submitting || Boolean(blockedReason)}
                    onClick={() => setArea(suggested)}
                    className={`cursor-pointer rounded-full border px-2.5 py-0.5 text-[0.7rem] transition ${
                      area === suggested
                        ? 'border-orchid-deep bg-lilac-soft text-orchid-deep font-semibold'
                        : 'border-sand bg-white/80 text-mist hover:border-orchid hover:text-plum'
                    }`}
                  >
                    {suggested}
                  </button>
                ))}
              </div>
            </div>

            <Field label="أقرب نقطة دالة" required error={errors.landmark} className="sm:col-span-2">
              <Input
                value={landmark}
                onChange={(e) => setLandmark(e.target.value)}
                placeholder="مثال: قرب مول المنصور / مقابل جامع الرحمن"
                error={Boolean(errors.landmark)}
                disabled={submitting || Boolean(blockedReason)}
              />
            </Field>

            <Field label="المنتج والكمية" required error={errors.qty}>
              <Select
                value={qty}
                onChange={(e) => setQty(Number(e.target.value))}
                disabled={submitting || Boolean(blockedReason)}
              >
                {[1, 2, 3, 4, 5].map((n) => (
                  <option key={n} value={n}>
                    {publicSettings.productName} — {formatNumber(n)} قطعة
                  </option>
                ))}
              </Select>
            </Field>

            <Field label="ملاحظة إضافية للتوصيل (اختياري)">
              <Textarea
                value={note}
                onChange={(e) => setNote(e.target.value)}
                placeholder="مثال: الاتصال بعد الساعة ٤ عصراً..."
                className="!min-h-[44px]"
                disabled={submitting || Boolean(blockedReason)}
              />
            </Field>
          </div>

          <div className="rounded-xl2 border border-lilac/60 bg-lilac-soft/35 p-3.5">
            <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-plum">
              <span>
                سعر الجهاز ({formatNumber(qty)} × {formatCurrency(pricing.unitPrice, publicSettings.currency)}):{' '}
                <b>{formatCurrency(pricing.subtotal, publicSettings.currency)}</b>
              </span>
              <span>
                التوصيل ({gov}): <b>{formatCurrency(pricing.shippingFee, publicSettings.currency)}</b>
              </span>
              <span className="font-display text-base text-orchid-deep">
                الإجمالي COD: {formatCurrency(pricing.totalAmount, publicSettings.currency)}
              </span>
            </div>
            <p className="mt-2 border-t border-lilac/40 pt-2 text-[0.72rem] leading-relaxed text-mist">
              العمولة الثابتة ({formatCurrency(partnerSettings.commissionPersonal, publicSettings.currency)} +{' '}
              {formatNumber(partnerSettings.pointsPerOrder)} نقطة) تنحسب لرصيدج مرة وحدة فقط بعد تأكيد
              الطلب وتحصيل مبلغه من الزبونة.
            </p>
          </div>

          <label className="flex cursor-pointer items-start gap-2.5 rounded-xl border border-sand bg-white/80 p-3 text-xs leading-relaxed text-plum">
            <input
              type="checkbox"
              checked={consentChecked}
              onChange={(e) => setConsentChecked(e.target.checked)}
              disabled={submitting || Boolean(blockedReason)}
              className="mt-0.5 size-4 accent-orchid-deep"
            />
            <span>
              أؤكد إن الزبونة وافقت على إرسال بياناتها لتأكيد الطلب وتوصيل الجهاز، وإن السعر الإجمالي (
              {formatCurrency(pricing.totalAmount, publicSettings.currency)}) والدفع عند الاستلام واضحان الها.
            </span>
          </label>
          {errors.consent && (
            <p className="text-[0.72rem] font-medium text-[#a84a5f]">{errors.consent}</p>
          )}
        </form>
      )}
    </Modal>
  );
}
