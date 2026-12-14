import { ArrowLeft, CheckCircle2, ShieldCheck, Sparkles } from 'lucide-react';
import { SUPERVISOR_WELCOME_DATA } from '../../utils/supervisorTraining';
import { Button, Card, Icon, Reveal } from '../ui/Primitives';

interface SupervisorWelcomeScreenProps {
  supervisorName: string;
  commissionRate: number;
  currency: string;
  isReplay?: boolean;
  onStartTraining: () => void;
  onSkipToDashboard?: () => void;
}

export function SupervisorWelcomeScreen({
  supervisorName,
  commissionRate,
  currency,
  isReplay = false,
  onStartTraining,
  onSkipToDashboard,
}: SupervisorWelcomeScreenProps) {
  return (
    <div className="relative min-h-screen overflow-x-clip px-4 py-8 sm:py-12">
      <div className="ambient" />
      <div className="relative z-10 mx-auto max-w-4xl space-y-6">
        <Reveal>
          <Card pad={false} className="panel-dark relative overflow-hidden p-0">
            <div className="absolute -left-20 -top-24 size-72 rounded-full bg-orchid/35 blur-3xl" />
            <div className="absolute -bottom-24 -right-16 size-64 rounded-full bg-gold/20 blur-3xl" />
            <div className="relative space-y-4 p-6 sm:p-8">
              <div className="inline-flex items-center gap-2 rounded-full border border-white/20 bg-white/10 px-3.5 py-1.5 text-[0.76rem] font-semibold text-lilac">
                <Sparkles className="size-4" />
                مرحباً بكِ {supervisorName} في LASER BEAUTY 3.0
              </div>

              <h1 className="text-[1.75rem] leading-tight text-cream sm:text-[2.3rem]">
                {SUPERVISOR_WELCOME_DATA.title}
              </h1>

              <p className="max-w-3xl text-[0.94rem] leading-relaxed text-cream/85 sm:text-base">
                {SUPERVISOR_WELCOME_DATA.subtitle}
              </p>

              <div className="flex flex-wrap items-center gap-3 pt-2">
                <Button
                  size="lg"
                  onClick={onStartTraining}
                  icon={<ArrowLeft className="size-5" />}
                  className="shadow-[0_14px_30px_-10px_rgba(218,176,102,0.55)]"
                >
                  {SUPERVISOR_WELCOME_DATA.primaryCta}
                </Button>

                {onSkipToDashboard && (
                  <button
                    type="button"
                    onClick={onSkipToDashboard}
                    className="btn border border-white/25 bg-white/10 px-4 py-3 text-[0.82rem] font-semibold text-cream transition hover:bg-white/20"
                  >
                    {isReplay ? 'الرجوع إلى لوحة التحكم' : 'استكشاف لوحة التحكم أولاً'}
                  </button>
                )}
              </div>
            </div>
          </Card>
        </Reveal>

        <Reveal delay={60}>
          <div className="flex flex-wrap items-center justify-between gap-2 px-1">
            <div>
              <p className="mark text-[0.68rem] text-orchid">صورة واضحة من اللحظة الأولى</p>
              <h2 className="mt-1 text-xl text-plum">٧ حقائق أساسية قبل أن تبدئي</h2>
            </div>
            <div className="inline-flex items-center gap-1.5 rounded-full border border-sand bg-white/85 px-3 py-1.5 text-[0.74rem] font-semibold text-orchid-deep">
              <Icon name="coins" className="size-4" />
              العمولة المعتمدة: {commissionRate.toLocaleString('en-US')} {currency} للطلب الناجح
            </div>
          </div>

          <div className="mt-3 grid gap-3 sm:grid-cols-2">
            {SUPERVISOR_WELCOME_DATA.highlights.map((item, idx) => (
              <Card
                key={item.q}
                className={
                  idx === SUPERVISOR_WELCOME_DATA.highlights.length - 1
                    ? 'sm:col-span-2 border-orchid/35 bg-gradient-to-l from-lilac-soft/45 to-white'
                    : 'bg-white/90'
                }
              >
                <div className="flex items-start gap-3">
                  <span className="grid size-8 shrink-0 place-items-center rounded-xl bg-lilac-soft font-display text-sm font-bold text-orchid-deep">
                    {idx + 1}
                  </span>
                  <div className="min-w-0">
                    <h3 className="text-[0.94rem] font-bold text-plum">{item.q}</h3>
                    <p className="mt-1 text-[0.82rem] leading-relaxed text-mist">{item.a}</p>
                  </div>
                </div>
              </Card>
            ))}
          </div>
        </Reveal>

        <Reveal delay={120}>
          <Card className="border-[#1f6b45]/25 bg-[#f2fbf6]">
            <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
              <div className="flex items-start gap-3">
                <span className="grid size-10 shrink-0 place-items-center rounded-xl bg-[#1f6b45]/10 text-[#1f6b45]">
                  <ShieldCheck className="size-5" />
                </span>
                <div>
                  <h3 className="text-[0.95rem] font-bold text-[#14472e]">
                    التزامنا بالشفافية والصدق
                  </h3>
                  <p className="mt-0.5 text-[0.82rem] leading-relaxed text-[#1f6b45]">
                    لا يوجد راتب ثابت، ولا توجد أرباح مضمونة أو رسوم تسجيل أو شراء أجهزة. تدريبكِ
                    التفاعلي يستغرق دقائق قليلة ويوضح لكِ كل خطوة بصدق لتبدئي بثقة.
                  </p>
                </div>
              </div>
              <Button
                size="md"
                onClick={onStartTraining}
                icon={<CheckCircle2 className="size-4" />}
                className="shrink-0"
              >
                {SUPERVISOR_WELCOME_DATA.primaryCta}
              </Button>
            </div>
          </Card>
        </Reveal>
      </div>
    </div>
  );
}
