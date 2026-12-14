import { useEffect, useMemo, useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import {
  ArrowLeft,
  ArrowRight,
  BellRing,
  BookOpen,
  Bot,
  Calculator,
  Check,
  CheckCircle2,
  ChevronDown,
  Circle,
  ExternalLink,
  FileText,
  Film,
  Image as ImageIcon,
  Layers,
  Search,
  Sparkles,
  Users,
  Wallet,
} from 'lucide-react';
import { useApp } from '../../context/AppContext';
import type {
  SupervisorTrainingMaterial,
  SupervisorTrainingMaterialKind,
  SupervisorTrainingTrack,
} from '../../types';
import { formatCurrency } from '../../utils/calculations';
import {
  buildSupervisorLessons,
  computeTrainingProgressSummary,
  DEFAULT_TRAINING_MATERIALS,
  detectSupervisorTrainingUpdates,
  simulateSupervisorEarnings,
  SUPERVISOR_DASHBOARD_MAP,
  SUPERVISOR_TRAINING_FAQS,
  SUPERVISOR_VS_PARTNER_COMPARISON,
} from '../../utils/supervisorTraining';
import { SupervisorAdvisorPanel } from '../../components/supervisor/SupervisorAdvisorPanel';
import {
  Badge,
  Button,
  Card,
  cn,
  CopyButton,
  EmptyState,
  FilterTabs,
  Icon,
  Reveal,
  SectionHeading,
} from '../../components/ui/Primitives';

type TrainingTab = 'lessons' | 'library' | 'advisor';

const TRACK_LABELS: Record<SupervisorTrainingTrack, string> = {
  start_here: 'ابدئي من هنا',
  grow_team: 'طوّري فريقكِ',
};

const KIND_LABELS: Record<SupervisorTrainingMaterialKind, string> = {
  text: 'دليل / نص جاهز',
  image: 'صورة / إنفوجرافيك',
  video: 'فيديو / سكربت',
};

const FAQ_CATEGORIES = [
  { value: 'all', label: 'كل الأسئلة (١٦)' },
  { value: 'work', label: 'طبيعة العمل' },
  { value: 'money', label: 'الأرباح والعمولات' },
  { value: 'rules', label: 'الضوابط والخصوصية' },
  { value: 'support', label: 'التوصيل والدعم' },
];

export function SupervisorTrainingPage() {
  const {
    supervisorAccount,
    publicSettings,
    partnerSettings,
    supervisorTrainingMaterials,
    supervisorTrainingProgress,
    toggleSupervisorLessonCompleted,
    setSupervisorLastLesson,
    acknowledgeSupervisorTrainingUpdates,
  } = useApp();

  const [searchParams, setSearchParams] = useSearchParams();

  const trainingParams = useMemo(
    () => ({
      commissionSupervisor: partnerSettings.commissionSupervisor ?? 5000,
      commissionPersonal: partnerSettings.commissionPersonal,
      pointsPerOrder: partnerSettings.pointsPerOrder,
      productPrice: publicSettings.price,
      shippingBaghdad: publicSettings.shippingBaghdad,
      shippingProvinces: publicSettings.shippingProvinces,
      attributionDays: partnerSettings.supervisorAttributionDays ?? 30,
      currency: publicSettings.currency,
    }),
    [
      partnerSettings.commissionSupervisor,
      partnerSettings.commissionPersonal,
      partnerSettings.pointsPerOrder,
      partnerSettings.supervisorAttributionDays,
      publicSettings.price,
      publicSettings.shippingBaghdad,
      publicSettings.shippingProvinces,
      publicSettings.currency,
    ],
  );

  const lessons = useMemo(() => buildSupervisorLessons(trainingParams), [trainingParams]);
  const lessonIds = useMemo(() => lessons.map((l) => l.id), [lessons]);

  const summary = useMemo(
    () => computeTrainingProgressSummary(supervisorTrainingProgress, lessons.length, lessonIds),
    [supervisorTrainingProgress, lessons.length, lessonIds],
  );

  const activeMaterials = useMemo<SupervisorTrainingMaterial[]>(() => {
    const live = supervisorTrainingMaterials.filter((m) => m.active);
    if (live.length > 0) return live;
    return DEFAULT_TRAINING_MATERIALS.map((item) => ({ ...item }));
  }, [supervisorTrainingMaterials]);

  const updateInfo = useMemo(
    () =>
      detectSupervisorTrainingUpdates({
        progress: supervisorTrainingProgress,
        currentCommissionSupervisor: trainingParams.commissionSupervisor,
        currentTrainingVersion: partnerSettings.trainingVersion ?? 1,
        activeMaterialCount: supervisorTrainingMaterials.filter((m) => m.active).length,
      }),
    [
      supervisorTrainingProgress,
      trainingParams.commissionSupervisor,
      partnerSettings.trainingVersion,
      supervisorTrainingMaterials,
    ],
  );

  const tabParam = searchParams.get('tab');
  const activeTab: TrainingTab =
    tabParam === 'library' || tabParam === 'advisor' ? tabParam : 'lessons';

  const lessonParam = searchParams.get('lesson');
  const initialLessonId = useMemo(() => {
    if (lessonParam && lessonIds.includes(lessonParam)) return lessonParam;
    if (
      supervisorTrainingProgress?.lastLessonId &&
      lessonIds.includes(supervisorTrainingProgress.lastLessonId)
    ) {
      return supervisorTrainingProgress.lastLessonId;
    }
    return summary.nextLessonId;
  }, [lessonParam, lessonIds, supervisorTrainingProgress?.lastLessonId, summary.nextLessonId]);

  const [selectedLessonId, setSelectedLessonId] = useState<string>(initialLessonId);

  useEffect(() => {
    if (lessonParam && lessonIds.includes(lessonParam)) {
      setSelectedLessonId(lessonParam);
    }
  }, [lessonParam, lessonIds]);

  const currentLessonIndex = Math.max(
    0,
    lessons.findIndex((l) => l.id === selectedLessonId),
  );
  const currentLesson = lessons[currentLessonIndex] ?? lessons[0];
  const isCurrentCompleted = summary.completedIds.includes(currentLesson.id);

  // Interactive simulator state for Lesson 6
  const [simPartners, setSimPartners] = useState(5);
  const [simOrdersPerPartner, setSimOrdersPerPartner] = useState(10);
  const simResult = useMemo(
    () =>
      simulateSupervisorEarnings({
        directPartners: simPartners,
        deliveredOrdersPerPartner: simOrdersPerPartner,
        commissionSupervisor: trainingParams.commissionSupervisor,
      }),
    [simPartners, simOrdersPerPartner, trainingParams.commissionSupervisor],
  );

  // Lesson 9 FAQ filters
  const [faqQuery, setFaqQuery] = useState('');
  const [faqCat, setFaqCat] = useState('all');
  const [openFaqId, setOpenFaqId] = useState<string | null>(SUPERVISOR_TRAINING_FAQS[0]?.id ?? null);

  const filteredFaqs = useMemo(() => {
    const q = faqQuery.trim().toLowerCase();
    return SUPERVISOR_TRAINING_FAQS.filter((item) => {
      if (faqCat !== 'all' && item.category !== faqCat) return false;
      if (!q) return true;
      return item.q.toLowerCase().includes(q) || item.a.toLowerCase().includes(q);
    });
  }, [faqQuery, faqCat]);

  // Continuous Library filters
  const [trackFilter, setTrackFilter] = useState<'all' | SupervisorTrainingTrack>('all');
  const [kindFilter, setKindFilter] = useState<'all' | SupervisorTrainingMaterialKind>('all');

  const filteredLibrary = useMemo(() => {
    return activeMaterials.filter((item) => {
      if (trackFilter !== 'all' && item.track !== trackFilter) return false;
      if (kindFilter !== 'all' && item.kind !== kindFilter) return false;
      return true;
    });
  }, [activeMaterials, trackFilter, kindFilter]);

  const originPrefix =
    typeof window !== 'undefined' ? `${window.location.origin}${window.location.pathname}` : '';
  const recruitUrl = supervisorAccount
    ? `${originPrefix}#/recruit/${supervisorAccount.code}`
    : `${originPrefix}#/recruit`;

  const switchTab = (nextTab: TrainingTab) => {
    const nextParams = new URLSearchParams(searchParams);
    nextParams.set('tab', nextTab);
    setSearchParams(nextParams, { replace: true });
  };

  const selectLesson = (lessonId: string) => {
    setSelectedLessonId(lessonId);
    const nextParams = new URLSearchParams(searchParams);
    nextParams.set('tab', 'lessons');
    nextParams.set('lesson', lessonId);
    setSearchParams(nextParams, { replace: true });
    void setSupervisorLastLesson(lessonId);
  };

  const handleCompleteAndNext = async () => {
    const next = lessons[currentLessonIndex + 1];
    await toggleSupervisorLessonCompleted(
      currentLesson.id,
      true,
      next ? next.id : currentLesson.id,
    );
    if (next) {
      selectLesson(next.id);
    }
  };

  return (
    <div className="space-y-5">
      <Reveal>
        <div className="flex flex-wrap items-start justify-between gap-3">
          <SectionHeading
            overline="دليل العمل والتدريب"
            title="مركز تدريب مشرفة الاستقطاب"
            desc="منهج تفاعلي من ١٠ دروس قصيرة + مكتبة التدريب المستمرة + المساعد الذكي للإجابة عن كل أسئلتكِ بصدق ووضوح."
            className="mb-0"
          />
          <Link
            to="/supervisor?welcome=1"
            className="btn btn-ghost px-3.5 py-2 text-[0.78rem]"
          >
            <Sparkles className="size-4 text-orchid" />
            إعادة عرض شاشة الترحيب
          </Link>
        </div>
      </Reveal>

      {updateInfo.hasUpdates && (
        <Reveal>
          <Card className="border-[#d97706]/35 bg-[#fffbeb]">
            <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
              <div className="flex items-start gap-3">
                <span className="grid size-9 shrink-0 place-items-center rounded-xl bg-[#f59e0b]/20 text-[#92400e]">
                  <BellRing className="size-5" />
                </span>
                <div className="space-y-1">
                  <p className="text-[0.86rem] font-bold text-[#78350f]">
                    تنبيه تحديث جديد في السياسات أو التدريب
                  </p>
                  <ul className="list-inside list-disc text-[0.78rem] leading-relaxed text-[#92400e]">
                    {updateInfo.messages.map((msg) => (
                      <li key={msg}>{msg}</li>
                    ))}
                  </ul>
                </div>
              </div>
              <Button
                size="sm"
                variant="soft"
                onClick={() => void acknowledgeSupervisorTrainingUpdates()}
                icon={<Check className="size-4" />}
                className="shrink-0"
              >
                تمت المراجعة
              </Button>
            </div>
          </Card>
        </Reveal>
      )}

      {/* Progress & Mode Switcher Card */}
      <Reveal delay={40}>
        <Card className="space-y-4">
          <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
            <div className="min-w-0 flex-1">
              <div className="flex flex-wrap items-center gap-2">
                <span className="text-[0.84rem] font-bold text-plum">
                  تقدّمكِ بالتدريب التأسيسي: {summary.completedCount} من {summary.totalCount} دروس
                </span>
                <Badge tone={summary.isAllCompleted ? 'ok' : 'plum'}>
                  {summary.isAllCompleted ? 'مكتمل ١٠٠٪' : `${summary.percent}% مكتمل`}
                </Badge>
              </div>
              <div
                className="mt-2 h-2.5 w-full overflow-hidden rounded-full bg-sand/70"
                role="progressbar"
                aria-valuenow={summary.percent}
                aria-valuemin={0}
                aria-valuemax={100}
                aria-label="نسبة إكمال التدريب التأسيسي"
              >
                <div
                  className="h-full rounded-full bg-gradient-to-l from-orchid-deep via-orchid to-gold transition-all duration-300"
                  style={{ width: `${summary.percent}%` }}
                />
              </div>
            </div>

            <div className="flex flex-wrap gap-2">
              <button
                type="button"
                onClick={() => switchTab('lessons')}
                className={cn(
                  'inline-flex cursor-pointer items-center gap-1.5 rounded-xl px-3.5 py-2 text-[0.8rem] font-semibold transition',
                  activeTab === 'lessons'
                    ? 'bg-plum text-cream shadow-sm'
                    : 'border border-sand bg-white text-mist hover:text-plum',
                )}
              >
                <BookOpen className="size-4" />
                الدروس التفاعلية (١٠)
              </button>
              <button
                type="button"
                onClick={() => switchTab('library')}
                className={cn(
                  'inline-flex cursor-pointer items-center gap-1.5 rounded-xl px-3.5 py-2 text-[0.8rem] font-semibold transition',
                  activeTab === 'library'
                    ? 'bg-plum text-cream shadow-sm'
                    : 'border border-sand bg-white text-mist hover:text-plum',
                )}
              >
                <Layers className="size-4" />
                مكتبة التدريب المستمرة
              </button>
              <button
                type="button"
                onClick={() => switchTab('advisor')}
                className={cn(
                  'inline-flex cursor-pointer items-center gap-1.5 rounded-xl px-3.5 py-2 text-[0.8rem] font-semibold transition',
                  activeTab === 'advisor'
                    ? 'bg-plum text-cream shadow-sm'
                    : 'border border-sand bg-white text-mist hover:text-plum',
                )}
              >
                <Bot className="size-4" />
                المساعد الذكي
              </button>
            </div>
          </div>
        </Card>
      </Reveal>

      {/* TAB 1: 10 INTERACTIVE LESSONS */}
      {activeTab === 'lessons' && (
        <div className="grid gap-4 lg:grid-cols-[290px_1fr] lg:items-start">
          {/* Mobile compact lesson strip + Desktop Sidebar */}
          <Card className="min-w-0 p-3">
            <p className="mb-2 px-1 text-[0.76rem] font-bold text-mist">
              خارطة الدروس ({summary.completedCount}/{lessons.length})
            </p>
            <div className="flex gap-2 overflow-x-auto pb-1 lg:flex-col lg:overflow-visible lg:pb-0">
              {lessons.map((lesson) => {
                const done = summary.completedIds.includes(lesson.id);
                const isSelected = lesson.id === currentLesson.id;
                return (
                  <button
                    key={lesson.id}
                    type="button"
                    onClick={() => selectLesson(lesson.id)}
                    className={cn(
                      'flex shrink-0 cursor-pointer items-center gap-2.5 rounded-xl border px-3 py-2.5 text-right transition lg:w-full',
                      isSelected
                        ? 'border-orchid bg-gradient-to-l from-lilac-soft/75 to-white text-plum shadow-sm'
                        : done
                          ? 'border-[#b9e6cc] bg-[#f4fbf7] text-plum hover:border-orchid/40'
                          : 'border-sand/80 bg-white/80 text-mist hover:border-orchid/40 hover:text-plum',
                    )}
                  >
                    {done ? (
                      <CheckCircle2 className="size-4 shrink-0 text-[#1f6b45]" />
                    ) : (
                      <Circle
                        className={cn(
                          'size-4 shrink-0',
                          isSelected ? 'text-orchid-deep' : 'text-sand-deep',
                        )}
                      />
                    )}
                    <span className="min-w-0 flex-1">
                      <span className="block text-[0.68rem] font-semibold text-orchid">
                        الدرس {lesson.number} · {lesson.durationLabel}
                      </span>
                      <span className="block truncate text-[0.8rem] font-bold text-plum">
                        {lesson.shortTitle}
                      </span>
                    </span>
                  </button>
                );
              })}
            </div>
          </Card>

          {/* Main Lesson Viewer */}
          <Card className="min-w-0 space-y-5">
            <div className="flex flex-wrap items-start justify-between gap-3 border-b border-sand/80 pb-4">
              <div>
                <div className="flex flex-wrap items-center gap-2">
                  <Badge tone="plum">
                    الدرس {currentLesson.number} من {lessons.length}
                  </Badge>
                  <span className="text-[0.74rem] text-mist">{currentLesson.durationLabel}</span>
                  {isCurrentCompleted && <Badge tone="ok">مكتمل</Badge>}
                </div>
                <h2 className="mt-2 text-2xl leading-tight text-plum">{currentLesson.title}</h2>
                <p className="mt-1.5 text-[0.88rem] leading-relaxed text-mist">
                  {currentLesson.summary}
                </p>
              </div>
            </div>

            {/* Key takeaways */}
            <div className="rounded-2xl border border-orchid/25 bg-lilac-soft/35 p-4">
              <p className="text-[0.8rem] font-bold text-orchid-deep">أهم النقاط باختصار:</p>
              <ul className="mt-2 space-y-1.5 text-[0.84rem] leading-relaxed text-plum">
                {currentLesson.keyPoints.map((kp) => (
                  <li key={kp} className="flex items-start gap-2">
                    <Check className="mt-0.5 size-4 shrink-0 text-orchid-deep" />
                    <span>{kp}</span>
                  </li>
                ))}
              </ul>
            </div>

            {/* Structured lesson sections */}
            <div className="space-y-3">
              {currentLesson.sections.map((sec) => (
                <div
                  key={sec.heading}
                  className={cn(
                    'rounded-2xl border p-4',
                    sec.tone === 'warning'
                      ? 'border-[#eaa9b7] bg-[#fdf4f6]'
                      : sec.tone === 'accent'
                        ? 'border-sand bg-shell/75'
                        : 'border-sand/90 bg-white',
                  )}
                >
                  <h3
                    className={cn(
                      'text-[0.95rem] font-bold',
                      sec.tone === 'warning' ? 'text-[#8d3c50]' : 'text-plum',
                    )}
                  >
                    {sec.heading}
                  </h3>
                  <p className="mt-1.5 text-[0.84rem] leading-relaxed text-plum/90">{sec.body}</p>
                  {sec.bullets && sec.bullets.length > 0 && (
                    <ul className="mt-2.5 space-y-1.5 text-[0.83rem] leading-relaxed text-plum">
                      {sec.bullets.map((b) => (
                        <li key={b} className="flex items-start gap-2">
                          <span className="mt-2 size-1.5 shrink-0 rounded-full bg-orchid" />
                          <span>{b}</span>
                        </li>
                      ))}
                    </ul>
                  )}
                </div>
              ))}
            </div>

            {/* SPECIAL LESSON 3: Side-by-side comparison */}
            {currentLesson.id === 'lesson_3' && (
              <div className="space-y-3">
                <h3 className="text-base font-bold text-plum">
                  مقارنة مباشرة: مشرفة الاستقطاب مقابل المسوّقة
                </h3>
                <div className="grid gap-3">
                  {SUPERVISOR_VS_PARTNER_COMPARISON.map((row) => (
                    <div
                      key={row.aspect}
                      className="overflow-hidden rounded-2xl border border-sand bg-white"
                    >
                      <div className="border-b border-sand/80 bg-shell/70 px-4 py-2 text-[0.78rem] font-bold text-plum">
                        {row.aspect}
                      </div>
                      <div className="grid gap-3 p-3.5 sm:grid-cols-2">
                        <div className="rounded-xl border border-orchid/25 bg-lilac-soft/30 p-3">
                          <span className="block text-[0.7rem] font-bold text-orchid-deep">
                            دوركِ: مشرفة الاستقطاب
                          </span>
                          <p className="mt-1 text-[0.82rem] leading-relaxed text-plum">
                            {row.supervisor}
                          </p>
                        </div>
                        <div className="rounded-xl border border-sand bg-shell/50 p-3">
                          <span className="block text-[0.7rem] font-bold text-mist">
                            دور المسوّقة (شريكة المبيعات)
                          </span>
                          <p className="mt-1 text-[0.82rem] leading-relaxed text-plum">
                            {row.partner}
                          </p>
                        </div>
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            )}

            {/* SPECIAL LESSON 4: Copyable live invitation box */}
            {currentLesson.id === 'lesson_4' && (
              <div className="space-y-3 rounded-2xl border border-orchid/30 bg-gradient-to-l from-lilac-soft/45 to-white p-4">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <p className="text-[0.86rem] font-bold text-plum">
                    رسالة دعوة جاهزة برابط الاستقطاب الفعلي الخاص بكِ
                  </p>
                  <CopyButton
                    text={`فرصة عمل حر من البيت والهاتف بالتسويق بالعمولة لجهاز LASER BEAUTY 3.0 المنزلي ✨\n✓ التسجيل مجاني ١٠٠٪ بدون رأس مال وبدون شراء الجهاز.\n✓ مكتبة صور وفيديوهات ورابط متجر خاص بيج.\n✓ عمولة ${formatCurrency(trainingParams.commissionPersonal, trainingParams.currency)} + ${trainingParams.pointsPerOrder} نقطة عن كل طلب يتسلّم للزبونة (بدون راتب ثابت).\nسجّلي الآن من رابطي المباشر:\n${recruitUrl}`}
                    label="نسخ نص الدعوة والرابط"
                    variant="primary"
                    size="sm"
                  />
                </div>
                <p className="whitespace-pre-line rounded-xl border border-sand bg-white p-3 text-[0.8rem] leading-relaxed text-plum">
                  {`فرصة عمل حر من البيت والهاتف بالتسويق بالعمولة لجهاز LASER BEAUTY 3.0 المنزلي ✨\n✓ التسجيل مجاني ١٠٠٪ بدون رأس مال وبدون شراء الجهاز.\n✓ مكتبة صور وفيديوهات ورابط متجر خاص بيج.\n✓ عمولة ${formatCurrency(trainingParams.commissionPersonal, trainingParams.currency)} + ${trainingParams.pointsPerOrder} نقطة عن كل طلب يتسلّم للزبونة (بدون راتب ثابت).\nسجّلي الآن من رابطي المباشر:\n${recruitUrl}`}
                </p>
                <div className="flex flex-wrap gap-2">
                  <Link to="/supervisor/link" className="btn btn-soft px-3.5 py-2 text-[0.78rem]">
                    فتح رابط الاستقطاب ورمز الـ QR
                  </Link>
                  <Link to="/supervisor/landing" className="btn btn-ghost px-3.5 py-2 text-[0.78rem]">
                    معاينة صفحة الهبوط العامة
                  </Link>
                </div>
              </div>
            )}

            {/* SPECIAL LESSON 6: Interactive Commission Simulator */}
            {currentLesson.id === 'lesson_6' && (
              <div className="space-y-4 rounded-2xl border border-orchid/30 bg-gradient-to-br from-shell/90 to-white p-4">
                <div className="flex items-center gap-2">
                  <span className="grid size-9 place-items-center rounded-xl bg-orchid text-white">
                    <Calculator className="size-4" />
                  </span>
                  <div>
                    <h3 className="text-[0.95rem] font-bold text-plum">
                      حاسبة توضيحية تفاعلية لعمولات مشرفة الاستقطاب
                    </h3>
                    <p className="text-[0.74rem] text-mist">
                      جرّبي تغيير عدد المسوّقات المباشرات والطلبات المسلّمة لمعرفة طريقة الحساب.
                    </p>
                  </div>
                </div>

                <div className="grid gap-4 sm:grid-cols-2">
                  <label className="block space-y-1.5 rounded-xl border border-sand bg-white p-3">
                    <span className="flex items-center justify-between text-[0.78rem] font-semibold text-plum">
                      <span>عدد المسوّقات المباشرات النشطات</span>
                      <span className="font-display text-base text-orchid-deep tabular-nums">
                        {simPartners}
                      </span>
                    </span>
                    <input
                      type="range"
                      min={0}
                      max={30}
                      value={simPartners}
                      onChange={(e) => setSimPartners(Number(e.target.value))}
                      className="w-full accent-orchid-deep"
                    />
                  </label>

                  <label className="block space-y-1.5 rounded-xl border border-sand bg-white p-3">
                    <span className="flex items-center justify-between text-[0.78rem] font-semibold text-plum">
                      <span>الطلبات المسلّمة لكل مسوّقة</span>
                      <span className="font-display text-base text-orchid-deep tabular-nums">
                        {simOrdersPerPartner}
                      </span>
                    </span>
                    <input
                      type="range"
                      min={0}
                      max={40}
                      value={simOrdersPerPartner}
                      onChange={(e) => setSimOrdersPerPartner(Number(e.target.value))}
                      className="w-full accent-orchid-deep"
                    />
                  </label>
                </div>

                <div className="grid gap-3 sm:grid-cols-3">
                  <div className="rounded-xl border border-sand bg-white p-3 text-center">
                    <span className="text-[0.72rem] text-mist">مجموع الطلبات المسلّمة</span>
                    <p className="mt-1 font-display text-xl text-plum tabular-nums">
                      {simResult.totalDeliveredOrders} طلب
                    </p>
                  </div>
                  <div className="rounded-xl border border-sand bg-white p-3 text-center">
                    <span className="text-[0.72rem] text-mist">العمولة المعتمدة للطلب</span>
                    <p className="mt-1 font-display text-xl text-orchid-deep tabular-nums">
                      {formatCurrency(trainingParams.commissionSupervisor, trainingParams.currency)}
                    </p>
                  </div>
                  <div className="rounded-xl border border-orchid/40 bg-lilac-soft/50 p-3 text-center">
                    <span className="text-[0.72rem] font-semibold text-orchid-deep">
                      مجموع عمولاتكِ التقديري
                    </span>
                    <p className="mt-1 font-display text-xl font-bold text-plum tabular-nums">
                      {formatCurrency(simResult.totalCommission, trainingParams.currency)}
                    </p>
                  </div>
                </div>

                <p className="text-[0.74rem] leading-relaxed text-[#8d3c50]">
                  تنبيه مهم: هذه الأرقام أمثلة توضيحية فقط لآلية الحساب، وليست وعداً بربح مضمون أو
                  راتباً ثابتاً؛ العمولة تُستحق فقط عن كل طلب فعلي تم تسليمه وتحصيله.
                </p>
              </div>
            )}

            {/* SPECIAL LESSON 7: Wallet link shortcut */}
            {currentLesson.id === 'lesson_7' && (
              <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-sand bg-shell/75 p-4">
                <div>
                  <p className="text-[0.86rem] font-bold text-plum">
                    جرّبي مراجعة محفظتكِ الآن
                  </p>
                  <p className="text-[0.76rem] text-mist">
                    شوفي الرصيد المتاح، دفتر الحركات، ونموذج السحب بالماستر كارد بأمان.
                  </p>
                </div>
                <Link to="/supervisor/wallet" className="btn btn-soft px-4 py-2 text-[0.8rem]">
                  <Wallet className="size-4" />
                  فتح العمولات والمحفظة
                </Link>
              </div>
            )}

            {/* SPECIAL LESSON 8: Interactive 9-section Dashboard Map */}
            {currentLesson.id === 'lesson_8' && (
              <div className="space-y-3">
                <h3 className="text-base font-bold text-plum">خريطة أقسام حسابكِ (٩ أقسام)</h3>
                <div className="grid gap-3 sm:grid-cols-2">
                  {SUPERVISOR_DASHBOARD_MAP.map((item) => (
                    <div
                      key={item.id}
                      className="flex flex-col justify-between gap-2.5 rounded-2xl border border-sand bg-white p-3.5"
                    >
                      <div className="flex items-start gap-2.5">
                        <span className="grid size-9 shrink-0 place-items-center rounded-xl bg-lilac-soft text-orchid-deep">
                          <Icon name={item.icon} className="size-4" />
                        </span>
                        <div className="min-w-0">
                          <h4 className="text-[0.86rem] font-bold text-plum">{item.title}</h4>
                          <p className="mt-1 text-[0.76rem] leading-relaxed text-mist">
                            {item.purpose}
                          </p>
                          <p className="mt-1 text-[0.72rem] font-semibold text-orchid-deep">
                            متى تستخدمينها؟ {item.whenToUse}
                          </p>
                        </div>
                      </div>
                      <Link
                        to={item.to}
                        className="inline-flex items-center gap-1 self-end text-[0.76rem] font-semibold text-orchid-deep hover:underline"
                      >
                        فتح القسم
                        <ExternalLink className="size-3.5" />
                      </Link>
                    </div>
                  ))}
                </div>
              </div>
            )}

            {/* SPECIAL LESSON 9: Searchable & Filterable 16 FAQs */}
            {currentLesson.id === 'lesson_9' && (
              <div className="space-y-3">
                <div className="flex flex-col gap-2 sm:flex-row sm:items-center">
                  <div className="relative flex-1">
                    <Search className="pointer-events-none absolute right-3 top-1/2 size-4 -translate-y-1/2 text-mist" />
                    <input
                      type="search"
                      value={faqQuery}
                      onChange={(e) => setFaqQuery(e.target.value)}
                      placeholder="ابحثي عن أي سؤال (مثلاً: راتب، جهاز، رسوم، توصيل)..."
                      aria-label="بحث في الأسئلة الشائعة"
                      className="field pr-9"
                    />
                  </div>
                </div>

                <FilterTabs
                  value={faqCat}
                  onChange={setFaqCat}
                  options={FAQ_CATEGORIES}
                />

                {filteredFaqs.length === 0 ? (
                  <EmptyState text="ماكو سؤال يطابق عبارة البحث." icon="search" />
                ) : (
                  <div className="space-y-2">
                    {filteredFaqs.map((faq) => {
                      const isOpen = openFaqId === faq.id;
                      return (
                        <div
                          key={faq.id}
                          className="overflow-hidden rounded-2xl border border-sand bg-white"
                        >
                          <button
                            type="button"
                            onClick={() => setOpenFaqId(isOpen ? null : faq.id)}
                            aria-expanded={isOpen}
                            className="flex w-full cursor-pointer items-center justify-between gap-3 px-4 py-3 text-right transition hover:bg-shell/60"
                          >
                            <span className="text-[0.86rem] font-bold text-plum">{faq.q}</span>
                            <ChevronDown
                              className={cn(
                                'size-4 shrink-0 text-mist transition-transform',
                                isOpen && 'rotate-180 text-orchid-deep',
                              )}
                            />
                          </button>
                          {isOpen && (
                            <div className="border-t border-sand/70 bg-shell/40 px-4 py-3 text-[0.82rem] leading-relaxed text-plum">
                              {faq.a}
                            </div>
                          )}
                        </div>
                      );
                    })}
                  </div>
                )}
              </div>
            )}

            {/* SPECIAL LESSON 10: Completion Launchpad */}
            {currentLesson.id === 'lesson_10' && (
              <div className="space-y-4 rounded-2xl border border-orchid/35 bg-gradient-to-br from-lilac-soft/60 via-white to-[#f7e9d2]/45 p-5">
                <div className="flex items-start gap-3">
                  <span className="grid size-11 shrink-0 place-items-center rounded-2xl bg-gradient-to-br from-orchid-deep to-orchid text-white">
                    <Sparkles className="size-5" />
                  </span>
                  <div>
                    <h3 className="text-lg font-bold text-plum">انطلقي بخطوتكِ الأولى اليوم</h3>
                    <p className="mt-1 text-[0.86rem] leading-relaxed text-plum">
                      الآن أصبحتِ تعرفين طبيعة عملكِ وكيف تبدئين. انسخي رابط الاستقطاب الخاص بكِ،
                      افتحي مكتبة الاستقطاب، وابدئي بنشر فرصتكِ الأولى. وتذكري: يمكنكِ الرجوع إلى
                      هذا التدريب في أي وقت من لوحة التحكم.
                    </p>
                  </div>
                </div>

                <div className="grid gap-2.5 sm:grid-cols-2">
                  <CopyButton
                    text={recruitUrl}
                    label="نسخ رابط الاستقطاب"
                    done="تم نسخ رابط الاستقطاب"
                    variant="primary"
                    size="md"
                    className="justify-center"
                  />
                  <Link
                    to="/supervisor/library"
                    className="btn btn-soft justify-center px-4 py-2.5 text-sm"
                  >
                    <Layers className="size-4" />
                    فتح مكتبة الاستقطاب
                  </Link>
                  <Link
                    to="/supervisor/team"
                    className="btn btn-ghost justify-center px-4 py-2.5 text-sm"
                  >
                    <Users className="size-4" />
                    عرض فريقي
                  </Link>
                  <Link
                    to="/supervisor"
                    className="btn btn-dark justify-center px-4 py-2.5 text-sm"
                  >
                    <ArrowLeft className="size-4" />
                    الذهاب إلى لوحة التحكم
                  </Link>
                </div>
              </div>
            )}

            {/* Action tip */}
            <div className="rounded-xl border border-dashed border-orchid/40 bg-white px-4 py-3 text-[0.8rem] text-plum">
              <b className="text-orchid-deep">نصيحة عملية: </b>
              {currentLesson.actionTip}
            </div>

            {/* Footer Lesson Controls */}
            <div className="flex flex-wrap items-center justify-between gap-3 border-t border-sand/80 pt-4">
              <div className="flex flex-wrap items-center gap-2">
                <Button
                  size="sm"
                  variant="ghost"
                  disabled={currentLessonIndex === 0}
                  onClick={() => {
                    const prev = lessons[currentLessonIndex - 1];
                    if (prev) selectLesson(prev.id);
                  }}
                  icon={<ArrowRight className="size-4" />}
                >
                  الدرس السابق
                </Button>

                <Button
                  size="sm"
                  variant={isCurrentCompleted ? 'soft' : 'ghost'}
                  onClick={() =>
                    void toggleSupervisorLessonCompleted(
                      currentLesson.id,
                      !isCurrentCompleted,
                      currentLesson.id,
                    )
                  }
                  icon={
                    isCurrentCompleted ? (
                      <CheckCircle2 className="size-4 text-[#1f6b45]" />
                    ) : (
                      <Check className="size-4" />
                    )
                  }
                >
                  {isCurrentCompleted ? 'مكتمل ✓ (إلغاء)' : 'تحديد كمكتمل'}
                </Button>
              </div>

              {currentLessonIndex < lessons.length - 1 ? (
                <Button
                  size="md"
                  onClick={() => void handleCompleteAndNext()}
                  icon={<ArrowLeft className="size-4" />}
                >
                  إتمام الدرس والانتقال للتالي
                </Button>
              ) : (
                <Button
                  size="md"
                  onClick={() =>
                    void toggleSupervisorLessonCompleted(currentLesson.id, true, currentLesson.id)
                  }
                  icon={<CheckCircle2 className="size-4" />}
                >
                  {isCurrentCompleted ? 'تم إكمال التدريب التأسيسي ✓' : 'إتمام التدريب التأسيسي'}
                </Button>
              )}
            </div>
          </Card>
        </div>
      )}

      {/* TAB 2: CONTINUOUS TRAINING LIBRARY */}
      {activeTab === 'library' && (
        <div className="space-y-4">
          <Card className="space-y-3">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div>
                <h2 className="text-lg font-bold text-plum">مكتبة التدريب المستمرة</h2>
                <p className="text-[0.8rem] text-mist">
                  فيديوهات وصور وأدلة تطبيقية متجددة من الإدارة لمساعدتكِ على استقطاب أفضل وتطوير
                  نشاط فريقكِ.
                </p>
              </div>
              <Badge tone="plum">{filteredLibrary.length} مادة تدريبية</Badge>
            </div>

            <div className="flex flex-wrap items-center gap-2 pt-1">
              <FilterTabs
                value={trackFilter}
                onChange={(v) => setTrackFilter(v as 'all' | SupervisorTrainingTrack)}
                options={[
                  { value: 'all', label: 'كل المسارات' },
                  { value: 'start_here', label: 'ابدئي من هنا' },
                  { value: 'grow_team', label: 'طوّري فريقكِ' },
                ]}
              />
              <FilterTabs
                value={kindFilter}
                onChange={(v) => setKindFilter(v as 'all' | SupervisorTrainingMaterialKind)}
                options={[
                  { value: 'all', label: 'كل الأنواع' },
                  { value: 'text', label: 'أدلة ونصوص' },
                  { value: 'video', label: 'فيديوهات' },
                  { value: 'image', label: 'صور' },
                ]}
              />
            </div>
          </Card>

          {filteredLibrary.length === 0 ? (
            <EmptyState
              text="ماكو مواد مطابقة للفلتر المختار حالياً."
              icon="layers"
            />
          ) : (
            <div className="grid gap-4 md:grid-cols-2">
              {filteredLibrary.map((mat) => (
                <Card key={mat.id} className="flex flex-col justify-between gap-3">
                  <div className="space-y-3">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <div className="flex flex-wrap items-center gap-1.5">
                        <Badge tone={mat.track === 'start_here' ? 'plum' : 'gold'}>
                          {TRACK_LABELS[mat.track]}
                        </Badge>
                        <span className="inline-flex items-center gap-1 rounded-full border border-sand bg-shell px-2.5 py-0.5 text-[0.7rem] font-semibold text-mist">
                          {mat.kind === 'video' ? (
                            <Film className="size-3.5" />
                          ) : mat.kind === 'image' ? (
                            <ImageIcon className="size-3.5" />
                          ) : (
                            <FileText className="size-3.5" />
                          )}
                          {KIND_LABELS[mat.kind]}
                        </span>
                      </div>
                      {mat.durationLabel && (
                        <span className="text-[0.72rem] text-mist">{mat.durationLabel}</span>
                      )}
                    </div>

                    <div>
                      <h3 className="text-[0.98rem] font-bold text-plum">{mat.title}</h3>
                      {mat.description && (
                        <p className="mt-1 text-[0.8rem] leading-relaxed text-mist">
                          {mat.description}
                        </p>
                      )}
                    </div>

                    {mat.mediaUrl && (
                      <div className="overflow-hidden rounded-xl border border-sand bg-shell/40">
                        <img
                          src={mat.mediaUrl}
                          alt={mat.title}
                          className="max-h-72 w-full object-contain"
                          loading="lazy"
                        />
                      </div>
                    )}

                    {mat.videoUrl && (
                      <div className="overflow-hidden rounded-xl border border-sand bg-black/90">
                        <video
                          src={mat.videoUrl}
                          controls
                          preload="metadata"
                          playsInline
                          className="max-h-72 w-full"
                        />
                      </div>
                    )}

                    {mat.body && (
                      <div className="whitespace-pre-line rounded-xl border border-sand/90 bg-shell/65 p-3 text-[0.82rem] leading-relaxed text-plum">
                        {mat.body}
                      </div>
                    )}
                  </div>

                  <div className="flex flex-wrap items-center justify-between gap-2 border-t border-sand/70 pt-3">
                    {mat.body ? (
                      <CopyButton text={mat.body} label="نسخ المحتوى" size="sm" variant="soft" />
                    ) : (
                      <span />
                    )}

                    {mat.lessonRef && lessonIds.includes(mat.lessonRef) && (
                      <button
                        type="button"
                        onClick={() => selectLesson(mat.lessonRef!)}
                        className="inline-flex cursor-pointer items-center gap-1 text-[0.76rem] font-semibold text-orchid-deep hover:underline"
                      >
                        مرتبط بدرس بالمنهج
                        <ArrowLeft className="size-3.5" />
                      </button>
                    )}
                  </div>
                </Card>
              ))}
            </div>
          )}
        </div>
      )}

      {/* TAB 3: SMART GUIDED ADVISOR */}
      {activeTab === 'advisor' && <SupervisorAdvisorPanel />}
    </div>
  );
}
