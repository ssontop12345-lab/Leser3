import { useState } from 'react';
import { ArrowDown, ArrowUp, Eye, EyeOff, Pencil, Plus, Sparkles, Star, Trash2, Upload } from 'lucide-react';
import { useApp } from '../../context/AppContext';
import type { MarketingAsset, MarketingCategory } from '../../types';
import { MarketingKitBrowser } from '../../components/MarketingKitBrowser';
import {
  Button,
  Card,
  cn,
  EmptyState,
  Field,
  Icon,
  Input,
  Modal,
  Reveal,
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

const CATEGORY_OPTIONS: Array<{ value: MarketingCategory; label: string }> = [
  { value: 'product', label: 'صور الجهاز' },
  { value: 'lifestyle', label: 'صور استخدام' },
  { value: 'stories', label: 'تصاميم ستوري' },
  { value: 'posts', label: 'بوستات جاهزة' },
  { value: 'howto', label: 'طريقة الاستخدام' },
  { value: 'copy', label: 'نصوص جاهزة' },
  { value: 'reply', label: 'ردود سريعة' },
  { value: 'video', label: 'فيديو وسكربتات' },
];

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
    toast,
  } = useApp();

  const [modalOpen, setModalOpen] = useState(false);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [title, setTitle] = useState('');
  const [category, setCategory] = useState<MarketingCategory>('product');
  const [subTag, setSubTag] = useState('');
  const [body, setBody] = useState('');
  const [mediaUrl, setMediaUrl] = useState('');
  const [videoUrl, setVideoUrl] = useState('');
  const [fileName, setFileName] = useState('');
  const [fileFormat, setFileFormat] = useState('');
  const [fileSizeLabel, setFileSizeLabel] = useState('');
  const [dimensions, setDimensions] = useState('');
  const [sortOrder, setSortOrder] = useState(10);
  const [active, setActive] = useState(true);
  const [featured, setFeatured] = useState(false);
  const [saving, setSaving] = useState(false);

  const openNew = () => {
    setEditingId(null);
    setTitle('');
    setCategory('copy');
    setSubTag('');
    setBody('');
    setMediaUrl('');
    setVideoUrl('');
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
    setEditingId(asset.id);
    setTitle(asset.title);
    setCategory(asset.category);
    setSubTag(asset.subTag ?? '');
    setBody(asset.body ?? '');
    setMediaUrl(asset.mediaUrl ?? '');
    setVideoUrl(asset.videoUrl ?? '');
    setFileName(asset.fileName ?? '');
    setFileFormat(asset.fileFormat ?? '');
    setFileSizeLabel(asset.fileSizeLabel ?? '');
    setDimensions(asset.dimensions ?? '');
    setSortOrder(asset.sortOrder ?? 10);
    setActive(asset.active);
    setFeatured(Boolean(asset.featured));
    setModalOpen(true);
  };

  const handleSave = async () => {
    if (!title.trim()) {
      toast('اكتبي عنوان المادة التسويقية أولاً.', 'warn');
      return;
    }
    setSaving(true);
    try {
      const ok = await saveMarketingAsset(
        {
          title: title.trim(),
          category,
          subTag: subTag.trim() || null,
          body: body.trim() || null,
          mediaUrl: mediaUrl.trim() || null,
          videoUrl: videoUrl.trim() || null,
          fileName: fileName.trim() || null,
          fileFormat: fileFormat.trim() || null,
          fileSizeLabel: fileSizeLabel.trim() || null,
          dimensions: dimensions.trim() || null,
          ratio: null,
          bgFrom: '#3b2c4c',
          bgTo: '#7b5ea7',
          active,
          featured,
          sortOrder: Number(sortOrder) || 1,
        },
        editingId ?? undefined,
      );
      if (ok) setModalOpen(false);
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

  return (
    <div className="space-y-5">
      <SectionHeading
        overline="إدارة مكتبة التسويق"
        title="المواد التسويقية وصور الجهاز"
        desc="ضيفي وعدّلي صور ونصوص وردود وفيديوهات التسويق مباشرة في قاعدة البيانات حتى تظهر فوراً لكل شريكات المبيعات."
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
            <Button onClick={openNew} icon={<Plus className="size-4" />}>
              إضافة مادة جديدة
            </Button>
          </div>
        }
      />

      <Reveal>
        <Card>
          <SectionHeading
            overline="المواد المنشورة"
            title={`قائمة المواد (${marketingAssets.length})`}
            className="mb-3"
          />
          {marketingAssets.length === 0 ? (
            <EmptyState
              text="ماكو مواد بمكتبة التسويق بعد — اضغطي «إضافة الحزمة التسويقية الأساسية» أو ضيفي مادة جديدة."
              icon="layers"
            />
          ) : (
            <div className="space-y-2">
              {marketingAssets.map((asset) => (
                <div
                  key={asset.id}
                  className="flex flex-wrap items-center gap-3 rounded-xl border border-sand bg-white/80 p-3"
                >
                  {asset.mediaUrl ? (
                    <img
                      src={asset.mediaUrl}
                      alt={asset.title}
                      className="size-12 shrink-0 rounded-lg object-cover"
                    />
                  ) : (
                    <span className="grid size-12 shrink-0 place-items-center rounded-lg bg-lilac-soft text-orchid-deep">
                      <Icon name="layers" className="size-5" />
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
                      {CATEGORY_OPTIONS.find((c) => c.value === asset.category)?.label}
                      {asset.subTag && ` · ${asset.subTag}`}
                      {asset.fileFormat && ` · ${asset.fileFormat}`}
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
            title="ملفات الصور بالمشروع للاستبدال لاحقاً"
            desc="من ترفعين صور الجهاز الحقيقية استبدلي الملفات التالية بنفس الأسماء حتى تحافظ على نفس الأبعاد والمواقع."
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
        onClose={() => setModalOpen(false)}
        title={editingId ? 'تعديل مادة تسويقية' : 'إضافة مادة تسويقية جديدة'}
      >
        <div className="space-y-3">
          <Field label="العنوان" required>
            <Input
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              placeholder="مثال: بوست ستوري تعريفي للجهاز"
            />
          </Field>

          <div className="grid gap-3 sm:grid-cols-2">
            <Field label="القسم" required>
              <Select
                value={category}
                onChange={(e) => setCategory(e.target.value as MarketingCategory)}
              >
                {CATEGORY_OPTIONS.map((opt) => (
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
                placeholder="إنستغرام / واتساب / رد سريع"
              />
            </Field>
          </div>

          <Field label="النص / الكابشن / الرد" hint="اختياري">
            <Textarea
              value={body}
              onChange={(e) => setBody(e.target.value)}
              placeholder="اكتبي النص الجاهز باللهجة العراقية..."
            />
          </Field>

          <Field label="رابط الصورة أو رفع من الجهاز" hint="اختياري">
            <div className="space-y-2">
              <Input
                value={mediaUrl}
                onChange={(e) => setMediaUrl(e.target.value)}
                placeholder="https://... أو ارفعي صورة مباشرة"
                className="ltr-inline text-right"
              />
              <label className="btn btn-ghost inline-flex cursor-pointer px-3 py-1.5 text-xs">
                <Upload className="size-3.5" />
                رفع صورة (أقل من ٢٢٠ KB بدون تغيير)
                <input
                  type="file"
                  accept="image/*"
                  className="hidden"
                  onChange={async (e) => {
                    const file = e.target.files?.[0];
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
              <p className="text-[0.68rem] leading-relaxed text-mist">
                الصور أقل من ٢٢٠ KB تنحفظ بصيغتها الأصلية تماماً. للملفات الأكبر أو الفيديوهات الكبيرة، يفضل رابط مباشر (PNG / JPG / MP4) لأن قاعدة البيانات تحدّ حجم المستند المباشر.
              </p>
            </div>
          </Field>

          <Field label="رابط فيديو مباشر أو خارجي (MP4 أو رابط)" hint="اختياري لقسم الفيديو">
            <Input
              value={videoUrl}
              onChange={(e) => setVideoUrl(e.target.value)}
              placeholder="https://... (mp4 أو رابط)"
              className="ltr-inline text-right"
            />
          </Field>

          <div className="grid gap-3 sm:grid-cols-2">
            <Field label="اسم الملف للتنزيل" hint="اختياري">
              <Input
                value={fileName}
                onChange={(e) => setFileName(e.target.value)}
                placeholder="ipl-story-01.png"
                className="ltr-inline text-right"
              />
            </Field>
            <Field label="الصيغة والأبعاد" hint="تتعبّى تلقائياً">
              <div className="grid grid-cols-3 gap-1.5">
                <Input
                  value={fileFormat}
                  onChange={(e) => setFileFormat(e.target.value)}
                  placeholder="PNG"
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
                  placeholder="240 KB"
                  className="ltr-inline text-center"
                />
              </div>
            </Field>
          </div>

          <div className="grid gap-3 sm:grid-cols-3">
            <Field label="ترتيب العرض">
              <Input
                type="number"
                value={sortOrder}
                onChange={(e) => setSortOrder(Number(e.target.value) || 1)}
              />
            </Field>

            <label className="mt-6 flex cursor-pointer items-center gap-2 rounded-xl border border-sand bg-white/75 px-3 py-2 text-xs font-medium text-plum">
              <input
                type="checkbox"
                checked={active}
                onChange={(e) => setActive(e.target.checked)}
                className="size-4 accent-[#7b5ea7]"
              />
              نشطة (تظهر للشريكات)
            </label>

            <label className="mt-6 flex cursor-pointer items-center gap-2 rounded-xl border border-sand bg-white/75 px-3 py-2 text-xs font-medium text-plum">
              <input
                type="checkbox"
                checked={featured}
                onChange={(e) => setFeatured(e.target.checked)}
                className="size-4 accent-[#7b5ea7]"
              />
              مادة مميزة (بأول القسم)
            </label>
          </div>

          <div className="flex gap-2 pt-2">
            <Button block disabled={saving} onClick={() => void handleSave()}>
              {saving ? 'دا نحفظ...' : 'حفظ المادة'}
            </Button>
            <Button variant="ghost" onClick={() => setModalOpen(false)}>
              إلغاء
            </Button>
          </div>
        </div>
      </Modal>
    </div>
  );
}
