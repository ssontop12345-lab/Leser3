import { useMemo, useState } from 'react';
import { Check, Download, ExternalLink, Share2, Star } from 'lucide-react';
import { DEFAULT_MARKETING_ASSETS } from '../data/seed';
import { useApp, useCopy } from '../context/AppContext';
import type { MarketingAsset, MarketingCategory } from '../types';
import { buildDownloadFilename, isDirectVideoFile } from '../utils/attribution';
import { Button, Card, cn, EmptyState, Reveal } from './ui/Primitives';

const CATEGORY_TABS: Array<{ key: MarketingCategory; label: string }> = [
  { key: 'product', label: 'صور الجهاز' },
  { key: 'lifestyle', label: 'صور استخدام' },
  { key: 'stories', label: 'ستوريات' },
  { key: 'posts', label: 'منشورات' },
  { key: 'video', label: 'فيديو وسكربتات' },
  { key: 'copy', label: 'نصوص جاهزة' },
  { key: 'howto', label: 'طريقة الاستخدام' },
  { key: 'reply', label: 'ردود جاهزة' },
];

export function MarketingKitBrowser({
  partnerSlug,
  mode = 'partner',
  onAssetAction,
}: {
  partnerSlug?: string;
  mode?: 'partner' | 'admin';
  onAssetAction?: (asset: MarketingAsset) => void;
}) {
  const { marketingAssets, publicSettings, toast } = useApp();
  const { copy, copied } = useCopy();
  const [tab, setTab] = useState<MarketingCategory>('product');
  const [lightboxAsset, setLightboxAsset] = useState<MarketingAsset | null>(null);
  const [downloadingId, setDownloadingId] = useState<string | null>(null);

  const fallbackAssets: MarketingAsset[] = useMemo(
    () =>
      DEFAULT_MARKETING_ASSETS.map((item, idx) => ({
        ...item,
        id: `builtin_${idx + 1}`,
      })),
    [],
  );

  const visibleAssets = useMemo(() => {
    if (mode === 'admin') return marketingAssets;
    const activeRemote = marketingAssets.filter((a) => a.active);
    return activeRemote.length > 0 ? activeRemote : fallbackAssets;
  }, [marketingAssets, mode, fallbackAssets]);

  const itemsForTab = useMemo(
    () =>
      visibleAssets
        .filter((a) => a.category === tab)
        .sort((a, b) => {
          const featDiff = Number(Boolean(b.featured)) - Number(Boolean(a.featured));
          if (featDiff !== 0) return featDiff;
          return (a.sortOrder ?? 999) - (b.sortOrder ?? 999);
        }),
    [visibleAssets, tab],
  );

  const originPrefix =
    typeof window !== 'undefined' ? `${window.location.origin}${window.location.pathname}` : '';
  const storeLink = partnerSlug ? `${originPrefix}#/store/${partnerSlug}` : `${originPrefix}#/store`;

  const triggerDownload = async (asset: MarketingAsset, targetUrl: string) => {
    const filename = buildDownloadFilename(
      asset.title,
      asset.fileName,
      targetUrl,
      asset.fileFormat,
    );
    setDownloadingId(asset.id);
    try {
      const response = await fetch(targetUrl);
      if (!response.ok) throw new Error('fetch failed');
      const blob = await response.blob();
      const objectUrl = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = objectUrl;
      a.download = filename;
      document.body.appendChild(a);
      a.click();
      a.remove();
      URL.revokeObjectURL(objectUrl);
      onAssetAction?.(asset);
      toast(`انحفظ الملف (${filename}) بجودته الأصلية.`);
    } catch {
      const a = document.createElement('a');
      a.href = targetUrl;
      a.download = filename;
      a.target = '_blank';
      a.rel = 'noopener noreferrer';
      document.body.appendChild(a);
      a.click();
      a.remove();
      onAssetAction?.(asset);
    } finally {
      setDownloadingId(null);
    }
  };

  const shareOrCopy = (text: string, asset?: MarketingAsset) => async () => {
    try {
      if (navigator.share) {
        await navigator.share({ text });
      } else {
        await copy(text, 'اننسخ النص — الصقيه بمنشورج');
      }
      if (asset) onAssetAction?.(asset);
    } catch {
      await copy(text, 'اننسخ النص — الصقيه بمنشورج');
      if (asset) onAssetAction?.(asset);
    }
  };

  const isTextOnlyTab = tab === 'copy' || tab === 'reply' || tab === 'video';

  return (
    <div className="space-y-4">
      <div className="no-bar flex gap-2 overflow-x-auto pb-1">
        {CATEGORY_TABS.map((item) => {
          const count = visibleAssets.filter((a) => a.category === item.key).length;
          return (
            <button
              key={item.key}
              type="button"
              onClick={() => setTab(item.key)}
              className={cn(
                'chip shrink-0 cursor-pointer border px-3.5 py-2 text-[0.78rem] transition',
                tab === item.key
                  ? 'border-transparent bg-gradient-to-l from-orchid-deep to-orchid text-white'
                  : 'border-sand bg-white/80 text-plum hover:border-orchid',
              )}
            >
              {item.label}
              <span
                className={cn('tabular-nums', tab === item.key ? 'text-white/75' : 'text-mist')}
              >
                {count}
              </span>
            </button>
          );
        })}
      </div>

      {itemsForTab.length === 0 ? (
        <EmptyState
          text={
            mode === 'admin'
              ? 'ماكو مواد مضافة بهذا القسم بعد — تكدر تضيف مواد جديدة أو تفعّل الحزمة الأساسية.'
              : 'ماكو مواد منشورة بهذا القسم حالياً — الإدارة دا تحدّث المكتبة.'
          }
          icon="layers"
        />
      ) : isTextOnlyTab && itemsForTab.every((i) => !i.mediaUrl) ? (
        <div className="grid gap-3 lg:grid-cols-2">
          {itemsForTab.map((item, idx) => (
            <Reveal key={item.id} delay={idx * 40}>
              <Card className="flex h-full flex-col">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <h3 className="text-base">{item.title}</h3>
                  <div className="flex flex-wrap items-center gap-1.5">
                    {item.featured && (
                      <span className="chip bg-[#faf0d8] text-[0.66rem] text-[#6b4f13]">
                        <Star className="size-3 fill-current" />
                        مميزة
                      </span>
                    )}
                    {item.fileFormat && (
                      <span className="mark chip bg-white text-[0.66rem] text-plum ring-1 ring-sand">
                        {item.fileFormat}
                      </span>
                    )}
                    {item.subTag && (
                      <span className="chip bg-lilac-soft text-[0.68rem] text-orchid-deep">
                        {item.subTag}
                      </span>
                    )}
                  </div>
                </div>

                {item.videoUrl && isDirectVideoFile(item.videoUrl) ? (
                  <div className="mt-3 space-y-2">
                    <video
                      src={item.videoUrl}
                      controls
                      preload="metadata"
                      className="max-h-64 w-full rounded-xl bg-black/90"
                    />
                    <div className="flex flex-wrap items-center justify-between gap-2 text-[0.72rem] text-mist">
                      <span>
                        {[item.fileFormat, item.fileSizeLabel, item.dimensions]
                          .filter(Boolean)
                          .join(' · ') || 'فيديو بالصيغة الأصلية'}
                      </span>
                      <Button
                        size="sm"
                        variant="soft"
                        disabled={downloadingId === item.id}
                        onClick={() => void triggerDownload(item, item.videoUrl!)}
                        icon={<Download className="size-3.5" />}
                      >
                        {downloadingId === item.id ? 'دا ينحفظ...' : 'تنزيل الفيديو الأصلي'}
                      </Button>
                    </div>
                  </div>
                ) : item.videoUrl ? (
                  <a
                    href={item.videoUrl}
                    target="_blank"
                    rel="noopener noreferrer"
                    onClick={() => onAssetAction?.(item)}
                    className="mt-2 inline-flex items-center gap-2 rounded-xl border border-lilac bg-lilac-soft/40 px-3 py-2 text-xs font-semibold text-orchid-deep hover:bg-lilac-soft"
                  >
                    <ExternalLink className="size-4" />
                    مشاهدة الفيديو بالرابط الخارجي
                  </a>
                ) : null}

                {item.body && (
                  <pre className="mt-2 flex-1 whitespace-pre-wrap rounded-xl bg-shell/70 p-3 font-body text-[0.82rem] leading-relaxed text-plum">
                    {item.body}
                  </pre>
                )}

                <div className="mt-3 flex flex-wrap gap-2">
                  <Button
                    size="sm"
                    onClick={shareOrCopy(
                      `${item.body ?? item.title}\n\nللطلب المباشر (${Math.round(publicSettings.price).toLocaleString('en-US')} ${publicSettings.currency}):\n${storeLink}`,
                      item,
                    )}
                    icon={<Check className="size-4" />}
                  >
                    نسخ النص ويا رابطي
                  </Button>
                  {item.body && (
                    <Button
                      size="sm"
                      variant="ghost"
                      onClick={() => {
                        void copy(item.body!, 'اننسخ النص');
                        onAssetAction?.(item);
                      }}
                    >
                      {copied === item.body ? 'اننسخ' : 'النص فقط'}
                    </Button>
                  )}
                </div>
              </Card>
            </Reveal>
          ))}
        </div>
      ) : (
        <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-4">
          {itemsForTab.map((asset, idx) => {
            const metaLine = [asset.fileFormat, asset.fileSizeLabel, asset.dimensions]
              .filter(Boolean)
              .join(' · ');
            return (
              <Reveal key={asset.id} delay={idx * 40}>
                <Card pad={false} hover className="group flex h-full flex-col overflow-hidden">
                  {asset.videoUrl && isDirectVideoFile(asset.videoUrl) ? (
                    <video
                      src={asset.videoUrl}
                      controls
                      preload="metadata"
                      className="h-44 w-full bg-black object-contain sm:h-48"
                    />
                  ) : asset.mediaUrl ? (
                    <button
                      type="button"
                      onClick={() => setLightboxAsset(asset)}
                      className="block w-full cursor-zoom-in bg-white"
                    >
                      <img
                        src={asset.mediaUrl}
                        alt={asset.title}
                        loading="lazy"
                        className="h-44 w-full bg-white object-contain p-1.5 transition duration-500 group-hover:scale-105 sm:h-48"
                      />
                    </button>
                  ) : (
                    <div
                      className="flex h-36 items-end p-3 text-white sm:h-40"
                      style={{
                        background: `linear-gradient(145deg, ${asset.bgFrom || '#3b2c4c'}, ${asset.bgTo || '#7b5ea7'})`,
                      }}
                    >
                      <p className="font-semibold leading-snug">{asset.title}</p>
                    </div>
                  )}
                  <div className="flex flex-1 flex-col p-3">
                    <div className="flex items-center justify-between gap-1.5">
                      <p className="truncate text-[0.8rem] font-semibold text-plum">{asset.title}</p>
                      {asset.featured && (
                        <span className="chip shrink-0 bg-[#faf0d8] text-[0.62rem] text-[#6b4f13]">
                          <Star className="size-2.5 fill-current" />
                          مميزة
                        </span>
                      )}
                    </div>
                    {asset.body && (
                      <p className="mt-1 line-clamp-2 text-[0.7rem] leading-relaxed text-mist">
                        {asset.body}
                      </p>
                    )}
                    {metaLine && (
                      <p className="mark mt-1.5 truncate text-[0.66rem] text-orchid">
                        {metaLine}
                      </p>
                    )}
                    <div className="mt-auto flex flex-wrap items-center justify-between gap-2 pt-2">
                      <span className="chip bg-shell text-[0.66rem] text-mist">
                        {asset.subTag || 'مادة'}
                      </span>
                      {(asset.videoUrl && isDirectVideoFile(asset.videoUrl)) || asset.mediaUrl ? (
                        <button
                          type="button"
                          disabled={downloadingId === asset.id}
                          onClick={() =>
                            void triggerDownload(
                              asset,
                              (asset.videoUrl && isDirectVideoFile(asset.videoUrl)
                                ? asset.videoUrl
                                : asset.mediaUrl)!,
                            )
                          }
                          className="chip cursor-pointer border border-sand bg-white/80 text-plum transition hover:border-orchid"
                        >
                          <Download className="size-3.5" />
                          {downloadingId === asset.id
                            ? 'جاري...'
                            : `حفظ ${asset.fileFormat || ''}`.trim()}
                        </button>
                      ) : asset.body ? (
                        <button
                          type="button"
                          onClick={() => {
                            void copy(asset.body!, 'اننسخ النص');
                            onAssetAction?.(asset);
                          }}
                          className="chip cursor-pointer border border-sand bg-white/80 text-plum transition hover:border-orchid"
                        >
                          نسخ النص
                        </button>
                      ) : null}
                    </div>
                  </div>
                </Card>
              </Reveal>
            );
          })}
        </div>
      )}

      {lightboxAsset && lightboxAsset.mediaUrl && (
        <div
          className="fixed inset-0 z-[90] grid place-items-center bg-plum/60 p-4 backdrop-blur-sm"
          onClick={() => setLightboxAsset(null)}
        >
          <div
            className="pop max-h-[88vh] max-w-3xl overflow-hidden rounded-xl2 bg-cream p-3"
            onClick={(e) => e.stopPropagation()}
          >
            <img
              src={lightboxAsset.mediaUrl}
              alt={lightboxAsset.title}
              className="max-h-[68vh] w-full rounded-xl bg-white object-contain p-1"
            />
            <div className="mt-2.5 flex flex-wrap items-center justify-between gap-2">
              <div className="min-w-0">
                <p className="truncate text-[0.82rem] font-semibold text-plum">
                  {lightboxAsset.title}
                </p>
                <p className="text-[0.7rem] text-mist">
                  {[
                    lightboxAsset.fileName,
                    lightboxAsset.fileFormat,
                    lightboxAsset.fileSizeLabel,
                    lightboxAsset.dimensions,
                  ]
                    .filter(Boolean)
                    .join(' · ') || 'معاينة — اضغطي بأي مكان للإغلاق'}
                </p>
              </div>
              <div className="flex flex-wrap gap-2">
                <Button
                  size="sm"
                  onClick={() => void triggerDownload(lightboxAsset, lightboxAsset.mediaUrl!)}
                  icon={<Download className="size-4" />}
                >
                  تنزيل الأصل
                </Button>
                <Button
                  size="sm"
                  variant="ghost"
                  onClick={shareOrCopy(
                    `${lightboxAsset.title}\n${storeLink}`,
                    lightboxAsset,
                  )}
                  icon={<Share2 className="size-4" />}
                >
                  مشاركة النص والرابط
                </Button>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
