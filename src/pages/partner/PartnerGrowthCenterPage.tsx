import { useMemo } from 'react';
import { Link } from 'react-router-dom';
import { ArrowLeft, CheckCircle2, Circle, MessageCircle, Share2 } from 'lucide-react';
import { useApp } from '../../context/AppContext';
import {
  computeGrowthFunnelStats,
  formatCurrency,
  formatNumber,
  getGrowthCoachingPrompts,
} from '../../utils/calculations';
import {
  Button,
  Card,
  cn,
  CopyButton,
  Icon,
  KpiCard,
  ProgressBar,
  Reveal,
  SectionHeading,
} from '../../components/ui/Primitives';

export function PartnerGrowthCenterPage() {
  const {
    partnerAccount,
    partnerOrders,
    teamOrders,
    teamMembers,
    partnerLedger,
    partnerPayouts,
    publicSettings,
    partnerSettings,
    checklistFlags,
    markChecklistAction,
    toggleChecklistAction,
    toast,
  } = useApp();

  const funnel = useMemo(() => {
    if (!partnerAccount) return null;
    return computeGrowthFunnelStats({
      inviteVisits: partnerAccount.inviteVisits ?? 0,
      teamMembers,
      teamOrders,
      teamCommissionRate: partnerSettings.commissionTeam,
    });
  }, [partnerAccount, teamMembers, teamOrders, partnerSettings.commissionTeam]);

  const originPrefix =
    typeof window !== 'undefined' ? `${window.location.origin}${window.location.pathname}` : '';
  const storeLink = partnerAccount ? `${originPrefix}#/store/${partnerAccount.slug}` : '';
  const inviteLink = partnerAccount ? `${originPrefix}#/join?invite=${partnerAccount.code}` : '';

  const prompts = useMemo(() => {
    if (!funnel) return [];
    return getGrowthCoachingPrompts(funnel, inviteLink, storeLink);
  }, [funnel, inviteLink, storeLink]);

  if (!partnerAccount || !funnel) return null;

  const funnelStages = [
    {
      step: 1,
      title: 'فتحت البنت رابط الدعوة',
      value: formatNumber(funnel.inviteVisits),
      sub: funnel.inviteVisits > 0 ? 'نقرة مسجّلة على رابط الدعوة' : 'ماكو بيانات حالياً',
      active: funnel.inviteVisits > 0,
    },
    {
      step: 2,
      title: 'بدأت تسجيل Google',
      value: 'ماكو بيانات حالياً',
      sub: 'النظام يسجّل الانضمام فور إكمال الخطوة التالية بدون تخمين',
      active: false,
    },
    {
      step: 3,
      title: 'أكملت التسجيل ورقم الهاتف',
      value: formatNumber(funnel.signupsCount),
      sub: 'حسابات مكتملة مربوطة بدعوتج',
      active: funnel.signupsCount > 0,
    },
    {
      step: 4,
      title: 'دخلت حسابها',
      value: formatNumber(funnel.directMembersCount),
      sub: 'عضوات دخلن لوحة شريكة المبيعات',
      active: funnel.directMembersCount > 0,
    },
    {
      step: 5,
      title: 'بدأت التسويق',
      value: formatNumber(funnel.activeMembersCount),
      sub: 'حصلت زيارات لرابط بيعها أو سجّلت طلبات',
      active: funnel.activeMembersCount > 0,
    },
    {
      step: 6,
      title: 'حققت أول طلب ناجح',
      value: formatNumber(funnel.membersWithFirstDeliveredCount),
      sub: 'أكملت طلب واحد على الأقل «تم التسليم والتحصيل»',
      active: funnel.membersWithFirstDeliveredCount > 0,
    },
    {
      step: 7,
      title: 'تكرار تحقيق الطلبات',
      value: formatNumber(funnel.repeatDeliveredMembersCount),
      sub: 'عضوات حققن طلبين مسلّمين أو أكثر من رابطهن',
      active: funnel.repeatDeliveredMembersCount > 0,
    },
  ];

  const onboardingChecklist = [
    {
      id: 'learn_device',
      title: 'تعرّفي على الجهاز',
      desc: 'راجعي المواصفات الحقيقية وطريقة الاستخدام حتى تردين على الزبونات بثقة.',
      done: Boolean(checklistFlags.viewedProductGuide),
      to: '/how-to-use',
      actionLabel: 'فتح دليل الجهاز',
      onClick: () => markChecklistAction('viewedProductGuide'),
    },
    {
      id: 'copy_store_link',
      title: 'انسخي رابط تسويقج',
      desc: 'هذا الرابط ترسلينه للزبونات ويحفظ الإحالة لمدة ٣٠ يوم.',
      done:
        Boolean(checklistFlags.copiedStoreLink) ||
        partnerAccount.visits > 0 ||
        partnerOrders.length > 0,
      to: '/partner/link',
      actionLabel: 'الذهاب للروابط',
    },
    {
      id: 'share_invite_link',
      title: 'شاركي رابط دعوتج',
      desc: 'ادعي بنات مهتمات بالبيع حتى يكبر فريقج المباشر (المستوى الأول).',
      done:
        Boolean(checklistFlags.sharedInviteLink) ||
        (partnerAccount.inviteVisits ?? 0) > 0 ||
        teamMembers.length > 0,
      to: '/partner/link',
      actionLabel: 'مشاركة رابط الدعوة',
    },
    {
      id: 'download_assets',
      title: 'نزّلي مواد من المكتبة',
      desc: 'حمّلي صور الجهاز والمنشورات العراقية الجاهزة من مكتبة التسويق.',
      done: Boolean(checklistFlags.downloadedMarketingAsset),
      to: '/partner/marketing',
      actionLabel: 'فتح مكتبة التسويق',
    },
    {
      id: 'track_first_order',
      title: 'تابعي أول طلب',
      desc: 'أول ما يوصلج طلب من رابطج، يظهر بحالته الحقيقية بقسم طلباتي.',
      done: partnerOrders.length > 0,
      to: '/partner/orders',
      actionLabel: 'عرض طلباتي',
    },
    {
      id: 'review_wallet',
      title: 'راجعي عمولاتج وطريقة السحب',
      desc: 'تأكدي من شروط استحقاق العمولة (٧,٠٠٠ + نقطتين) وطريقة السحب بالماستر كارد.',
      done:
        Boolean(checklistFlags.viewedEarnings) ||
        partnerLedger.length > 0 ||
        partnerPayouts.length > 0,
      to: '/partner/earnings',
      actionLabel: 'مراجعة المحفظة',
      onClick: () => markChecklistAction('viewedEarnings'),
    },
  ];

  const completedChecklistCount = onboardingChecklist.filter((i) => i.done).length;
  const checklistPct = Math.round((completedChecklistCount / onboardingChecklist.length) * 100);

  return (
    <div className="space-y-6">
      <Reveal>
        <Card pad={false} className="panel-dark overflow-hidden p-5">
          <p className="mark text-[0.68rem] text-lilac">مركز نمو فريقي · المستوى الأول فقط</p>
          <h1 className="mt-2 text-[1.65rem] leading-tight text-cream">
            متابعة نمو فريقج خطوة بخطوة
          </h1>
          <p className="mt-1.5 max-w-2xl text-[0.84rem] leading-relaxed text-cream/80">
            كل الأرقام هنا حقيقية ومأخوذة مباشرة من قاعدة البيانات. نعرّف «العضوة النشطة» بأنها كل
            شريكة نشطة بفريقج جابت زيارات لرابط بيعها أو سجّلت طلب واحد على الأقل.
          </p>
          <div className="mt-4 flex flex-wrap gap-2">
            <Link to="/partner/link" className="btn btn-primary px-4 py-2 text-xs sm:text-sm">
              <Icon name="link" className="size-4" />
              روابط البيع والدعوة وQR
            </Link>
            <button
              type="button"
              onClick={async () => {
                try {
                  if (navigator.share) {
                    await navigator.share({
                      title: 'دعوة شريكة مبيعات LASER BEAUTY 3.0',
                      url: inviteLink,
                    });
                    markChecklistAction('sharedInviteLink');
                  } else {
                    await navigator.clipboard?.writeText(inviteLink);
                    markChecklistAction('sharedInviteLink');
                    toast('اننسخ رابط الدعوة — شاركيه ويا البنات المهتمات.');
                  }
                } catch {
                  toast('انلغت المشاركة.', 'info');
                }
              }}
              className="btn bg-white/12 px-4 py-2 text-xs text-cream hover:bg-white/20 sm:text-sm"
            >
              <Share2 className="size-4" />
              مشاركة رابط الدعوة سريعاً
            </button>
          </div>
        </Card>
      </Reveal>

      <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        <KpiCard
          label="نقرات رابط الدعوة"
          value={formatNumber(funnel.inviteVisits)}
          icon="mouseClick"
          hint="زيارات رابط الدعوة"
        />
        <KpiCard
          label="التسجيلات المكتملة"
          value={formatNumber(funnel.signupsCount)}
          icon="user"
          tone="plum"
          hint="عضوات الفريق المباشر"
        />
        <KpiCard
          label="العضوات النشطات"
          value={formatNumber(funnel.activeMembersCount)}
          icon="trending"
          hint="نقرات بيع أو طلبات"
        />
        <KpiCard
          label="حققن أول طلب ناجح"
          value={formatNumber(funnel.membersWithFirstDeliveredCount)}
          icon="packageCheck"
          tone="gold"
          hint="طلب مسلّم ومحصّل"
        />
        <KpiCard
          label="طلبات الفريق الناجحة"
          value={formatNumber(funnel.teamDeliveredCount)}
          icon="check"
          hint={`من أصل ${formatNumber(funnel.teamOrdersCount)} طلب`}
        />
        <KpiCard
          label="عمولة الفريق المستحقة"
          value={formatCurrency(funnel.earnedTeamCommission, publicSettings.currency)}
          icon="handCoins"
          hint={`${formatCurrency(partnerSettings.commissionTeam)} لكل طلب مسلّم`}
        />
        <KpiCard
          label="النقر ← التسجيل"
          value={funnel.clickToSignupRate !== null ? `${funnel.clickToSignupRate}٪` : 'ماكو بيانات'}
          icon="refresh"
          hint={funnel.inviteVisits > 0 ? 'من نقرات الدعوة' : 'بانتظار النقرات'}
        />
        <KpiCard
          label="الدعوة ← شريكة نشطة"
          value={funnel.inviteToActiveRate !== null ? `${funnel.inviteToActiveRate}٪` : 'ماكو بيانات'}
          icon="badgeCheck"
          hint={funnel.inviteVisits > 0 ? 'من نقرات الدعوة' : 'بانتظار النقرات'}
        />
        <KpiCard
          label="التسجيل ← أول طلب ناجح"
          value={
            funnel.signupToFirstDeliveredRate !== null
              ? `${funnel.signupToFirstDeliveredRate}٪`
              : 'ماكو بيانات'
          }
          icon="trophy"
          hint={funnel.signupsCount > 0 ? 'من عضوات فريقج' : 'بانتظار التسجيلات'}
        />
        <KpiCard
          label="تكرار الطلبات (٢+)"
          value={formatNumber(funnel.repeatDeliveredMembersCount)}
          icon="sparkles"
          hint="عضوات حققن طلبين فأكثر"
        />
      </div>

      <Reveal>
        <Card>
          <SectionHeading
            overline="مسار نمو الفريق"
            title="المراحل السبعة لتكوين وتفعيل الفريق"
            desc="نعرض فقط الأرقام المتوفرة فعلياً بالنظام بدون أي تقديرات أو أرقام غير مسجّلة."
            className="mb-4"
          />
          <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
            {funnelStages.map((stage) => (
              <div
                key={stage.step}
                className={cn(
                  'rounded-xl2 border p-4 transition',
                  stage.active
                    ? 'border-lilac bg-lilac-soft/35'
                    : 'border-sand bg-white/75',
                )}
              >
                <div className="flex items-center justify-between gap-2">
                  <span className="chip bg-white text-[0.68rem] font-bold text-orchid-deep ring-1 ring-sand">
                    المرحلة {stage.step}
                  </span>
                  <span className="font-display text-lg font-bold text-plum tabular-nums">
                    {stage.value}
                  </span>
                </div>
                <p className="mt-2.5 text-[0.86rem] font-semibold text-plum">{stage.title}</p>
                <p className="mt-1 text-[0.73rem] leading-relaxed text-mist">{stage.sub}</p>
              </div>
            ))}
          </div>
        </Card>
      </Reveal>

      <div className="grid gap-4 lg:grid-cols-[1.05fr_0.95fr]">
        <Reveal>
          <Card className="h-full space-y-3">
            <SectionHeading
              overline="إرشادات حسب المرحلة"
              title="شنو تسوين هسه حتى يكبر فريقج؟"
              desc="رسائل جاهزة باللهجة العراقية تكدرين تنسخيها أو تشاركيها بواتساب مباشرة."
              className="mb-2"
            />
            {prompts.map((prompt) => (
              <div
                key={prompt.id}
                className="rounded-xl2 border border-sand bg-white/85 p-4 space-y-2.5"
              >
                <p className="text-[0.86rem] font-bold text-orchid-deep">{prompt.stageTitle}</p>
                <p className="text-[0.78rem] leading-relaxed text-mist">{prompt.message}</p>
                <pre className="whitespace-pre-wrap rounded-xl bg-shell/75 p-3 font-body text-[0.76rem] leading-relaxed text-plum">
                  {prompt.shareText}
                </pre>
                <div className="flex flex-wrap gap-2">
                  <CopyButton text={prompt.shareText} label="نسخ الرسالة" variant="primary" />
                  <a
                    href={`https://wa.me/?text=${encodeURIComponent(prompt.shareText)}`}
                    target="_blank"
                    rel="noopener noreferrer"
                    onClick={() => markChecklistAction('sharedInviteLink')}
                    className="btn btn-soft px-3.5 py-2 text-[0.78rem]"
                  >
                    <MessageCircle className="size-4" />
                    مشاركة واتساب
                  </a>
                  <Link
                    to={prompt.actionTo}
                    className="btn btn-ghost px-3.5 py-2 text-[0.78rem]"
                  >
                    {prompt.actionLabel}
                    <ArrowLeft className="size-3.5" />
                  </Link>
                </div>
              </div>
            ))}
          </Card>
        </Reveal>

        <Reveal delay={80}>
          <Card className="h-full">
            <SectionHeading
              overline="تقدّمج الفعلي"
              title="قائمة بداية العمل"
              desc="كل خطوة تكتمل تلقائياً من تفاعلاتج وأفعالج المسجّلة بالمنظومة."
              className="mb-3"
            />
            <div className="mb-4">
              <ProgressBar
                value={checklistPct}
                tone="orchid"
                label={`أكملتي ${completedChecklistCount} من ${onboardingChecklist.length} خطوات (${checklistPct}٪)`}
              />
            </div>

            <div className="space-y-2.5">
              {onboardingChecklist.map((item) => (
                <div
                  key={item.id}
                  className={cn(
                    'flex items-start gap-3 rounded-xl border p-3 transition',
                    item.done
                      ? 'border-[#9bd7b6]/80 bg-[#f2fbf6]'
                      : 'border-sand bg-white/80',
                  )}
                >
                  <button
                    type="button"
                    onClick={() => toggleChecklistAction(`manual_${item.id}`)}
                    aria-label={item.done ? 'إلغاء تحديد الخطوة' : 'تحديد الخطوة كمكتملة'}
                    className="mt-0.5 shrink-0 cursor-pointer"
                  >
                    {item.done || Boolean(checklistFlags[`manual_${item.id}`]) ? (
                      <CheckCircle2 className="size-5 text-[#1f6b45]" />
                    ) : (
                      <Circle className="size-5 text-mist/50 hover:text-orchid" />
                    )}
                  </button>
                  <div className="min-w-0 flex-1">
                    <p
                      className={cn(
                        'text-[0.84rem] font-semibold',
                        item.done ? 'text-[#1f6b45]' : 'text-plum',
                      )}
                    >
                      {item.title}
                    </p>
                    <p className="mt-0.5 text-[0.73rem] leading-relaxed text-mist">{item.desc}</p>
                  </div>
                  <Link
                    to={item.to}
                    onClick={item.onClick}
                    className="chip shrink-0 border border-sand bg-white text-[0.72rem] font-semibold text-orchid-deep hover:border-orchid"
                  >
                    {item.done ? 'مراجعة' : item.actionLabel}
                  </Link>
                </div>
              ))}
            </div>
          </Card>
        </Reveal>
      </div>
    </div>
  );
}
