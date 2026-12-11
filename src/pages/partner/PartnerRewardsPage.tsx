import { useMemo, useState } from 'react';
import { Check, Lock } from 'lucide-react';
import { useApp } from '../../context/AppContext';
import {
  canClaimRewardTier,
  computeNextRewardProgress,
  computePartnerComputedStats,
  formatArabicDate,
  formatCurrency,
  formatNumber,
} from '../../utils/calculations';
import {
  Button,
  Card,
  cn,
  EmptyState,
  Icon,
  KeyValueRow,
  KpiCard,
  ProgressBar,
  Reveal,
  SectionHeading,
} from '../../components/ui/Primitives';

function RadialProgress({ value }: { value: number }) {
  const circumference = 2 * Math.PI * 46;
  return (
    <svg viewBox="0 0 120 120" className="size-32 -rotate-90">
      <circle
        cx="60"
        cy="60"
        r={46}
        fill="none"
        stroke="rgba(111,100,128,.18)"
        strokeWidth="11"
      />
      <circle
        cx="60"
        cy="60"
        r={46}
        fill="none"
        stroke="url(#reward-ring-grad)"
        strokeWidth="11"
        strokeLinecap="round"
        strokeDasharray={circumference}
        strokeDashoffset={circumference * (1 - value / 100)}
        style={{ transition: 'stroke-dashoffset 900ms cubic-bezier(.2,.8,.2,1)' }}
      />
      <defs>
        <linearGradient id="reward-ring-grad" x1="0" y1="0" x2="1" y2="1">
          <stop offset="0%" stopColor="#563d78" />
          <stop offset="100%" stopColor="#cbb6e8" />
        </linearGradient>
      </defs>
    </svg>
  );
}

export function PartnerRewardsPage() {
  const {
    partnerAccount,
    partnerOrders,
    teamOrders,
    teamMembers,
    partnerPayouts,
    partnerRewardRequests,
    publicSettings,
    partnerSettings,
    claimRewardTier,
  } = useApp();

  const [claimingId, setClaimingId] = useState<string | null>(null);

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

  const progressData = useMemo(
    () =>
      computeNextRewardProgress(
        partnerAccount?.pointsBalance ?? 0,
        partnerSettings.rewardTiers,
      ),
    [partnerAccount?.pointsBalance, partnerSettings.rewardTiers],
  );

  if (!partnerAccount || !stats) return null;

  const pendingAmount = partnerRewardRequests
    .filter((r) => r.status === 'pending')
    .reduce((sum, r) => sum + r.rewardAmount, 0);

  const remainingCap = Math.max(
    0,
    partnerSettings.rewardCap - partnerAccount.rewardClaimedTotal - pendingAmount,
  );

  const handleClaim = async (tier: (typeof partnerSettings.rewardTiers)[number]) => {
    setClaimingId(tier.id);
    try {
      await claimRewardTier(tier);
    } finally {
      setClaimingId(null);
    }
  };

  return (
    <div className="space-y-5">
      <Reveal>
        <Card pad={false} className="panel-dark overflow-hidden">
          <div className="grid gap-5 p-5 sm:grid-cols-[auto_1fr] sm:items-center">
            <div className="relative mx-auto">
              <RadialProgress value={progressData.progress} />
              <div className="absolute inset-0 grid place-items-center text-center">
                <div>
                  <p className="font-display text-2xl text-cream tabular-nums">
                    {formatNumber(partnerAccount.pointsBalance)}
                  </p>
                  <p className="text-[0.62rem] tracking-widest text-lilac">نقطة</p>
                </div>
              </div>
            </div>

            <div>
              <p className="mark text-[0.66rem] text-lilac">النقاط والمكافآت</p>
              <h1 className="mt-2 text-[1.6rem] leading-tight text-cream">نقاطج ومكافآتج</h1>
              <p className="mt-1.5 text-[0.82rem] leading-relaxed text-cream/75">
                كل طلب شخصي يتسلّم ويتحصّل ={' '}
                <b className="text-lilac">{partnerSettings.pointsPerOrder} نقطة</b>. من توصلين
                لفئة المكافأة تكدرين تطلبين صرفها لرصيدج وتنراجع من الإدارة (السقف الكلي للمكافآت{' '}
                <b className="text-lilac">
                  {formatCurrency(partnerSettings.rewardCap, publicSettings.currency)}
                </b>
                ).
              </p>

              {progressData.target && (
                <div className="mt-3 rounded-xl border border-white/12 bg-white/6 p-3">
                  <ProgressBar value={progressData.progress} height={8} />
                  <p className="mt-2 flex items-center justify-between text-[0.74rem] text-cream/85">
                    <span>
                      {formatNumber(partnerAccount.pointsBalance)} من{' '}
                      {formatNumber(progressData.target.points)} نقطة (
                      {progressData.target.title})
                    </span>
                    <span className="font-semibold text-lilac">
                      {progressData.remaining
                        ? `باقي ${formatNumber(progressData.remaining)} نقطة`
                        : 'مفتوحة للمطالبة'}
                    </span>
                  </p>
                </div>
              )}
            </div>
          </div>
        </Card>
      </Reveal>

      <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        <KpiCard
          label="نقاطي الحالية"
          value={`${formatNumber(partnerAccount.pointsBalance)} نقطة`}
          icon="trophy"
          tone="plum"
          hint={`${partnerSettings.pointsPerOrder} نقاط لكل طلب مسلّم`}
        />
        <KpiCard
          label="المستلم من المكافآت"
          value={formatCurrency(partnerAccount.rewardClaimedTotal, publicSettings.currency)}
          icon="gift"
          hint="انضافت لرصيد السحب"
        />
        <KpiCard
          label="السقف المتبقي"
          value={formatCurrency(remainingCap, publicSettings.currency)}
          icon="coins"
          tone="gold"
          hint={`من أصل ${formatCurrency(partnerSettings.rewardCap)}`}
        />
        <KpiCard
          label="طلبات مكافأة معلّقة"
          value={formatNumber(partnerRewardRequests.filter((r) => r.status === 'pending').length)}
          icon="refresh"
          hint="بانتظار موافقة الإدارة"
        />
      </div>

      <Reveal>
        <Card>
          <SectionHeading
            overline="فئات المكافآت"
            title="اختاري المكافأة واطلبي اعتمادها"
            desc="كل طلب مكافأة يروح للإدارة للمراجعة، ومن توافق عليه ينضاف المبلغ مباشرة لرصيدج القابل للسحب."
            className="mb-3"
          />

          <div className="grid gap-3 sm:grid-cols-2">
            {partnerSettings.rewardTiers.map((tier, idx) => {
              const check = canClaimRewardTier({
                pointsBalance: partnerAccount.pointsBalance,
                rewardClaimedTotal: partnerAccount.rewardClaimedTotal,
                pendingRewardsAmount: pendingAmount,
                tier,
                rewardCap: partnerSettings.rewardCap,
              });
              const isPendingThisTier = partnerRewardRequests.some(
                (r) => r.status === 'pending' && r.tierPoints === tier.points,
              );
              const unlocked = check.allowed && !isPendingThisTier && partnerAccount.status === 'active';

              return (
                <Reveal key={tier.id} delay={idx * 45}>
                  <div
                    className={cn(
                      'flex h-full flex-col rounded-xl2 border p-4 transition',
                      unlocked
                        ? 'border-lilac bg-gradient-to-br from-white to-lilac-soft/50'
                        : 'border-sand bg-white/70',
                    )}
                  >
                    <div className="flex items-start justify-between gap-2">
                      <span
                        className={cn(
                          'grid size-11 place-items-center rounded-xl',
                          unlocked ? 'bg-orchid-deep text-white' : 'bg-shell text-mist',
                        )}
                      >
                        <Icon name="trophy" />
                      </span>
                      <span className="chip bg-lilac-soft text-xs font-semibold text-orchid-deep tabular-nums">
                        {formatCurrency(tier.rewardAmount, publicSettings.currency)}
                      </span>
                    </div>

                    <h3 className="mt-3 text-base leading-snug">{tier.title}</h3>
                    <p className="mt-1 flex-1 text-[0.78rem] leading-relaxed text-mist">
                      {tier.desc}
                    </p>

                    <div className="mt-3 flex items-center justify-between gap-2">
                      <span className="font-display text-lg text-orchid-deep tabular-nums">
                        {formatNumber(tier.points)} نقطة
                      </span>
                      <Button
                        size="sm"
                        variant={unlocked ? 'primary' : 'ghost'}
                        disabled={!unlocked || claimingId === tier.id}
                        onClick={() => void handleClaim(tier)}
                        icon={unlocked ? <Check className="size-4" /> : <Lock className="size-4" />}
                      >
                        {isPendingThisTier
                          ? 'مقدّم — بانتظار الإدارة'
                          : claimingId === tier.id
                            ? 'دا ينرسل...'
                            : unlocked
                              ? 'طلب المكافأة'
                              : 'مقفل'}
                      </Button>
                    </div>

                    {!unlocked && !isPendingThisTier && check.reason && (
                      <p className="mt-2 text-[0.7rem] text-mist">{check.reason}</p>
                    )}
                  </div>
                </Reveal>
              );
            })}
          </div>
        </Card>
      </Reveal>

      <Reveal>
        <Card>
          <SectionHeading
            overline="سجل طلبات المكافآت"
            title="حالة طلباتج السابقة"
            className="mb-3"
          />
          {partnerRewardRequests.length === 0 ? (
            <EmptyState text="ماكو طلبات مكافأة مقدّمة لحد هسه." icon="gift" />
          ) : (
            <div className="space-y-2">
              {partnerRewardRequests.map((req) => (
                <div
                  key={req.id}
                  className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-sand bg-white/75 p-3"
                >
                  <div>
                    <p className="text-[0.84rem] font-semibold text-plum">
                      مكافأة {formatNumber(req.tierPoints)} نقطة —{' '}
                      {formatCurrency(req.rewardAmount, publicSettings.currency)}
                    </p>
                    <p className="mt-0.5 text-[0.72rem] text-mist">
                      {formatArabicDate(req.createdAt)}
                      {req.adminNote && ` · ملاحظة الإدارة: ${req.adminNote}`}
                    </p>
                  </div>
                  <span
                    className={cn(
                      'chip',
                      req.status === 'approved' && 'bg-[#dff3e7] text-[#1f6b45]',
                      req.status === 'pending' && 'bg-[#faf0d8] text-[#8a6616]',
                      req.status === 'rejected' && 'bg-[#fbe4e9] text-[#a84a5f]',
                    )}
                  >
                    {req.status === 'approved'
                      ? 'تمت الموافقة'
                      : req.status === 'pending'
                        ? 'بانتظار موافقة الإدارة'
                        : 'مرفوض'}
                  </span>
                </div>
              ))}
              <KeyValueRow
                k="إجمالي المكافآت المصروفة"
                v={formatCurrency(partnerAccount.rewardClaimedTotal, publicSettings.currency)}
              />
              <KeyValueRow
                k="الرصيد المتاح للنقاط"
                v={`${formatNumber(partnerAccount.pointsBalance)} نقطة`}
              />
            </div>
          )}
        </Card>
      </Reveal>
    </div>
  );
}
