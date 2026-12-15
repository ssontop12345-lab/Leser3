import { useEffect, useMemo, useState } from 'react';
import { Link, Navigate, NavLink, Outlet, useLocation, useNavigate } from 'react-router-dom';
import { AlertTriangle, Bell, CheckCheck, LogOut, Menu, Store } from 'lucide-react';
import { useApp } from '../../context/AppContext';
import { formatArabicDate } from '../../utils/calculations';
import { Avatar, Button, cn, Icon, Modal, Reveal } from '../../components/ui/Primitives';
import { PARTNER_TOUR_STEPS, PartnerOnboardingTour } from '../../components/PartnerOnboardingTour';

const PARTNER_NAV: Array<{
  to: string;
  label: string;
  mobileLabel?: string;
  icon: string;
  end?: boolean;
}> = [
  { to: '/partner', label: 'لوحتي الرئيسية', mobileLabel: 'الرئيسية', icon: 'store', end: true },
  { to: '/partner/success', label: 'مركز نجاحك', mobileLabel: 'نجاحك', icon: 'badgeCheck' },
  { to: '/partner/link', label: 'روابطي التسويقية', icon: 'link' },
  { to: '/partner/team', label: 'فريقي (مستوى ١)', icon: 'users' },
  { to: '/partner/growth', label: 'مركز نمو فريقي', icon: 'trending' },
  { to: '/partner/orders', label: 'طلباتي', mobileLabel: 'طلباتي', icon: 'packageCheck' },
  { to: '/partner/team-orders', label: 'طلبات فريقي', icon: 'receipt' },
  { to: '/partner/marketing', label: 'مكتبة التسويق', mobileLabel: 'التسويق', icon: 'layers' },
  { to: '/partner/earnings', label: 'محفظتي والسحب', mobileLabel: 'محفظتي', icon: 'wallet' },
  { to: '/partner/rewards', label: 'نقاطي والمكافآت', icon: 'trophy' },
  { to: '/partner/guide', label: 'المساعدة', icon: 'lightbulb' },
  { to: '/partner/profile', label: 'حسابي', icon: 'user' },
  { to: '/partner/assistant', label: 'المساعد التسويقي الذكي', icon: 'sparkles' },
];

const MOBILE_NAV = [PARTNER_NAV[0], PARTNER_NAV[5], PARTNER_NAV[7], PARTNER_NAV[8]];

export function PartnerShell() {
  const {
    authReady,
    firebaseUser,
    partnerAccount,
    partnerLoading,
    supervisorAccount,
    supervisorLoading,
    partnerOrders,
    partnerNotifications,
    markOnboardingCompleted,
    markNotificationRead,
    markAllNotificationsRead,
    logout,
  } = useApp();
  const navigate = useNavigate();
  const location = useLocation();
  const [moreOpen, setMoreOpen] = useState(false);
  const [notifOpen, setNotifOpen] = useState(false);
  const [scrolled, setScrolled] = useState(false);
  const [tourOpen, setTourOpen] = useState(false);
  const [tourStep, setTourStep] = useState(0);

  const newOrders = useMemo(
    () => partnerOrders.filter((o) => o.status === 'new' || o.status === 'awaiting_confirm'),
    [partnerOrders],
  );

  // Merge persisted notifications + live unassigned order notifications without duplicates
  const mergedNotifications = useMemo(() => {
    const persistedKeys = new Set(partnerNotifications.map((n) => n.eventKey ?? n.id));
    const liveNewOrderNotifs = newOrders
      .filter((o) => !persistedKeys.has(`order_new_${o.id}`))
      .map((o) => ({
        id: `live_order_${o.id}`,
        partnerId: partnerAccount?.uid ?? '',
        type: 'order_new' as const,
        title: `وصل طلب جديد من رابطج (${o.orderCode})`,
        body: `${o.gov} — بانتظار تأكيد الإدارة`,
        linkTo: '/partner/orders',
        eventKey: `live_order_${o.id}`,
        read: false,
        createdAt: o.createdAt,
      }));
    return [...liveNewOrderNotifs, ...partnerNotifications];
  }, [partnerNotifications, newOrders, partnerAccount?.uid]);

  const unreadCount = useMemo(
    () => mergedNotifications.filter((n) => !n.read).length,
    [mergedNotifications],
  );

  useEffect(() => {
    setMoreOpen(false);
    setNotifOpen(false);
    const onScroll = () => setScrolled(window.scrollY > 8);
    window.addEventListener('scroll', onScroll, { passive: true });
    return () => window.removeEventListener('scroll', onScroll);
  }, [location.pathname]);

  // Listen for manual replay trigger from PartnerGuidePage / StartHere
  useEffect(() => {
    const handleReplay = () => {
      setTourStep(0);
      setTourOpen(true);
    };
    window.addEventListener('lb3-replay-tour', handleReplay);
    return () => window.removeEventListener('lb3-replay-tour', handleReplay);
  }, []);

  const handleFinishTour = () => {
    setTourOpen(false);
    void markOnboardingCompleted();
  };

  if (!authReady || partnerLoading || supervisorLoading) {
    return (
      <div className="relative grid min-h-screen place-items-center px-4">
        <div className="ambient" />
        <div className="card relative z-10 p-6 text-center text-sm text-mist">
          دا نحمّل لوحة شريكة المبيعات...
        </div>
      </div>
    );
  }

  if (firebaseUser && supervisorAccount && !partnerAccount) {
    return <Navigate to="/supervisor" replace />;
  }

  if (!firebaseUser || !partnerAccount) {
    return (
      <div className="relative grid min-h-screen place-items-center px-4">
        <div className="ambient" />
        <Reveal className="relative z-10 w-full max-w-md">
          <div className="card p-6 text-center">
            <span className="mx-auto grid size-12 place-items-center rounded-full bg-lilac-soft text-orchid-deep">
              <Icon name="link" />
            </span>
            <h2 className="mt-3 text-xl">بوابة شريكة المبيعات</h2>
            <p className="mt-1.5 text-[0.84rem] leading-relaxed text-mist">
              {firebaseUser
                ? 'بعد ما دخلتي بحساب كوكل، كمّلي تسجيل بياناتج كشريكة مبيعات حتى تفتح لوحتج.'
                : 'سجّلي الدخول بحساب كوكل حتى تشوفين روابطج، طلباتج، أرباحج، وفريقج.'}
            </p>
            <div className="mt-5 flex justify-center gap-2">
              <Link to="/partner/login" className="btn btn-primary px-5 py-2.5 text-sm">
                <Icon name="user" className="size-4" />
                {firebaseUser ? 'إكمال التسجيل' : 'دخول الشريكات'}
              </Link>
              <Link to="/store" className="btn btn-ghost px-5 py-2.5 text-sm">
                <Store className="size-4" />
                المتجر
              </Link>
            </div>
          </div>
        </Reveal>
      </div>
    );
  }

  const activeTourNavTo = tourOpen ? PARTNER_TOUR_STEPS[tourStep]?.navTo : null;

  return (
    <div className="relative min-h-screen overflow-x-clip pb-24 lg:pb-10">
      <div className="ambient" />

      <header
        className={cn(
          'sticky top-0 z-40 border-b transition-all duration-300',
          scrolled
            ? 'border-sand/80 bg-cream/90 backdrop-blur-xl'
            : 'border-transparent bg-cream/40 backdrop-blur',
        )}
      >
        <div className="mx-auto flex max-w-6xl items-center gap-3 px-4 py-3">
          <Link to="/partner" className="flex items-center gap-2">
            <span className="grid size-9 place-items-center rounded-xl bg-gradient-to-br from-orchid-deep to-lilac text-white">
              <Icon name="sparkles" className="size-5" />
            </span>
            <span className="hidden leading-none sm:block">
              <span className="mark block text-[0.85rem] text-plum">LASER BEAUTY 3.0</span>
              <span className="mt-1 block text-[0.68rem] text-orchid">شريكة المبيعات</span>
            </span>
          </Link>

          <span className="chip mr-auto hidden bg-lilac-soft text-orchid-deep md:inline-flex">
            <Icon name="trophy" className="size-3.5" />
            {partnerAccount.pointsBalance} نقطة
          </span>

          <button
            type="button"
            onClick={() => setNotifOpen(true)}
            className="relative mr-auto grid size-9 cursor-pointer place-items-center rounded-full border border-sand bg-white/80 text-plum transition hover:border-orchid hover:text-orchid-deep md:mr-0"
            aria-label="الإشعارات"
          >
            <Bell className="size-4" />
            {unreadCount > 0 && (
              <span className="absolute -left-1 -top-1 grid size-4 place-items-center rounded-full bg-[#a84a5f] text-[0.6rem] font-bold text-white">
                {unreadCount > 9 ? '9+' : unreadCount}
              </span>
            )}
          </button>

          <Link to="/partner/profile" className="flex items-center gap-2">
            <Avatar src={partnerAccount.avatar} name={partnerAccount.displayName} size={34} ring />
            <span className="hidden text-right leading-none sm:block">
              <span className="block text-[0.8rem] font-semibold text-plum">
                {partnerAccount.displayName}
              </span>
              <span className="mt-1 block text-[0.68rem] text-mist">
                {partnerAccount.status === 'active' ? 'شريكة مبيعات نشطة' : 'حساب موقوف مؤقتاً'}
              </span>
            </span>
          </Link>
        </div>
      </header>

      <div className="relative z-10 mx-auto flex max-w-6xl gap-6 px-4 pt-5">
        <aside className="sticky top-20 hidden h-fit w-56 shrink-0 lg:block">
          <nav className="card space-y-1 p-2">
            {PARTNER_NAV.map((item) => {
              const isTourHighlighted = activeTourNavTo === item.to;
              return (
                <NavLink
                  key={item.to}
                  to={item.to}
                  end={item.end}
                  className={({ isActive }) =>
                    cn(
                      'flex items-center gap-2.5 rounded-xl px-3 py-2.5 text-[0.82rem] font-medium transition',
                      isActive
                        ? 'bg-gradient-to-l from-orchid-deep/90 to-orchid/80 text-white shadow-[0_10px_22px_-14px_rgba(86,61,120,.95)]'
                        : 'text-mist hover:bg-shell hover:text-plum',
                      isTourHighlighted && 'ring-2 ring-lilac ring-offset-2 ring-offset-cream',
                    )
                  }
                >
                  <Icon name={item.icon} className="size-[18px]" />
                  {item.label}
                  {item.to === '/partner/orders' && newOrders.length > 0 && (
                    <span className="mr-auto rounded-full bg-[#fbe4e9] px-1.5 text-[0.66rem] font-bold text-[#a84a5f]">
                      {newOrders.length}
                    </span>
                  )}
                </NavLink>
              );
            })}

            <button
              type="button"
              onClick={() => {
                void logout().then(() => navigate('/partner/login'));
              }}
              className="flex w-full cursor-pointer items-center gap-2.5 rounded-xl px-3 py-2.5 text-[0.82rem] font-medium text-[#a84a5f] transition hover:bg-[#fbe4e9]"
            >
              <LogOut className="size-[18px]" />
              تسجيل الخروج
            </button>
          </nav>

          <div className="mt-3 rounded-xl border border-dashed border-sand-deep bg-white/60 p-3 text-[0.72rem] leading-relaxed text-mist">
            العمولة تنزل برصيدج مرة وحدة فقط عند تحوّل الطلب إلى «تم التسليم والتحصيل» من الإدارة.
          </div>
        </aside>

        <main className="min-w-0 flex-1 space-y-4">
          {partnerAccount.status === 'paused' && (
            <div className="flex items-start gap-3 rounded-xl2 border border-[#eaa9b7] bg-[#fbe4e9] p-4 text-xs leading-relaxed text-[#8d3c50] sm:text-sm">
              <AlertTriangle className="mt-0.5 size-5 shrink-0" />
              <div>
                <p className="font-semibold">حسابج موقوف مؤقتاً من الإدارة</p>
                <p className="mt-0.5">
                  تكدرين تشوفين سجلج وتفاصيلج، بس طلبات السحب والمكافآت تتفعل من ترجع الإدارة
                  تفعّل الحساب.
                </p>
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
                  'flex flex-1 flex-col items-center gap-1 rounded-xl py-2 text-[0.64rem] font-semibold transition',
                  isActive ? 'bg-white text-orchid-deep shadow-[var(--shadow-soft)]' : 'text-mist',
                )
              }
            >
              <Icon name={item.icon} className="size-[19px]" />
              {item.mobileLabel ?? item.label.split(' ')[0]}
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
        title="كل الأقسام"
        subtitle="تنقّلي بسهولة بلوحة شريكة المبيعات"
      >
        <div className="grid min-w-0 grid-cols-2 gap-2">
          {PARTNER_NAV.filter((i) => !MOBILE_NAV.some((m) => m.to === i.to)).map((item) => (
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
            void logout().then(() => navigate('/partner/login'));
          }}
          className="mt-3 flex w-full cursor-pointer items-center justify-center gap-2 rounded-xl border border-[#eaa9b7] bg-[#fbe4e9]/60 p-3 text-[0.8rem] font-semibold text-[#a84a5f]"
        >
          <LogOut className="size-4" />
          تسجيل الخروج
        </button>
      </Modal>

      <Modal
        open={notifOpen}
        onClose={() => setNotifOpen(false)}
        title="التنبيهات والإشعارات"
        subtitle={`${unreadCount} إشعار غير مقروء`}
        footer={
          partnerNotifications.some((n) => !n.read) ? (
            <Button
              size="sm"
              variant="ghost"
              onClick={() => void markAllNotificationsRead()}
              icon={<CheckCheck className="size-4" />}
            >
              تحديد الكل كمقروء
            </Button>
          ) : undefined
        }
      >
        <div className="space-y-2">
          {mergedNotifications.length === 0 && (
            <p className="rounded-xl bg-shell/70 p-4 text-center text-[0.82rem] text-mist">
              ماكو إشعارات جديدة حالياً.
            </p>
          )}
          {mergedNotifications.map((notif) => (
            <button
              key={notif.id}
              type="button"
              onClick={() => {
                void markNotificationRead(notif.id);
                setNotifOpen(false);
                navigate(notif.linkTo || '/partner');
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
                    notif.type === 'team_join'
                      ? 'users'
                      : notif.type === 'commission_credited'
                        ? 'coins'
                        : notif.type === 'payout_updated'
                          ? 'wallet'
                          : notif.type === 'reward_reviewed'
                            ? 'trophy'
                            : notif.type === 'marketing_published'
                              ? 'layers'
                              : 'shoppingBag'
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

      <PartnerOnboardingTour
        open={tourOpen}
        stepIndex={tourStep}
        onStepChange={setTourStep}
        onFinish={handleFinishTour}
      />
    </div>
  );
}
