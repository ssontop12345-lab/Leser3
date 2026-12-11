import { useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { MessageCircle, Share2 } from 'lucide-react';
import { ORDER_SOURCES } from '../../data/seed';
import { useApp } from '../../context/AppContext';
import {
  computePartnerComputedStats,
  formatCurrency,
  formatNumber,
  isDeliveredOrder,
} from '../../utils/calculations';
import { QrCodeCard } from '../../components/QrCodeCard';
import {
  Button,
  Card,
  CopyButton,
  EmptyState,
  Icon,
  KpiCard,
  Reveal,
  SectionHeading,
  SourceBadge,
  StatusBadge,
  Textarea,
} from '../../components/ui/Primitives';

export function PartnerLinkPage() {
  const {
    partnerAccount,
    partnerOrders,
    teamOrders,
    teamMembers,
    partnerPayouts,
    partnerSettings,
    publicSettings,
    markChecklistAction,
    toast,
  } = useApp();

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

  const originPrefix =
    typeof window !== 'undefined' ? `${window.location.origin}${window.location.pathname}` : '';
  const storeLink = partnerAccount ? `${originPrefix}#/store/${partnerAccount.slug}` : '';
  const inviteLink = partnerAccount ? `${originPrefix}#/join?invite=${partnerAccount.code}` : '';

  const [inviteMessageDraft, setInviteMessageDraft] = useState(
    () =>
      `هلا حبيبتي 🌷 إذا تحبين تبدين تسوقين جهاز LASER BEAUTY 3.0 المنزلي من بيتج وبعمولة ${formatCurrency(partnerSettings.commissionPersonal)} لكل طلب مسلّم:\nسجّلي من رابط دعوتي هذا:\n${inviteLink}\nدخلي بحساب كوكل واكتبي رقم هاتفج وتنفتح لج لوحة كاملة ويا صور ونصوص جاهزة.`,
  );

  if (!partnerAccount || !stats) return null;

  const storeConversionRate =
    partnerAccount.visits > 0
      ? Math.round((partnerOrders.length / partnerAccount.visits) * 1000) / 10
      : 0;

  const inviteVisits = partnerAccount.inviteVisits ?? 0;
  const membersWithFirstSuccess = teamMembers.filter((member) =>
    teamOrders.some((o) => o.partnerId === member.uid && isDeliveredOrder(o)),
  ).length;

  const shareUrl = async (title: string, text: string, url: string, actionKey: string) => {
    try {
      if (navigator.share) {
        await navigator.share({ title, text, url });
        markChecklistAction(actionKey);
      } else {
        await navigator.clipboard?.writeText(text);
        markChecklistAction(actionKey);
        toast('اننسخ النص والرابط — شاركيه بأي تطبيق تحبينه.');
      }
    } catch {
      toast('انلغت المشاركة.', 'info');
    }
  };

  return (
    <div className="space-y-6">
      <Reveal>
        <Card pad={false} className="panel-dark overflow-hidden p-0">
          <div className="grid gap-5 p-5 sm:grid-cols-[1fr_auto] sm:items-center">
            <div>
              <p className="mark text-[0.68rem] text-lilac">الرابط الأول — لتسويق المنتج للزبونات</p>
              <h1 className="mt-2 text-2xl text-cream">رابط المتجر الخاص بيج</h1>
              <p className="mt-1 text-xs leading-relaxed text-cream/75">
                دزّي هذا الرابط للزبونات أو حطّيه بالستوري والبايو. الزبونة تشوف متجر رسمي نظيف
                بدون أي ذكر للعمولات، وأول إحالة صحيحة تنحفظ بالمتصفح لمدة{' '}
                {publicSettings.attributionDays || 30} يوم.
              </p>
              <div className="mt-3 rounded-xl border border-white/12 bg-white/8 p-3">
                <p className="mark ltr-inline break-all text-right text-[0.84rem] text-lilac">
                  {storeLink}
                </p>
                <p className="mt-2 flex flex-wrap items-center gap-2 text-[0.74rem] text-cream/70">
                  كودج الخاص: <b className="mark text-cream">{partnerAccount.code}</b>
                </p>
              </div>
              <div className="mt-3 flex flex-wrap gap-2">
                <span onClick={() => markChecklistAction('copiedStoreLink')}>
                  <CopyButton
                    text={storeLink}
                    label="نسخ رابط المنتج"
                    done="اننسخ الرابط"
                    variant="primary"
                    size="md"
                  />
                </span>
                <button
                  type="button"
                  onClick={() =>
                    void shareUrl(
                      publicSettings.productName,
                      `${publicSettings.productName} — الدفع عند الاستلام\n${storeLink}`,
                      storeLink,
                      'copiedStoreLink',
                    )
                  }
                  className="btn bg-white/10 px-4 py-2.5 text-[0.82rem] text-cream hover:bg-white/20"
                >
                  <Share2 className="size-4" />
                  مشاركة الرابط
                </button>
                <Link
                  to={`/store/${partnerAccount.slug}`}
                  className="btn bg-white/10 px-4 py-2.5 text-[0.82rem] text-cream hover:bg-white/20"
                >
                  <Icon name="store" className="size-4" />
                  معاينة صفحة الزبونة
                </Link>
              </div>
            </div>

            <QrCodeCard
              url={storeLink}
              title="QR رابط المتجر"
              subtitle="يفتح متجر الزبونة مباشرة"
              downloadFileName={`laser-beauty-store-qr-${partnerAccount.code}.png`}
              darkCard
              onDownload={() => markChecklistAction('copiedStoreLink')}
              className="mx-auto"
            />
          </div>
        </Card>
      </Reveal>

      <div className="grid grid-cols-2 gap-3 md:grid-cols-4">
        <KpiCard
          label="نقرات رابط البيع"
          value={formatNumber(partnerAccount.visits)}
          icon="mouseClick"
          hint="نقرات فريدة بالجلسة"
        />
        <KpiCard
          label="الطلبات المنسوبة للرابط"
          value={formatNumber(partnerOrders.length)}
          icon="shoppingBag"
          hint="الطلبات المسجّلة فعلياً"
        />
        <KpiCard
          label="نسبة التحويل"
          value={`${storeConversionRate}٪`}
          icon="trending"
          hint="طلبات / نقرات"
        />
        <KpiCard
          label="العمولات المتحققة"
          value={formatCurrency(stats.earnedPersonalCommission, publicSettings.currency)}
          tone="plum"
          icon="coins"
          hint={`${formatNumber(stats.deliveredCount)} طلب مسلّم`}
        />
      </div>

      <Reveal>
        <Card>
          <SectionHeading
            overline="الرابط الثاني — لدعوة شريكات مبيعات"
            title="رابط وكود دعوة الفريق (المستوى الأول فقط)"
            desc={`هذا الرابط منفصل تماماً عن رابط البيع. دزّيه للبنات اللي يحبون ينضمّن كشريكات مبيعات بفريقج المباشر.`}
            className="mb-4"
          />
          <div className="grid gap-4 lg:grid-cols-[1fr_auto]">
            <div className="space-y-4">
              <div className="grid gap-3 sm:grid-cols-2">
                <div className="rounded-xl border border-dashed border-lilac bg-lilac-soft/40 p-4">
                  <p className="text-xs font-semibold text-mist">رابط دعوة الشريكات</p>
                  <p className="mark ltr-inline mt-1 break-all text-right text-[0.82rem] text-orchid-deep">
                    {inviteLink}
                  </p>
                  <div className="mt-3 flex flex-wrap gap-2">
                    <span onClick={() => markChecklistAction('sharedInviteLink')}>
                      <CopyButton text={inviteLink} label="نسخ رابط الدعوة" variant="primary" />
                    </span>
                    <Button
                      size="sm"
                      variant="ghost"
                      onClick={() =>
                        void shareUrl(
                          'دعوة شريكة مبيعات LASER BEAUTY 3.0',
                          inviteMessageDraft,
                          inviteLink,
                          'sharedInviteLink',
                        )
                      }
                      icon={<Share2 className="size-4" />}
                    >
                      مشاركة
                    </Button>
                  </div>
                </div>

                <div className="rounded-xl border border-sand bg-white/75 p-4">
                  <p className="text-xs font-semibold text-mist">كود الدعوة الثابت</p>
                  <p className="mark mt-1 font-display text-2xl tracking-[0.15em] text-plum">
                    {partnerAccount.code}
                  </p>
                  <p className="mt-2 text-xs leading-relaxed text-mist">
                    من تسجّل الشريكة الجديدة منه، تنربط تلقائياً بالمستوى الأول لفريقج.
                  </p>
                  <div className="mt-3" onClick={() => markChecklistAction('sharedInviteLink')}>
                    <CopyButton text={partnerAccount.code} label="نسخ الكود" variant="ghost" />
                  </div>
                </div>
              </div>

              <div className="rounded-xl border border-sand bg-shell/60 p-4 space-y-2.5">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <p className="text-xs font-semibold text-plum">
                    رسالة دعوة عراقية جاهزة (تكدرين تعدليها قبل الإرسال)
                  </p>
                  <button
                    type="button"
                    onClick={() =>
                      setInviteMessageDraft(
                        `هلا حبيبتي 🌷 إذا تحبين تبدين تسوقين جهاز LASER BEAUTY 3.0 المنزلي من بيتج وبعمولة ${formatCurrency(partnerSettings.commissionPersonal)} لكل طلب مسلّم:\nسجّلي من رابط دعوتي هذا:\n${inviteLink}\nدخلي بحساب كوكل واكتبي رقم هاتفج وتنفتح لج لوحة كاملة ويا صور ونصوص جاهزة.`,
                      )
                    }
                    className="cursor-pointer text-[0.72rem] font-semibold text-orchid-deep link-underline"
                  >
                    استعادة النص الافتراضي
                  </button>
                </div>
                <Textarea
                  value={inviteMessageDraft}
                  onChange={(e) => setInviteMessageDraft(e.target.value)}
                  className="min-h-24 bg-white text-[0.8rem]"
                />
                <div className="flex flex-wrap gap-2">
                  <span onClick={() => markChecklistAction('sharedInviteLink')}>
                    <CopyButton text={inviteMessageDraft} label="نسخ الرسالة" variant="primary" />
                  </span>
                  <a
                    href={`https://wa.me/?text=${encodeURIComponent(inviteMessageDraft)}`}
                    target="_blank"
                    rel="noopener noreferrer"
                    onClick={() => markChecklistAction('sharedInviteLink')}
                    className="btn btn-soft px-4 py-2 text-[0.8rem]"
                  >
                    <MessageCircle className="size-4" />
                    إرسال عبر واتساب
                  </a>
                </div>
              </div>
            </div>

            <QrCodeCard
              url={inviteLink}
              title="QR رابط الدعوة"
              subtitle="يفتح صفحة تسجيل الشريكة"
              downloadFileName={`laser-beauty-invite-qr-${partnerAccount.code}.png`}
              onDownload={() => markChecklistAction('sharedInviteLink')}
              className="mx-auto self-start"
            />
          </div>

          <div className="mt-4 grid grid-cols-3 gap-3 border-t border-sand/70 pt-4 text-center">
            <div className="rounded-xl bg-shell/70 p-3">
              <p className="text-[0.7rem] text-mist">نقرات رابط الدعوة</p>
              <p className="mt-1 font-display text-lg text-plum tabular-nums">
                {formatNumber(inviteVisits)}
              </p>
            </div>
            <div className="rounded-xl bg-shell/70 p-3">
              <p className="text-[0.7rem] text-mist">التسجيلات المكتملة</p>
              <p className="mt-1 font-display text-lg text-orchid-deep tabular-nums">
                {formatNumber(teamMembers.length)}
              </p>
            </div>
            <div className="rounded-xl bg-shell/70 p-3">
              <p className="text-[0.7rem] text-mist">عضوات حققن أول طلب ناجح</p>
              <p className="mt-1 font-display text-lg text-[#1f6b45] tabular-nums">
                {formatNumber(membersWithFirstSuccess)}
              </p>
            </div>
          </div>
          <p className="mt-2 text-[0.72rem] text-mist">
            ملاحظة: النقرات تقيس عدد الفتحات الفريدة للرابط بالجلسة، أما التسجيلات والطلبات الناجحة
            فهي أرقام فعلية مسجّلة بالحسابات المفعّلة والطلبات المسلّمة.
          </p>
        </Card>
      </Reveal>

      <Reveal>
        <Card>
          <SectionHeading overline="أحدث الطلبات من رابطج" title="متابعة سريعة" className="mb-3" />
          {partnerOrders.length === 0 ? (
            <EmptyState text="ماكو طلبات وصلت من رابطج بعد." icon="receipt" />
          ) : (
            <ul className="space-y-2">
              {partnerOrders.slice(0, 8).map((order) => (
                <li
                  key={order.id}
                  className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-sand bg-white/75 p-3"
                >
                  <div className="flex items-center gap-3">
                    <span className="grid size-9 shrink-0 place-items-center rounded-full bg-lilac-soft text-orchid-deep">
                      <Icon name={ORDER_SOURCES[order.sourceType]?.icon ?? 'link'} className="size-4" />
                    </span>
                    <div>
                      <p className="text-[0.84rem] font-semibold text-plum">
                        {order.customerName} · <span className="mark text-xs text-mist">{order.orderCode}</span>
                      </p>
                      <SourceBadge type={order.sourceType} code={order.sourceCode} />
                    </div>
                  </div>
                  <div className="flex items-center gap-3">
                    <StatusBadge status={order.status} />
                    <span className="text-xs font-semibold text-orchid-deep tabular-nums">
                      {formatCurrency(order.totalAmount, publicSettings.currency)}
                    </span>
                  </div>
                </li>
              ))}
            </ul>
          )}
        </Card>
      </Reveal>
    </div>
  );
}
