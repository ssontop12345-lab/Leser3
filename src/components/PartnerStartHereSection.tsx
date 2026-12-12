import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  BookOpen,
  ChevronDown,
  ChevronUp,
  Coins,
  Layers,
  PackagePlus,
  PlayCircle,
  Sparkles,
} from 'lucide-react';
import { useApp } from '../context/AppContext';
import { formatCurrency, formatNumber } from '../utils/calculations';
import { Button, Card, Modal } from './ui/Primitives';

const COLLAPSE_KEY_PREFIX = 'lb3_start_here_collapsed_';

interface PartnerStartHereSectionProps {
  onOpenManualOrder: () => void;
}

export function PartnerStartHereSection({ onOpenManualOrder }: PartnerStartHereSectionProps) {
  const {
    partnerAccount,
    publicSettings,
    partnerSettings,
    checklistFlags,
    markOnboardingCompleted,
  } = useApp();

  const [collapsed, setCollapsed] = useState(false);
  const [guideModalOpen, setGuideModalOpen] = useState(false);

  useEffect(() => {
    if (!partnerAccount) return;
    try {
      const saved = localStorage.getItem(`${COLLAPSE_KEY_PREFIX}${partnerAccount.uid}`);
      if (saved === '1') {
        setCollapsed(true);
      } else if (saved === '0') {
        setCollapsed(false);
      } else {
        setCollapsed(Boolean(partnerAccount.onboardingCompleted));
      }
    } catch {
      setCollapsed(Boolean(partnerAccount.onboardingCompleted));
    }
  }, [partnerAccount]);

  if (!partnerAccount) return null;

  const setCollapsedState = (next: boolean) => {
    setCollapsed(next);
    try {
      localStorage.setItem(`${COLLAPSE_KEY_PREFIX}${partnerAccount.uid}`, next ? '1' : '0');
    } catch {
      // ignore storage quota errors
    }
    if (next && !partnerAccount.onboardingCompleted) {
      void markOnboardingCompleted();
    }
  };

  const steps = [
    {
      n: 1,
      title: 'فهمي نظام العمل والعمولة',
      desc: `كل طلب شخصي يتسلّم ويتحصّل تاخذين عليه ${formatCurrency(partnerSettings.commissionPersonal, publicSettings.currency)} + ${formatNumber(partnerSettings.pointsPerOrder)} نقطة.`,
      done: Boolean(checklistFlags.viewedProductGuide),
    },
    {
      n: 2,
      title: 'افتحي «مكتبة التسويق»',
      desc: 'المكان اللي بيه كل الصور الموحّدة والفيديوهات والنصوص الجاهزة للنشر.',
      done: Boolean(checklistFlags.openedMarketing),
    },
    {
      n: 3,
      title: 'نزّلي صورة أو فيديو جاهز',
      desc: 'اختاري صورة أو فيديو من المكتبة ونزّلي الملف الأصلي على جهازج بضغطة وحدة.',
      done: false,
    },
    {
      n: 4,
      title: 'انسخي النص وانشريه بحساباتج',
      desc: 'انشري على إنستغرام، فيسبوك، تيك توك، أو واتساب ويا رابطج الشخصي.',
      done: Boolean(checklistFlags.copiedStoreLink),
    },
    {
      n: 5,
      title: 'استقبلي استفسارات الزبونات',
      desc: 'جاوبي الزبونات بالردود الجاهزة واجمعي الاسم والرقم والعنوان بموافقة الزبونة.',
      done: false,
    },
    {
      n: 6,
      title: 'أضيفي الطلب مباشرة أو بالرابط',
      desc: 'سجّلي الطلب بيدج من «إضافة طلب يدوي» أو دزّي رابط متجرج الشخصي للزبونة.',
      done: false,
    },
    {
      n: 7,
      title: 'تابعي حالة الطلب من «طلباتي»',
      desc: 'تشوفين مسار الطلب من «طلب جديد» للتأكيد الهاتفي والشحن لحد التسليم.',
      done: false,
    },
    {
      n: 8,
      title: 'استلمي عمولتج ونقاطج عند التسليم',
      desc: 'فور ما يتسلّم الطلب ويتحصّل مبلغه، ينزل الربح برصيدج تلقائياً ويكدر ينسحب بأي وقت.',
      done: false,
    },
  ];

  if (collapsed) {
    return (
      <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl2 border border-lilac bg-gradient-to-l from-lilac-soft/60 via-white to-shell px-4 py-3 shadow-[var(--shadow-soft)]">
        <div className="flex items-center gap-2.5">
          <span className="grid size-9 place-items-center rounded-xl bg-orchid-deep text-white">
            <Sparkles className="size-4" />
          </span>
          <div>
            <p className="text-sm font-bold text-plum">ابدئي من هنا — شلون تبدين شغلك؟</p>
            <p className="text-[0.72rem] text-mist">
              دليل البداية السريع والـ ٨ خطوات متوفرة إلج بأي وقت
            </p>
          </div>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <Button
            size="sm"
            variant="soft"
            onClick={() => setCollapsedState(false)}
            icon={<ChevronDown className="size-4" />}
          >
            فتح دليل «ابدئي من هنا»
          </Button>
          <Button
            size="sm"
            onClick={onOpenManualOrder}
            icon={<PackagePlus className="size-4" />}
          >
            إضافة طلب يدوي
          </Button>
        </div>
      </div>
    );
  }

  return (
    <>
      <Card className="border-lilac/80 bg-gradient-to-br from-white via-lilac-soft/35 to-shell">
        <div className="flex flex-wrap items-start justify-between gap-3 border-b border-sand/80 pb-3">
          <div className="flex items-start gap-3">
            <span className="grid size-11 shrink-0 place-items-center rounded-xl2 bg-gradient-to-br from-orchid-deep to-orchid text-white shadow-[0_10px_24px_-12px_rgba(86,61,120,.8)]">
              <Sparkles className="size-5" />
            </span>
            <div>
              <p className="mark text-[0.68rem] font-semibold text-orchid-deep">
                دليل البداية السريع للشريكة الجديدة
              </p>
              <h2 className="mt-0.5 text-xl leading-snug text-plum sm:text-2xl">
                ابدئي من هنا — شلون تبدين شغلك؟
              </h2>
              <p className="mt-1 text-[0.82rem] leading-relaxed text-mist">
                اتّبعي هذي الـ ٨ خطوات البسيطة حتى تنشرين صح، تسجلين أول طلب، وتستلمين عمولتج بدون تعقيد.
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={() => setCollapsedState(true)}
            className="inline-flex cursor-pointer items-center gap-1 rounded-full border border-sand bg-white/90 px-3 py-1.5 text-[0.72rem] font-semibold text-mist transition hover:border-orchid hover:text-plum"
          >
            <ChevronUp className="size-3.5" />
            تصغير الدليل
          </button>
        </div>

        <ol className="mt-4 grid gap-2.5 sm:grid-cols-2 lg:grid-cols-4">
          {steps.map((step) => (
            <li
              key={step.n}
              className="flex flex-col justify-between rounded-xl border border-sand bg-white/85 p-3 transition hover:border-lilac"
            >
              <div>
                <div className="flex items-center justify-between gap-2">
                  <span className="grid size-6 place-items-center rounded-full bg-lilac-soft font-display text-xs font-bold text-orchid-deep">
                    {step.n}
                  </span>
                  {step.done && (
                    <span className="chip bg-[#dff3e7] px-2 py-0.5 text-[0.64rem] text-[#1f6b45]">
                      مكتمل
                    </span>
                  )}
                </div>
                <p className="mt-2 text-[0.84rem] font-bold text-plum">{step.title}</p>
                <p className="mt-1 text-[0.74rem] leading-relaxed text-mist">{step.desc}</p>
              </div>
            </li>
          ))}
        </ol>

        <div className="mt-4 grid gap-2.5 md:grid-cols-3">
          <div className="rounded-xl border border-sand bg-white/80 p-3">
            <p className="flex items-center gap-1.5 text-[0.78rem] font-bold text-plum">
              <Layers className="size-4 text-orchid-deep" />
              حفظ ومشاركة الصور والفيديو
            </p>
            <p className="mt-1 text-[0.72rem] leading-relaxed text-mist">
              افتحي «مكتبة التسويق»، حمّلي الصورة أو الفيديو الأصلي، انسخي النص الجاهز، وانشري بحساباتج (فيسبوك / إنستغرام / تيك توك).
            </p>
          </div>
          <div className="rounded-xl border border-sand bg-white/80 p-3">
            <p className="flex items-center gap-1.5 text-[0.78rem] font-bold text-plum">
              <PackagePlus className="size-4 text-orchid-deep" />
              تسجيل الطلب اليدوي بسرعة
            </p>
            <p className="mt-1 text-[0.72rem] leading-relaxed text-mist">
              إذا الزبونة دزّت لج بياناتها برسالة خاصة، اضغطي «إضافة طلب يدوي»، دخّلي اسمها ورقمها وعنوانها وينحسب الطلب باسمج فوراً.
            </p>
          </div>
          <div className="rounded-xl border border-sand bg-white/80 p-3">
            <p className="flex items-center gap-1.5 text-[0.78rem] font-bold text-plum">
              <Coins className="size-4 text-orchid-deep" />
              متى تنحسب العمولة والنقاط؟
            </p>
            <p className="mt-1 text-[0.72rem] leading-relaxed text-mist">
              الطلب الجديد يظل معلّق لحين التأكيد والتوصيل؛ بمجرّد ما يتسلّم ويتحصّل مبلغه تنضاف عمولتج ونقاطج تلقائياً لرصيدج.
            </p>
          </div>
        </div>

        <div className="mt-4 flex flex-wrap items-center gap-2 border-t border-sand/80 pt-3">
          <Button
            size="md"
            onClick={onOpenManualOrder}
            icon={<PackagePlus className="size-4" />}
          >
            إضافة طلب يدوي
          </Button>
          <Link to="/partner/marketing" className="btn btn-soft px-4 py-2.5 text-sm">
            <Layers className="size-4" />
            فتح مكتبة التسويق
          </Link>
          <Button
            size="md"
            variant="ghost"
            onClick={() => setGuideModalOpen(true)}
            icon={<PlayCircle className="size-4" />}
          >
            شاهدِي شرح طريقة العمل
          </Button>
        </div>
      </Card>

      <Modal
        open={guideModalOpen}
        onClose={() => setGuideModalOpen(false)}
        wide
        title="شرح طريقة العمل — خطوة بخطوة"
        subtitle="كل شي تحتاجين تعرفينه حتى تبدين تشتغلين وتجمعين عمولاتج بوضوح"
        footer={
          <div className="flex flex-wrap gap-2">
            <Button
              onClick={() => {
                setGuideModalOpen(false);
                onOpenManualOrder();
              }}
              icon={<PackagePlus className="size-4" />}
            >
              إضافة طلب يدوي الآن
            </Button>
            <Link
              to="/partner/marketing"
              onClick={() => setGuideModalOpen(false)}
              className="btn btn-soft px-4 py-2.5 text-sm"
            >
              <Layers className="size-4" />
              الذهاب لمكتبة التسويق
            </Link>
            <Link
              to="/partner/guide"
              onClick={() => setGuideModalOpen(false)}
              className="btn btn-ghost px-4 py-2.5 text-sm"
            >
              <BookOpen className="size-4" />
              الدليل الكامل والأسئلة
            </Link>
          </div>
        }
      >
        <div className="space-y-3">
          <div className="rounded-xl border border-lilac/60 bg-lilac-soft/35 p-3.5 text-xs leading-relaxed text-plum">
            <b>ملخص الفكرة:</b> تسوّقين جهاز {publicSettings.productName} بسعر{' '}
            <b>{formatCurrency(publicSettings.price, publicSettings.currency)}</b> (توصيل بغداد{' '}
            {formatCurrency(publicSettings.shippingBaghdad, publicSettings.currency)} والمحافظات{' '}
            {formatCurrency(publicSettings.shippingProvinces, publicSettings.currency)} — الدفع عند
            الاستلام). عندج طريقتين لتسجيل الطلبات: إرسال <b>رابط متجرج الشخصي</b> للزبونة، أو إدخال
            الطلب بنفسج من <b>«إضافة طلب يدوي»</b>.
          </div>

          <ol className="space-y-2">
            {steps.map((s) => (
              <li
                key={s.n}
                className="flex items-start gap-3 rounded-xl border border-sand bg-white/85 p-3"
              >
                <span className="grid size-7 shrink-0 place-items-center rounded-full bg-orchid-deep font-display text-xs font-bold text-white">
                  {s.n}
                </span>
                <div>
                  <p className="text-sm font-bold text-plum">{s.title}</p>
                  <p className="mt-0.5 text-xs leading-relaxed text-mist">{s.desc}</p>
                </div>
              </li>
            ))}
          </ol>
        </div>
      </Modal>
    </>
  );
}
