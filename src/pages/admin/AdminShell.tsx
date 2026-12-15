import { useEffect, useMemo, useState } from 'react';
import { Link, NavLink, Outlet, useLocation } from 'react-router-dom';
import { Bell, LogOut, Menu, ShieldAlert, Store } from 'lucide-react';
import { useApp } from '../../context/AppContext';
import { formatArabicDate, formatCurrency, formatNumber } from '../../utils/calculations';
import { Button, cn, Icon, Modal, Reveal } from '../../components/ui/Primitives';

const ADMIN_NAV = [
  { to: '/admin', label: 'الملخص', icon: 'store', end: true },
  { to: '/admin/recruitment', label: 'استقطاب الشريكات', icon: 'badgeCheck' },
  { to: '/admin/supervisors', label: 'مشرفو الاستقطاب', icon: 'shield' },
  { to: '/admin/orders', label: 'إدارة الطلبات', icon: 'packageCheck' },
  { to: '/admin/partners', label: 'شريكات المبيعات', icon: 'users' },
  { to: '/admin/commissions', label: 'العمولات والمكافآت', icon: 'handCoins' },
  { to: '/admin/withdrawals', label: 'طلبات السحب', icon: 'wallet' },
  { to: '/admin/assets', label: 'المواد التسويقية', icon: 'layers' },
  { to: '/admin/settings', label: 'الإعدادات', icon: 'settings' },
  { to: '/admin/reports', label: 'التقارير والأرباح', icon: 'trending' },
  { to: '/admin/reviews', label: 'إدارة التقييمات', icon: 'message' },
];

const MOBILE_ADMIN_NAV = [ADMIN_NAV[0], ADMIN_NAV[3], ADMIN_NAV[6], ADMIN_NAV[8]];

export function AdminShell() {
  const {
    authReady,
    firebaseUser,
    isAdmin,
    partnerAccount,
    supervisorAccount,
    signInWithGoogle,
    logout,
    allOrders,
    allPayouts,
    allRewardRequests,
    publicSettings,
    partnerSettings,
  } = useApp();
  const location = useLocation();
  const [moreOpen, setMoreOpen] = useState(false);
  const [notifOpen, setNotifOpen] = useState(false);
  const [signingIn, setSigningIn] = useState(false);

  useEffect(() => {
    setMoreOpen(false);
    setNotifOpen(false);
  }, [location.pathname]);

  const notifications = useMemo(() => {
    const items: Array<{ id: string; title: string; desc: string; to: string }> = [];
    allOrders
      .filter((o) => o.status === 'new' || o.status === 'awaiting_confirm')
      .slice(0, 6)
      .forEach((o) => {
        items.push({
          id: `ord_${o.id}`,
          title: `طلب ${o.orderCode} — ${o.customerName}`,
          desc: `${o.gov} · ${formatArabicDate(o.createdAt)} · يحتاج تأكيد`,
          to: '/admin/orders',
        });
      });
    allPayouts
      .filter(
        (p) =>
          p.status === 'قيد المراجعة' ||
          p.status === 'مقبول' ||
          p.status === 'قيد التحويل' ||
          p.status === 'طلب جديد',
      )
      .slice(0, 4)
      .forEach((p) => {
        items.push({
          id: `pay_${p.id}`,
          title: `طلب سحب ${p.recipientType === 'supervisor' ? '[مشرف استقطاب] ' : ''}${p.partnerName}`,
          desc: `${formatCurrency(p.amount, publicSettings.currency)} · ماستر كارد ${p.maskedCard}`,
          to: '/admin/withdrawals',
        });
      });
    allRewardRequests
      .filter((r) => r.status === 'pending')
      .slice(0, 4)
      .forEach((r) => {
        items.push({
          id: `rew_${r.id}`,
          title: `طلب مكافأة (${r.tierPoints} نقطة) — ${r.partnerName}`,
          desc: `${formatCurrency(r.rewardAmount, publicSettings.currency)} بانتظار الاعتماد`,
          to: '/admin/commissions',
        });
      });
    return items;
  }, [allOrders, allPayouts, allRewardRequests, publicSettings.currency]);

  if (!authReady) {
    return (
      <div className="relative grid min-h-screen place-items-center px-4">
        <div className="ambient" />
        <div className="card relative z-10 p-6 text-center text-sm text-mist">
          دا نتحقق من صلاحية الدخول للوحة الإدارة...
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
              <span className="grid size-11 place-items-center rounded-xl bg-gradient-to-br from-plum to-orchid text-cream">
                <Icon name="shield" />
              </span>
              <div>
                <h1 className="text-xl leading-tight">إدارة LASER BEAUTY 3.0</h1>
                <p className="text-[0.76rem] text-mist">تسجيل دخول حصري للإدارة بحساب كوكل</p>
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
                {signingIn ? 'دا نفتح نافذة كوكل...' : 'دخول الإدارة بحساب كوكل'}
              </Button>
              <p className="text-center text-[0.74rem] leading-relaxed text-mist">
                الدخول مقتصر فقط على حساب الإدارة المعتمد لعرض الطلبات والتكاليف والموافقات.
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

  if (!isAdmin) {
    return (
      <div className="relative grid min-h-screen place-items-center px-4 py-10">
        <div className="ambient" />
        <Reveal className="relative z-10 w-full max-w-md">
          <div className="card p-6 text-center">
            <span className="mx-auto grid size-12 place-items-center rounded-full bg-[#fbe4e9] text-[#a84a5f]">
              <ShieldAlert className="size-6" />
            </span>
            <h1 className="mt-3 text-xl">غير مصرح لهذه الصفحة</h1>
            <p className="mt-2 text-[0.82rem] leading-relaxed text-mist">
              الحساب المسجّل حالياً (
              <span className="ltr-inline font-semibold text-plum">{firebaseUser.email}</span>) ما
              عنده صلاحية إدارة على LASER BEAUTY 3.0.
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
                  بوابة الشريكة
                </Link>
              )}
              {supervisorAccount && (
                <Link to="/supervisor" className="btn btn-primary px-4 py-2.5 text-sm">
                  <Icon name="badgeCheck" className="size-4" />
                  مركز مشرف الاستقطاب
                </Link>
              )}
              <Link to="/store" className="btn btn-ghost px-4 py-2.5 text-sm">
                <Store className="size-4" />
                الرجوع للمتجر
              </Link>
            </div>
          </div>
        </Reveal>
      </div>
    );
  }

  return (
    <div className="relative min-h-screen overflow-x-clip pb-24 lg:pb-8">
      <div className="ambient" />

      <header className="sticky top-0 z-40 border-b border-sand/80 bg-cream/85 backdrop-blur-xl">
        <div className="mx-auto flex max-w-7xl items-center gap-3 px-4 py-3">
          <Link to="/admin" className="flex items-center gap-2.5">
            <span className="grid size-9 place-items-center rounded-xl bg-gradient-to-br from-plum to-orchid text-cream">
              <Icon name="shield" className="size-5" />
            </span>
            <span className="leading-none">
              <span className="mark block text-[0.85rem] text-plum">LASER BEAUTY 3.0</span>
              <span className="mt-1 block text-[0.68rem] text-orchid">لوحة الإدارة</span>
            </span>
          </Link>

          <span className="chip mr-auto hidden border border-sand bg-white/70 text-plum md:inline-flex">
            <Icon name="coins" className="size-3.5 text-orchid" />
            السعر {formatCurrency(publicSettings.price, publicSettings.currency)} · عمولة شخصي{' '}
            {formatCurrency(partnerSettings.commissionPersonal, publicSettings.currency)}
          </span>

          <button
            type="button"
            onClick={() => setNotifOpen(true)}
            className="relative mr-auto grid size-9 cursor-pointer place-items-center rounded-full border border-sand bg-white/80 text-plum transition hover:border-orchid md:mr-0"
            aria-label="التنبيهات"
          >
            <Bell className="size-4" />
            {notifications.length > 0 && (
              <span className="absolute -left-1 -top-1 grid size-4 place-items-center rounded-full bg-[#a84a5f] text-[0.6rem] font-bold text-white">
                {notifications.length > 9 ? '9+' : notifications.length}
              </span>
            )}
          </button>

          <button
            type="button"
            onClick={() => void logout()}
            className="chip cursor-pointer border border-sand bg-white/70 text-plum hover:border-[#a84a5f] hover:text-[#a84a5f]"
          >
            <LogOut className="size-3.5" />
            خروج
          </button>
        </div>
      </header>

      <div className="relative z-10 mx-auto flex max-w-7xl gap-6 px-4 pt-5">
        <aside className="sticky top-20 hidden h-fit w-60 shrink-0 lg:block">
          <nav className="card space-y-1 p-2">
            {ADMIN_NAV.map((item) => (
              <NavLink
                key={item.to}
                to={item.to}
                end={item.end}
                className={({ isActive }) =>
                  cn(
                    'flex items-center gap-2.5 rounded-xl px-3 py-2.5 text-[0.82rem] font-medium transition',
                    isActive
                      ? 'bg-gradient-to-l from-plum to-orchid-deep text-cream shadow-[0_10px_22px_-14px_rgba(59,44,76,.9)]'
                      : 'text-mist hover:bg-shell hover:text-plum',
                  )
                }
              >
                <Icon name={item.icon} className="size-[18px]" />
                {item.label}
              </NavLink>
            ))}
          </nav>

          <div className="mt-3 space-y-1.5 rounded-xl border border-dashed border-sand-deep bg-white/60 p-3 text-[0.72rem] leading-relaxed text-mist">
            <p className="flex items-center gap-1.5 font-semibold text-plum">
              <Icon name="shield" className="size-3.5 text-orchid" />
              المدير الرئيسي المعتمد
            </p>
            <p className="ltr-inline truncate font-medium text-plum">{firebaseUser.email}</p>
            <p>
              التكلفة الداخلية وسجل العمليات والتقارير المالية محفوظة للإدارة فقط وما تطلع للزبونة
              أو شريكة المبيعات.
            </p>
          </div>
        </aside>

        <main className="min-w-0 flex-1">
          <Outlet />
        </main>
      </div>

      <nav className="fixed inset-x-0 bottom-0 z-40 border-t border-sand bg-cream/95 px-2 py-1.5 backdrop-blur-xl lg:hidden">
        <div className="flex items-stretch justify-between">
          {MOBILE_ADMIN_NAV.map((item) => (
            <NavLink
              key={item.to}
              to={item.to}
              end={item.end}
              className={({ isActive }) =>
                cn(
                  'flex flex-1 flex-col items-center gap-1 rounded-xl py-2 text-[0.62rem] font-semibold transition',
                  isActive ? 'bg-white text-orchid-deep shadow-[var(--shadow-soft)]' : 'text-mist',
                )
              }
            >
              <Icon name={item.icon} className="size-[19px]" />
              {item.label.split(' ')[0]}
            </NavLink>
          ))}
          <button
            type="button"
            onClick={() => setMoreOpen(true)}
            className="flex flex-1 flex-col items-center gap-1 rounded-xl py-2 text-[0.62rem] font-semibold text-mist"
          >
            <Menu className="size-[19px]" />
            المزيد
          </button>
        </div>
      </nav>

      <Modal
        open={moreOpen}
        onClose={() => setMoreOpen(false)}
        title="أقسام الإدارة"
        subtitle="كل أدوات التحكم"
      >
        <div className="grid min-w-0 grid-cols-2 gap-2">
          {ADMIN_NAV.map((item) => (
            <Link
              key={item.to}
              to={item.to}
              className="flex min-w-0 items-center gap-2 rounded-xl border border-sand bg-white/80 p-3 text-[0.78rem] font-medium text-plum hover:border-orchid sm:text-[0.8rem]"
            >
              <Icon name={item.icon} className="size-4 shrink-0 text-orchid" />
              <span className="min-w-0 break-words">{item.label}</span>
            </Link>
          ))}
        </div>
      </Modal>

      <Modal
        open={notifOpen}
        onClose={() => setNotifOpen(false)}
        title="التنبيهات المطلوبة هسه"
        subtitle={`${formatNumber(notifications.length)} عنصر بانتظار المراجعة`}
      >
        {notifications.length === 0 ? (
          <p className="rounded-xl bg-shell/70 p-4 text-center text-sm text-mist">
            ماكو طلبات أو سحوبات معلّقة حالياً.
          </p>
        ) : (
          <ul className="space-y-2">
            {notifications.map((item) => (
              <li
                key={item.id}
                className="flex items-start gap-3 rounded-xl border border-sand bg-white/70 p-3"
              >
                <span className="grid size-8 shrink-0 place-items-center rounded-full bg-lilac-soft text-orchid-deep">
                  <Icon name="bell" className="size-4" />
                </span>
                <span className="min-w-0 flex-1">
                  <span className="block text-[0.8rem] font-semibold text-plum">{item.title}</span>
                  <span className="block text-[0.72rem] text-mist">{item.desc}</span>
                </span>
                <Link
                  to={item.to}
                  className="chip shrink-0 bg-shell text-plum hover:bg-lilac-soft"
                >
                  فتح
                </Link>
              </li>
            ))}
          </ul>
        )}
      </Modal>
    </div>
  );
}
