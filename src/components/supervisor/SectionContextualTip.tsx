import { useState } from 'react';
import { Link } from 'react-router-dom';
import { ArrowLeft, Lightbulb, X } from 'lucide-react';
import { SUPERVISOR_SECTION_TIPS } from '../../utils/supervisorTraining';

const DISMISS_PREFIX = 'lb3_sup_tip_dismissed_';

export function SectionContextualTip({
  sectionKey,
}: {
  sectionKey: keyof typeof SUPERVISOR_SECTION_TIPS;
}) {
  const tipData = SUPERVISOR_SECTION_TIPS[sectionKey];
  const [dismissed, setDismissed] = useState<boolean>(() => {
    try {
      return sessionStorage.getItem(`${DISMISS_PREFIX}${sectionKey}`) === '1';
    } catch {
      return false;
    }
  });

  if (!tipData || dismissed) return null;

  const handleDismiss = () => {
    setDismissed(true);
    try {
      sessionStorage.setItem(`${DISMISS_PREFIX}${sectionKey}`, '1');
    } catch {
      // Ignore storage errors in restricted iframes
    }
  };

  return (
    <div className="flex flex-col gap-2.5 rounded-2xl border border-orchid/25 bg-gradient-to-l from-lilac-soft/45 via-white to-white p-3.5 sm:flex-row sm:items-center sm:justify-between">
      <div className="flex items-start gap-2.5">
        <span className="mt-0.5 grid size-8 shrink-0 place-items-center rounded-xl bg-orchid/12 text-orchid-deep">
          <Lightbulb className="size-4" />
        </span>
        <div className="min-w-0">
          <p className="text-[0.82rem] font-bold text-plum">{tipData.title}</p>
          <p className="mt-0.5 text-[0.76rem] leading-relaxed text-mist">{tipData.tip}</p>
        </div>
      </div>

      <div className="flex shrink-0 items-center gap-2 self-end sm:self-center">
        <Link
          to={`/supervisor/training?lesson=${tipData.lessonId}`}
          className="inline-flex items-center gap-1 rounded-xl border border-orchid/30 bg-white px-3 py-1.5 text-[0.74rem] font-semibold text-orchid-deep transition hover:border-orchid hover:bg-lilac-soft/40"
        >
          شرح مفصّل بالتدريب
          <ArrowLeft className="size-3.5" />
        </Link>
        <button
          type="button"
          onClick={handleDismiss}
          aria-label="إخفاء الملاحظة"
          className="grid size-7 cursor-pointer place-items-center rounded-lg text-mist transition hover:bg-sand/60 hover:text-plum"
        >
          <X className="size-4" />
        </button>
      </div>
    </div>
  );
}
