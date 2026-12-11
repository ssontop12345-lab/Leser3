import { useState } from 'react';
import { Link } from 'react-router-dom';
import { ArrowRight, CalendarDays, CheckCircle2, Info, ShoppingBag, Sparkles, TriangleAlert } from 'lucide-react';
import { GUIDE_STORY_CARDS } from '../data/assets';
import { HOW_TO_USE_AFTER, HOW_TO_USE_BEFORE, HOW_TO_USE_DURING } from '../data/seed';
import { useApp } from '../context/AppContext';
import { buildDownloadFilename } from '../utils/attribution';
import { Card, Icon, Modal, Reveal, SectionHeading } from '../components/ui/Primitives';

export function HowToUsePage() {
  const { publicSettings } = useApp();
  const [activeCard, setActiveCard] = useState<(typeof GUIDE_STORY_CARDS)[number] | null>(null);

  return (
    <div className="relative min-h-screen overflow-x-clip">
      <div className="ambient" />

      <header className="sticky top-0 z-50 border-b border-sand/80 bg-cream/90 backdrop-blur-xl">
        <div className="mx-auto flex max-w-5xl items-center justify-between gap-3 px-4 py-3">
          <Link to="/store" className="flex items-center gap-2.5">
            <span className="grid size-9 place-items-center rounded-xl bg-gradient-to-br from-orchid-deep to-lilac text-white">
              <Icon name="sparkles" className="size-5" />
            </span>
            <span className="leading-none">
              <span className="mark block text-[0.95rem] text-plum">LASER BEAUTY 3.0</span>
              <span className="mt-0.5 block text-[0.7rem] text-orchid">طريقة استخدام الجهاز</span>
            </span>
          </Link>

          <div className="flex items-center gap-2">
            <Link to="/store" className="btn btn-ghost px-4 py-2 text-xs sm:text-sm">
              <ArrowRight className="size-4" />
              الرجوع للمتجر
            </Link>
            <Link to="/store#order" className="btn btn-primary px-4 py-2 text-xs sm:text-sm">
              <ShoppingBag className="size-4" />
              اطلبيه هسه
            </Link>
          </div>
        </div>
      </header>

      <main className="relative z-10 mx-auto max-w-5xl space-y-8 px-4 py-8 pb-20">
        <Reveal>
          <div className="panel-dark relative overflow-hidden p-6 sm:p-8">
            <div className="absolute -left-16 -top-16 size-56 rounded-full bg-lilac/20 blur-3xl" />
            <div className="relative max-w-2xl space-y-3">
              <span className="chip bg-white/12 text-lilac">
                <Sparkles className="size-3.5" />
                دليل الاستخدام المنزلي · IPL
              </span>
              <h1 className="text-2xl text-cream sm:text-3xl">
                شلون تستخدمين جهاز LASER BEAUTY 3.0 بالبيت؟
              </h1>
              <p className="text-sm leading-relaxed text-cream/80">
                اتبعي الخطوات الجاية بالترتيب قبل وأثناء وبعد كل جلسة حتى تحصلين على تجربة مريحة
                وآمنة، والنتائج تختلف من بشرة لثانية حسب الالتزام ونوع الشعر.
              </p>
            </div>
          </div>
        </Reveal>

        {!publicSettings.scheduleEnabled && (
          <Reveal>
            <Card className="border-[#e6cf95] bg-[#faf0d8]/80">
              <div className="flex items-start gap-3">
                <Info className="mt-0.5 size-5 shrink-0 text-[#8a6616]" />
                <div className="text-sm leading-relaxed text-plum">
                  <p className="font-semibold">تنبيه بخصوص الجدول:</p>
                  <p className="mt-1 text-mist">{publicSettings.schedulePauseMessage}</p>
                </div>
              </div>
            </Card>
          </Reveal>
        )}

        <Reveal>
          <Card className="border-lilac/60 bg-gradient-to-br from-white to-lilac-soft/40">
            <div className="flex flex-wrap items-center gap-4">
              <span className="grid size-12 shrink-0 place-items-center rounded-2xl bg-orchid-deep text-white">
                <CalendarDays className="size-6" />
              </span>
              <div className="min-w-0 flex-1">
                <h2 className="text-lg text-plum">الجدول المقترح للجلسات</h2>
                <p className="mt-1 text-sm leading-relaxed text-mist">
                  جلسة وحدة كل أسبوع لمدة ٨ جلسات (تقريباً شهرين)، وبعد ما تكملين الجدول تكدرين
                  تسوّين جلسات متابعة متباعدة حسب الحاجة.
                </p>
              </div>
            </div>
          </Card>
        </Reveal>

        <section>
          <SectionHeading
            overline="بطاقات إرشادية سريعة"
            title="ملخّص مصوّر لأهم تعليمات الجلسة"
            desc="اضغطي على أي بطاقة لعرضها بالحجم الكامل أو حفظها على موبايلج."
          />
          <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-5">
            {GUIDE_STORY_CARDS.map((card, idx) => (
              <Reveal key={card.src} delay={idx * 40}>
                <button
                  type="button"
                  onClick={() => setActiveCard(card)}
                  className="card group flex h-full w-full cursor-pointer flex-col overflow-hidden text-right transition hover:-translate-y-0.5 hover:border-lilac"
                >
                  <div className="overflow-hidden bg-[#fdf6ec] p-1">
                    <img
                      src={card.src}
                      alt={card.alt}
                      loading="lazy"
                      className="aspect-[4/5] w-full object-contain transition duration-500 group-hover:scale-105"
                    />
                  </div>
                  <div className="p-2.5">
                    <span className="block text-[0.68rem] font-semibold text-orchid">
                      {card.phase}
                    </span>
                    <span className="mt-0.5 block text-xs font-semibold text-plum">
                      {card.title}
                    </span>
                  </div>
                </button>
              </Reveal>
            ))}
          </div>
        </section>

        <section>
          <SectionHeading
            overline="المرحلة الأولى"
            title="١. قبل الاستخدام (٨ خطوات)"
            desc="تجهيز البشرة بشكل صحيح هو أهم خطوة قبل ما تبدين الوميض."
          />
          <div className="grid gap-3 sm:grid-cols-2">
            {HOW_TO_USE_BEFORE.map((step, idx) => (
              <Reveal key={step} delay={idx * 40}>
                <Card className="flex h-full items-start gap-3">
                  <span className="grid size-8 shrink-0 place-items-center rounded-full bg-lilac-soft font-semibold text-orchid-deep tabular-nums">
                    {idx + 1}
                  </span>
                  <p className="text-sm leading-relaxed text-plum">{step}</p>
                </Card>
              </Reveal>
            ))}
          </div>
        </section>

        <section>
          <SectionHeading
            overline="المرحلة الثانية"
            title="٢. أثناء الاستخدام (٨ خطوات)"
            desc="خلي إيدج ثابتة وابدئي بهدوء وبمستوى طاقة مريح."
          />
          <div className="grid gap-3 sm:grid-cols-2">
            {HOW_TO_USE_DURING.map((step, idx) => (
              <Reveal key={step} delay={idx * 40}>
                <Card className="flex h-full items-start gap-3">
                  <span className="grid size-8 shrink-0 place-items-center rounded-full bg-orchid-deep font-semibold text-white tabular-nums">
                    {idx + 1}
                  </span>
                  <p className="text-sm leading-relaxed text-plum">{step}</p>
                </Card>
              </Reveal>
            ))}
          </div>
        </section>

        <section>
          <SectionHeading
            overline="المرحلة الثالثة"
            title="٣. بعد الاستخدام (٤ خطوات)"
            desc="عناية بسيطة بعد الجلسة تحافظ على راحة بشرتج."
          />
          <div className="grid gap-3 sm:grid-cols-2">
            {HOW_TO_USE_AFTER.map((step, idx) => (
              <Reveal key={step} delay={idx * 40}>
                <Card className="flex h-full items-start gap-3 bg-gradient-to-br from-white to-shell/60">
                  <span className="grid size-8 shrink-0 place-items-center rounded-full bg-[#dff3e7] text-[#1f6b45]">
                    <CheckCircle2 className="size-4" />
                  </span>
                  <p className="text-sm leading-relaxed text-plum">{step}</p>
                </Card>
              </Reveal>
            ))}
          </div>
        </section>

        <Reveal>
          <Card className="border-dashed border-sand-deep bg-white/75">
            <div className="flex items-start gap-3">
              <TriangleAlert className="mt-0.5 size-5 shrink-0 text-[#a84a5f]" />
              <div className="space-y-1.5 text-xs leading-relaxed text-mist sm:text-sm">
                <p className="font-semibold text-plum">ملاحظة مهمة للسلامة:</p>
                <p>
                  لا تستخدمين الجهاز على الجلد المجروح أو الملتهب أو المصاب بحروق شمس، ولا تقرّبينه
                  من العين أو الشامات الداكنة أو الوشم. إذا عندج أي حالة جلدية خاصة استشيري مختص
                  قبل الاستخدام.
                </p>
              </div>
            </div>
          </Card>
        </Reveal>
      </main>

      <Modal
        open={!!activeCard}
        onClose={() => setActiveCard(null)}
        title={activeCard?.title ?? ''}
        subtitle={activeCard?.phase}
      >
        {activeCard && (
          <div className="space-y-3">
            <img
              src={activeCard.src}
              alt={activeCard.alt}
              className="mx-auto max-h-[70vh] rounded-xl object-contain"
            />
            <div className="flex justify-end">
              <a
                href={activeCard.src}
                download={buildDownloadFilename(activeCard.title, null, activeCard.src)}
                className="btn btn-soft px-4 py-2 text-xs"
              >
                حفظ البطاقة على الموبايل
              </a>
            </div>
          </div>
        )}
      </Modal>
    </div>
  );
}
