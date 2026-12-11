import { useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { Share2 } from 'lucide-react';
import { useApp } from '../../context/AppContext';
import type { PartnerPublic } from '../../types';
import {
  computePartnerComputedStats,
  formatArabicDate,
  formatCurrency,
  formatNumber,
  isDeliveredOrder,
  normalizeDateValue,
} from '../../utils/calculations';
import {
  Avatar,
  Button,
  Card,
  CopyButton,
  EmptyState,
  Icon,
  KeyValueRow,
  KpiCard,
  Modal,
  Reveal,
  SectionHeading,
} from '../../components/ui/Primitives';
import { HorizontalBarChart } from '../../components/charts/Charts';
import { QrCodeCard } from '../../components/QrCodeCard';

export function PartnerTeamPage() {
  const {
    partnerAccount,
    partnerOrders,
    teamOrders,
    teamMembers,
    partnerPayouts,
    publicSettings,
    partnerSettings,
    markChecklistAction,
    toast,
  } = useApp();

  const [selectedMember, setSelectedMember] = useState<PartnerPublic | null>(null);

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

  const memberSummaryMap = useMemo(() => {
    const map = new Map<
      string,
      { total: number; delivered: number; commission: number; lastDate: Date | null }
    >();
    teamMembers.forEach((m) => {
      const mOrders = teamOrders.filter((o) => o.partnerId === m.uid);
      const delivered = mOrders.filter(isDeliveredOrder);
      const commission = delivered.reduce(
        (sum, o) =>
          sum + (o.commissionSettled ? o.settledTeamAmount : partnerSettings.commissionTeam),
        0,
      );
      const sortedDates = mOrders
        .map((o) => normalizeDateValue(o.createdAt))
        .filter((d) => d.getTime() > 0)
        .sort((a, b) => b.getTime() - a.getTime());
      map.set(m.uid, {
        total: mOrders.length,
        delivered: delivered.length,
        commission,
        lastDate: sortedDates[0] ?? null,
      });
    });
    return map;
  }, [teamMembers, teamOrders, partnerSettings.commissionTeam]);

  if (!partnerAccount || !stats) return null;

  const originPrefix =
    typeof window !== 'undefined' ? `${window.location.origin}${window.location.pathname}` : '';
  const inviteUrl = `${originPrefix}#/join?invite=${partnerAccount.code}`;

  const chartData = {
    labels: teamMembers.map((m) => m.displayName.split(' ')[0]),
    values: teamMembers.map((m) => memberSummaryMap.get(m.uid)?.commission ?? 0),
  };

  const shareInvite = async () => {
    const msg = `هلا حبيبتي، هذا رابط الانضمام كشريكة مبيعات في LASER BEAUTY 3.0:\n${inviteUrl}\nكود الدعوة: ${partnerAccount.code}`;
    try {
      if (navigator.share) {
        await navigator.share({ title: 'دعوة شريكة مبيعات', text: msg, url: inviteUrl });
        markChecklistAction('sharedInviteLink');
      } else {
        await navigator.clipboard?.writeText(msg);
        markChecklistAction('sharedInviteLink');
        toast('اننسخت رسالة الدعوة والرابط — شاركيها ويا البنات.', 'info');
      }
    } catch {
      toast('انلغت المشاركة.', 'info');
    }
  };

  return (
    <div className="space-y-5">
      <Reveal>
        <Card pad={false} className="overflow-hidden">
          <div className="grid gap-4 p-5 lg:grid-cols-[1.15fr_0.85fr]">
            <div>
              <p className="mark text-[0.66rem] text-orchid">فريقي · المستوى الأول فقط</p>
              <h1 className="mt-2 text-[1.65rem] leading-tight">دعوة الشريكات وبناء الفريق</h1>
              <p className="mt-2 max-w-prose text-[0.84rem] leading-relaxed text-mist">
                دزّي رابط الدعوة الخاص بيج لصديقاتج. كل شريكة تسجّل منه تنربط بفريقج (المستوى
                الأول فقط)، وتاخذين{' '}
                <b className="text-orchid-deep">
                  {formatCurrency(partnerSettings.commissionTeam, publicSettings.currency)}
                </b>{' '}
                ثابتة عن كل طلب يتسلّم ويتحصّل من مبيعاتها المباشرة.
              </p>
              <div className="mt-3 rounded-xl border border-dashed border-lilac bg-lilac-soft/35 p-3">
                <p className="text-[0.7rem] font-semibold text-mist">رابط دعوة الشريكات (منفصل عن رابط المتجر)</p>
                <p className="mark ltr-inline mt-1 break-all text-right text-[0.78rem] text-orchid-deep">
                  {inviteUrl}
                </p>
              </div>
              <div className="mt-4 flex flex-wrap gap-2">
                <span onClick={() => markChecklistAction('sharedInviteLink')}>
                  <CopyButton
                    text={inviteUrl}
                    label="نسخ رابط الدعوة"
                    variant="primary"
                    size="md"
                  />
                </span>
                <span onClick={() => markChecklistAction('sharedInviteLink')}>
                  <CopyButton text={partnerAccount.code} label="نسخ الكود" variant="ghost" size="md" />
                </span>
                <Button variant="ghost" onClick={shareInvite} icon={<Share2 className="size-4" />}>
                  مشاركة
                </Button>
                <Link to="/partner/growth" className="btn btn-soft px-4 py-2 text-[0.8rem]">
                  <Icon name="trending" className="size-4" />
                  مركز نمو فريقي
                </Link>
              </div>
            </div>

            <div className="flex flex-col gap-3 sm:flex-row lg:flex-col">
              <QrCodeCard
                url={inviteUrl}
                title="QR رابط الدعوة"
                subtitle="تنزيل بصيغة PNG"
                downloadFileName={`laser-beauty-invite-qr-${partnerAccount.code}.png`}
                onDownload={() => markChecklistAction('sharedInviteLink')}
              />
              <div className="rounded-xl2 border border-sand bg-white/75 p-4">
                <h3 className="flex items-center gap-2 text-base">
                  <Icon name="info" className="size-4 text-orchid" />
                  شلون تشتغل عمولة الفريق؟
                </h3>
                <ul className="mt-2 space-y-1.5 text-[0.76rem] leading-relaxed text-plum">
                  <li className="flex gap-2">
                    <span className="mt-1.5 size-1.5 shrink-0 rounded-full bg-orchid" />
                    المستوى الأول فقط — بدون مستوى ثاني.
                  </li>
                  <li className="flex gap-2">
                    <span className="mt-1.5 size-1.5 shrink-0 rounded-full bg-orchid" />
                    ما تنقص من عمولة الشريكة نفسها أبد.
                  </li>
                </ul>
                <Link
                  to="/partner/team-orders"
                  className="btn btn-soft mt-3 w-full py-2 text-xs"
                >
                  عرض طلبات الفريق ({formatNumber(stats.teamOrdersCount)})
                </Link>
              </div>
            </div>
          </div>
        </Card>
      </Reveal>

      <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        <KpiCard
          label="شريكات فريقي"
          value={formatNumber(teamMembers.length)}
          icon="users"
          tone="plum"
          hint="المستوى الأول"
        />
        <KpiCard
          label="إجمالي طلبات الفريق"
          value={formatNumber(stats.teamOrdersCount)}
          icon="receipt"
          hint="كل الحالات"
        />
        <KpiCard
          label="طلبات الفريق المسلّمة"
          value={formatNumber(stats.teamDeliveredCount)}
          icon="packageCheck"
          hint="تحصّلت فعلياً"
        />
        <KpiCard
          label="عمولة الفريق المتحققة"
          value={formatCurrency(stats.earnedTeamCommission, publicSettings.currency)}
          icon="handCoins"
          tone="gold"
          hint={`${formatCurrency(partnerSettings.commissionTeam)} لكل طلب`}
        />
      </div>

      <Reveal>
        <Card>
          <SectionHeading
            overline="نشاط المستوى الأول"
            title="عمولة الفريق من كل شريكة"
            className="mb-3"
          />
          {teamMembers.length === 0 ? (
            <EmptyState
              text="ماكو شريكات مسجّلات بدعوتج بعد — شاركي رابط الدعوة ويا البنات المهتمات بالتسويق."
              icon="users"
            />
          ) : (
            <HorizontalBarChart labels={chartData.labels} values={chartData.values} height={190} />
          )}
        </Card>
      </Reveal>

      <Reveal>
        <Card>
          <SectionHeading
            overline="عضوات فريقج"
            title={`الشريكات المنضمات بدعوتج (${formatNumber(teamMembers.length)})`}
            action={
              <span className="chip border border-sand bg-white/70 text-plum">
                <Icon name="link" className="size-3.5 text-orchid" />
                {partnerAccount.code}
              </span>
            }
            className="mb-3"
          />

          {teamMembers.length === 0 ? (
            <EmptyState
              text="بمجرد ما تسجّل أول شريكة من رابط دعوتج، راح يطلع اسمها ونشاطها هنا."
              icon="users"
            />
          ) : (
            <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-3">
              {teamMembers.map((member, idx) => {
                const summary = memberSummaryMap.get(member.uid) ?? {
                  total: 0,
                  delivered: 0,
                  commission: 0,
                  lastDate: null,
                };
                return (
                  <Reveal key={member.uid} delay={idx * 40}>
                    <button
                      type="button"
                      onClick={() => setSelectedMember(member)}
                      className="w-full cursor-pointer rounded-xl2 border border-sand bg-white/80 p-4 text-right transition hover:-translate-y-1 hover:border-lilac hover:shadow-[var(--shadow-lift)]"
                    >
                      <div className="flex items-center gap-3">
                        <Avatar src={member.avatar} name={member.displayName} size={44} />
                        <div className="min-w-0 flex-1">
                          <p className="truncate text-[0.9rem] font-semibold text-plum">
                            {member.displayName}
                          </p>
                          <p className="text-[0.7rem] text-mist">
                            {member.gov} · {member.code}
                          </p>
                        </div>
                        <span className="chip bg-lilac-soft text-[0.68rem] text-orchid-deep">
                          مستوى ١
                        </span>
                      </div>

                      <div className="mt-3 grid grid-cols-3 gap-2 text-center">
                        {[
                          ['الطلبات', formatNumber(summary.total)],
                          ['المسلّم', formatNumber(summary.delivered)],
                          ['عمولتي', formatCurrency(summary.commission, publicSettings.currency)],
                        ].map(([label, val]) => (
                          <div key={label} className="rounded-lg bg-shell/70 p-2">
                            <p className="text-[0.62rem] text-mist">{label}</p>
                            <p className="mt-0.5 text-[0.76rem] font-semibold text-plum tabular-nums">
                              {val}
                            </p>
                          </div>
                        ))}
                      </div>

                      <p className="mt-3 flex items-center justify-between text-[0.7rem] text-mist">
                        <span>
                          آخر طلب:{' '}
                          {summary.lastDate ? formatArabicDate(summary.lastDate) : 'بعد ماكو'}
                        </span>
                        <span className="font-semibold text-orchid-deep">التفاصيل ←</span>
                      </p>
                    </button>
                  </Reveal>
                );
              })}
            </div>
          )}
        </Card>
      </Reveal>

      <Modal
        open={!!selectedMember}
        onClose={() => setSelectedMember(null)}
        title={selectedMember?.displayName ?? ''}
        subtitle={
          selectedMember
            ? `${selectedMember.code} · انضمت ${formatArabicDate(selectedMember.createdAt)}`
            : ''
        }
      >
        {selectedMember &&
          (() => {
            const summary = memberSummaryMap.get(selectedMember.uid) ?? {
              total: 0,
              delivered: 0,
              commission: 0,
              lastDate: null,
            };
            return (
              <div className="space-y-3">
                <div className="flex items-center gap-3 rounded-xl bg-shell/70 p-3">
                  <Avatar
                    src={selectedMember.avatar}
                    name={selectedMember.displayName}
                    size={52}
                    ring
                  />
                  <div className="text-[0.78rem] leading-relaxed text-plum">
                    <p className="font-semibold">{selectedMember.displayName}</p>
                    <p className="text-mist">{selectedMember.gov}</p>
                  </div>
                </div>

                <div className="space-y-1">
                  <KeyValueRow k="إجمالي طلباتها" v={formatNumber(summary.total)} />
                  <KeyValueRow k="طلبات مسلّمة" v={formatNumber(summary.delivered)} />
                  <KeyValueRow
                    k="عمولتج منها"
                    v={formatCurrency(summary.commission, publicSettings.currency)}
                  />
                  <KeyValueRow k="زيارات رابطها" v={formatNumber(selectedMember.visits)} />
                </div>

                <div className="rounded-xl border border-dashed border-sand-deep bg-white/70 p-3">
                  <p className="mb-1.5 text-[0.72rem] font-semibold text-mist">
                    رسالة تشجيع جاهزة
                  </p>
                  <p className="text-[0.8rem] leading-relaxed text-plum">
                    هلا {selectedMember.displayName.split(' ')[0]} 🌸 عاشت إيدج على شغلج الحلو! إذا
                    تحتاجين أي صورة أو نص تسويقي جديد ترى مكتبة التسويق محدثة باللوحة — كل طلب
                    مسلّم يزيد عمولتج ونقاطج.
                  </p>
                  <CopyButton
                    className="mt-2"
                    text={`هلا ${selectedMember.displayName.split(' ')[0]} 🌸 عاشت إيدج على شغلج! شوفي مكتبة التسويق بلوحتج حتى تزيدين مبيعاتج ونقاطج.`}
                    label="نسخ الرسالة"
                  />
                </div>
              </div>
            );
          })()}
      </Modal>
    </div>
  );
}
