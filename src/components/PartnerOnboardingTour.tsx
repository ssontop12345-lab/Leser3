import { useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import { ArrowLeft, ArrowRight, Sparkles, X } from 'lucide-react';
import { Button } from './ui/Primitives';

export interface OnboardingTourStep {
  id: string;
  route: string;
  navTo: string;
  title: string;
  body: string;
}

export const PARTNER_TOUR_STEPS: OnboardingTourStep[] = [
  {
    id: 'overview',
    route: '/partner',
    navTo: '/partner',
    title: 'لوحتج الرئيسية',
    body: 'هنا تشوفين ملخص طلباتج وأرباحج ونقاطج.',
  },
  {
    id: 'store-link',
    route: '/partner/link',
    navTo: '/partner/link',
    title: 'رابط تسويق المنتج',
    body: 'هذا رابطج حتى تشاركين المنتج ويا الزبائن.',
  },
  {
    id: 'invite-link',
    route: '/partner/link',
    navTo: '/partner/link',
    title: 'رابط دعوة الشريكات',
    body: 'هذا رابط الدعوة، وبه تجيبين مسوّقات جديدات لفريقج.',
  },
  {
    id: 'team',
    route: '/partner/team',
    navTo: '/partner/team',
    title: 'متابعة فريقج المباشر',
    body: 'من هنا تتابعين البنات اللي انضمّن عن طريقج.',
  },
  {
    id: 'orders',
    route: '/partner/orders',
    navTo: '/partner/orders',
    title: 'متابعة الطلبات',
    body: 'هنا تشوفين طلباتج وطلبات فريقج.',
  },
  {
    id: 'marketing',
    route: '/partner/marketing',
    navTo: '/partner/marketing',
    title: 'مكتبة التسويق الجاهزة',
    body: 'من مكتبتي التسويقية تنزلين الصور والفيديوهات والنصوص الجاهزة.',
  },
  {
    id: 'wallet',
    route: '/partner/earnings',
    navTo: '/partner/earnings',
    title: 'المحفظة والسحب والمكافآت',
    body: 'هنا تتابعين رصيدج وطلبات السحب والمكافآت.',
  },
  {
    id: 'guide',
    route: '/partner/guide',
    navTo: '/partner/guide',
    title: 'المساعدة والدليل',
    body: 'من المساعدة تكدرين ترجعين للشرح بأي وقت.',
  },
];

export function PartnerOnboardingTour({
  open,
  stepIndex,
  onStepChange,
  onFinish,
}: {
  open: boolean;
  stepIndex: number;
  onStepChange: (nextIndex: number) => void;
  onFinish: () => void;
}) {
  const navigate = useNavigate();
  const currentStep = PARTNER_TOUR_STEPS[stepIndex] ?? PARTNER_TOUR_STEPS[0];

  useEffect(() => {
    if (!open || !currentStep) return;
    navigate(currentStep.route);
  }, [open, currentStep, navigate]);

  if (!open || !currentStep) return null;

  const isFirst = stepIndex === 0;
  const isLast = stepIndex >= PARTNER_TOUR_STEPS.length - 1;

  return (
    <div
      className="fixed inset-x-3 bottom-24 z-[85] mx-auto max-w-lg lg:bottom-6 lg:left-6 lg:right-auto lg:mx-0"
      role="dialog"
      aria-label="الجولة التعريفية لحساب شريكة المبيعات"
    >
      <div className="pop max-h-[calc(100dvh-7.5rem)] overflow-y-auto rounded-xl3 border-2 border-lilac bg-cream/95 p-4 shadow-[var(--shadow-lift)] backdrop-blur-xl sm:p-5 lg:max-h-none">
        <div className="flex items-start justify-between gap-3">
          <div className="flex items-center gap-2.5">
            <span className="grid size-9 shrink-0 place-items-center rounded-xl bg-gradient-to-br from-orchid-deep to-lilac text-white">
              <Sparkles className="size-4" />
            </span>
            <div>
              <p className="text-[0.7rem] font-semibold text-orchid">
                خطوة {stepIndex + 1} من {PARTNER_TOUR_STEPS.length}
              </p>
              <h3 className="text-base font-bold text-plum">{currentStep.title}</h3>
            </div>
          </div>

          <button
            type="button"
            onClick={onFinish}
            className="cursor-pointer rounded-full border border-sand bg-white px-2.5 py-1 text-[0.7rem] font-semibold text-mist transition hover:border-orchid hover:text-plum"
          >
            <span className="inline-flex items-center gap-1">
              <X className="size-3.5" />
              تخطي
            </span>
          </button>
        </div>

        <p className="mt-3 rounded-xl border border-sand/80 bg-white/85 p-3 text-[0.88rem] font-medium leading-relaxed text-plum">
          {currentStep.body}
        </p>

        <div className="mt-3 flex gap-1">
          {PARTNER_TOUR_STEPS.map((s, idx) => (
            <span
              key={s.id}
              className={
                idx === stepIndex
                  ? 'h-1.5 flex-1 rounded-full bg-orchid-deep transition-all'
                  : idx < stepIndex
                    ? 'h-1.5 w-3 rounded-full bg-lilac'
                    : 'h-1.5 w-2 rounded-full bg-sand'
              }
            />
          ))}
        </div>

        <div className="mt-4 flex items-center justify-between gap-2">
          <Button
            size="sm"
            variant="ghost"
            disabled={isFirst}
            onClick={() => onStepChange(Math.max(0, stepIndex - 1))}
            icon={<ArrowRight className="size-4" />}
          >
            السابق
          </Button>

          {isLast ? (
            <Button size="sm" onClick={onFinish}>
              فهمت، إنهاء الجولة
            </Button>
          ) : (
            <Button
              size="sm"
              onClick={() => onStepChange(Math.min(PARTNER_TOUR_STEPS.length - 1, stepIndex + 1))}
            >
              التالي
              <ArrowLeft className="size-4" />
            </Button>
          )}
        </div>
      </div>
    </div>
  );
}
