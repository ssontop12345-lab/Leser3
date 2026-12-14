import { useEffect, useMemo, useState } from 'react';
import {
  Link,
  NavLink,
  Outlet,
  useLocation,
  useNavigate,
  useSearchParams,
} from 'react-router-dom';
import {
  AlertTriangle,
  ArrowLeft,
  Bell,
  BellRing,
  Bot,
  Check,
  CheckCheck,
  LogOut,
  Menu,
  ShieldAlert,
  Store,
} from 'lucide-react';
import { useApp } from '../../context/AppContext';
import { formatArabicDate } from '../../utils/calculations';
import {
  buildSupervisorLessons,
  computeTrainingProgressSummary,
  detectSupervisorTrainingUpdates,
} from '../../utils/supervisorTraining';
import { SupervisorWelcomeScreen } from '../../components/supervisor/SupervisorWelcomeScreen';
import { SupervisorAdvisorPanel } from '../../components/supervisor/SupervisorAdvisorPanel';
import { Avatar, Button, cn, Icon, Modal, Reveal } from '../../components/ui/Primitives';

const SUPERVISOR_NAV: Array<{
  to: string;
  label: string;
  mobileLabel?: string;
  icon: string;
  end?: boolean;
}> = [
  { to: '/supervisor', label: 'الرئيسية', mobileLabel: 'الرئيسية', icon: 'home', end: true },
  {
    to: '/supervisor/training',
    label: 'دليل العمل والتدريب',
    mobileLabel: 'التدريب',
    icon: 'lightbulb',
  },
  { to: '/supervisor/link', label: 'رابط الاستقطاب الخاص بي', mobileLabel: 'الرابط', icon: 'link' },
  { to: '/supervisor/landing', label: 'صفحة الهبوط الخاصة بي', icon: 'globe' },
  { to: '/supervisor/team', label: 'فريقي المباشر', mobileLabel: 'فريقي', icon: 'users' },
  { to: '/supervisor/funnel', label: 'إحصائيات الاستقطاب', icon: 'trending' },
  { to: '/supervisor/orders', label: 'الطلبات الناجحة لفريقي', icon: 'packageCheck' },
  { to: '/supervisor/wallet', label: 'العمولات والمحفظة', mobileLabel: 'المحفظة', icon: 'wallet' },
  { to: '/supervisor/library', label: 'مكتبة مواد استقطاب المسوّقات', icon: 'layers' },
  { to: '/supervisor/guide', label: 'القواعد والخصوصية', icon: 'shield' },
];

const MOBILE_NAV = [
  SUPERVISOR_NAV[0],
  SUPERVISOR_NAV[1],
  SUPERVISOR_NAV[4],
  SUPERVISOR_NAV[7],
];

export function SupervisorShell() {
  const {
    authReady,
    firebaseUser,
    partnerAccount,
    partnerLoading,
    supervisorAccount,
    supervisorLoading,
    supervisorNotifications,
    publicSettings,
    partnerSettings,
    supervisorTrainingMaterials,
    supervisorTrainingProgress,
    supervisorTrainingLoaded,
    signInWithGoogle,
    logout,
    markNotificationRead,
    markAllSupervisorNotificationsRead,
    markSupervisorWelcomeSeen,
    acknowledgeSupervisorTrainingUpdates,
  } = useApp();
  const navigate = useNavigate();
  const location = useLocation();
  const [searchParams, setSearchParams] = useSearchParams();
  const [moreOpen, setMoreOpen] = useState(false);
  const [notifOpen, setNotifOpen] = useState(false);
  const [advisorOpen, setAdvisorOpen] = useState(false);
  const [signingIn, setSigningIn] = useState(false);

  useEffect(() => {
    setMoreOpen(false);
    setNotifOpen(false);
  }, [location.pathname]);

  const unreadCount = useMemo(
    () => supervisorNotifications.filter((n) => !n.read).length,
    [supervisorNotifications],
  );

  const trainingLessons = useMemo(
    () =>
      buildSupervisorLessons({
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

  const trainingSummary = useMemo(
    () =>
      computeTrainingProgressSummary(
        supervisorTrainingProgress,
        trainingLessons.length,
        trainingLessons.map((l) => l.id),
      ),
    [supervisorTrainingProgress, trainingLessons],
  );

  const trainingUpdateInfo = useMemo(
    () =>
      detectSupervisorTrainingUpdates({
        progress: supervisorTrainingProgress,
        currentCommissionSupervisor: partnerSettings.commissionSupervisor ?? 5000,
        currentTrainingVersion: partnerSettings.trainingVersion ?? 1,
        activeMaterialCount: supervisorTrainingMaterials.filter((m) => m.active).length,
      }),
    [
      supervisorTrainingProgress,
      partnerSettings.commissionSupervisor,
      partnerSettings.trainingVersion,
      supervisorTrainingMaterials,
    ],
  );

  if (!authReady || supervisorLoading || partnerLoading) {
    return (
      <div className="relative grid min-h-screen place-items-center px-4">
        <div className="ambient" />
        <div className="card relative z-10 p-6 text-center text-sm text-mist">
          دا نتحقق من صلاحية مركز مشرف الاستقطاب...
        </div>
      </div>
    );
  }

  if (!firebaseUser) {
    return (
      <div className="relative grid min-h-screen place-items-center px-4 py-10">
        <div className="ambient" />
        <Reveal className="relative z-10 w-full max-w-md">
          <div className="card p-6">
            <div className="flex items-center gap-3">
              <span className="grid size-11 place-items-center rounded-xl bg-gradient-to-br from-orchid-deep to-lilac text-white">
                <Icon name="badgeCheck" />
              </span>
              <div>
                <h1 className="text-xl leading-tight text-plum">مركز مشرف الاستقطاب</h1>
                <p className="text-[0.76rem] text-mist">تسجيل الدخول بحساب Google المعتمد</p>
              </div>
            </div>

            <div className="mt-5 space-y-3">
              <Button
                block
                size="lg"
                disabled={signingIn}
                onClick={async () => {
                  setSigningIn(true);
                  try {
                    await signInWithGoogle();
                  } finally {
                    setSigningIn(false);
                  }
                }}
              >
                {signingIn ? 'دا نفتح نافذة Google...' : 'الدخول بحساب Google'}
              </Button>
              <p className="text-center text-[0.74rem] leading-relaxed text-mist">
                هذا المركز مخصص فقط لحسابات «مشرفي الاستقطاب» المسجّلين عبر رابط دعوة رسمي من
                الإدارة.
              </p>
            </div>

            <div className="mt-5 grid grid-cols-2 gap-2 text-[0.72rem]">
              <Link to="/store" className="btn btn-ghost py-2.5">
                <Store className="size-4" />
                المتجر
              </Link>
              <Link to="/partner/login" className="btn btn-ghost py-2.5">
                <Icon name="users" className="size-4" />
                بوابة الشريكات
              </Link>
            </div>
          </div>
        </Reveal>
      </div>
    );
  }

  if (!supervisorAccount) {
    return (
      <div className="relative grid min-h-screen place-items-center px-4 py-10">
        <div className="ambient" />
        <Reveal className="relative z-10 w-full max-w-md">
          <div className="card p-6 text-center">
            <span className="mx-auto grid size-12 place-items-center rounded-full bg-[#fbe4e9] text-[#a84a5f]">
              <ShieldAlert className="size-6" />
            </span>
            <h1 className="mt-3 text-xl text-plum">صلاحية مشرف الاستقطاب غير مفعّلة</h1>
            <p className="mt-2 text-[0.82rem] leading-relaxed text-mist">
              الحساب المسجّل (
              <span className="ltr-inline font-semibold text-plum">{firebaseUser.email}</span>){' '}
              {partnerAccount
                ? 'مسجّل كحساب شريكة مبيعات مستقل، ولا يملك صلاحية مشرف استقطاب.'
                : 'ما عنده دعوة مفعّلة كمشرف استقطاب حالياً. الانضمام يتم عبر رابط دعوة خاص تصدره الإدارة.'}
            </p>
            <div className="mt-5 flex flex-wrap justify-center gap-2">
              <Button
                variant="soft"
                onClick={() => void logout()}
                icon={<LogOut className="size-4" />}
              >
                تبديل الحساب
              </Button>
              {partnerAccount && (
                <Link to="/partner" className="btn btn-primary px-4 py-2.5 text-sm">
                  <Icon name="users" className="size-4" />
                  الرجوع للوحة الشريكة
                </Link>
              )}
              <Link to="/store" className="btn btn-ghost px-4 py-2.5 text-sm">
                <Store className="size-4" />
                المتجر
              </Link>
            </div>
          </div>
        </Reveal>
      </div>
    );
  }

  if (!supervisorTrainingLoaded) {
    return (
      <div className="relative grid min-h-screen place-items-center px-4">
        <div className="ambient" />
        <div className="card relative z-10 p-6 text-center text-sm text-mist">
          دا نجهز دليل العمل والتدريب الخاص بكِ...
        </div>
      </div>
    );
  }

  const forceWelcome = searchParams.get('welcome') === '1';
  const autostartBypass = searchParams.get('autostart') === '1';

  if (forceWelcome || (!trainingSummary.welcomeSeen && !autostartBypass)) {
    const clearWelcomeParam = () => {
      if (searchParams.has('welcome')) {
        const nextParams = new URLSearchParams(searchParams);
        nextParams.delete('welcome');
        setSearchParams(nextParams, { replace: true });
      }
    };

    return (
      <SupervisorWelcomeScreen
        supervisorName={supervisorAccount.displayName}
        commissionRate={partnerSettings.commissionSupervisor ?? 5000}
        currency={publicSettings.currency}
        isReplay={trainingSummary.welcomeSeen}
        onStartTraining={() => {
          void markSupervisorWelcomeSeen();
          clearWelcomeParam();
          navigate('/supervisor/training?lesson=lesson_1');
        }}
        onSkipToDashboard={() => {
          void markSupervisorWelcomeSeen();
          clearWelcomeParam();
          navigate('/supervisor');
        }}
      />
    );
  }

  return (
    <div className="relative min-h-screen overflow-x-clip pb-24 lg:pb-10">
      <div className="ambient" />

      <header className="sticky top-0 z-40 border-b border-sand/80 bg-cream/90 backdrop-blur-xl">
        <div className="mx-auto flex max-w-6xl items-center gap-2.5 px-4 py-3 sm:gap-3">
          <Link to="/supervisor" className="flex min-w-0 items-center gap-2.5">
            <span className="grid size-9 shrink-0 place-items-center rounded-xl bg-gradient-to-br from-orchid-deep to-lilac text-white">
              <Icon name="badgeCheck" className="size-5" />
            </span>
            <span className="min-w-0 leading-none">
              <span className="mark block truncate text-[0.82rem] text-plum sm:text-[0.85rem]">
                LASER BEAUTY 3.0
              </span>
              <span className="mt-1 block truncate text-[0.66rem] text-orchid sm:text-[0.68rem]">
                مركز مشرف الاستقطاب
              </span>
            </span>
          </Link>

          <button
            type="button"
            onClick={() => setAdvisorOpen(true)}
            aria-label="المساعد الذكي لمشرفة الاستقطاب"
            className="mr-auto inline-flex h-9 shrink-0 cursor-pointer items-center gap-1.5 rounded-full border border-lilac bg-lilac-soft/75 px-3 text-[0.76rem] font-semibold text-orchid-deep transition hover:border-orchid hover:bg-lilac-soft"
          >
            <Bot className="size-4 shrink-0" />
            <span className="hidden sm:inline">المساعد الذكي</span>
          </button>

          <button
            type="button"
            onClick={() => setNotifOpen(true)}
            className="relative grid size-9 shrink-0 cursor-pointer place-items-center rounded-full border border-sand bg-white/80 text-plum transition hover:border-orchid hover:text-orchid-deep"
            aria-label="إشعارات المشرف"
          >
            <Bell className="size-4" />
            {unreadCount > 0 && (
              <span className="absolute -left-1 -top-1 grid size-4 place-items-center rounded-full bg-[#a84a5f] text-[0.6rem] font-bold text-white">
                {unreadCount > 9 ? '9+' : unreadCount}
              </span>
            )}
          </button>

          <div className="flex shrink-0 items-center gap-2">
            <Avatar
              src={firebaseUser.photoURL ?? undefined}
              name={supervisorAccount.displayName}
              size={34}
              ring
            />
            <span className="hidden text-right leading-none sm:block">
              <span className="block text-[0.8rem] font-semibold text-plum">
                {supervisorAccount.displayName}
              </span>
              <span className="mt-1 block text-[0.68rem] text-mist">
                {supervisorAccount.status === 'active' ? 'مشرف استقطاب نشط' : 'حساب موقوف مؤقتاً'}
              </span>
            </span>
          </div>
        </div>
      </header>

      <div className="relative z-10 mx-auto flex max-w-6xl gap-6 px-4 pt-5">
        <aside className="sticky top-20 hidden h-fit w-56 shrink-0 lg:block">
          <nav className="card space-y-1 p-2">
            {SUPERVISOR_NAV.map((item) => {
              const isTrainingItem = item.to === '/supervisor/training';
              return (
                <NavLink
                  key={item.to}
                  to={item.to}
                  end={item.end}
                  className={({ isActive }) =>
                    cn(
                      'flex items-center justify-between gap-2 rounded-xl px-3 py-2.5 text-[0.82rem] font-medium transition',
                      isActive
                        ? 'bg-gradient-to-l from-orchid-deep/90 to-orchid/80 text-white shadow-[0_10px_22px_-14px_rgba(86,61,120,.95)]'
                        : 'text-mist hover:bg-shell hover:text-plum',
                    )
                  }
                >
                  {({ isActive }) => (
                    <>
                      <span className="flex min-w-0 items-center gap-2.5">
                        <Icon name={item.icon} className="size-[18px] shrink-0" />
                        <span className="truncate">{item.label}</span>
                      </span>
                      {isTrainingItem && (
                        <span className="flex shrink-0 items-center gap-1">
                          {trainingUpdateInfo.hasUpdates && (
                            <span
                              className="size-2 rounded-full bg-[#f59e0b]"
                              aria-label="تحديث جديد"
                            />
                          )}
                          <span
                            className={cn(
                              'rounded-full px-1.5 py-0.5 text-[0.66rem] font-bold tabular-nums',
                              isActive
                                ? 'bg-white/20 text-white'
                                : 'bg-lilac-soft text-orchid-deep',
                            )}
                          >
                            {trainingSummary.completedCount}/{trainingSummary.totalCount}
                          </span>
                        </span>
                      )}
                    </>
                  )}
                </NavLink>
              );
            })}

            <button
              type="button"
              onClick={() => {
                void logout().then(() => navigate('/store'));
              }}
              className="flex w-full cursor-pointer items-center gap-2.5 rounded-xl px-3 py-2.5 text-[0.82rem] font-medium text-[#a84a5f] transition hover:bg-[#fbe4e9]"
            >
              <LogOut className="size-[18px]" />
              تسجيل الخروج
            </button>
          </nav>

          <div className="mt-3 rounded-xl border border-dashed border-sand-deep bg-white/60 p-3 text-[0.72rem] leading-relaxed text-mist">
            احتساب عمولة المشرف يتم مرة واحدة فقط عند تسليم وتحصيل الطلب من الشريكة المستقطبة
            مباشرة، دون أي بيانات خاصة للزبائن.
          </div>
        </aside>

        <main className="min-w-0 flex-1 space-y-4">
          {supervisorAccount.status === 'paused' && (
            <div className="flex items-start gap-3 rounded-xl2 border border-[#eaa9b7] bg-[#fbe4e9] p-4 text-xs leading-relaxed text-[#8d3c50] sm:text-sm">
              <AlertTriangle className="mt-0.5 size-5 shrink-0" />
              <div>
                <p className="font-semibold">حساب مشرف الاستقطاب موقوف مؤقتاً من الإدارة</p>
                <p className="mt-0.5">
                  سجلاتج المالية السابقة محفوظة بالكامل وتگدرين تتابعين أرباحج، بس رابط الاستقطاب
                  وطلبات السحب الجديدة متوقفة لحين إعادة التفعيل.
                </p>
              </div>
            </div>
          )}

          {supervisorAccount.status === 'active' && !supervisorAccount.linkActive && (
            <div className="flex items-start gap-3 rounded-xl2 border border-[#f59e0b]/40 bg-[#fef3c7] p-4 text-xs leading-relaxed text-[#92400e] sm:text-sm">
              <AlertTriangle className="mt-0.5 size-5 shrink-0" />
              <div>
                <p className="font-semibold">رابط الاستقطاب معطّل مؤقتاً من الإدارة</p>
                <p className="mt-0.5">
                  الطلبات المستلمة من الشريكات المرتبطات مسبقاً تستمر بالعمل بشكل طبيعي، بينما
                  التسجيلات الجديدة عبر الرابط متوقفة مؤقتاً.
                </p>
              </div>
            </div>
          )}

          {trainingUpdateInfo.hasUpdates && location.pathname !== '/supervisor/training' && (
            <div className="flex flex-col gap-3 rounded-xl2 border border-[#d97706]/40 bg-[#fffbeb] p-4 text-xs leading-relaxed text-[#78350f] sm:flex-row sm:items-center sm:justify-between">
              <div className="flex items-start gap-2.5">
                <span className="grid size-8 shrink-0 place-items-center rounded-xl bg-[#f59e0b]/20 text-[#92400e]">
                  <BellRing className="size-4" />
                </span>
                <div>
                  <p className="font-bold">تحديث جديد في التدريب أو سياسة العمولات</p>
                  <p className="mt-0.5 text-[#92400e]">{trainingUpdateInfo.messages[0]}</p>
                </div>
              </div>
              <div className="flex shrink-0 flex-wrap items-center gap-2 self-end sm:self-center">
                <Link
                  to="/supervisor/training"
                  className="inline-flex items-center gap-1 rounded-xl border border-[#d97706]/35 bg-white px-3 py-1.5 text-[0.75rem] font-semibold text-[#78350f] transition hover:bg-[#fef3c7]"
                >
                  عرض التفاصيل
                  <ArrowLeft className="size-3.5" />
                </Link>
                <Button
                  size="sm"
                  variant="ghost"
                  onClick={() => void acknowledgeSupervisorTrainingUpdates()}
                  icon={<Check className="size-3.5" />}
                >
                  تمت المراجعة
                </Button>
              </div>
            </div>
          )}

          <Outlet />
        </main>
      </div>

      <nav className="fixed inset-x-0 bottom-0 z-40 border-t border-sand bg-cream/95 px-2 py-1.5 backdrop-blur-xl lg:hidden">
        <div className="flex items-stretch justify-between">
          {MOBILE_NAV.map((item) => (
            <NavLink
              key={item.to}
              to={item.to}
              end={item.end}
              className={({ isActive }) =>
                cn(
                  'relative flex flex-1 flex-col items-center gap-1 rounded-xl py-2 text-[0.64rem] font-semibold transition',
                  isActive ? 'bg-white text-orchid-deep shadow-[var(--shadow-soft)]' : 'text-mist',
                )
              }
            >
              <Icon name={item.icon} className="size-[19px]" />
              {item.mobileLabel ?? item.label.split(' ')[0]}
              {item.to === '/supervisor/training' && trainingUpdateInfo.hasUpdates && (
                <span className="absolute right-3 top-1.5 size-2 rounded-full bg-[#f59e0b]" />
              )}
            </NavLink>
          ))}
          <button
            type="button"
            onClick={() => setMoreOpen(true)}
            className="flex flex-1 flex-col items-center gap-1 rounded-xl py-2 text-[0.64rem] font-semibold text-mist"
          >
            <Menu className="size-[19px]" />
            المزيد
          </button>
        </div>
      </nav>

      <Modal
        open={moreOpen}
        onClose={() => setMoreOpen(false)}
        title="أقسام مركز الاستقطاب"
        subtitle="كل أدوات مشرف الاستقطاب"
      >
        <div className="grid min-w-0 grid-cols-2 gap-2">
          {SUPERVISOR_NAV.filter((i) => !MOBILE_NAV.some((m) => m.to === i.to)).map((item) => (
            <Link
              key={item.to}
              to={item.to}
              className="flex min-w-0 items-center gap-2 rounded-xl border border-sand bg-white/80 p-3 text-[0.78rem] font-medium text-plum transition hover:border-orchid hover:text-orchid-deep sm:text-[0.8rem]"
            >
              <Icon name={item.icon} className="size-4 shrink-0 text-orchid" />
              <span className="min-w-0 break-words">{item.label}</span>
            </Link>
          ))}
        </div>
        <button
          type="button"
          onClick={() => {
            void logout().then(() => navigate('/store'));
          }}
          className="mt-3 flex w-full cursor-pointer items-center justify-center gap-2 rounded-xl border border-[#eaa9b7] bg-[#fbe4e9]/60 p-3 text-[0.8rem] font-semibold text-[#a84a5f]"
        >
          <LogOut className="size-4" />
          تسجيل الخروج
        </button>
      </Modal>

      <Modal
        open={advisorOpen}
        onClose={() => setAdvisorOpen(false)}
        wide
        title="المساعد الذكي لمشرفة الاستقطاب"
        subtitle="إجابات عملية منضبطة بسياسات LASER BEAUTY 3.0 المعتمدة"
      >
        <SupervisorAdvisorPanel onNavigate={() => setAdvisorOpen(false)} />
      </Modal>

      <Modal
        open={notifOpen}
        onClose={() => setNotifOpen(false)}
        title="إشعارات مركز الاستقطاب"
        subtitle={`${unreadCount} إشعار غير مقروء`}
        footer={
          supervisorNotifications.some((n) => !n.read) ? (
            <Button
              size="sm"
              variant="ghost"
              onClick={() => void markAllSupervisorNotificationsRead()}
              icon={<CheckCheck className="size-4" />}
            >
              تحديد الكل كمقروء
            </Button>
          ) : undefined
        }
      >
        <div className="space-y-2">
          {supervisorNotifications.length === 0 && (
            <p className="rounded-xl bg-shell/70 p-4 text-center text-[0.82rem] text-mist">
              ماكو إشعارات جديدة حالياً.
            </p>
          )}
          {supervisorNotifications.map((notif) => (
            <button
              key={notif.id}
              type="button"
              onClick={() => {
                void markNotificationRead(notif.id);
                setNotifOpen(false);
                navigate(notif.linkTo || '/supervisor');
              }}
              className={cn(
                'flex w-full cursor-pointer items-start gap-3 rounded-xl border p-3 text-right transition hover:border-orchid',
                notif.read
                  ? 'border-sand bg-white/65 opacity-80'
                  : 'border-lilac bg-lilac-soft/35',
              )}
            >
              <span className="mt-0.5 grid size-9 shrink-0 place-items-center rounded-full bg-white text-orchid-deep ring-1 ring-sand">
                <Icon
                  name={
                    notif.type === 'supervisor_recruit_joined'
                      ? 'users'
                      : notif.type === 'supervisor_commission_credited'
                        ? 'coins'
                        : 'wallet'
                  }
                  className="size-4"
                />
              </span>
              <span className="min-w-0 flex-1">
                <span className="flex items-center justify-between gap-2">
                  <span className="text-[0.82rem] font-semibold text-plum">{notif.title}</span>
                  {!notif.read && <span className="size-2 shrink-0 rounded-full bg-orchid-deep" />}
                </span>
                <span className="mt-0.5 block text-[0.74rem] leading-relaxed text-mist">
                  {notif.body}
                </span>
                <span className="mt-1 block text-[0.66rem] text-mist/80">
                  {formatArabicDate(notif.createdAt)}
                </span>
              </span>
            </button>
          ))}
        </div>
      </Modal>
    </div>
  );
}
