import { useEffect, useMemo, useRef, useState } from 'react';
import {
  ArrowDown,
  ArrowUp,
  Eye,
  EyeOff,
  Film,
  Image as ImageIcon,
  Pencil,
  Plus,
  Sparkles,
  Star,
  Trash2,
  Upload,
  XCircle,
} from 'lucide-react';
import { useApp } from '../../context/AppContext';
import { MARKETING_VIDEOS } from '../../data/assets';
import {
  MAX_VIDEO_UPLOAD_BYTES,
  startMarketingVideoUpload,
} from '../../lib/firebase';
import type { MarketingAsset, MarketingCategory } from '../../types';
import { isDirectVideoFile, isImageMarketingCategory } from '../../utils/attribution';
import { MarketingKitBrowser } from '../../components/MarketingKitBrowser';
import {
  Button,
  Card,
  cn,
  EmptyState,
  Field,
  FilterTabs,
  Icon,
  Input,
  Modal,
  ProgressBar,
  Reveal,
  SearchInput,
  SectionHeading,
  Select,
  Textarea,
} from '../../components/ui/Primitives';

const PRODUCT_IMAGE_SLOTS = [
  { slot: '/assets/aistudio/mogod_image_2_1795950063090.jpg_8aba7e94.jpg', usedBy: 'الصورة الرئيسية بالمتجر (الواجهة الأمامية)', status: 'مرفوعة حقيقية' },
  { slot: '/assets/aistudio/mogod_image_3_1795950063309.jpg_09a11dc3.jpg', usedBy: 'تفاصيل نافذة الوميض', status: 'مرفوعة حقيقية' },
  { slot: '/assets/aistudio/screen_25eec17a.jpeg', usedBy: 'معاينة محتويات العلبة والملحقات', status: 'مرفوعة حقيقية' },
  { slot: '/assets/aistudio/mogod_image_1_1795950063487.jpg_893fdde0.jpg', usedBy: 'لقطة الاستخدام المنزلي', status: 'مرفوعة حقيقية' },
  { slot: '/assets/aistudio/screen_f81d6b21.jpeg', usedBy: 'العلبة الرسمية مع الدليل والمحوّل', status: 'مرفوعة حقيقية' },
];

const ADMIN_CATEGORY_OPTIONS: Array<{ value: MarketingCategory; label: string }> = [
  { value: 'image', label: 'الصور (قسم موحّد)' },
  { value: 'video', label: 'الفيديوهات' },
  { value: 'copy', label: 'نصوص جاهزة' },
  { value: 'reply', label: 'ردود سريعة' },
];

function getCategoryDisplayLabel(cat: MarketingCategory): string {
  if (isImageMarketingCategory(cat)) return 'الصور';
  if (cat === 'video') return 'الفيديوهات';
  if (cat === 'copy') return 'نصوص جاهزة';
  if (cat === 'reply') return 'ردود سريعة';
  return cat;
}

function formatBytesLabel(bytes: number): string {
  if (!Number.isFinite(bytes) || bytes <= 0) return '';
  if (bytes < 1024 * 1024) return `${Math.max(1, Math.round(bytes / 1024))} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
}

function detectFormatFromFile(file: File): string {
  const mime = (file.type || '').toLowerCase();
  if (mime.includes('png')) return 'PNG';
  if (mime.includes('webp')) return 'WEBP';
  if (mime.includes('jpeg') || mime.includes('jpg')) return 'JPG';
  const ext = file.name.split('.').pop()?.toUpperCase();
  return ext || 'JPG';
}

interface PreparedImageUpload {
  dataUrl: string;
  fileName: string;
  fileFormat: string;
  fileSizeLabel: string;
  dimensions: string;
  compressedForFirestore: boolean;
}

async function prepareImageUpload(file: File): Promise<PreparedImageUpload> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => {
      const originalDataUrl = String(reader.result);
      const img = new Image();
      img.onload = () => {
        const origFormat = detectFormatFromFile(file);
        const origDims = `${img.width}×${img.height}`;
        if (file.size <= 220 * 1024) {
          resolve({
            dataUrl: originalDataUrl,
            fileName: file.name,
            fileFormat: origFormat,
            fileSizeLabel: formatBytesLabel(file.size),
            dimensions: origDims,
            compressedForFirestore: false,
          });
          return;
        }
        const maxSide = 1400;
        const scale = Math.min(1, maxSide / Math.max(img.width, img.height));
        const canvas = document.createElement('canvas');
        canvas.width = Math.round(img.width * scale);
        canvas.height = Math.round(img.height * scale);
        const ctx = canvas.getContext('2d');
        if (!ctx) return reject(new Error('Canvas unavailable'));
        ctx.drawImage(img, 0, 0, canvas.width, canvas.height);
        const outMime = origFormat === 'PNG' ? 'image/png' : 'image/jpeg';
        const outUrl =
          outMime === 'image/png' ? canvas.toDataURL('image/png') : canvas.toDataURL('image/jpeg', 0.85);
        const approxBytes = Math.round(((outUrl.split(',')[1]?.length ?? 0) * 3) / 4);
        resolve({
          dataUrl: outUrl,
          fileName: file.name,
          fileFormat: origFormat === 'PNG' ? 'PNG' : 'JPG',
          fileSizeLabel: formatBytesLabel(approxBytes),
          dimensions: `${canvas.width}×${canvas.height}`,
          compressedForFirestore: true,
        });
      };
      img.onerror = reject;
      img.src = originalDataUrl;
    };
    reader.onerror = reject;
    reader.readAsDataURL(file);
  });
}

export function AdminAssetsPage() {
  const {
    marketingAssets,
    saveMarketingAsset,
    deleteMarketingAsset,
    seedDefaultMarketingAssets,
    syncPromoVideosToLibrary,
    toast,
  } = useApp();

  const [listFilter, setListFilter] = useState<'all' | 'images' | 'video' | 'copy' | 'reply'>('all');
  const [listSearch, setListSearch] = useState('');

  const [modalOpen, setModalOpen] = useState(false);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [title, setTitle] = useState('');
  const [description, setDescription] = useState('');
  const [category, setCategory] = useState<MarketingCategory>('image');
  const [subTag, setSubTag] = useState('');
  const [body, setBody] = useState('');
  const [mediaUrl, setMediaUrl] = useState('');
  const [videoUrl, setVideoUrl] = useState('');
  const [storagePath, setStoragePath] = useState<string | null>(null);
  const [storageSizeBytes, setStorageSizeBytes] = useState<number | null>(null);
  const [mimeType, setMimeType] = useState<string | null>(null);
  const [fileName, setFileName] = useState('');
  const [fileFormat, setFileFormat] = useState('');
  const [fileSizeLabel, setFileSizeLabel] = useState('');
  const [dimensions, setDimensions] = useState('');
  const [sortOrder, setSortOrder] = useState(10);
  const [active, setActive] = useState(true);
  const [featured, setFeatured] = useState(false);
  const [saving, setSaving] = useState(false);

  // Video device upload & local preview state
  const [localVideoPreviewUrl, setLocalVideoPreviewUrl] = useState<string | null>(null);
  const [uploadProgress, setUploadProgress] = useState<number>(0);
  const [uploadingVideo, setUploadingVideo] = useState(false);
  const [uploadError, setUploadError] = useState<string | null>(null);
  const activeUploadCancelRef = useRef<(() => void) | null>(null);

  useEffect(() => {
    return () => {
      if (localVideoPreviewUrl) {
        URL.revokeObjectURL(localVideoPreviewUrl);
      }
    };
  }, [localVideoPreviewUrl]);

  const resetLocalVideoPreview = () => {
    if (localVideoPreviewUrl) {
      URL.revokeObjectURL(localVideoPreviewUrl);
    }
    setLocalVideoPreviewUrl(null);
    setUploadProgress(0);
    setUploadingVideo(false);
    setUploadError(null);
    activeUploadCancelRef.current = null;
  };

  const openNew = (presetCategory: MarketingCategory = 'image') => {
    resetLocalVideoPreview();
    setEditingId(null);
    setTitle('');
    setDescription('');
    setCategory(presetCategory);
    setSubTag('');
    setBody('');
    setMediaUrl('');
    setVideoUrl('');
    setStoragePath(null);
    setStorageSizeBytes(null);
    setMimeType(null);
    setFileName('');
    setFileFormat('');
    setFileSizeLabel('');
    setDimensions('');
    setSortOrder(marketingAssets.length + 1);
    setActive(true);
    setFeatured(false);
    setModalOpen(true);
  };

  const openEdit = (asset: MarketingAsset) => {
    resetLocalVideoPreview();
    setEditingId(asset.id);
    setTitle(asset.title);
    setDescription(asset.description ?? '');
    setCategory(isImageMarketingCategory(asset.category) ? 'image' : asset.category);
    setSubTag(asset.subTag ?? '');
    setBody(asset.body ?? '');
    setMediaUrl(asset.mediaUrl ?? '');
    setVideoUrl(asset.videoUrl ?? '');
    setStoragePath(asset.storagePath ?? null);
    setStorageSizeBytes(asset.storageSizeBytes ?? null);
    setMimeType(asset.mimeType ?? null);
    setFileName(asset.fileName ?? '');
    setFileFormat(asset.fileFormat ?? '');
    setFileSizeLabel(asset.fileSizeLabel ?? '');
    setDimensions(asset.dimensions ?? '');
    setSortOrder(asset.sortOrder ?? 10);
    setActive(asset.active);
    setFeatured(Boolean(asset.featured));
    setModalOpen(true);
  };

  const handleCloseModal = () => {
    if (uploadingVideo) {
      activeUploadCancelRef.current?.();
    }
    resetLocalVideoPreview();
    setModalOpen(false);
  };

  const handleVideoFileSelected = async (file: File) => {
    setUploadError(null);
    if (localVideoPreviewUrl) {
      URL.revokeObjectURL(localVideoPreviewUrl);
    }
    const previewUrl = URL.createObjectURL(file);
    setLocalVideoPreviewUrl(previewUrl);
    if (!title.trim()) {
      setTitle(file.name.replace(/\.[^.]+$/, '').replace(/[_-]+/g, ' '));
    }

    if (file.size > MAX_VIDEO_UPLOAD_BYTES) {
      setUploadError(
        `حجم الفيديو (${formatBytesLabel(file.size)}) يتجاوز الحد الأقصى 25 MB لحماية الخطة المجانية بدون رسوم.`,
      );
      return;
    }

    setUploadingVideo(true);
    setUploadProgress(2);
    const upload = startMarketingVideoUpload(file, (pct) => {
      setUploadProgress(pct);
    });
    activeUploadCancelRef.current = upload.cancel;

    try {
      const result = await upload.promise;
      setVideoUrl(result.downloadUrl);
      setStoragePath(result.storagePath);
      setStorageSizeBytes(result.storageSizeBytes);
      setMimeType(result.mimeType);
      setFileName(result.fileName);
      setFileFormat(result.fileFormat);
      setFileSizeLabel(result.fileSizeLabel);
      setUploadProgress(100);
      toast('اكتمل رفع الفيديو — عاينيه واضغطي حفظ لنشره للشريكات.');
    } catch (err) {
      const message = err instanceof Error ? err.message : 'تعذّر رفع الفيديو.';
      setUploadError(message);
      toast(message, 'warn');
    } finally {
      setUploadingVideo(false);
      activeUploadCancelRef.current = null;
    }
  };

  const handleSave = async () => {
    if (uploadingVideo) {
      toast('انتظري اكتمال رفع الفيديو قبل الحفظ.', 'info');
      return;
    }
    if (!title.trim()) {
      toast('اكتبي عنوان المادة التسويقية أولاً.', 'warn');
      return;
    }
    if (category === 'video' && !videoUrl.trim() && !body.trim()) {
      toast('ارفعي فيديو أو أضيفي رابط فيديو أو نص السكربت.', 'warn');
      return;
    }
    setSaving(true);
    try {
      const ok = await saveMarketingAsset(
        {
          title: title.trim(),
          description: description.trim() || null,
          category,
          subTag: subTag.trim() || null,
          body: body.trim() || null,
          mediaUrl: mediaUrl.trim() || null,
          videoUrl: videoUrl.trim() || null,
          storagePath: storagePath || null,
          storageSizeBytes: storageSizeBytes ?? null,
          mimeType: mimeType || null,
          fileName: fileName.trim() || null,
          fileFormat: fileFormat.trim() || null,
          fileSizeLabel: fileSizeLabel.trim() || null,
          dimensions: dimensions.trim() || null,
          ratio: category === 'video' ? '9:16' : null,
          bgFrom: '#3b2c4c',
          bgTo: '#7b5ea7',
          active,
          featured,
          sortOrder: Number(sortOrder) || 1,
        },
        editingId ?? undefined,
      );
      if (ok) {
        resetLocalVideoPreview();
        setModalOpen(false);
      }
    } finally {
      setSaving(false);
    }
  };

  const quickPatchAsset = async (
    asset: MarketingAsset,
    patch: Partial<Pick<MarketingAsset, 'active' | 'featured' | 'sortOrder'>>,
  ) => {
    const { id, ...rest } = asset;
    await saveMarketingAsset(
      {
        ...rest,
        ...patch,
      },
      id,
    );
  };

  const missingPromoVideosCount = useMemo(() => {
    const existing = new Set(marketingAssets.map((a) => a.videoUrl).filter(Boolean));
    return MARKETING_VIDEOS.filter((v) => !existing.has(v.src)).length;
  }, [marketingAssets]);

  const filteredList = useMemo(() => {
    const cleanQ = listSearch.trim().toLowerCase();
    return marketingAssets.filter((asset) => {
      if (listFilter === 'images' && !isImageMarketingCategory(asset.category)) return false;
      if (listFilter === 'video' && asset.category !== 'video') return false;
      if (listFilter === 'copy' && asset.category !== 'copy') return false;
      if (listFilter === 'reply' && asset.category !== 'reply') return false;
      if (!cleanQ) return true;
      return `${asset.title} ${asset.description ?? ''} ${asset.body ?? ''} ${asset.subTag ?? ''}`
        .toLowerCase()
        .includes(cleanQ);
    });
  }, [marketingAssets, listFilter, listSearch]);

  const previewVideoSrc = localVideoPreviewUrl || (isDirectVideoFile(videoUrl) ? videoUrl : null);

  return (
    <div className="space-y-5">
      <SectionHeading
        overline="إدارة مكتبة التسويق"
        title="الصور والفيديوهات والنصوص التسويقية"
        desc="رفعي الفيديوهات والصور والنصوص التسويقية هنا لتظهر فوراً في حساب الشريكات فقط (محمية من غير المسجلات)."
        action={
          <div className="flex flex-wrap gap-2">
            {marketingAssets.length === 0 && (
              <Button
                variant="soft"
                onClick={() => void seedDefaultMarketingAssets()}
                icon={<Sparkles className="size-4" />}
              >
                إضافة الحزمة التسويقية الأساسية
              </Button>
            )}
            {marketingAssets.length > 0 && missingPromoVideosCount > 0 && (
              <Button
                variant="soft"
                onClick={() => void syncPromoVideosToLibrary()}
                icon={<Film className="size-4" />}
              >
                إضافة الفيديوهات الترويجية ({missingPromoVideosCount})
              </Button>
            )}
            <Button variant="ghost" onClick={() => openNew('video')} icon={<Film className="size-4" />}>
              رفع فيديو جديد
            </Button>
            <Button onClick={() => openNew('image')} icon={<Plus className="size-4" />}>
              إضافة مادة جديدة
            </Button>
          </div>
        }
      />

      <Reveal>
        <Card>
          <div className="mb-3 flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
            <SectionHeading
              overline="المواد المنشورة"
              title={`قائمة المواد (${filteredList.length})`}
              className="mb-0"
            />
            <div className="sm:w-64">
              <SearchInput
                value={listSearch}
                onChange={setListSearch}
                placeholder="ابحثي بعنوان المادة..."
              />
            </div>
          </div>

          <FilterTabs
            className="mb-3"
            value={listFilter}
            onChange={(val) => setListFilter(val as typeof listFilter)}
            options={[
              { value: 'all', label: 'الكل', count: marketingAssets.length },
              {
                value: 'images',
                label: 'الصور',
                count: marketingAssets.filter((a) => isImageMarketingCategory(a.category)).length,
              },
              {
                value: 'video',
                label: 'الفيديوهات',
                count: marketingAssets.filter((a) => a.category === 'video').length,
              },
              {
                value: 'copy',
                label: 'نصوص جاهزة',
                count: marketingAssets.filter((a) => a.category === 'copy').length,
              },
              {
                value: 'reply',
                label: 'ردود سريعة',
                count: marketingAssets.filter((a) => a.category === 'reply').length,
              },
            ]}
          />

          {filteredList.length === 0 ? (
            <EmptyState
              text="ماكو مواد بهالتصنيف بعد — اضغطي «إضافة الحزمة التسويقية الأساسية» أو «رفع فيديو جديد»."
              icon="layers"
            />
          ) : (
            <div className="space-y-2">
              {filteredList.map((asset) => (
                <div
                  key={asset.id}
                  className="flex flex-wrap items-center gap-3 rounded-xl border border-sand bg-white/80 p-3"
                >
                  {asset.videoUrl && isDirectVideoFile(asset.videoUrl) ? (
                    <video
                      src={asset.videoUrl}
                      preload="metadata"
                      className="size-12 shrink-0 rounded-lg bg-black object-cover"
                    />
                  ) : asset.mediaUrl ? (
                    <img
                      src={asset.mediaUrl}
                      alt={asset.title}
                      className="size-12 shrink-0 rounded-lg object-cover"
                    />
                  ) : (
                    <span className="grid size-12 shrink-0 place-items-center rounded-lg bg-lilac-soft text-orchid-deep">
                      <Icon name={asset.category === 'video' ? 'video' : 'layers'} className="size-5" />
                    </span>
                  )}

                  <div className="min-w-0 flex-1">
                    <div className="flex flex-wrap items-center gap-1.5">
                      <p className="truncate text-[0.84rem] font-semibold text-plum">{asset.title}</p>
                      {asset.featured && (
                        <span className="chip bg-[#faf0d8] text-[0.65rem] text-[#6b4f13]">
                          <Star className="size-3 fill-current" />
                          مميزة
                        </span>
                      )}
                    </div>
                    <p className="mt-0.5 text-[0.72rem] text-mist">
                      {getCategoryDisplayLabel(asset.category)}
                      {asset.subTag && ` · ${asset.subTag}`}
                      {asset.fileFormat && ` · ${asset.fileFormat}`}
                      {asset.fileSizeLabel && ` · ${asset.fileSizeLabel}`}
                      {asset.dimensions && ` (${asset.dimensions})`}
                      {` · ترتيب ${asset.sortOrder}`}
                    </p>
                  </div>

                  <span
                    className={cn(
                      'chip text-[0.68rem]',
                      asset.active
                        ? 'bg-[#dff3e7] text-[#1f6b45]'
                        : 'bg-shell text-mist',
                    )}
                  >
                    {asset.active ? 'ظاهرة للشريكات' : 'مخفية'}
                  </span>

                  <div className="flex flex-wrap gap-1.5">
                    <Button
                      size="sm"
                      variant="ghost"
                      onClick={() =>
                        void quickPatchAsset(asset, { sortOrder: Math.max(1, (asset.sortOrder ?? 1) - 1) })
                      }
                      title="تقديم بالترتيب"
                      icon={<ArrowUp className="size-3.5" />}
                    />
                    <Button
                      size="sm"
                      variant="ghost"
                      onClick={() =>
                        void quickPatchAsset(asset, { sortOrder: (asset.sortOrder ?? 1) + 1 })
                      }
                      title="تأخير بالترتيب"
                      icon={<ArrowDown className="size-3.5" />}
                    />
                    <Button
                      size="sm"
                      variant="ghost"
                      onClick={() => void quickPatchAsset(asset, { featured: !asset.featured })}
                      icon={
                        <Star
                          className={cn(
                            'size-3.5',
                            asset.featured ? 'fill-[#c8963e] text-[#c8963e]' : 'text-mist',
                          )}
                        />
                      }
                    >
                      {asset.featured ? 'إلغاء التمييز' : 'تمييز'}
                    </Button>
                    <Button
                      size="sm"
                      variant="ghost"
                      onClick={() => void quickPatchAsset(asset, { active: !asset.active })}
                      icon={asset.active ? <EyeOff className="size-3.5" /> : <Eye className="size-3.5" />}
                    >
                      {asset.active ? 'إيقاف' : 'تفعيل'}
                    </Button>
                    <Button
                      size="sm"
                      variant="ghost"
                      onClick={() => openEdit(asset)}
                      icon={<Pencil className="size-3.5" />}
                    >
                      تعديل
                    </Button>
                    <Button
                      size="sm"
                      variant="ghost"
                      onClick={() => void deleteMarketingAsset(asset.id)}
                      icon={<Trash2 className="size-3.5 text-[#a84a5f]" />}
                    >
                      حذف
                    </Button>
                  </div>
                </div>
              ))}
            </div>
          )}
        </Card>
      </Reveal>

      <Reveal>
        <Card>
          <SectionHeading
            overline="أماكن صور الجهاز"
            title="ملفات الصور بالمشروع"
            desc="الصور الرسمية للجهاز مرفوعة ضمن المشروع وتظهر بالمتجر ومكتبة الشريكات."
            className="mb-3"
          />
          <div className="space-y-1">
            {PRODUCT_IMAGE_SLOTS.map((slot) => (
              <div
                key={slot.slot}
                className="flex flex-wrap items-center justify-between gap-2 border-b border-dashed border-sand/80 py-2 last:border-0"
              >
                <span className="mark ltr-inline text-[0.74rem] text-orchid-deep">{slot.slot}</span>
                <span className="text-[0.74rem] text-mist">{slot.usedBy}</span>
                <span className="chip bg-shell text-[0.68rem] text-plum">{slot.status}</span>
              </div>
            ))}
          </div>
        </Card>
      </Reveal>

      <Reveal>
        <Card>
          <SectionHeading
            overline="معاينة المكتبة"
            title="شلون تشوفها شريكة المبيعات"
            className="mb-3"
          />
          <MarketingKitBrowser mode="admin" />
        </Card>
      </Reveal>

      <Modal
        open={modalOpen}
        onClose={handleCloseModal}
        wide
        title={editingId ? 'تعديل مادة تسويقية' : 'إضافة مادة تسويقية جديدة'}
        footer={
          <div className="flex flex-wrap gap-2">
            <Button className="flex-1 sm:flex-initial sm:min-w-44" disabled={saving || uploadingVideo} onClick={() => void handleSave()}>
              {saving ? 'دا نحفظ...' : uploadingVideo ? 'دا يكتمل الرفع...' : 'حفظ ونشر المادة'}
            </Button>
            <Button variant="ghost" onClick={handleCloseModal}>
              إلغاء
            </Button>
          </div>
        }
      >
        <div className="space-y-3">
          <div className="grid min-w-0 gap-3 sm:grid-cols-2">
            <Field label="القسم" required>
              <Select
                value={category}
                onChange={(e) => setCategory(e.target.value as MarketingCategory)}
              >
                {ADMIN_CATEGORY_OPTIONS.map((opt) => (
                  <option key={opt.value} value={opt.value}>
                    {opt.label}
                  </option>
                ))}
              </Select>
            </Field>

            <Field label="وسم توضيحي" hint="اختياري">
              <Input
                value={subTag}
                onChange={(e) => setSubTag(e.target.value)}
                placeholder={category === 'video' ? 'ريلز / ستوري / تيك توك' : 'صورة جهاز / إنستغرام / رد سريع'}
              />
            </Field>
          </div>

          <Field label="العنوان" required>
            <Input
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              placeholder={
                category === 'video'
                  ? 'مثال: فيديو عرض الجهاز والملحقات'
                  : 'مثال: بوست ستوري تعريفي للجهاز'
              }
            />
          </Field>

          <Field label="وصف مختصر للمادة" hint="اختياري">
            <Input
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              placeholder="مثال: مناسب للنشر على ريلز إنستغرام وحالات واتساب"
            />
          </Field>

          <Field label="النص التسويقي الجاهز للنشر" hint={category === 'copy' || category === 'reply' ? 'إلزامي' : 'اختياري'}>
            <Textarea
              value={body}
              onChange={(e) => setBody(e.target.value)}
              placeholder="اكتبي النص الجاهز باللهجة العراقية لتنسخه الشريكة ويا الفيديو أو الصورة..."
            />
          </Field>

          {category === 'video' && (
            <div className="space-y-3 rounded-xl border border-lilac bg-lilac-soft/25 p-3.5">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div>
                  <p className="text-sm font-semibold text-plum">رفع ملف فيديو من الجهاز مباشرة</p>
                  <p className="text-[0.7rem] text-mist">
                    يدعم MP4 / MOV / WEBM — الحد الأقصى 25 MB لتجنّب تكاليف التخزين الزائدة.
                  </p>
                </div>
                <label className="btn btn-primary inline-flex cursor-pointer px-4 py-2 text-xs">
                  <Upload className="size-4" />
                  {videoUrl ? 'استبدال ملف الفيديو' : 'اختيار فيديو من الجهاز'}
                  <input
                    type="file"
                    accept="video/mp4,video/quicktime,video/webm,.mp4,.mov,.webm"
                    className="hidden"
                    disabled={uploadingVideo}
                    onChange={(e) => {
                      const file = e.target.files?.[0];
                      e.target.value = '';
                      if (file) void handleVideoFileSelected(file);
                    }}
                  />
                </label>
              </div>

              {uploadingVideo && (
                <div className="space-y-1.5 rounded-xl border border-sand bg-white/90 p-3">
                  <div className="flex items-center justify-between text-xs font-semibold text-plum">
                    <span>دا ينرفع الفيديو... ({uploadProgress}%)</span>
                    <button
                      type="button"
                      onClick={() => activeUploadCancelRef.current?.()}
                      className="inline-flex cursor-pointer items-center gap-1 text-[#a84a5f] hover:underline"
                    >
                      <XCircle className="size-3.5" />
                      إلغاء الرفع
                    </button>
                  </div>
                  <ProgressBar value={uploadProgress} tone="orchid" height={8} />
                </div>
              )}

              {uploadError && (
                <div className="rounded-xl border border-[#eaa9b7] bg-[#fbe4e9] p-3 text-xs leading-relaxed text-[#8d3c50]">
                  <p className="font-semibold">تنبيه حالة الرفع:</p>
                  <p className="mt-0.5">{uploadError}</p>
                </div>
              )}

              {previewVideoSrc && (
                <div className="space-y-1.5">
                  <p className="text-[0.72rem] font-semibold text-orchid-deep">
                    معاينة الفيديو قبل النشر:
                  </p>
                  <video
                    src={previewVideoSrc}
                    controls
                    playsInline
                    preload="metadata"
                    className="max-h-60 w-full rounded-xl bg-black"
                  />
                </div>
              )}

              <Field label="أو رابط فيديو مباشر (MP4 / Firebase Storage)" hint="اختياري">
                <Input
                  value={videoUrl}
                  onChange={(e) => setVideoUrl(e.target.value)}
                  placeholder="https://... أو /assets/aistudio/..."
                  className="ltr-inline text-right"
                />
              </Field>
            </div>
          )}

          {isImageMarketingCategory(category) && (
            <Field label="رابط الصورة أو رفع من الجهاز" hint="اختياري">
              <div className="space-y-2">
                {mediaUrl && (
                  <img
                    src={mediaUrl}
                    alt="معاينة الصورة"
                    className="max-h-48 w-full rounded-xl border border-sand bg-white object-contain p-1"
                  />
                )}
                <Input
                  value={mediaUrl}
                  onChange={(e) => setMediaUrl(e.target.value)}
                  placeholder="https://... أو ارفعي صورة مباشرة"
                  className="ltr-inline text-right"
                />
                <label className="btn btn-ghost inline-flex cursor-pointer px-3 py-1.5 text-xs">
                  <ImageIcon className="size-3.5" />
                  رفع صورة (أقل من ٢٢٠ KB بدون تغيير)
                  <input
                    type="file"
                    accept="image/*"
                    className="hidden"
                    onChange={async (e) => {
                      const file = e.target.files?.[0];
                      e.target.value = '';
                      if (!file) return;
                      try {
                        const prepared = await prepareImageUpload(file);
                        setMediaUrl(prepared.dataUrl);
                        setFileName(prepared.fileName);
                        setFileFormat(prepared.fileFormat);
                        setFileSizeLabel(prepared.fileSizeLabel);
                        setDimensions(prepared.dimensions);
                        toast(
                          prepared.compressedForFirestore
                            ? `الصورة أكبر من ٢٢٠ KB فتم ضغطها (${prepared.fileFormat} · ${prepared.dimensions}) لتناسب حد التخزين، أو حطّي رابط مباشر للجودة الخام.`
                            : `تجهّزت الصورة بأصلها (${prepared.fileFormat} · ${prepared.dimensions}).`,
                        );
                      } catch {
                        toast('ما قدرنا نقرا الصورة، جرّبي غيرها أو حطّي رابط مباشر.', 'warn');
                      }
                    }}
                  />
                </label>
              </div>
            </Field>
          )}

          <div className="grid min-w-0 gap-3 sm:grid-cols-2">
            <Field label="اسم الملف للتنزيل" hint="اختياري">
              <Input
                value={fileName}
                onChange={(e) => setFileName(e.target.value)}
                placeholder={category === 'video' ? 'laser-beauty-promo.mp4' : 'ipl-image-01.png'}
                className="ltr-inline text-right"
              />
            </Field>
            <Field label="الصيغة والحجم" hint="تتعبّى تلقائياً">
              <div className="grid min-w-0 grid-cols-3 gap-1.5">
                <Input
                  value={fileFormat}
                  onChange={(e) => setFileFormat(e.target.value)}
                  placeholder={category === 'video' ? 'MP4' : 'PNG'}
                  className="ltr-inline text-center"
                />
                <Input
                  value={dimensions}
                  onChange={(e) => setDimensions(e.target.value)}
                  placeholder="1080×1920"
                  className="ltr-inline text-center"
                />
                <Input
                  value={fileSizeLabel}
                  onChange={(e) => setFileSizeLabel(e.target.value)}
                  placeholder="5.3 MB"
                  className="ltr-inline text-center"
                />
              </div>
            </Field>
          </div>

          <div className="grid min-w-0 gap-3 sm:grid-cols-3">
            <Field label="ترتيب العرض">
              <Input
                type="number"
                value={sortOrder}
                onChange={(e) => setSortOrder(Number(e.target.value) || 1)}
              />
            </Field>

            <label className="flex cursor-pointer items-center gap-2 rounded-xl border border-sand bg-white/75 px-3 py-2 text-xs font-medium text-plum sm:mt-6">
              <input
                type="checkbox"
                checked={active}
                onChange={(e) => setActive(e.target.checked)}
                className="size-4 accent-[#7b5ea7]"
              />
              نشطة (تظهر للشريكات)
            </label>

            <label className="flex cursor-pointer items-center gap-2 rounded-xl border border-sand bg-white/75 px-3 py-2 text-xs font-medium text-plum sm:mt-6">
              <input
                type="checkbox"
                checked={featured}
                onChange={(e) => setFeatured(e.target.checked)}
                className="size-4 accent-[#7b5ea7]"
              />
              مادة مميزة (بأول القسم)
            </label>
          </div>
        </div>
      </Modal>
    </div>
  );
}
