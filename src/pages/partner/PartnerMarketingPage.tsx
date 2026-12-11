import { useMemo } from 'react';
import { DEFAULT_MARKETING_ASSETS } from '../../data/seed';
import { useApp } from '../../context/AppContext';
import { formatCurrency, formatNumber } from '../../utils/calculations';
import { Card, CopyButton, Icon, Reveal, SectionHeading } from '../../components/ui/Primitives';
import { MarketingKitBrowser } from '../../components/MarketingKitBrowser';

export function PartnerMarketingPage() {
  const { partnerAccount, marketingAssets, publicSettings, markChecklistAction } = useApp();

  const counts = useMemo(() => {
    const activeRemote = marketingAssets.filter((a) => a.active);
    const active = activeRemote.length > 0 ? activeRemote : DEFAULT_MARKETING_ASSETS;
    return {
      images: active.filter((a) =>
        ['product', 'lifestyle', 'stories', 'posts', 'howto'].includes(a.category),
      ).length,
      copy: active.filter((a) => a.category === 'copy').length,
      reply: active.filter((a) => a.category === 'reply').length,
      video: active.filter((a) => a.category === 'video').length,
    };
  }, [marketingAssets]);

  if (!partnerAccount) return null;

  const originPrefix =
    typeof window !== 'undefined' ? `${window.location.origin}${window.location.pathname}` : '';
  const storeLink = `${originPrefix}#/store/${partnerAccount.slug}`;

  return (
    <div className="space-y-5">
      <Reveal>
        <Card pad={false} className="overflow-hidden">
          <div className="grid gap-4 p-5 lg:grid-cols-[1.05fr_0.95fr]">
            <div>
              <p className="mark text-[0.66rem] text-orchid">مكتبة التسويق</p>
              <h1 className="mt-2 text-[1.65rem] leading-tight">صور ونصوص وردود جاهزة للنشر</h1>
              <p className="mt-2 max-w-prose text-[0.84rem] leading-relaxed text-mist">
                كل المواد المرفوعة من الإدارة تلكيها هنا جاهزة للنسخ والمشاركة: صور الجهاز، صور
                الاستخدام، بوستات وستوريات مكتوبة باللهجة العراقية، ردود سريعة على استفسارات
                الزبونات، وفيديوهات إذا متوفرة.
              </p>

              <div className="mt-4 rounded-xl border border-dashed border-lilac bg-lilac-soft/40 p-3">
                <p className="text-[0.7rem] font-semibold text-mist">
                  رابط المتجر اللي ترفقينه ويا كل منشور
                </p>
                <p className="mark ltr-inline mt-1 break-all text-right text-[0.82rem] text-orchid-deep">
                  {storeLink}
                </p>
                <div className="mt-3 flex flex-wrap gap-2">
                  <CopyButton
                    text={`${publicSettings.productName}\nالسعر: ${formatCurrency(publicSettings.price, publicSettings.currency)} · الدفع عند الاستلام\nبغداد ${formatCurrency(publicSettings.shippingBaghdad)} · المحافظات ${formatCurrency(publicSettings.shippingProvinces)}\nللطلب المباشر:\n${storeLink}`}
                    label="نسخ الرابط ويا السعر"
                    variant="primary"
                    size="md"
                  />
                  <CopyButton text={storeLink} label="نسخ الرابط فقط" variant="ghost" size="md" />
                </div>
              </div>
            </div>

            <div className="grid grid-cols-2 gap-3">
              {[
                {
                  icon: 'camera',
                  t: `${formatNumber(counts.images)} صور وستوريات`,
                  d: 'صور الجهاز ولايف ستايل ومنشورات',
                },
                {
                  icon: 'layers',
                  t: `${formatNumber(counts.copy)} نصوص إعلانية`,
                  d: 'بوستات وستوريات باللهجة العراقية',
                },
                {
                  icon: 'message',
                  t: `${formatNumber(counts.reply)} ردود سريعة`,
                  d: 'للتعليقات والرسائل الخاصة',
                },
                {
                  icon: 'video',
                  t: `${formatNumber(counts.video)} سكربتات وفيديو`,
                  d: 'أفكار ريلز ومقاطع تعريفية',
                },
              ].map((stat) => (
                <div key={stat.t} className="rounded-xl border border-sand bg-white/70 p-3">
                  <span className="grid size-9 place-items-center rounded-lg bg-lilac-soft text-orchid-deep">
                    <Icon name={stat.icon} className="size-4" />
                  </span>
                  <p className="mt-2 text-[0.8rem] font-semibold leading-snug text-plum">
                    {stat.t}
                  </p>
                  <p className="mt-1 text-[0.7rem] leading-snug text-mist">{stat.d}</p>
                </div>
              ))}
            </div>
          </div>
        </Card>
      </Reveal>

      <SectionHeading
        overline="المواد التسويقية"
        title="اختاري القسم وانسخي مباشرة"
        desc="المواد تتحدث تلقائياً من الإدارة أول ما تنضاف صور أو نصوص جديدة."
      />

      <MarketingKitBrowser
        partnerSlug={partnerAccount.slug}
        mode="partner"
        onAssetAction={() => markChecklistAction('downloadedMarketingAsset')}
      />

      <Reveal>
        <Card className="bg-gradient-to-br from-white via-shell/60 to-sand/50">
          <h3 className="text-lg">قواعد نشر مهم تلتزمين بيها</h3>
          <div className="mt-3 grid gap-2 sm:grid-cols-2">
            {[
              'تأكدي إن رابط المتجر الخاص بيج مكتوب واضح بالمنشور أو الستوري.',
              `التزمي بالأسعار الحقيقية: ${formatCurrency(publicSettings.price)} + توصيل بغداد ${formatCurrency(publicSettings.shippingBaghdad)} / المحافظات ${formatCurrency(publicSettings.shippingProvinces)}.`,
              'لا تذكرين أي وعود بإزالة شعر نهائية أو أمان ١٠٠٪ أو مواصفات غير مذكورة بالمتجر.',
              'وضّحي للزبونة إن الجهاز يشتغل بتقنية IPL المنزلية والدفع عند الاستلام.',
            ].map((item) => (
              <div
                key={item}
                className="flex items-start gap-2.5 rounded-xl border border-sand bg-white/75 p-3 text-[0.78rem] leading-relaxed text-plum"
              >
                <Icon name="check" className="mt-0.5 size-4 shrink-0 text-[#1f6b45]" />
                {item}
              </div>
            ))}
          </div>
        </Card>
      </Reveal>
    </div>
  );
}
