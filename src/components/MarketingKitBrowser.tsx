import { useEffect, useMemo, useState } from 'react';
import {
  Check,
  Copy,
  Download,
  ExternalLink,
  Film,
  Image as ImageIcon,
  MessageSquare,
  Share2,
  Star,
  X,
} from 'lucide-react';
import { DEFAULT_MARKETING_ASSETS } from '../data/seed';
import { useApp, useCopy } from '../context/AppContext';
import type { MarketingAsset } from '../types';
import {
  buildDownloadFilename,
  isDirectVideoFile,
  isImageMarketingCategory,
} from '../utils/attribution';
import { normalizeDateValue } from '../utils/calculations';
import {
  Button,
  Card,
  cn,
  EmptyState,
  Modal,
  Reveal,
  SearchInput,
  Select,
} from './ui/Primitives';

export type KitSectionKey = 'images' | 'video' | 'copy' | 'reply';
type SortMode = 'featured' | 'newest' | 'alpha';

const SECTION_TABS: Array<{ key: KitSectionKey; label: string }> = [
  { key: 'images', label: 'الصور' },
  { key: 'video', label: 'الفيديوهات' },
  { key: 'copy', label: 'نصوص جاهزة' },
  { key: 'reply', label: 'ردود سريعة' },
];

export function MarketingKitBrowser({
  partnerSlug,
  mode = 'partner',
  initialTab = 'images',
  onTabChange,
  onAssetAction,
}: {
  partnerSlug?: string;
  mode?: 'partner' | 'admin';
  initialTab?: KitSectionKey;
  onTabChange?: (nextTab: KitSectionKey) => void;
  onAssetAction?: (asset: MarketingAsset) => void;
}) {
  const { marketingAssets, publicSettings, toast } = useApp();
  const { copy, copied } = useCopy();
  const [tab, setTab] = useState<KitSectionKey>(initialTab);
  const [searchQuery, setSearchQuery] = useState('');
  const [sortMode, setSortMode] = useState<SortMode>('featured');
  const [lightboxAsset, setLightboxAsset] = useState<MarketingAsset | null>(null);
  const [shareFallbackAsset, setShareFallbackAsset] = useState<MarketingAsset | null>(null);
  const [downloadingId, setDownloadingId] = useState<string | null>(null);
  const [sharingId, setSharingId] = useState<string | null>(null);

  useEffect(() => {
    setTab(initialTab);
  }, [initialTab]);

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

  const counts = useMemo(
    () => ({
      images: visibleAssets.filter((a) => isImageMarketingCategory(a.category)).length,
      video: visibleAssets.filter((a) => a.category === 'video').length,
      copy: visibleAssets.filter((a) => a.category === 'copy').length,
      reply: visibleAssets.filter((a) => a.category === 'reply').length,
    }),
    [visibleAssets],
  );

  const itemsForTab = useMemo(() => {
    const cleanQ = searchQuery.trim().toLowerCase();
    return visibleAssets
      .filter((asset) => {
        if (tab === 'images') {
          if (!isImageMarketingCategory(asset.category)) return false;
        } else if (asset.category !== tab) {
          return false;
        }
        if (!cleanQ) return true;
        const haystack = [asset.title, asset.description, asset.body, asset.subTag]
          .filter(Boolean)
          .join(' ')
          .toLowerCase();
        return haystack.includes(cleanQ);
      })
      .sort((a, b) => {
        if (sortMode === 'alpha') {
          return a.title.localeCompare(b.title, 'ar');
        }
        if (sortMode === 'newest') {
          return (
            normalizeDateValue(b.updatedAt || b.createdAt).getTime() -
            normalizeDateValue(a.updatedAt || a.createdAt).getTime()
          );
        }
        const featDiff = Number(Boolean(b.featured)) - Number(Boolean(a.featured));
        if (featDiff !== 0) return featDiff;
        return (a.sortOrder ?? 999) - (b.sortOrder ?? 999);
      });
  }, [visibleAssets, tab, searchQuery, sortMode]);

  const originPrefix =
    typeof window !== 'undefined' ? `${window.location.origin}${window.location.pathname}` : '';
  const storeLink = partnerSlug ? `${originPrefix}#/store/${partnerSlug}` : `${originPrefix}#/store`;

  const buildAssetMarketingCopy = (asset: MarketingAsset, includeLink = true) => {
    const baseText = (asset.body || asset.description || asset.title).trim();
    if (!includeLink) return baseText;
    return `${baseText}\n\nللطلب المباشر (${Math.round(publicSettings.price).toLocaleString('en-US')} ${publicSettings.currency}):\n${storeLink}`;
  };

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
      window.setTimeout(() => URL.revokeObjectURL(objectUrl), 1500);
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
      toast('فتحنا رابط التنزيل المباشر للملف.', 'info');
    } finally {
      setDownloadingId(null);
    }
  };

  const handleVideoOrAssetShare = async (asset: MarketingAsset) => {
    const shareText = buildAssetMarketingCopy(asset, true);
    const targetUrl = asset.videoUrl || asset.mediaUrl;
    setSharingId(asset.id);

    try {
      // Try Web Share API with file when browser/device supports sharing media files directly
      if (targetUrl && typeof navigator !== 'undefined' && typeof navigator.share === 'function') {
        if (typeof navigator.canShare === 'function' && isDirectVideoFile(targetUrl)) {
          try {
            const resp = await fetch(targetUrl);
            if (resp.ok) {
              const blob = await resp.blob();
              const filename = buildDownloadFilename(
                asset.title,
                asset.fileName,
                targetUrl,
                asset.fileFormat || 'MP4',
              );
              const file = new File([blob], filename, { type: blob.type || 'video/mp4' });
              if (navigator.canShare({ files: [file] })) {
                await navigator.share({
                  title: asset.title,
                  text: shareText,
                  files: [file],
                });
                onAssetAction?.(asset);
                toast('تم فتح قائمة المشاركة بالجهاز.');
                return;
              }
            }
          } catch (err) {
            if ((err as Error)?.name === 'AbortError') return;
            // Fall through to text/modal fallback
          }
        }

        // Try text-only native share if supported, otherwise open manual social guidance modal
        try {
          if (!asset.videoUrl) {
            await navigator.share({ title: asset.title, text: shareText });
            onAssetAction?.(asset);
            return;
          }
        } catch (err) {
          if ((err as Error)?.name === 'AbortError') return;
        }
      }

      // Show explicit step-by-step guidance modal for Facebook / Instagram / TikTok / WhatsApp
      setShareFallbackAsset(asset);
      onAssetAction?.(asset);
    } finally {
      setSharingId(null);
    }
  };

  const shareTextOrCopy = (text: string, asset?: MarketingAsset) => async () => {
    try {
      if (navigator.share) {
        await navigator.share({ text });
      } else {
        await copy(text, 'اننسخ النص — الصقيه بمنشورج');
      }
      if (asset) onAssetAction?.(asset);
    } catch (err) {
      if ((err as Error)?.name === 'AbortError') return;
      await copy(text, 'اننسخ النص — الصقيه بمنشورج');
      if (asset) onAssetAction?.(asset);
    }
  };

  const renderVideoSection = () => (
    <div className="grid gap-4 md:grid-cols-2">
      {itemsForTab.map((item, idx) => {
        const hasPlayableVideo = Boolean(item.videoUrl && isDirectVideoFile(item.videoUrl));
        const hasExternalVideo = Boolean(item.videoUrl && !hasPlayableVideo);
        const marketingCopy = buildAssetMarketingCopy(item, true);
        const metaText = [item.fileFormat || (hasPlayableVideo ? 'MP4' : ''), item.fileSizeLabel]
          .filter(Boolean)
          .join(' · ');

        return (
          <Reveal key={item.id} delay={idx * 40}>
            <Card className="flex h-full flex-col gap-3">
              <div className="flex flex-wrap items-start justify-between gap-2">
                <div className="min-w-0 flex-1">
                  <div className="flex flex-wrap items-center gap-1.5">
                    {item.featured && (
                      <span className="chip bg-[#faf0d8] text-[0.66rem] text-[#6b4f13]">
                        <Star className="size-3 fill-current" />
                        مميز
                      </span>
                    )}
                    {item.subTag && (
                      <span className="chip bg-lilac-soft text-[0.68rem] text-orchid-deep">
                        {item.subTag}
                      </span>
                    )}
                    {metaText && (
                      <span className="mark chip bg-white text-[0.66rem] text-plum ring-1 ring-sand">
                        {metaText}
                      </span>
                    )}
                  </div>
                  <h3 className="mt-1.5 text-base leading-snug text-plum">{item.title}</h3>
                  {item.description && (
                    <p className="mt-1 text-[0.78rem] leading-relaxed text-mist">
                      {item.description}
                    </p>
                  )}
                </div>
              </div>

              {hasPlayableVideo && item.videoUrl ? (
                <div className="overflow-hidden rounded-xl border border-sand bg-[#17111f]">
                  <video
                    src={item.videoUrl}
                    controls
                    playsInline
                    preload="metadata"
                    className="max-h-72 w-full object-contain"
                  />
                </div>
              ) : hasExternalVideo && item.videoUrl ? (
                <a
                  href={item.videoUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  onClick={() => onAssetAction?.(item)}
                  className="inline-flex items-center justify-center gap-2 rounded-xl border border-lilac bg-lilac-soft/45 px-4 py-3 text-xs font-semibold text-orchid-deep transition hover:bg-lilac-soft"
                >
                  <ExternalLink className="size-4" />
                  فتح ومعاينة الفيديو بالرابط الخارجي
                </a>
              ) : (
                <div className="flex items-center gap-2 rounded-xl bg-shell/80 px-3 py-2.5 text-xs text-mist">
                  <Film className="size-4 text-orchid" />
                  سكربت / فكرة فيديو جاهزة للتصوير والنشر
                </div>
              )}

              {item.body && (
                <div className="rounded-xl border border-sand/80 bg-shell/65 p-3">
                  <p className="mb-1 text-[0.68rem] font-semibold text-orchid-deep">
                    النص التسويقي المرفق:
                  </p>
                  <pre className="max-h-40 overflow-y-auto whitespace-pre-wrap font-body text-[0.8rem] leading-relaxed text-plum">
                    {item.body}
                  </pre>
                </div>
              )}

              <div className="mt-auto grid gap-2 pt-1 sm:grid-cols-2">
                {hasPlayableVideo && item.videoUrl && (
                  <Button
                    size="md"
                    variant="primary"
                    block
                    disabled={downloadingId === item.id}
                    onClick={() => void triggerDownload(item, item.videoUrl!)}
                    icon={<Download className="size-4" />}
                  >
                    {downloadingId === item.id ? 'دا ينحفظ...' : 'تنزيل الفيديو الأصلي'}
                  </Button>
                )}

                <Button
                  size="md"
                  variant={hasPlayableVideo ? 'soft' : 'primary'}
                  block
                  onClick={() => {
                    void copy(marketingCopy, 'اننسخ النص التسويقي ويا رابطج');
                    onAssetAction?.(item);
                  }}
                  icon={copied === marketingCopy ? <Check className="size-4" /> : <Copy className="size-4" />}
                >
                  {copied === marketingCopy ? 'اننسخ النص' : 'نسخ النص التسويقي'}
                </Button>

                {item.body && (
                  <Button
                    size="sm"
                    variant="ghost"
                    block
                    onClick={() => {
                      void copy(item.body!, 'اننسخ النص بدون الرابط');
                      onAssetAction?.(item);
                    }}
                  >
                    {copied === item.body ? 'اننسخ' : 'نسخ النص فقط'}
                  </Button>
                )}

                <Button
                  size="sm"
                  variant="ghost"
                  block
                  disabled={sharingId === item.id}
                  onClick={() => void handleVideoOrAssetShare(item)}
                  icon={<Share2 className="size-4" />}
                >
                  {sharingId === item.id ? 'دا يجهّز...' : 'مشاركة للفيس / إنستا / تيك توك'}
                </Button>
              </div>
            </Card>
          </Reveal>
        );
      })}
    </div>
  );

  const renderTextSection = () => (
    <div className="grid gap-3 lg:grid-cols-2">
      {itemsForTab.map((item, idx) => {
        const textWithLink = buildAssetMarketingCopy(item, true);
        return (
          <Reveal key={item.id} delay={idx * 35}>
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
                  {item.subTag && (
                    <span className="chip bg-lilac-soft text-[0.68rem] text-orchid-deep">
                      {item.subTag}
                    </span>
                  )}
                </div>
              </div>

              {item.description && (
                <p className="mt-1 text-[0.76rem] text-mist">{item.description}</p>
              )}

              {item.body && (
                <pre className="mt-2 flex-1 whitespace-pre-wrap rounded-xl bg-shell/70 p-3 font-body text-[0.82rem] leading-relaxed text-plum">
                  {item.body}
                </pre>
              )}

              <div className="mt-3 flex flex-wrap gap-2">
                <Button
                  size="sm"
                  onClick={shareTextOrCopy(textWithLink, item)}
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
        );
      })}
    </div>
  );

  const renderImagesSection = () => (
    <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-4">
      {itemsForTab.map((asset, idx) => {
        const metaLine = [asset.fileFormat, asset.fileSizeLabel, asset.dimensions]
          .filter(Boolean)
          .join(' · ');
        return (
          <Reveal key={asset.id} delay={idx * 30}>
            <Card pad={false} hover className="group flex h-full flex-col overflow-hidden">
              {asset.mediaUrl ? (
                <button
                  type="button"
                  onClick={() => setLightboxAsset(asset)}
                  className="block w-full cursor-zoom-in bg-white"
                  aria-label={`معاينة ${asset.title}`}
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

                {(asset.description || asset.body) && (
                  <p className="mt-1 line-clamp-2 text-[0.7rem] leading-relaxed text-mist">
                    {asset.description || asset.body}
                  </p>
                )}

                {metaLine && (
                  <p className="mark mt-1.5 truncate text-[0.66rem] text-orchid">{metaLine}</p>
                )}

                <div className="mt-auto flex flex-wrap items-center justify-between gap-2 pt-2.5">
                  <span className="chip bg-shell text-[0.66rem] text-mist">
                    {asset.subTag || 'صورة'}
                  </span>
                  {asset.mediaUrl ? (
                    <button
                      type="button"
                      disabled={downloadingId === asset.id}
                      onClick={() => void triggerDownload(asset, asset.mediaUrl!)}
                      className="chip cursor-pointer border border-sand bg-white/90 px-3 py-1.5 font-semibold text-plum transition hover:border-orchid hover:text-orchid-deep"
                    >
                      <Download className="size-3.5" />
                      {downloadingId === asset.id ? 'جاري...' : 'تنزيل'}
                    </button>
                  ) : asset.body ? (
                    <button
                      type="button"
                      onClick={() => {
                        void copy(asset.body!, 'اننسخ النص');
                        onAssetAction?.(asset);
                      }}
                      className="chip cursor-pointer border border-sand bg-white/90 px-3 py-1.5 text-plum transition hover:border-orchid"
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
  );

  return (
    <div className="space-y-4">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div className="no-bar flex gap-2 overflow-x-auto pb-1">
          {SECTION_TABS.map((item) => {
            const count = counts[item.key];
            const TabIcon =
              item.key === 'images'
                ? ImageIcon
                : item.key === 'video'
                  ? Film
                  : item.key === 'reply'
                    ? MessageSquare
                    : Copy;
            return (
              <button
                key={item.key}
                type="button"
                onClick={() => {
                  setTab(item.key);
                  onTabChange?.(item.key);
                }}
                className={cn(
                  'chip shrink-0 cursor-pointer border px-4 py-2 text-[0.82rem] font-semibold transition',
                  tab === item.key
                    ? 'border-transparent bg-gradient-to-l from-orchid-deep to-orchid text-white shadow-[0_10px_20px_-12px_rgba(86,61,120,.8)]'
                    : 'border-sand bg-white/85 text-plum hover:border-orchid',
                )}
              >
                <TabIcon className="size-3.5" />
                {item.label}
                <span
                  className={cn(
                    'tabular-nums',
                    tab === item.key ? 'text-white/80' : 'text-mist',
                  )}
                >
                  {count}
                </span>
              </button>
            );
          })}
        </div>

        <div className="flex min-w-0 flex-col gap-2 sm:flex-row sm:items-center">
          <SearchInput
            value={searchQuery}
            onChange={setSearchQuery}
            placeholder="ابحثي بالعنوان أو الوصف..."
          />
          <Select
            value={sortMode}
            onChange={(e) => setSortMode(e.target.value as SortMode)}
            className="sm:w-40"
            aria-label="ترتيب العرض"
          >
            <option value="featured">الأولوية والمميز</option>
            <option value="newest">الأحدث إضافةً</option>
            <option value="alpha">حسب العنوان</option>
          </Select>
        </div>
      </div>

      {itemsForTab.length === 0 ? (
        <EmptyState
          text={
            searchQuery.trim()
              ? 'ما لكينا نتائج مطابقة لبحثج بهالقسم — جربي كلمة ثانية.'
              : mode === 'admin'
                ? 'ماكو مواد مضافة بهذا القسم بعد — تكدر تضيف مواد جديدة أو تستورد الحزمة الأساسية.'
                : 'ماكو مواد منشورة بهذا القسم حالياً — الإدارة دا تحدّث المكتبة.'
          }
          icon={tab === 'video' ? 'video' : 'layers'}
        />
      ) : tab === 'video' ? (
        renderVideoSection()
      ) : tab === 'copy' || tab === 'reply' ? (
        renderTextSection()
      ) : (
        renderImagesSection()
      )}

      {lightboxAsset && lightboxAsset.mediaUrl && (
        <div
          className="fixed inset-0 z-[90] flex items-center justify-center bg-plum/60 p-3 backdrop-blur-sm sm:p-4"
          onClick={() => setLightboxAsset(null)}
        >
          <div
            role="dialog"
            aria-modal="true"
            className="pop flex max-h-[calc(100dvh-1.5rem)] w-full max-w-[min(100%,48rem)] flex-col overflow-hidden rounded-xl2 border border-sand bg-cream p-3 shadow-[var(--shadow-lift)]"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="mb-2 flex shrink-0 items-center justify-between gap-2">
              <div className="min-w-0 flex-1">
                <p className="truncate text-[0.84rem] font-semibold text-plum">
                  {lightboxAsset.title}
                </p>
                <p className="truncate text-[0.72rem] text-mist">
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
              <button
                type="button"
                aria-label="إغلاق المعاينة"
                onClick={() => setLightboxAsset(null)}
                className="shrink-0 cursor-pointer rounded-full border border-sand bg-white p-1.5 text-mist transition hover:text-orchid"
              >
                <X className="size-4" />
              </button>
            </div>

            <div className="min-h-0 flex-1 overflow-y-auto">
              <img
                src={lightboxAsset.mediaUrl}
                alt={lightboxAsset.title}
                className="max-h-[55dvh] w-full rounded-xl bg-white object-contain p-1 sm:max-h-[65vh]"
              />
            </div>

            <div className="mt-2.5 flex shrink-0 flex-wrap gap-2 pt-1 pb-[env(safe-area-inset-bottom)]">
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
                onClick={shareTextOrCopy(
                  `${lightboxAsset.body || lightboxAsset.title}\n\nللطلب المباشر:\n${storeLink}`,
                  lightboxAsset,
                )}
                icon={<Share2 className="size-4" />}
              >
                مشاركة النص والرابط
              </Button>
            </div>
          </div>
        </div>
      )}

      <Modal
        open={Boolean(shareFallbackAsset)}
        onClose={() => setShareFallbackAsset(null)}
        title="مشاركة على فيسبوك / إنستغرام / تيك توك"
        subtitle={shareFallbackAsset?.title}
      >
        {shareFallbackAsset && (
          <div className="space-y-4">
            <div className="rounded-xl border border-lilac/60 bg-lilac-soft/35 p-3.5 text-[0.82rem] leading-relaxed text-plum">
              <p className="font-semibold text-orchid-deep">
                النشر المباشر التلقائي غير مدعوم من فيسبوك وإنستغرام وتيك توك عبر المتصفح، لذلك جهزنا لج أسرع طريقة بـ ٣ خطوات:
              </p>
              <ol className="mt-2 space-y-1.5 text-[0.78rem] text-plum">
                <li>١. نزّلي الفيديو أو الصورة لجهازج بالزر بالأسفل.</li>
                <li>٢. انسخي النص التسويقي الجاهز (وياه رابط متجرج إذا تحبين).</li>
                <li>٣. افتحي إنستغرام أو تيك توك أو فيسبوك، ارفعي الملف من الاستوديو والصقي النص بالوصف.</li>
              </ol>
            </div>

            <div className="grid gap-2 sm:grid-cols-2">
              {(shareFallbackAsset.videoUrl || shareFallbackAsset.mediaUrl) && (
                <Button
                  block
                  onClick={() =>
                    void triggerDownload(
                      shareFallbackAsset,
                      (shareFallbackAsset.videoUrl || shareFallbackAsset.mediaUrl)!,
                    )
                  }
                  icon={<Download className="size-4" />}
                >
                  {shareFallbackAsset.videoUrl ? 'تنزيل الفيديو الأصلي' : 'تنزيل الصورة'}
                </Button>
              )}

              <Button
                block
                variant="soft"
                onClick={() =>
                  void copy(
                    buildAssetMarketingCopy(shareFallbackAsset, true),
                    'اننسخ النص التسويقي ويا رابطج',
                  )
                }
                icon={<Copy className="size-4" />}
              >
                نسخ النص ويا رابطي
              </Button>
            </div>

            <div className="flex flex-wrap justify-center gap-2 border-t border-sand pt-3">
              {[
                { label: 'واتساب', href: `https://wa.me/?text=${encodeURIComponent(buildAssetMarketingCopy(shareFallbackAsset, true))}` },
                { label: 'فيسبوك', href: 'https://www.facebook.com/' },
                { label: 'إنستغرام', href: 'https://www.instagram.com/' },
                { label: 'تيك توك', href: 'https://www.tiktok.com/upload' },
              ].map((social) => (
                <a
                  key={social.label}
                  href={social.href}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="chip border border-sand bg-white px-3.5 py-2 text-xs font-semibold text-plum transition hover:border-orchid hover:text-orchid-deep"
                >
                  <ExternalLink className="size-3.5 text-orchid" />
                  فتح {social.label}
                </a>
              ))}
            </div>
          </div>
        )}
      </Modal>
    </div>
  );
}
