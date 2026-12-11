import { useMemo } from 'react';
import { Link } from 'react-router-dom';
import { Share2, UserPlus } from 'lucide-react';
import { useApp } from '../../context/AppContext';
import {
  formatArabicDate,
  formatNumber,
  isDeliveredOrder,
  isPartnerConsideredActive,
  normalizeDateValue,
} from '../../utils/calculations';
import { QrCodeCard } from '../../components/QrCodeCard';
import { VerticalBarChart } from '../../components/charts/Charts';
import {
  Avatar,
  Button,
  Card,
  CopyButton,
  EmptyState,
  Icon,
  KpiCard,
  Reveal,
  SectionHeading,
} from '../../components/ui/Primitives';

export function AdminRecruitmentPage() {
  const { allPartners, allOrders, adminInviteVisits, toast } = useApp();

  const originPrefix =
    typeof window !== 'undefined' ? `${window.location.origin}${window.location.pathname}` : '';
  const generalJoinUrl = `${originPrefix}#/join`;

  const metrics = useMemo(() => {
    const partnerInviteVisits = allPartners.reduce((sum, p) => sum + (p.inviteVisits ?? 0), 0);
    const totalInviteVisits = adminInviteVisits + partnerInviteVisits;
    const directJoinPartners = allPartners.filter((p) => !p.referredByUid);
    const partnerInvitedJoined = allPartners.filter((p) => Boolean(p.referredByUid));

    const ordersByPartner = new Map<string, typeof allOrders>();
    allOrders.forEach((o) => {
      if (!o.partnerId) return;
      const arr = ordersByPartner.get(o.partnerId) ?? [];
      arr.push(o);
      ordersByPartner.set(o.partnerId, arr);
    });

    let activeCount = 0;
    let firstOrderCount = 0;
    let repeatOrderCount = 0;

    allPartners.forEach((p) => {
      const pOrders = ordersByPartner.get(p.uid) ?? [];
      if (isPartnerConsideredActive(p, pOrders)) {
        activeCount += 1;
      }
      const delivered = pOrders.filter(isDeliveredOrder).length;
      if (delivered >= 1) firstOrderCount += 1;
      if (delivered >= 2) repeatOrderCount += 1;
    });

    const conversionSignup =
      totalInviteVisits > 0
        ? Math.min(100, Math.round((allPartners.length / totalInviteVisits) * 100))
        : null;
    const conversionActive =
      allPartners.length > 0
        ? Math.min(100, Math.round((activeCount / allPartners.length) * 100))
        : null;

    const monthlyMap = new Map<string, number>();
    allPartners.forEach((p) => {
      const d = normalizeDateValue(p.createdAt);
      if (d.getTime() === 0) return;
      const key = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}`;
      monthlyMap.set(key, (monthlyMap.get(key) ?? 0) + 1);
    });
    const monthKeys = [...monthlyMap.keys()].sort();

    return {
      partnerInviteVisits,
      totalInviteVisits,
      directJoinCount: directJoinPartners.length,
      partnerInvitedCount: partnerInvitedJoined.length,
      activeCount,
      firstOrderCount,
      repeatOrderCount,
      conversionSignup,
      conversionActive,
      monthlyLabels: monthKeys,
      monthlyValues: monthKeys.map((k) => monthlyMap.get(k) ?? 0),
    };
  }, [allPartners, allOrders, adminInviteVisits]);

  const partnerNameMap = useMemo(() => {
    const map = new Map<string, string>();
    allPartners.forEach((p) => map.set(p.uid, p.displayName));
    return map;
  }, [allPartners]);

  const shareMessage = `انضمي كشريكة مبيعات أونلاين ويا LASER BEAUTY 3.0 من بيتج 🌷\nسجّلي مجاناً بدون رأس مال وخذي ٧,٠٠٠ د.ع + نقطتين عن كل طلب مسلّم:\n${generalJoinUrl}`;

  const handleShare = async () => {
    try {
      if (navigator.share) {
        await navigator.share({
          title: 'انضمام شريكات المبيعات — LASER BEAUTY 3.0',
          text: shareMessage,
          url: generalJoinUrl,
        });
      } else {
        await navigator.clipboard?.writeText(shareMessage);
        toast('اننسخ رابط الدعوة العام للإدارة — جاهز للإرسال.');
      }
    } catch {
      toast('انلغت المشاركة.', 'info');
    }
  };

  return (
    <div className="space-y-5">
      <Reveal>
        <Card pad={false} className="panel-dark overflow-hidden p-5">
          <div className="grid gap-5 lg:grid-cols-[1.15fr_auto] lg:items-center">
            <div>
              <p className="mark text-[0.68rem] text-lilac">استقطاب شريكات المبيعات · الإدارة</p>
              <h1 className="mt-2 text-[1.65rem] leading-tight text-cream">
                الرابط العام لدعوة وتوظيف الشريكات
              </h1>
              <p className="mt-1.5 max-w-2xl text-[0.84rem] leading-relaxed text-cream/80">
                هذا الرابط يفتح صفحة الاستقطاب والتعريف الكاملة قبل تسجيل الدخول بكوكل. الشريكات
                اللي يدخلن منه ينحسبن مباشرة ضمن الشبكة العامة (بدون داعية مستوى أعلى).
              </p>

              <div className="mt-3 rounded-xl border border-white/15 bg-white/8 p-3">
                <p className="text-[0.7rem] text-cream/70">الرابط العام للإدارة</p>
                <p className="mark ltr-inline mt-1 break-all text-right text-[0.86rem] text-lilac">
                  {generalJoinUrl}
                </p>
              </div>

              <div className="mt-4 flex flex-wrap gap-2">
                <CopyButton
                  text={generalJoinUrl}
                  label="نسخ رابط الاستقطاب العام"
                  done="اننسخ الرابط"
                  variant="primary"
                  size="md"
                />
                <CopyButton
                  text={shareMessage}
                  label="نسخ رسالة الدعوة"
                  variant="soft"
                  size="md"
                />
                <Button
                  size="md"
                  className="bg-white/12 text-cream hover:bg-white/20"
                  onClick={() => void handleShare()}
                  icon={<Share2 className="size-4" />}
                >
                  مشاركة عبر الموبايل
                </Button>
                <Link
                  to="/join"
                  className="btn bg-white/12 px-4 py-2 text-[0.82rem] text-cream hover:bg-white/20"
                >
                  <UserPlus className="size-4" />
                  معاينة صفحة الاستقطاب
                </Link>
              </div>
            </div>

            <QrCodeCard
              url={generalJoinUrl}
              title="QR رابط الاستقطاب العام"
              subtitle="يفتح صفحة /join مباشرة"
              downloadFileName="laser-beauty-recruitment-qr.png"
              darkCard
              className="mx-auto"
            />
          </div>
        </Card>
      </Reveal>

      <div className="grid grid-cols-2 gap-3 md:grid-cols-4">
        <KpiCard
          label="زيارات رابط الإدارة العام"
          value={formatNumber(adminInviteVisits)}
          icon="mouseClick"
          hint="زيارات صفحة /join بدون كود"
        />
        <KpiCard
          label="إجمالي زيارات روابط الدعوة"
          value={formatNumber(metrics.totalInviteVisits)}
          icon="link"
          hint={`شريكات: ${formatNumber(metrics.partnerInviteVisits)}`}
        />
        <KpiCard
          label="المسجّلات فعلياً"
          value={formatNumber(allPartners.length)}
          icon="users"
          tone="plum"
          hint={`عام ${formatNumber(metrics.directJoinCount)} · دعوة شريكة ${formatNumber(metrics.partnerInvitedCount)}`}
        />
        <KpiCard
          label="الشريكات النشطات"
          value={formatNumber(metrics.activeCount)}
          icon="trending"
          hint="زيارات بيع أو طلبات"
        />
        <KpiCard
          label="حققن أول طلب مسلّم"
          value={formatNumber(metrics.firstOrderCount)}
          icon="packageCheck"
          tone="gold"
          hint="طلب واحد على الأقل"
        />
        <KpiCard
          label="حققن تكرار الطلبات (٢+)"
          value={formatNumber(metrics.repeatOrderCount)}
          icon="trophy"
          hint="طلبين مسلّمين فأكثر"
        />
        <KpiCard
          label="الزيارة ← التسجيل"
          value={metrics.conversionSignup !== null ? `${metrics.conversionSignup}٪` : 'ماكو بيانات حالياً'}
          icon="refresh"
          hint={metrics.totalInviteVisits > 0 ? 'نسبة حقيقية' : 'بانتظار الزيارات'}
        />
        <KpiCard
          label="التسجيل ← النشاط"
          value={metrics.conversionActive !== null ? `${metrics.conversionActive}٪` : 'ماكو بيانات حالياً'}
          icon="badgeCheck"
          hint="من مجموع الشريكات"
        />
      </div>

      <div className="grid gap-4 lg:grid-cols-[1.1fr_0.9fr]">
        <Reveal>
          <Card className="h-full">
            <SectionHeading
              overline="النمو الزمني"
              title="انضمام الشريكات عبر الأشهر"
              desc="مأخوذ مباشرة من تواريخ تسجيل حسابات الشريكات الفعلية."
              className="mb-3"
            />
            {metrics.monthlyLabels.length === 0 ? (
              <EmptyState text="ماكو بيانات حالياً لتسجيلات الشريكات." icon="users" />
            ) : (
              <VerticalBarChart
                labels={metrics.monthlyLabels}
                values={metrics.monthlyValues}
                height={220}
                color="#7b5ea7"
              />
            )}
          </Card>
        </Reveal>

        <Reveal delay={80}>
          <Card className="h-full space-y-3">
            <SectionHeading
              overline="مسار الاستقطاب الفعلي"
              title="حالات المراحل المسجّلة"
              className="mb-2"
            />
            {[
              {
                label: '١. فتح صفحة الاستقطاب / الدعوة',
                value: formatNumber(metrics.totalInviteVisits),
              },
              {
                label: '٢. بدء محاولة Google قبل الإكمال',
                value: 'ماكو بيانات حالياً',
              },
              {
                label: '٣. إكمال التسجيل برقم الهاتف والمحافظة',
                value: formatNumber(allPartners.length),
              },
              {
                label: '٤. الشريكات النشطات بالبيع أو الزيارات',
                value: formatNumber(metrics.activeCount),
              },
              {
                label: '٥. حققن أول طلب مسلّم',
                value: formatNumber(metrics.firstOrderCount),
              },
              {
                label: '٦. حققن طلبين مسلّمين فأكثر (تكرار)',
                value: formatNumber(metrics.repeatOrderCount),
              },
            ].map((row) => (
              <div
                key={row.label}
                className="flex items-center justify-between gap-2 rounded-xl border border-sand bg-white/75 px-3.5 py-2.5 text-xs"
              >
                <span className="font-semibold text-plum">{row.label}</span>
                <span className="font-display text-sm text-orchid-deep tabular-nums">
                  {row.value}
                </span>
              </div>
            ))}
          </Card>
        </Reveal>
      </div>

      <Reveal>
        <Card>
          <SectionHeading
            overline="أحدث المنضمات"
            title="مصدر انضمام شريكات المبيعات"
            action={
              <Link
                to="/admin/partners"
                className="link-underline text-[0.78rem] font-semibold text-orchid-deep"
              >
                إدارة كل الشريكات
              </Link>
            }
            className="mb-3"
          />
          {allPartners.length === 0 ? (
            <EmptyState text="ماكو شريكات منضمات بعد." icon="users" />
          ) : (
            <div className="space-y-2">
              {allPartners.slice(0, 12).map((p) => {
                const inviterName = p.referredByUid
                  ? partnerNameMap.get(p.referredByUid) ?? p.referredByUid
                  : null;
                return (
                  <div
                    key={p.uid}
                    className="flex flex-wrap items-center gap-3 rounded-xl border border-sand bg-white/75 p-3"
                  >
                    <Avatar src={p.avatar} name={p.displayName} size={38} />
                    <div className="min-w-0 flex-1">
                      <p className="text-[0.84rem] font-semibold text-plum">{p.displayName}</p>
                      <p className="text-[0.72rem] text-mist">
                        {p.gov} · {p.code} · {formatArabicDate(p.createdAt)}
                      </p>
                    </div>
                    <span
                      className={
                        inviterName
                          ? 'chip bg-lilac-soft text-orchid-deep text-[0.72rem]'
                          : 'chip bg-shell text-plum text-[0.72rem]'
                      }
                    >
                      <Icon name={inviterName ? 'users' : 'globe'} className="size-3.5" />
                      {inviterName ? `دعوة: ${inviterName}` : 'رابط الإدارة / مباشر'}
                    </span>
                  </div>
                );
              })}
            </div>
          )}
        </Card>
      </Reveal>
    </div>
  );
}
