import { useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  AlertTriangle,
  ArrowLeft,
  Check,
  ChevronDown,
  Copy,
  ExternalLink,
  PackagePlus,
  Share2,
  ShieldCheck,
} from 'lucide-react';
import { useApp, useCopy } from '../../context/AppContext';
import {
  buildOfficialKnowledgeBundle,
  REPLY_GUIDANCE_ENTRIES,
} from '../../data/knowledgeBase';
import { DEFAULT_MARKETING_ASSETS } from '../../data/seed';
import { formatCurrency, formatNumber } from '../../utils/calculations';
import {
  buildPartnerSuccessPlan,
  resolvePartnerSuccessAccess,
} from '../../utils/partnerSuccess';
import { Button, cn } from '../../components/ui/Primitives';
import { ManualOrderModal } from '../../components/ManualOrderModal';

export function PartnerSuccessCenterPage() {
  const {
    firebaseUser,
    isAdmin,
    partnerAccount,
    supervisorAccount,
    partnerOrders,
    teamOrders,
    teamMembers,
    partnerPayouts,
    marketingAssets,
    publicSettings,
    partnerSettings,
    checklistFlags,
    markChecklistAction,
    toggleChecklistAction,
  } = useApp();

  const { copy, copied } = useCopy();
  const [replyGuideOpen, setReplyGuideOpen] = useState(false);
  const [manualOrderOpen, setManualOrderOpen] = useState(false);

  const access = useMemo(
    () =>
      resolvePartnerSuccessAccess({
        isAuthenticated: Boolean(firebaseUser),
        isAdmin,
        partnerAccount: partnerAccount
          ? { uid: partnerAccount.uid, status: partnerAccount.status }
          : null,
        supervisorAccount: supervisorAccount
          ? { uid: supervisorAccount.uid, status: supervisorAccount.status }
          : null,
      }),
    [firebaseUser, isAdmin, partnerAccount, supervisorAccount],
  );

  const originPrefix =
    typeof window !== 'undefined'
      ? `${window.location.origin}${window.location.pathname}`
      : '';

  const officialKnowledge = useMemo(
    () => buildOfficialKnowledgeBundle(publicSettings, partnerSettings),
    [publicSettings, partnerSettings],
  );

  const plan = useMemo(() => {
    if (!partnerAccount) return null;
    return buildPartnerSuccessPlan({
      partner: partnerAccount,
      personalOrders: partnerOrders,
      teamOrders,
      teamMembers,
      payouts: partnerPayouts,
      checklistFlags,
      marketingAssets,
      fallbackMarketingAssets: DEFAULT_MARKETING_ASSETS,
      publicSettings,
      partnerSettings,
      knowledgeBundle: officialKnowledge,
      originPrefix,
    });
  }, [
    partnerAccount,
    partnerOrders,
    teamOrders,
    teamMembers,
    partnerPayouts,
    checklistFlags,
    marketingAssets,
    publicSettings,
    partnerSettings,
    officialKnowledge,
    originPrefix,
  ]);

  if (!access.canAccessPartnerSuccessCenter || !partnerAccount || !plan) {
    return (
      <section className="rounded-[10px] border border-sand bg-white p-5">
        <p className="text-sm font-semibold text-plum">تعذّر عرض مركز نجاح المسوّقة</p>
        <p className="mt-1.5 text-[0.84rem] leading-relaxed text-mist">
          {access.statusNotice}
        </p>
        {access.redirectSuggestedTo && (
          <Link
            to={access.redirectSuggestedTo}
            className="btn btn-primary mt-4 inline-flex min-h-[42px] px-4 py-2 text-sm"
          >
            الانتقال للمسار المناسب
            <ArrowLeft className="size-4" />
          </Link>
        )}
      </section>
    );
  }

  const currency = officialKnowledge.pricing.currency;
  const priceText = formatCurrency(officialKnowledge.pricing.price, currency);
  const baghdadShippingText = formatCurrency(
    officialKnowledge.pricing.shippingBaghdad,
    currency,
  );
  const provincesShippingText = formatCurrency(
    officialKnowledge.pricing.shippingProvinces,
    currency,
  );

  const handleCopyStoreLink = async () => {
    markChecklistAction('copiedStoreLink');
    await copy(plan.storeLink, 'اننسخ رابط متجرج الشخصي');
  };

  const handleShareStoreLink = async () => {
    markChecklistAction('copiedStoreLink');
    const shareText = `${officialKnowledge.productName} — ${priceText} (الدفع عند الاستلام)\nتوصيل بغداد ${baghdadShippingText} والمحافظات ${provincesShippingText}\nللطلب المباشر:\n${plan.storeLink}`;
    try {
      if (typeof navigator !== 'undefined' && typeof navigator.share === 'function') {
        await navigator.share({
          title: officialKnowledge.productName,
          text: shareText,
          url: plan.storeLink,
        });
      } else {
        await copy(plan.storeLink, 'اننسخ رابط متجرج — شاركيه بحساباتج');
      }
    } catch (err) {
      if ((err as Error)?.name === 'AbortError') return;
      await copy(plan.storeLink, 'اننسخ رابط متجرج — شاركيه بحساباتج');
    }
  };

  const handleMarkChecklistKey = (checklistKey?: string) => {
    if (checklistKey) {
      markChecklistAction(checklistKey);
    }
  };

  const firstName = partnerAccount.displayName.split(' ')[0] || partnerAccount.displayName;
  const progressPercent = Math.round(
    (plan.completedStepsCount / plan.totalStepsCount) * 100,
  );

  return (
    <div className="space-y-4">
      {/* Compact Header Strip */}
      <header className="rounded-[10px] border border-sand bg-white p-4 sm:p-5">
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div className="min-w-0 flex-1">
            <div className="flex flex-wrap items-center gap-2">
              <span className="inline-flex items-center rounded-md border border-lilac bg-lilac-soft/50 px-2.5 py-0.5 text-[0.72rem] font-semibold text-orchid-deep">
                مرحلتج الحالية: {plan.stageLabel}
              </span>
              <span className="text-[0.75rem] font-medium text-mist tabular-nums">
                {formatNumber(plan.completedStepsCount)} من{' '}
                {formatNumber(plan.totalStepsCount)} خطوات مكتملة ({progressPercent}٪)
              </span>
            </div>
            <h1 className="mt-2 text-[1.45rem] font-bold leading-snug text-plum sm:text-[1.7rem]">
              مركز نجاحك — {firstName}
            </h1>
            <p className="mt-1 text-[0.84rem] leading-relaxed text-mist">
              {plan.stageSummary}
            </p>
          </div>

          <div className="flex shrink-0 flex-wrap items-center gap-2">
            {access.canSubmitOrdersOrPayouts && (
              <Button
                size="sm"
                variant="ghost"
                onClick={() => setManualOrderOpen(true)}
                icon={<PackagePlus className="size-4" />}
                className="min-h-[40px] rounded-lg"
              >
                تسجيل طلب يدوي
              </Button>
            )}
          </div>
        </div>

        {/* Minimal crisp 1-bar progress rail */}
        <div
          className="mt-3 h-1.5 w-full overflow-hidden rounded-full bg-shell"
          role="progressbar"
          aria-valuenow={progressPercent}
          aria-valuemin={0}
          aria-valuemax={100}
          aria-label="تقدم خطوات النجاح"
        >
          <div
            className="h-full rounded-full bg-orchid-deep transition-[width] duration-300"
            style={{ width: `${Math.max(4, progressPercent)}%` }}
          />
        </div>
      </header>

      {/* Paused Status Notice (when applicable) */}
      {access.isPausedPartner && access.statusNotice && (
        <div
          role="status"
          className="flex items-start gap-2.5 rounded-[10px] border border-[#eaa9b7] bg-[#fbe4e9]/70 p-3.5 text-[0.82rem] leading-relaxed text-[#8d3c50]"
        >
          <AlertTriangle className="mt-0.5 size-4 shrink-0" />
          <p>{access.statusNotice}</p>
        </div>
      )}

      {/* Entry Point: Smart Marketing Assistant (Phase 2) */}
      <section
        aria-label="المساعد التسويقي الذكي"
        className="flex flex-wrap items-center justify-between gap-3 rounded-[10px] border border-sand bg-white p-4"
      >
        <div className="min-w-0 flex-1">
          <p className="text-[0.74rem] font-semibold text-orchid-deep">أداة مساعدة للشريكات</p>
          <h2 className="mt-0.5 text-[0.98rem] font-bold text-plum">
            المساعد التسويقي الذكي (منشورات · نصوص فيديو · ردود زبونات)
          </h2>
          <p className="mt-0.5 text-[0.79rem] leading-relaxed text-mist">
            يكتب لج نصوص عراقية صادقة مربوطة بالسعر والمواصفات الرسمية، وينوّع الصياغات حتى ما
            تتكرر منشوراتج.
          </p>
        </div>
        <Link
          to="/partner/assistant"
          className="btn btn-soft inline-flex min-h-[40px] shrink-0 items-center gap-1.5 rounded-lg px-4 py-2 text-[0.82rem]"
        >
          فتح المساعد التسويقي
          <ArrowLeft className="size-4" />
        </Link>
      </section>

      {/* 1. Primary Adaptive Next Step (visible within 3 seconds) */}
      <section
        aria-labelledby="primary-next-action-heading"
        className="rounded-[10px] border border-sand border-r-4 border-r-orchid-deep bg-white p-4 sm:p-5"
      >
        <div className="flex flex-wrap items-center justify-between gap-2">
          <span className="inline-flex items-center gap-1.5 text-[0.75rem] font-semibold text-orchid-deep">
            {plan.primaryAction.badge}
          </span>
          <span className="text-[0.72rem] font-medium text-mist tabular-nums">
            الخطوة {formatNumber(plan.primaryAction.stepNumber)} من{' '}
            {formatNumber(plan.totalStepsCount)}
          </span>
        </div>

        <h2
          id="primary-next-action-heading"
          className="mt-1.5 text-[1.15rem] font-bold leading-snug text-plum sm:text-[1.3rem]"
        >
          {plan.primaryAction.title}
        </h2>
        <p className="mt-1.5 max-w-2xl text-[0.84rem] leading-relaxed text-mist">
          {plan.primaryAction.reason}
        </p>

        <div className="mt-4 flex flex-wrap items-center gap-2.5">
          <Link
            to={plan.primaryAction.ctaTo}
            onClick={() => handleMarkChecklistKey(plan.primaryAction.checklistKey)}
            className="btn btn-primary inline-flex min-h-[42px] items-center gap-2 rounded-lg px-4 py-2 text-[0.84rem]"
          >
            {plan.primaryAction.ctaLabel}
            <ArrowLeft className="size-4" />
          </Link>

          {plan.primaryAction.supportsInlineCopyLink && (
            <Button
              size="md"
              variant="soft"
              onClick={() => void handleCopyStoreLink()}
              icon={
                copied === plan.storeLink ? (
                  <Check className="size-4" />
                ) : (
                  <Copy className="size-4" />
                )
              }
              className="min-h-[42px] rounded-lg"
            >
              {copied === plan.storeLink ? 'اننسخ رابط البيع' : 'نسخ رابط البيع الآن'}
            </Button>
          )}

          {plan.primaryAction.secondaryTo && plan.primaryAction.secondaryLabel && (
            <Link
              to={plan.primaryAction.secondaryTo}
              className="btn btn-ghost inline-flex min-h-[42px] items-center gap-1.5 rounded-lg px-4 py-2 text-[0.82rem]"
            >
              {plan.primaryAction.secondaryLabel}
            </Link>
          )}
        </div>
      </section>

      {/* Real Account Metrics Strip (Strict Honest Data Only) */}
      <section aria-label="ملخص حسابج الفعلي" className="space-y-2">
        <div className="grid grid-cols-2 gap-2.5 sm:grid-cols-4">
          {[
            {
              label: 'زيارات رابطج',
              value: formatNumber(plan.metrics.visitsCount),
              sub: plan.metrics.visitsCount > 0 ? 'زيارة مسجّلة' : 'لا توجد زيارات بعد',
            },
            {
              label: 'طلباتي المسجّلة',
              value: formatNumber(plan.metrics.personalOrdersCount),
              sub:
                plan.metrics.pendingOrdersCount > 0
                  ? `${formatNumber(plan.metrics.pendingOrdersCount)} قيد المتابعة`
                  : 'مجموع طلباتج',
            },
            {
              label: 'المسلّمة والناجحة',
              value: formatNumber(plan.metrics.deliveredCount),
              sub:
                plan.metrics.cancelledOrReturnedCount > 0
                  ? `${formatNumber(plan.metrics.cancelledOrReturnedCount)} ملغى/مرتجع`
                  : 'المؤهلة للعمولة',
            },
            {
              label: 'الرصيد الجاهز للسحب',
              value: formatCurrency(plan.metrics.availableBalance, currency),
              sub:
                plan.metrics.pendingCommissionTotal > 0
                  ? `+ ${formatCurrency(plan.metrics.pendingCommissionTotal, currency)} معلّقة`
                  : 'عمولة مسلّمة',
            },
          ].map((item) => (
            <div
              key={item.label}
              className="rounded-[10px] border border-sand bg-white p-3.5"
            >
              <p className="text-[0.74rem] font-medium text-mist">{item.label}</p>
              <p className="mt-1 font-display text-[1.15rem] font-bold leading-tight text-plum tabular-nums">
                {item.value}
              </p>
              <p className="mt-1 text-[0.7rem] text-mist/90">{item.sub}</p>
            </div>
          ))}
        </div>

        {plan.honestDataNote && (
          <p className="rounded-lg border border-sand bg-shell/65 px-3 py-2 text-[0.75rem] leading-relaxed text-mist">
            {plan.honestDataNote}
          </p>
        )}
      </section>

      {/* Stage 4: First Sale Delivered Celebration (Real Orders Only) */}
      {plan.celebration?.show && (
        <section
          aria-label="إنجاز أول بيع ناجح"
          className="rounded-[10px] border border-[#9bd7b6] bg-[#f2fbf6] p-4 sm:p-5"
        >
          <div className="flex flex-wrap items-start justify-between gap-3">
            <div className="min-w-0 flex-1">
              <p className="text-[0.74rem] font-semibold text-[#1f6b45]">
                مرحلة الإنجاز والاستمرار
              </p>
              <h2 className="mt-1 text-[1.08rem] font-bold text-plum">
                {plan.celebration.headline}
              </h2>
              <p className="mt-1 text-[0.82rem] leading-relaxed text-plum/85">
                {plan.celebration.detail}
              </p>
              <p className="mt-1 text-[0.8rem] leading-relaxed text-mist">
                {plan.celebration.repeatTip}
              </p>
            </div>
          </div>

          <div className="mt-3.5 flex flex-wrap gap-2">
            <Link
              to="/partner/earnings"
              onClick={() => markChecklistAction('viewedEarnings')}
              className="btn btn-primary inline-flex min-h-[40px] items-center gap-1.5 rounded-lg px-4 py-2 text-[0.8rem]"
            >
              فتح محفظتي وطلب السحب
              <ArrowLeft className="size-4" />
            </Link>
            <Link
              to="/partner/marketing"
              className="btn btn-ghost inline-flex min-h-[40px] items-center gap-1.5 rounded-lg bg-white px-4 py-2 text-[0.8rem]"
            >
              مادة تسويقية جديدة
            </Link>
            {plan.celebration.teamOptionAllowed && (
              <Link
                to={plan.celebration.teamOptionTo}
                className="btn btn-ghost inline-flex min-h-[40px] items-center gap-1.5 rounded-lg bg-white px-4 py-2 text-[0.8rem]"
              >
                {plan.celebration.teamOptionLabel}
              </Link>
            )}
          </div>
        </section>
      )}

      {/* 2. Practical 5-Step Operational Map */}
      <section aria-labelledby="practical-steps-heading" className="space-y-3">
        <div className="flex flex-wrap items-baseline justify-between gap-2 px-0.5">
          <div>
            <h2
              id="practical-steps-heading"
              className="text-[1.12rem] font-bold text-plum sm:text-[1.25rem]"
            >
              خطوات النجاح العملية
            </h2>
            <p className="text-[0.8rem] text-mist">
              كل خطوة تفتح لج الأدوات الفعلية الموجودة بحسابج بدون تكرار أو تعقيد.
            </p>
          </div>
        </div>

        <ol className="space-y-3">
          {plan.steps.map((step) => {
            const checklistFlagValue = step.checklistKey
              ? Boolean(checklistFlags[step.checklistKey])
              : false;

            return (
              <li
                key={step.id}
                className={cn(
                  'rounded-[10px] border bg-white p-4 sm:p-5',
                  step.isCurrentFocus
                    ? 'border-orchid/60'
                    : step.done
                      ? 'border-[#9bd7b6]'
                      : 'border-sand',
                )}
              >
                <div className="flex flex-wrap items-start justify-between gap-3">
                  <div className="flex min-w-0 flex-1 items-start gap-3">
                    <span
                      aria-hidden="true"
                      className={cn(
                        'grid size-8 shrink-0 place-items-center rounded-full border font-display text-sm font-bold',
                        step.done
                          ? 'border-[#9bd7b6] bg-[#f2fbf6] text-[#1f6b45]'
                          : step.isCurrentFocus
                            ? 'border-orchid-deep bg-orchid-deep text-white'
                            : 'border-sand bg-shell text-plum',
                      )}
                    >
                      {step.done ? <Check className="size-4" /> : step.stepNumber}
                    </span>

                    <div className="min-w-0 flex-1">
                      <div className="flex flex-wrap items-center gap-2">
                        <h3 className="text-[0.98rem] font-bold text-plum">
                          {step.title}
                        </h3>
                        {step.isCurrentFocus && !step.done && (
                          <span className="rounded-md border border-lilac bg-lilac-soft/60 px-2 py-0.5 text-[0.68rem] font-semibold text-orchid-deep">
                            تركيزج الآن
                          </span>
                        )}
                        <span
                          className={cn(
                            'rounded-md border px-2 py-0.5 text-[0.68rem] font-medium',
                            step.done
                              ? 'border-[#9bd7b6] bg-[#f2fbf6] text-[#1f6b45]'
                              : 'border-sand bg-shell/60 text-mist',
                          )}
                        >
                          {step.realStatusLabel}
                        </span>
                      </div>

                      <p className="mt-1.5 text-[0.82rem] leading-relaxed text-mist">
                        {step.description}
                      </p>
                    </div>
                  </div>

                  {step.checklistKey && step.stepNumber <= 4 && (
                    <button
                      type="button"
                      onClick={() => toggleChecklistAction(step.checklistKey!)}
                      aria-pressed={checklistFlagValue}
                      className={cn(
                        'shrink-0 cursor-pointer rounded-lg border px-2.5 py-1.5 text-[0.72rem] font-semibold transition',
                        checklistFlagValue
                          ? 'border-[#9bd7b6] bg-[#f2fbf6] text-[#1f6b45]'
                          : 'border-sand bg-white text-mist hover:border-orchid hover:text-plum',
                      )}
                    >
                      {checklistFlagValue ? 'تمّت المراجعة ✓' : 'تحديد كمكتملة'}
                    </button>
                  )}
                </div>

                {/* Step 1: Concise Official Compliance Reminder */}
                {step.id === 'product' && (
                  <div className="mt-3 flex items-start gap-2 rounded-lg border border-sand bg-shell/55 p-3 text-[0.76rem] leading-relaxed text-plum">
                    <ShieldCheck className="mt-0.5 size-4 shrink-0 text-orchid-deep" />
                    <p>
                      <b>ضابط الصدق بالتسويق:</b>{' '}
                      {officialKnowledge.productFacts.realisticFraming} يُمنع الوعد بـ
                      «إزالة نهائية ١٠٠٪» أو ذكر أرقام غير مثبتة في المتجر.
                    </p>
                  </div>
                )}

                {/* Step 2: Real Library Counts Strip */}
                {step.id === 'marketing' && (
                  <div className="mt-3 grid grid-cols-2 gap-2 sm:grid-cols-4">
                    {[
                      ['الصور الجاهزة', formatNumber(plan.libraryCounts.imagesCount)],
                      ['الفيديوهات', formatNumber(plan.libraryCounts.videoCount)],
                      ['نصوص جاهزة', formatNumber(plan.libraryCounts.copyCount)],
                      ['ردود سريعة', formatNumber(plan.libraryCounts.replyCount)],
                    ].map(([catLabel, countStr]) => (
                      <div
                        key={catLabel}
                        className="flex items-center justify-between rounded-lg border border-sand bg-shell/45 px-3 py-2 text-[0.76rem]"
                      >
                        <span className="text-mist">{catLabel}</span>
                        <span className="font-bold text-plum tabular-nums">
                          {countStr}
                        </span>
                      </div>
                    ))}
                  </div>
                )}

                {/* Step 3: Live Personal Selling Link Inline Copy & Share */}
                {step.id === 'selling_link' && (
                  <div className="mt-3 rounded-lg border border-dashed border-lilac bg-shell/45 p-3">
                    <p className="text-[0.72rem] font-semibold text-mist">
                      رابط متجرج الشخصي الفعلي:
                    </p>
                    <p className="mark ltr-inline mt-1 break-all text-right text-[0.8rem] text-orchid-deep">
                      {plan.storeLink}
                    </p>
                    <div className="mt-2.5 flex flex-wrap gap-2">
                      <Button
                        size="sm"
                        variant={copied === plan.storeLink ? 'soft' : 'primary'}
                        onClick={() => void handleCopyStoreLink()}
                        icon={
                          copied === plan.storeLink ? (
                            <Check className="size-3.5" />
                          ) : (
                            <Copy className="size-3.5" />
                          )
                        }
                        className="min-h-[38px] rounded-lg"
                      >
                        {copied === plan.storeLink ? 'اننسخ الرابط' : 'نسخ رابط البيع'}
                      </Button>
                      <Button
                        size="sm"
                        variant="ghost"
                        onClick={() => void handleShareStoreLink()}
                        icon={<Share2 className="size-3.5" />}
                        className="min-h-[38px] rounded-lg"
                      >
                        مشاركة
                      </Button>
                      <Link
                        to={`/store/${partnerAccount.slug}`}
                        onClick={() => markChecklistAction('copiedStoreLink')}
                        className="btn btn-ghost inline-flex min-h-[38px] items-center gap-1.5 rounded-lg px-3 py-1.5 text-[0.78rem]"
                      >
                        <ExternalLink className="size-3.5" />
                        معاينة رابط البيع
                      </Link>
                    </div>
                  </div>
                )}

                {/* Step 4: Collapsible Usage Guidance Without Duplicating Full Reply Templates */}
                {step.id === 'replies' && (
                  <div className="mt-3 rounded-lg border border-sand bg-shell/35">
                    <button
                      type="button"
                      onClick={() => setReplyGuideOpen((prev) => !prev)}
                      aria-expanded={replyGuideOpen}
                      className="flex w-full cursor-pointer items-center justify-between gap-2 px-3 py-2.5 text-right text-[0.78rem] font-semibold text-plum"
                    >
                      <span>متى تستخدمين كل رد؟ (مرجع سريع بدون تكرار النصوص)</span>
                      <ChevronDown
                        className={cn(
                          'size-4 shrink-0 text-orchid transition-transform duration-200',
                          replyGuideOpen && 'rotate-180',
                        )}
                      />
                    </button>

                    {replyGuideOpen && (
                      <div className="space-y-2 border-t border-sand px-3 py-3">
                        {REPLY_GUIDANCE_ENTRIES.map((entry) => (
                          <div
                            key={entry.id}
                            className="rounded-lg border border-sand bg-white p-2.5 text-[0.76rem] leading-relaxed"
                          >
                            <p className="font-bold text-plum">{entry.categoryLabel}</p>
                            <p className="mt-0.5 text-mist">{entry.whenToUse}</p>
                            <p className="mt-1 text-[0.72rem] text-[#8d3c50]">
                              <b>تجنّبي:</b> {entry.avoidSaying}
                            </p>
                          </div>
                        ))}
                      </div>
                    )}
                  </div>
                )}

                {/* Step CTA Links */}
                <div className="mt-3.5 flex flex-wrap items-center gap-2 border-t border-sand/70 pt-3">
                  <Link
                    to={step.primaryTo}
                    onClick={() => handleMarkChecklistKey(step.checklistKey)}
                    className="btn btn-soft inline-flex min-h-[40px] items-center gap-1.5 rounded-lg px-3.5 py-2 text-[0.8rem]"
                  >
                    {step.primaryLabel}
                    <ArrowLeft className="size-3.5" />
                  </Link>

                  {step.secondaryTo && step.secondaryLabel && (
                    <Link
                      to={step.secondaryTo}
                      onClick={() => handleMarkChecklistKey(step.checklistKey)}
                      className="btn btn-ghost inline-flex min-h-[40px] items-center gap-1.5 rounded-lg px-3.5 py-2 text-[0.8rem]"
                    >
                      {step.secondaryLabel}
                    </Link>
                  )}

                  {step.id === 'orders_commissions' && access.canSubmitOrdersOrPayouts && (
                    <Button
                      size="sm"
                      variant="ghost"
                      onClick={() => setManualOrderOpen(true)}
                      icon={<PackagePlus className="size-3.5" />}
                      className="min-h-[40px] rounded-lg"
                    >
                      إضافة طلب يدوي الآن
                    </Button>
                  )}
                </div>
              </li>
            );
          })}
        </ol>
      </section>

      <ManualOrderModal open={manualOrderOpen} onClose={() => setManualOrderOpen(false)} />
    </div>
  );
}
