import { useEffect, useMemo, useRef, useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import {
  ArrowLeft,
  BookOpen,
  Check,
  ChevronDown,
  Minus,
  Plus,
  ShoppingBag,
  TriangleAlert,
} from 'lucide-react';
import { KIT_ITEM_GALLERY } from '../data/assets';
import {
  AREAS_BY_GOV,
  GOVERNORATES,
  HOW_TO_USE_AFTER,
  HOW_TO_USE_BEFORE,
  HOW_TO_USE_DURING,
  MARQUEE_ITEMS,
  PRODUCT_GALLERY,
} from '../data/seed';
import { useApp } from '../context/AppContext';
import type { NewOrderInput, PartnerPublic } from '../types';
import {
  calcOrderTotalAmount,
  formatCurrency,
  isValidFullName,
  isValidIraqiPhone,
} from '../utils/calculations';
import {
  createOrderAttemptTokens,
  isUncertainOrderError,
  mapOrderErrorToArabic,
  type OrderAttemptTokens,
} from '../utils/orderErrors';
import {
  Button,
  Card,
  cn,
  Field,
  Icon,
  Input,
  Modal,
  Reveal,
  SectionHeading,
  Select,
  Textarea,
} from '../components/ui/Primitives';
import { StoreReviewsSection } from '../components/StoreReviewsSection';

export function StorePage() {
  const { publicSettings, captureStoreReferral, getActiveAttributionPartner, submitOrder, toast } = useApp();
  const { ref } = useParams<{ ref?: string }>();
  const navigate = useNavigate();

  const [partner, setPartner] = useState<PartnerPublic | null>(null);
  const [imgIdx, setImgIdx] = useState(0);
  const [qty, setQty] = useState(1);
  const [selectedGov, setSelectedGov] = useState('');
  const [privacyOpen, setPrivacyOpen] = useState(false);
  const [lightboxItem, setLightboxItem] = useState<{
    src: string;
    alt: string;
    caption: string;
  } | null>(null);
  const [scrolled, setScrolled] = useState(false);
  const orderSectionRef = useRef<HTMLElement | null>(null);

  useEffect(() => {
    let active = true;
    const loader = ref ? captureStoreReferral(ref) : getActiveAttributionPartner();
    void loader.then((found) => {
      if (!active) return;
      setPartner(found);
    });
    return () => {
      active = false;
    };
  }, [ref, captureStoreReferral, getActiveAttributionPartner]);

  useEffect(() => {
    const onScroll = () => setScrolled(window.scrollY > 140);
    window.addEventListener('scroll', onScroll, { passive: true });
    return () => window.removeEventListener('scroll', onScroll);
  }, []);

  const pricing = useMemo(() => {
    if (!selectedGov) {
      return {
        unitPrice: publicSettings.price,
        subtotal: publicSettings.price * qty,
        shippingFee: publicSettings.shippingBaghdad,
        totalAmount: publicSettings.price * qty + publicSettings.shippingBaghdad,
      };
    }
    return calcOrderTotalAmount(qty, selectedGov, publicSettings);
  }, [qty, selectedGov, publicSettings]);

  const scrollToOrder = () => {
    orderSectionRef.current?.scrollIntoView({ behavior: 'smooth', block: 'start' });
  };

  return (
    <div className="relative overflow-x-clip">
      <div className="ambient" />

      <header
        className={cn(
          'sticky top-0 z-50 transition-all duration-300',
          scrolled
            ? 'border-b border-sand/80 bg-cream/90 backdrop-blur-xl'
            : 'bg-transparent',
        )}
      >
        <div className="mx-auto flex max-w-6xl items-center gap-3 px-4 py-3">
          <Link to="/store" className="flex items-center gap-2.5">
            <span className="relative grid size-9 place-items-center rounded-xl bg-gradient-to-br from-orchid-deep to-lilac text-white shadow-[0_8px_20px_-10px_rgba(86,61,120,.9)]">
              <Icon name="sparkles" className="size-5" />
              <span className="flash-ring absolute inset-0 rounded-xl ring-2 ring-lilac" />
            </span>
            <span className="leading-none">
              <span className="mark block text-[0.95rem] text-plum">LASER BEAUTY 3.0</span>
              <span className="mt-0.5 block text-[0.68rem] text-orchid">جهاز IPL المنزلي</span>
            </span>
          </Link>

          <nav className="mr-auto hidden items-center gap-1 text-[0.82rem] font-medium text-mist md:flex">
            {[
              ['المواصفات', '#specs'],
              ['طريقة الاستخدام', '#how'],
              ['الأسئلة الشائعة', '#faq'],
              ['التقييمات', '#reviews'],
              ['الطلب', '#order'],
            ].map(([label, href]) => (
              <a
                key={label}
                href={href}
                className="rounded-full px-3 py-1.5 transition hover:bg-white/70 hover:text-orchid-deep"
              >
                {label}
              </a>
            ))}
            <Link
              to="/how-to-use"
              className="rounded-full px-3 py-1.5 transition hover:bg-white/70 hover:text-orchid-deep"
            >
              الدليل الكامل
            </Link>
          </nav>

          <div className="mr-auto flex items-center gap-2 md:mr-0">
            <Button
              size="sm"
              onClick={scrollToOrder}
              disabled={!publicSettings.productAvailable}
              icon={<ShoppingBag className="size-4" />}
            >
              {publicSettings.productAvailable ? 'اطلبيه هسه' : 'غير متوفر حالياً'}
            </Button>
          </div>
        </div>
      </header>

      <main className="relative z-10 mx-auto max-w-6xl px-4 pb-28 sm:pb-20">
        {!publicSettings.productAvailable && (
          <div className="mt-4 rounded-xl2 border border-[#eaa9b7] bg-[#fbe4e9] p-4 text-sm font-medium text-[#8d3c50]">
            تنبيه: الجهاز غير متوفر للطلب مؤقتاً، يرجى المتابعة لاحقاً من نفس الصفحة.
          </div>
        )}

        <HeroSection
          imgIdx={imgIdx}
          setImgIdx={setImgIdx}
          onZoom={() =>
            setLightboxItem({
              src: PRODUCT_GALLERY[imgIdx].src,
              alt: PRODUCT_GALLERY[imgIdx].alt,
              caption: PRODUCT_GALLERY[imgIdx].caption,
            })
          }
          qty={qty}
          setQty={setQty}
          selectedGov={selectedGov}
          onOrder={scrollToOrder}
        />

        <div className="mt-6 overflow-hidden rounded-full border border-sand bg-white/70 py-2.5">
          <div className="marquee-track flex w-max gap-8 whitespace-nowrap">
            {[...MARQUEE_ITEMS, ...MARQUEE_ITEMS].map((item, idx) => (
              <span
                key={`${item}-${idx}`}
                className="flex items-center gap-2 text-[0.78rem] font-medium text-plum"
              >
                <span className="size-1.5 rounded-full bg-lilac" />
                {item}
              </span>
            ))}
          </div>
        </div>

        <BenefitsSection />
        <SpecsSection onZoomImage={(item) => setLightboxItem(item)} />
        <HowToUsePreviewSection />
        <FaqSection />
        <StoreReviewsSection />

        <section id="order" ref={orderSectionRef} className="scroll-mt-24 pt-14">
          <OrderFormSection
            qty={qty}
            selectedGov={selectedGov}
            setSelectedGov={setSelectedGov}
            pricing={pricing}
            partner={partner}
            onSubmit={async (payload) => {
              const summary = await submitOrder(payload);
              if (!summary) {
                throw new Error('تعذّر إرسال الطلب حالياً، يرجى المحاولة مرة أخرى.');
              }
              toast(`تم استلام طلبج بنجاح (${summary.orderCode})`);
              navigate(`/order/${summary.id}`, { state: { orderSummary: summary } });
            }}
          />
        </section>

        <StoreFooter
          supportPhone={publicSettings.supportPhone}
          onOpenPrivacy={() => setPrivacyOpen(true)}
        />
      </main>

      <div className="fixed inset-x-0 bottom-0 z-40 border-t border-sand bg-cream/95 px-4 py-3 backdrop-blur-xl sm:hidden">
        <div className="flex items-center gap-3">
          <div className="leading-none">
            <div className="font-display text-lg text-plum tabular-nums">
              {formatCurrency(publicSettings.price * qty, publicSettings.currency)}
            </div>
            <div className="mt-1 text-[0.68rem] text-mist">
              بغداد +{formatCurrency(publicSettings.shippingBaghdad)} · المحافظات +
              {formatCurrency(publicSettings.shippingProvinces)}
            </div>
          </div>
          <Button
            className="mr-auto flex-1"
            onClick={scrollToOrder}
            disabled={!publicSettings.productAvailable}
            icon={<ShoppingBag className="size-4" />}
          >
            {publicSettings.productAvailable ? 'اطلبيه هسه' : 'غير متوفر'}
          </Button>
        </div>
      </div>

      <Modal
        open={!!lightboxItem}
        onClose={() => setLightboxItem(null)}
        title={lightboxItem?.caption ?? ''}
        subtitle="تكدرين تبدّلين بين صور الجهاز من الأسفل"
        wide
      >
        {lightboxItem && (
          <img
            src={lightboxItem.src}
            alt={lightboxItem.alt}
            className="max-h-[65vh] w-full rounded-xl2 bg-white object-contain p-2"
          />
        )}
        <div className="mt-3 flex flex-wrap gap-2">
          {PRODUCT_GALLERY.map((item, idx) => (
            <button
              key={item.slot}
              type="button"
              onClick={() => {
                setImgIdx(idx);
                setLightboxItem({ src: item.src, alt: item.alt, caption: item.caption });
              }}
              className={cn(
                'size-16 cursor-pointer overflow-hidden rounded-xl border-2 bg-white transition',
                lightboxItem?.src === item.src
                  ? 'border-orchid'
                  : 'border-sand hover:border-lilac',
              )}
            >
              <img
                src={item.src}
                alt={item.alt}
                className={cn(
                  'size-full',
                  item.fit === 'cover' ? 'object-cover' : 'object-contain p-1',
                )}
              />
            </button>
          ))}
        </div>
      </Modal>

      <Modal
        open={privacyOpen}
        onClose={() => setPrivacyOpen(false)}
        title="سياسة الخصوصية وحماية البيانات"
        subtitle={publicSettings.brandName}
      >
        <div className="space-y-3 text-sm leading-relaxed text-plum">
          <p>{publicSettings.privacyNotice}</p>
          {publicSettings.supportPhone && (
            <div className="rounded-xl border border-sand bg-shell/70 p-3 text-xs">
              <p className="font-semibold text-orchid-deep">للاستفسار أو متابعة الطلب:</p>
              <a
                href={`tel:${publicSettings.supportPhone.replace(/\s+/g, '')}`}
                className="ltr-inline mt-1 inline-block font-semibold text-plum link-underline"
              >
                {publicSettings.supportPhone}
              </a>
            </div>
          )}
        </div>
      </Modal>
    </div>
  );
}

function HeroSection({
  imgIdx,
  setImgIdx,
  onZoom,
  qty,
  setQty,
  selectedGov,
  onOrder,
}: {
  imgIdx: number;
  setImgIdx: (i: number) => void;
  onZoom: () => void;
  qty: number;
  setQty: (q: number) => void;
  selectedGov: string;
  onOrder: () => void;
}) {
  const { publicSettings } = useApp();
  const baghdadTotal = publicSettings.price * qty + publicSettings.shippingBaghdad;
  const provTotal = publicSettings.price * qty + publicSettings.shippingProvinces;

  return (
    <section className="grid gap-6 pt-4 lg:grid-cols-[1.1fr_0.9fr] lg:gap-8">
      <Reveal className="relative min-w-0">
        <div className="panel-dark relative overflow-hidden p-4 sm:p-6">
          <div className="absolute -left-24 -top-24 size-72 rounded-full bg-orchid/30 blur-3xl" />
          <div className="absolute inset-x-0 top-1/2 mx-auto size-40 rounded-full bg-lilac/25 blur-2xl" />

          <div className="relative overflow-hidden rounded-xl2 bg-white">
            <img
              src={PRODUCT_GALLERY[imgIdx].src}
              alt={PRODUCT_GALLERY[imgIdx].alt}
              onClick={onZoom}
              className={cn(
                'h-[300px] w-full cursor-zoom-in transition duration-500 sm:h-[420px]',
                PRODUCT_GALLERY[imgIdx].fit === 'cover'
                  ? 'kb object-cover'
                  : 'bg-white object-contain p-4 pb-12 sm:p-6 sm:pb-14',
              )}
            />
            <div className="pointer-events-none absolute right-4 top-4 flex flex-col gap-2">
              <span className="chip border border-sand bg-white/95 text-plum shadow-sm">
                <Icon name="shield" className="size-3.5 text-orchid" />
                الدفع عند الاستلام
              </span>
              <span className="chip bg-orchid-deep text-white shadow-sm">تقنية IPL المنزلية</span>
            </div>

            <div className="pointer-events-none absolute inset-x-4 bottom-4 flex items-end justify-between gap-2">
              <span className="rounded-full bg-plum/88 px-3 py-1.5 text-[0.72rem] font-medium text-cream backdrop-blur">
                {PRODUCT_GALLERY[imgIdx].caption}
              </span>
              <span className="hidden rounded-full border border-sand bg-white/95 px-3 py-1.5 text-[0.7rem] text-mist shadow-sm sm:block">
                اضغطي للتكبير
              </span>
            </div>
          </div>

          <div className="mt-4 grid grid-cols-4 gap-2 sm:flex sm:gap-3">
            {PRODUCT_GALLERY.map((item, idx) => (
              <button
                key={item.slot}
                type="button"
                onClick={() => setImgIdx(idx)}
                className={cn(
                  'group relative aspect-square w-full cursor-pointer overflow-hidden rounded-xl border-2 bg-white transition sm:size-24 sm:w-24 sm:shrink-0',
                  idx === imgIdx
                    ? 'border-lilac shadow-[0_10px_24px_-14px_rgba(203,182,232,.9)]'
                    : 'border-white/40 opacity-85 hover:opacity-100',
                )}
              >
                <img
                  src={item.src}
                  alt={item.alt}
                  className={cn(
                    'size-full transition duration-500 group-hover:scale-105',
                    item.fit === 'cover' ? 'object-cover' : 'object-contain p-1',
                  )}
                />
              </button>
            ))}
          </div>
        </div>
      </Reveal>

      <div className="flex min-w-0 flex-col gap-4">
        <Reveal delay={80}>
          <div className="flex items-center gap-2 text-[0.75rem] font-semibold text-orchid">
            <span className="h-px w-8 bg-lilac" />
            <span className="mark">{publicSettings.brandName}</span>
          </div>
          <h1 className="mt-2 text-[1.95rem] leading-[1.2] text-plum sm:text-[2.45rem]">
            {publicSettings.productName}
          </h1>
          <p className="mt-3 max-w-prose text-[0.94rem] leading-relaxed text-mist">
            جهاز منزلي يشتغل بتقنية الضوء النبضي المكثف (IPL)، مصمم للاستخدام الشخصي بالبيت
            بكل راحة وخصوصية. تقنية IPL تختلف عن الليزر التقليدي، وتساعدج تقللين كثافة الشعر
            تدريجياً ويا الالتزام بالجدول الأسبوعي.
          </p>
        </Reveal>

        <Reveal delay={140}>
          <Card className="relative overflow-hidden">
            <div className="sheen pointer-events-none absolute inset-0" />
            <div className="relative flex flex-wrap items-baseline justify-between gap-3">
              <div>
                <span className="block text-xs text-mist">سعر الجهاز</span>
                <span className="font-display text-[2.15rem] leading-none text-orchid-deep tabular-nums">
                  {formatCurrency(publicSettings.price, publicSettings.currency)}
                </span>
              </div>
              <span className="chip bg-[#dff3e7] text-[#1f6b45]">الدفع عند الاستلام</span>
            </div>

            <div className="mt-3 grid gap-2 rounded-xl border border-sand bg-shell/60 p-2.5 text-xs sm:grid-cols-2 sm:gap-2.5">
              <div className="flex flex-wrap items-center justify-between gap-x-2 gap-y-0.5 rounded-lg bg-white/75 px-2.5 py-2">
                <span className="text-mist">
                  توصيل بغداد:{' '}
                  <b className="whitespace-nowrap text-plum tabular-nums">
                    {formatCurrency(publicSettings.shippingBaghdad)}
                  </b>
                </span>
                <span className="whitespace-nowrap font-semibold text-orchid-deep tabular-nums">
                  الإجمالي {formatCurrency(baghdadTotal)}
                </span>
              </div>
              <div className="flex flex-wrap items-center justify-between gap-x-2 gap-y-0.5 rounded-lg bg-white/75 px-2.5 py-2">
                <span className="text-mist">
                  باقي المحافظات:{' '}
                  <b className="whitespace-nowrap text-plum tabular-nums">
                    {formatCurrency(publicSettings.shippingProvinces)}
                  </b>
                </span>
                <span className="whitespace-nowrap font-semibold text-orchid-deep tabular-nums">
                  الإجمالي {formatCurrency(provTotal)}
                </span>
              </div>
            </div>

            <div className="mt-4 flex items-center gap-3">
              <div className="flex items-center gap-1 rounded-full border border-sand bg-white/80 p-1">
                <button
                  type="button"
                  onClick={() => setQty(Math.max(1, qty - 1))}
                  className="grid size-8 cursor-pointer place-items-center rounded-full text-orchid-deep transition hover:bg-lilac-soft"
                  aria-label="تقليل العدد"
                >
                  <Minus className="size-4" />
                </button>
                <span className="w-8 text-center font-display text-base tabular-nums">{qty}</span>
                <button
                  type="button"
                  onClick={() => setQty(Math.min(5, qty + 1))}
                  className="grid size-8 cursor-pointer place-items-center rounded-full text-orchid-deep transition hover:bg-lilac-soft"
                  aria-label="زيادة العدد"
                >
                  <Plus className="size-4" />
                </button>
              </div>
              <span className="text-xs text-mist">
                الكمية: {qty} · التوصيل خلال {publicSettings.deliveryDays}
                {selectedGov ? ` (${selectedGov})` : ''}
              </span>
            </div>

            <div className="mt-4 grid gap-2 sm:grid-cols-2">
              <Button
                size="lg"
                onClick={onOrder}
                disabled={!publicSettings.productAvailable}
                icon={<ShoppingBag className="size-5" />}
              >
                {publicSettings.productAvailable ? 'اطلبيه هسه' : 'غير متوفر حالياً'}
              </Button>
              <Link
                to="/how-to-use"
                className="btn btn-ghost px-6 py-3.5 text-base"
              >
                <BookOpen className="size-5" />
                طريقة استخدام الجهاز
              </Link>
            </div>
          </Card>
        </Reveal>

        <Reveal delay={200}>
          <div className="grid grid-cols-2 gap-2 sm:grid-cols-4">
            {[
              'استخدام منزلي مريح',
              'تقنية IPL',
              'الدفع عند الاستلام',
              'توصيل لكل العراق',
            ].map((badge) => (
              <div
                key={badge}
                className="flex items-center gap-2 rounded-xl border border-sand bg-white/75 px-3 py-2 text-xs font-medium text-plum"
              >
                <Check className="size-4 shrink-0 text-[#2f7d68]" />
                {badge}
              </div>
            ))}
          </div>
        </Reveal>
      </div>
    </section>
  );
}

function BenefitsSection() {
  const items = [
    {
      icon: 'home',
      title: 'خصوصية وراحة ببيتج',
      text: 'تكدرين تسوّين جلساتج بالوقت اللي يناسبج بدون ما ترتبطين بمواعيد الصالونات.',
    },
    {
      icon: 'sparkles',
      title: 'تقنية الضوء النبضي (IPL)',
      text: 'يشتغل بالضوء النبضي المكثف اللي يستهدف جذور الشعر ويختلف عن ليزر العيادات التقليدي.',
    },
    {
      icon: 'calendar',
      title: 'جدول أسبوعي واضح',
      text: 'جلسة وحدة كل أسبوع لمدة ٨ جلسات (تقريباً شهرين) مع خطوات سهلة قبل وبعد كل جلسة.',
    },
    {
      icon: 'wallet',
      title: 'سعر واضح والدفع عند الاستلام',
      text: '٥٠,٠٠٠ د.ع للجهاز، بغداد ٣,٠٠٠ د.ع والمحافظات ٥,٠٠٠ د.ع، وتدفعين من يوصلج المندوب.',
    },
  ];

  return (
    <section id="features" className="scroll-mt-24 pt-14">
      <SectionHeading
        overline="نظرة واضحة"
        title="ليش جهاز LASER BEAUTY 3.0؟"
        desc="معلومات واضحة وواقعية بدون مبالغة — الالتزام بالجدول والتعليمات هو الأساس، والنتائج تختلف حسب نوع البشرة والشعر."
      />

      <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
        {items.map((feat, idx) => (
          <Reveal key={feat.title} delay={idx * 60}>
            <Card hover className="flex h-full flex-col gap-2">
              <span className="grid size-10 place-items-center rounded-xl bg-lilac-soft text-orchid-deep">
                <Icon name={feat.icon} />
              </span>
              <h3 className="mt-1 text-base">{feat.title}</h3>
              <p className="text-[0.84rem] leading-relaxed text-mist">{feat.text}</p>
            </Card>
          </Reveal>
        ))}
      </div>
    </section>
  );
}

function SpecsSection({
  onZoomImage,
}: {
  onZoomImage: (item: { src: string; alt: string; caption: string }) => void;
}) {
  const { publicSettings } = useApp();
  const { specs } = publicSettings;

  const confirmedRows = [
    { label: 'اسم المنتج', value: publicSettings.productName, icon: 'sparkles' },
    { label: 'التقنية', value: 'IPL (الضوء النبضي المكثف) — تختلف عن الليزر التقليدي', icon: 'zap' },
    specs.flashCount && { label: 'عدد الومضات', value: specs.flashCount, icon: 'zap' },
    specs.energyLevels && { label: 'مستويات الطاقة', value: specs.energyLevels, icon: 'gauge' },
    specs.skinSensor && { label: 'مستشعر ملامسة البشرة', value: specs.skinSensor, icon: 'shield' },
    specs.flashWindowArea && { label: 'مساحة نافذة الوميض', value: specs.flashWindowArea, icon: 'ruler' },
    specs.powerMethod && { label: 'طريقة الطاقة والتشغيل', value: specs.powerMethod, icon: 'battery' },
    specs.accessories && { label: 'الملحقات الموجودة بالعلبة', value: specs.accessories, icon: 'box' },
    specs.extraSpecs && { label: 'مواصفات إضافية مثبتة', value: specs.extraSpecs, icon: 'info' },
  ].filter(Boolean) as Array<{ label: string; value: string; icon: string }>;

  const mainKitPhoto = KIT_ITEM_GALLERY[0];

  return (
    <section id="specs" className="scroll-mt-24 pt-14">
      <SectionHeading
        overline="المواصفات المثبتة"
        title="معلومات الجهاز ومحتويات العلبة"
        desc="نعرض فقط المواصفات والملحقات المطابقة لصور الجهاز الحقيقية، مع إمكانية استكمال باقي الأرقام فور مطابقة الدليل الورقي من الإدارة."
      />

      <div className="grid gap-4 lg:grid-cols-[1.05fr_0.95fr]">
        <Reveal>
          <Card className="h-full">
            <div className="divide-y divide-sand/70">
              {confirmedRows.map((row) => (
                <div key={row.label} className="flex items-start justify-between gap-3 py-3">
                  <span className="flex items-center gap-2 text-xs font-medium text-mist sm:text-sm">
                    <Icon name={row.icon} className="size-4 shrink-0 text-orchid" />
                    {row.label}
                  </span>
                  <span className="text-left text-xs font-semibold text-plum sm:text-sm">
                    {row.value}
                  </span>
                </div>
              ))}
            </div>

            {(!specs.flashCount || !specs.energyLevels) && (
              <div className="mt-4 rounded-xl border border-dashed border-sand-deep bg-shell/70 p-3 text-xs leading-relaxed text-mist">
                باقي التفاصيل الرقمية (مثل عدد الومضات ومستويات الطاقة ومساحة النافذة) تنضاف من الإدارة
                بعد مطابقتها ويا الدليل المرفق بالعلبة بدون أي أرقام تقديرية.
              </div>
            )}
          </Card>
        </Reveal>

        <Reveal delay={100}>
          <Card pad={false} className="overflow-hidden">
            <button
              type="button"
              onClick={() =>
                onZoomImage({
                  src: mainKitPhoto.src,
                  alt: mainKitPhoto.alt,
                  caption: mainKitPhoto.caption,
                })
              }
              className="block w-full cursor-zoom-in bg-white p-3"
            >
              <img
                src={mainKitPhoto.src}
                alt={mainKitPhoto.alt}
                className="h-56 w-full object-contain sm:h-64"
              />
            </button>
            <div className="border-t border-sand/70 p-4">
              <p className="text-sm font-semibold text-plum">محتويات العلبة الحقيقية كما تصل للزبونة</p>
              <p className="mt-1 text-xs leading-relaxed text-mist">
                اضغطي على أي قطعة لمعاينتها بالحجم الكامل: العلبة الرسمية، محوّل الطاقة، نظارة
                الحماية، وشفرة الحلاقة.
              </p>
              <div className="mt-3 grid grid-cols-4 gap-2">
                {KIT_ITEM_GALLERY.slice(1).map((item) => (
                  <button
                    key={item.src}
                    type="button"
                    onClick={() =>
                      onZoomImage({
                        src: item.src,
                        alt: item.alt,
                        caption: item.caption,
                      })
                    }
                    className="group cursor-pointer overflow-hidden rounded-xl border border-sand bg-white p-1.5 text-center transition hover:border-orchid"
                  >
                    <img
                      src={item.src}
                      alt={item.alt}
                      className="mx-auto aspect-square w-full object-contain transition duration-300 group-hover:scale-105"
                    />
                    <span className="mt-1 block truncate text-[0.65rem] font-medium text-plum">
                      {item.title}
                    </span>
                  </button>
                ))}
              </div>
            </div>
          </Card>
        </Reveal>
      </div>
    </section>
  );
}

function HowToUsePreviewSection() {
  const { publicSettings } = useApp();

  return (
    <section id="how" className="scroll-mt-24 pt-14">
      <SectionHeading
        overline="طريقة استخدام الجهاز"
        title="روتين واضح قبل وأثناء وبعد الجلسة"
        desc="جلسة كل أسبوع لمدة ٨ جلسات (تقريباً شهرين). تگدرين تقرين الدليل الكامل بكل خطواته."
        action={
          <Link to="/how-to-use" className="btn btn-soft px-4 py-2 text-xs sm:text-sm">
            <BookOpen className="size-4" />
            فتح الدليل الكامل (٢٠ خطوة)
          </Link>
        }
      />

      {!publicSettings.scheduleEnabled && (
        <Card className="mb-4 border-[#e6cf95] bg-[#faf0d8]/75 text-xs text-plum sm:text-sm">
          {publicSettings.schedulePauseMessage}
        </Card>
      )}

      <div className="grid gap-4 md:grid-cols-3">
        <Reveal>
          <Card className="h-full space-y-3">
            <div className="flex items-center justify-between">
              <h3 className="text-base text-plum">قبل الاستخدام</h3>
              <span className="chip bg-lilac-soft text-orchid-deep">٨ خطوات</span>
            </div>
            <ul className="space-y-2 text-xs leading-relaxed text-mist sm:text-[0.82rem]">
              {HOW_TO_USE_BEFORE.slice(0, 4).map((s, i) => (
                <li key={s} className="flex gap-2">
                  <span className="font-semibold text-orchid">{i + 1}.</span>
                  <span>{s}</span>
                </li>
              ))}
            </ul>
            <Link to="/how-to-use" className="inline-flex items-center gap-1 text-xs font-semibold text-orchid-deep">
              شوفي كل الـ ٨ خطوات
              <ArrowLeft className="size-3.5" />
            </Link>
          </Card>
        </Reveal>

        <Reveal delay={70}>
          <Card className="h-full space-y-3">
            <div className="flex items-center justify-between">
              <h3 className="text-base text-plum">أثناء الاستخدام</h3>
              <span className="chip bg-orchid-deep text-white">٨ خطوات</span>
            </div>
            <ul className="space-y-2 text-xs leading-relaxed text-mist sm:text-[0.82rem]">
              {HOW_TO_USE_DURING.slice(0, 4).map((s, i) => (
                <li key={s} className="flex gap-2">
                  <span className="font-semibold text-orchid">{i + 1}.</span>
                  <span>{s}</span>
                </li>
              ))}
            </ul>
            <Link to="/how-to-use" className="inline-flex items-center gap-1 text-xs font-semibold text-orchid-deep">
              شوفي كل الـ ٨ خطوات
              <ArrowLeft className="size-3.5" />
            </Link>
          </Card>
        </Reveal>

        <Reveal delay={140}>
          <Card className="h-full space-y-3">
            <div className="flex items-center justify-between">
              <h3 className="text-base text-plum">بعد الاستخدام</h3>
              <span className="chip bg-[#dff3e7] text-[#1f6b45]">٤ خطوات</span>
            </div>
            <ul className="space-y-2 text-xs leading-relaxed text-mist sm:text-[0.82rem]">
              {HOW_TO_USE_AFTER.map((s, i) => (
                <li key={s} className="flex gap-2">
                  <span className="font-semibold text-[#1f6b45]">{i + 1}.</span>
                  <span>{s}</span>
                </li>
              ))}
            </ul>
          </Card>
        </Reveal>
      </div>
    </section>
  );
}

function FaqSection() {
  const { publicSettings } = useApp();
  const [openIdx, setOpenIdx] = useState<number | null>(0);

  return (
    <section id="faq" className="scroll-mt-24 pt-14">
      <SectionHeading overline="الأسئلة الشائعة" title="أجوبة واضحة قبل ما تطلبين" />
      <div className="grid gap-3 lg:grid-cols-2">
        {publicSettings.faqs.map((faq, idx) => {
          const isOpen = openIdx === idx;
          return (
            <Reveal key={faq.q} delay={idx * 40}>
              <div
                className={cn(
                  'card h-full overflow-hidden transition',
                  isOpen && 'border-lilac bg-white',
                )}
              >
                <button
                  type="button"
                  onClick={() => setOpenIdx(isOpen ? null : idx)}
                  className="flex w-full cursor-pointer items-center justify-between gap-3 p-4 text-right"
                >
                  <span className="text-[0.92rem] font-semibold text-plum">{faq.q}</span>
                  <ChevronDown
                    className={cn(
                      'size-4 shrink-0 text-orchid transition-transform duration-300',
                      isOpen && 'rotate-180',
                    )}
                  />
                </button>
                <div
                  className={cn(
                    'grid transition-all duration-500',
                    isOpen ? 'grid-rows-[1fr]' : 'grid-rows-[0fr]',
                  )}
                >
                  <div className="overflow-hidden">
                    <p className="px-4 pb-4 text-[0.84rem] leading-relaxed text-mist">{faq.a}</p>
                  </div>
                </div>
              </div>
            </Reveal>
          );
        })}
      </div>
    </section>
  );
}

function OrderFormSection({
  qty,
  selectedGov,
  setSelectedGov,
  pricing,
  partner,
  onSubmit,
}: {
  qty: number;
  selectedGov: string;
  setSelectedGov: (gov: string) => void;
  pricing: { unitPrice: number; subtotal: number; shippingFee: number; totalAmount: number };
  partner: PartnerPublic | null;
  onSubmit: (payload: NewOrderInput) => Promise<void>;
}) {
  const { publicSettings, toast } = useApp();
  const [form, setForm] = useState({
    customerName: '',
    customerPhone: '',
    altPhone: '',
    area: '',
    landmark: '',
    note: '',
  });
  const [errors, setErrors] = useState<Record<string, string | undefined>>({});
  const [submitError, setSubmitError] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const submitGuardRef = useRef(false);
  const attemptRef = useRef<{ tokens: OrderAttemptTokens; hadUncertainError: boolean } | null>(null);

  const updateField = (key: keyof typeof form, value: string) => {
    setForm((prev) => ({ ...prev, [key]: value }));
    setErrors((prev) => ({ ...prev, [key]: undefined }));
    if (submitError) setSubmitError('');
  };

  const validate = () => {
    const nextErrors: Record<string, string | undefined> = {};
    if (!isValidFullName(form.customerName)) {
      nextErrors.customerName = 'اكتبي اسمج الكامل (اسمين على الأقل)';
    }
    if (!isValidIraqiPhone(form.customerPhone)) {
      nextErrors.customerPhone = 'اكتبي رقم موبايل عراقي صحيح مثل 07701234567';
    }
    if (form.altPhone.trim() && !isValidIraqiPhone(form.altPhone)) {
      nextErrors.altPhone = 'الرقم البديل لازم يكون ١١ رقم يبدأ بـ 07';
    }
    if (!selectedGov) {
      nextErrors.gov = 'اختاري المحافظة';
    }
    if (form.area.trim().length < 2) {
      nextErrors.area = 'اكتبي اسم المنطقة أو اختاريها';
    }
    if (form.landmark.trim().length < 4) {
      nextErrors.landmark = 'اكتبي أقرب نقطة دالة حتى يندل المندوب';
    }
    setErrors(nextErrors);
    return Object.keys(nextErrors).length === 0;
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!publicSettings.productAvailable || submitting || submitGuardRef.current) return;
    if (!validate()) return;

    const currentAttempt = attemptRef.current ?? {
      tokens: createOrderAttemptTokens(),
      hadUncertainError: false,
    };
    attemptRef.current = currentAttempt;
    const prevUncertain = currentAttempt.hadUncertainError;

    setSubmitError('');
    setSubmitting(true);
    submitGuardRef.current = true;

    try {
      await onSubmit({
        customerName: form.customerName,
        customerPhone: form.customerPhone,
        altPhone: form.altPhone || undefined,
        gov: selectedGov,
        area: form.area,
        landmark: form.landmark,
        qty,
        note: form.note || undefined,
        sourceType: partner ? 'partner_link' : 'website',
        sourceLabel: partner ? `رابط ${partner.displayName}` : 'الموقع المباشر — متجر LASER BEAUTY 3.0',
        sourceCode: partner ? partner.code : 'WEB-STORE',
        partnerId: partner ? partner.uid : null,
        inviterUid: partner?.referredByUid ?? null,
        clientOrderId: currentAttempt.tokens.orderId,
        clientOrderCode: currentAttempt.tokens.orderCode,
        clientRequestId: currentAttempt.tokens.clientRequestId,
        isRetry: prevUncertain,
      });
      attemptRef.current = null;
    } catch (err) {
      const uncertain = isUncertainOrderError(err);
      if (attemptRef.current) {
        attemptRef.current.hadUncertainError = attemptRef.current.hadUncertainError || uncertain;
      }
      const friendlyMsg = mapOrderErrorToArabic(err, {
        isManual: false,
        retryAfterUncertainNetwork: prevUncertain,
      });
      setSubmitError(friendlyMsg);
      toast(friendlyMsg, 'warn');
    } finally {
      setSubmitting(false);
      submitGuardRef.current = false;
    }
  };

  const suggestedAreas = AREAS_BY_GOV[selectedGov] ?? AREAS_BY_GOV.default;

  return (
    <div className="grid gap-4 lg:grid-cols-[1fr_0.8fr]">
      <Reveal>
        <Card>
          <form onSubmit={handleSubmit}>
            <div className="mb-4 flex items-center gap-3">
              <span className="grid size-11 place-items-center rounded-xl bg-gradient-to-br from-orchid-deep to-lilac text-white">
                <Icon name="shoppingBag" />
              </span>
              <div>
                <h2 className="text-xl leading-tight">نموذج الطلب السريع</h2>
                <p className="text-[0.8rem] text-mist">
                  ما تدفعين أي مبلغ هسه — نتصل بيج نثبت العنوان والدفع عند الاستلام.
                </p>
              </div>
            </div>

            <div className="grid gap-3 sm:grid-cols-2">
              <Field label="الاسم الكامل" required error={errors.customerName} className="sm:col-span-2">
                <Input
                  value={form.customerName}
                  onChange={(e) => updateField('customerName', e.target.value)}
                  placeholder="مثال: نور الهدى عباس"
                  error={!!errors.customerName}
                  disabled={submitting}
                />
              </Field>

              <Field label="رقم الهاتف" required error={errors.customerPhone}>
                <Input
                  value={form.customerPhone}
                  onChange={(e) => updateField('customerPhone', e.target.value)}
                  placeholder="07701234567"
                  inputMode="tel"
                  className="ltr-inline text-right"
                  error={!!errors.customerPhone}
                  disabled={submitting}
                />
              </Field>

              <Field label="رقم بديل" hint="اختياري" error={errors.altPhone}>
                <Input
                  value={form.altPhone}
                  onChange={(e) => updateField('altPhone', e.target.value)}
                  placeholder="07801234567"
                  inputMode="tel"
                  className="ltr-inline text-right"
                  error={!!errors.altPhone}
                  disabled={submitting}
                />
              </Field>

              <Field label="المحافظة" required error={errors.gov}>
                <Select
                  value={selectedGov}
                  onChange={(e) => {
                    setSelectedGov(e.target.value);
                    setErrors((prev) => ({ ...prev, gov: undefined }));
                    updateField('area', '');
                  }}
                  error={!!errors.gov}
                  disabled={submitting}
                >
                  <option value="">اختاري المحافظة</option>
                  {GOVERNORATES.map((gov) => (
                    <option key={gov} value={gov}>
                      {gov}
                    </option>
                  ))}
                </Select>
              </Field>

              <Field label="المنطقة / الحي" required error={errors.area}>
                <Input
                  value={form.area}
                  onChange={(e) => updateField('area', e.target.value)}
                  placeholder={selectedGov ? 'اكتبي منطقتج أو اختاري جوه' : 'اختاري المحافظة أولاً'}
                  error={!!errors.area}
                  disabled={!selectedGov || submitting}
                />
              </Field>

              {selectedGov && (
                <div className="flex flex-wrap gap-1.5 sm:col-span-2">
                  {suggestedAreas.map((area) => (
                    <button
                      key={area}
                      type="button"
                      disabled={submitting}
                      onClick={() => updateField('area', area)}
                      className={cn(
                        'cursor-pointer rounded-full border px-2.5 py-1 text-[0.72rem] transition',
                        form.area === area
                          ? 'border-orchid bg-lilac-soft text-orchid-deep font-semibold'
                          : 'border-sand bg-white/75 text-mist hover:border-orchid',
                      )}
                    >
                      {area}
                    </button>
                  ))}
                </div>
              )}

              <Field
                label="أقرب نقطة دالة"
                required
                error={errors.landmark}
                className="sm:col-span-2"
                hint="مقابل / قرب … تساعد المندوب يوصل بسرعة"
              >
                <Input
                  value={form.landmark}
                  onChange={(e) => updateField('landmark', e.target.value)}
                  placeholder="مثال: قرب صيدلية النخيل، مقابل جامع..."
                  error={!!errors.landmark}
                  disabled={submitting}
                />
              </Field>

              <Field label="ملاحظة للتوصيل" hint="اختياري" className="sm:col-span-2">
                <Textarea
                  value={form.note}
                  onChange={(e) => updateField('note', e.target.value)}
                  placeholder="الوقت المناسب للاتصال أو أي تفاصيل تساعد المندوب..."
                  disabled={submitting}
                />
              </Field>
            </div>

            {submitError && (
              <div
                role="alert"
                className="mt-4 flex items-start gap-2.5 rounded-xl border border-[#eaa9b7] bg-[#fbe4e9] p-3 text-xs leading-relaxed text-[#8d3c50]"
              >
                <TriangleAlert className="mt-0.5 size-4 shrink-0" />
                <span>{submitError}</span>
              </div>
            )}

            <div className="mt-4 flex flex-wrap items-center gap-3">
              <Button
                type="submit"
                size="lg"
                disabled={submitting || !publicSettings.productAvailable}
                icon={submitting ? undefined : <Icon name="send" className="size-5" />}
                className="min-w-44"
              >
                {submitting ? 'جارٍ إرسال الطلب...' : 'تأكيد وإرسال الطلب'}
              </Button>
              <span className="text-[0.74rem] text-mist">
                من ترسلين الطلب، يتصل بيج فريقنا يثبت العنوان قبل الشحن.
              </span>
            </div>

            <div className="mt-3 flex items-center gap-2 rounded-xl border border-dashed border-sand-deep bg-white/60 p-3">
              <Icon name="shield" className="size-4 shrink-0 text-orchid" />
              <p className="text-[0.75rem] leading-relaxed text-mist">
                معلوماتج خاصة للتوصيل فقط وما تنعرض بأي مكان ثاني.
              </p>
            </div>
          </form>
        </Card>
      </Reveal>

      <Reveal delay={100}>
        <Card className="sticky top-20 bg-gradient-to-br from-white to-shell/60">
          <h3 className="text-lg">ملخّص الطلب</h3>
          <div className="mt-3 space-y-2">
            <div className="flex gap-3 rounded-xl border border-sand bg-white/85 p-2">
              <img
                src={PRODUCT_GALLERY[0].src}
                alt={publicSettings.productName}
                className="size-16 rounded-lg bg-white object-contain p-1"
              />
              <div className="text-[0.8rem] leading-tight">
                <p className="font-semibold text-plum">{publicSettings.productName}</p>
                <p className="mark mt-1 text-[0.68rem] text-orchid">{publicSettings.brandName}</p>
                <p className="mt-1 text-mist">العدد: {qty}</p>
              </div>
            </div>

            {[
              ['سعر الجهاز', formatCurrency(pricing.unitPrice, publicSettings.currency)],
              ['مجموع الأجهزة', formatCurrency(pricing.subtotal, publicSettings.currency)],
              [
                'أجور التوصيل',
                selectedGov
                  ? formatCurrency(pricing.shippingFee, publicSettings.currency)
                  : `بغداد ${formatCurrency(publicSettings.shippingBaghdad)} / المحافظات ${formatCurrency(publicSettings.shippingProvinces)}`,
              ],
              [
                'المبلغ الكلي عند الاستلام',
                selectedGov
                  ? formatCurrency(pricing.totalAmount, publicSettings.currency)
                  : `${formatCurrency(pricing.subtotal + publicSettings.shippingBaghdad)} – ${formatCurrency(pricing.subtotal + publicSettings.shippingProvinces)}`,
              ],
              ['طريقة الدفع', 'نقداً عند الاستلام'],
              ['مدة التوصيل', publicSettings.deliveryDays],
            ].map(([label, val]) => (
              <div
                key={label}
                className="flex items-center justify-between gap-2 border-b border-dashed border-sand/80 py-2 text-[0.8rem] last:border-0"
              >
                <span className="text-mist">{label}</span>
                <span
                  className={cn(
                    'text-left font-semibold tabular-nums',
                    label.includes('الكلي') ? 'text-orchid-deep' : 'text-plum',
                  )}
                >
                  {val}
                </span>
              </div>
            ))}
          </div>

          <div className="mt-4 rounded-xl border border-dashed border-sand-deep bg-white/75 p-3 text-xs leading-relaxed text-mist">
            نتصل بيج هاتفياً لتأكيد الطلب والعنوان قبل الشحن، والدفع نقداً عند الاستلام.
          </div>

          <a
            href="#top"
            onClick={(e) => {
              e.preventDefault();
              window.scrollTo({ top: 0, behavior: 'smooth' });
            }}
            className="mt-4 flex items-center gap-1.5 text-[0.76rem] text-mist hover:text-orchid"
          >
            <ArrowLeft className="size-3.5" />
            الرجوع لأعلى الصفحة
          </a>
        </Card>
      </Reveal>
    </div>
  );
}

function StoreFooter({
  supportPhone,
  onOpenPrivacy,
}: {
  supportPhone?: string;
  onOpenPrivacy: () => void;
}) {
  return (
    <footer className="mt-16 border-t border-sand pt-8">
      <div className="grid gap-6 sm:grid-cols-3">
        <div>
          <span className="mark text-base text-plum">LASER BEAUTY 3.0</span>
          <p className="mt-2 text-[0.82rem] leading-relaxed text-mist">
            جهاز إزالة الشعر المنزلي بتقنية IPL مع التوصيل لكل محافظات العراق والدفع عند الاستلام.
          </p>
          {supportPhone && (
            <p className="mt-2 text-[0.78rem] text-plum">
              للتواصل:{' '}
              <a
                href={`tel:${supportPhone.replace(/\s+/g, '')}`}
                className="ltr-inline font-semibold text-orchid-deep link-underline"
              >
                {supportPhone}
              </a>
            </p>
          )}
        </div>

        <div className="text-[0.82rem]">
          <h4 className="text-sm">روابط مهمة</h4>
          <ul className="mt-2 space-y-1.5 text-mist">
            <li>
              <a href="#specs" className="hover:text-orchid">
                المواصفات المثبتة
              </a>
            </li>
            <li>
              <Link to="/how-to-use" className="hover:text-orchid">
                طريقة استخدام الجهاز
              </Link>
            </li>
            <li>
              <a href="#faq" className="hover:text-orchid">
                الأسئلة الشائعة
              </a>
            </li>
            <li>
              <button
                type="button"
                onClick={onOpenPrivacy}
                className="cursor-pointer hover:text-orchid"
              >
                سياسة الخصوصية
              </button>
            </li>
          </ul>
        </div>

        <div className="rounded-xl2 border border-dashed border-sand-deep bg-white/60 p-3">
          <div className="flex items-center gap-1.5 text-sm font-semibold text-plum">
            <TriangleAlert className="size-4 text-[#a84a5f]" />
            تنويه مهم
          </div>
          <p className="mt-1.5 text-[0.76rem] leading-relaxed text-mist">
            النتائج تختلف من شخص لثاني حسب طبيعة البشرة والشعر والالتزام بالجدول. لأي حالة
            جلدية خاصة يُفضّل استشارة مختص قبل الاستخدام.
          </p>
        </div>
      </div>

      {__IS_PREVIEW_ENV__ && (
        <div className="mt-8 rounded-xl2 border border-dashed border-lilac bg-lilac-soft/45 p-4">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div>
              <p className="text-xs font-bold text-orchid-deep">
                بوابات الاختبار والإدارة (تظهر بالمعاينة فقط)
              </p>
              <p className="mt-1 text-[0.74rem] leading-relaxed text-mist">
                هذا القسم يظهر فقط ببيئة التطوير والمعاينة، وينحذف تلقائياً بنسخة الإطلاق. الدخول
                الفعلّي محمي بحساب Google والصلاحيات.
              </p>
            </div>
            <div className="flex flex-wrap gap-2">
              <Link
                to="/partner/login"
                className="btn btn-soft px-3.5 py-2 text-xs"
              >
                <Icon name="users" className="size-3.5" />
                بوابة شريكات المبيعات
              </Link>
              <Link
                to="/admin"
                className="btn btn-primary px-3.5 py-2 text-xs"
              >
                <Icon name="shield" className="size-3.5" />
                لوحة الإدارة
              </Link>
            </div>
          </div>
        </div>
      )}

      <p className="mt-8 text-center text-[0.74rem] text-mist/75">
        © {new Date().getFullYear()} LASER BEAUTY 3.0 — جميع الحقوق محفوظة
      </p>
    </footer>
  );
}
