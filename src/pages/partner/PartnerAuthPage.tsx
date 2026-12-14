import { useEffect, useState } from 'react';
import { Link, useNavigate, useSearchParams } from 'react-router-dom';
import { Check, Lock, LogOut } from 'lucide-react';
import { PRODUCT_IMAGES } from '../../data/assets';
import { GOVERNORATES } from '../../data/seed';
import { useApp } from '../../context/AppContext';
import type { PartnerPublic } from '../../types';
import { formatCurrency, isValidFullName, isValidIraqiPhone } from '../../utils/calculations';
import {
  Button,
  Card,
  cn,
  Field,
  Icon,
  Input,
  Reveal,
  Select,
} from '../../components/ui/Primitives';

function GoogleGlyph({ className }: { className?: string }) {
  return (
    <svg viewBox="0 0 48 48" className={cn('size-5', className)} aria-hidden="true">
      <path
        fill="#4285F4"
        d="M45.12 24.5c0-1.56-.14-3.06-.4-4.5H24v8.4h11.84c-.52 2.76-2.03 5.1-4.32 6.66v5.52h7.04c4.12-3.78 6.56-9.36 6.56-16.08z"
      />
      <path
        fill="#34A853"
        d="M24 46c5.84 0 10.74-1.94 14.34-5.24l-7.04-5.52c-1.96 1.32-4.46 2.1-7.3 2.1-5.6 0-10.34-3.78-12.02-8.86H4.84v5.76C8.42 41.66 15.62 46 24 46z"
      />
      <path
        fill="#FBBC05"
        d="M11.98 28.48c-.44-1.32-.7-2.72-.7-4.18s.26-2.86.7-4.18V14.36H4.84C3.3 17.28 2.4 20.56 2.4 24.3s.9 7.02 2.44 9.94l7.14-5.76z"
      />
      <path
        fill="#EA4335"
        d="M24 10.5c3.16 0 6.0 1.08 8.22 3.18l6.16-6.16C34.72 4.3 29.84 2.4 24 2.4 15.62 2.4 8.42 6.74 4.84 14.36l7.14 5.76C13.66 14.28 18.4 10.5 24 10.5z"
      />
    </svg>
  );
}

export function PartnerAuthPage({ initialMode = 'login' }: { initialMode?: 'login' | 'signup' }) {
  const navigate = useNavigate();
  const [searchParams] = useSearchParams();
  const {
    authReady,
    firebaseUser,
    isAdmin,
    partnerAccount,
    partnerLoading,
    supervisorAccount,
    supervisorLoading,
    pendingInviteUid,
    pendingSupervisorUid,
    pendingSupervisorCode,
    captureInviteCode,
    captureSupervisorLink,
    registerInviteVisit,
    resolvePartnerByRef,
    resolveSupervisorByRef,
    recordRecruitmentFunnelEvent,
    signInWithGoogle,
    completePartnerRegistration,
    logout,
    publicSettings,
    partnerSettings,
  } = useApp();

  const [inviter, setInviter] = useState<PartnerPublic | null>(null);
  const [supervisorBadge, setSupervisorBadge] = useState<{
    uid: string;
    displayName: string;
    code: string;
  } | null>(null);
  const [inviteWarning, setInviteWarning] = useState<string>('');
  const [form, setForm] = useState({
    displayName: '',
    phone: '',
    gov: '',
    inviteCode: '',
  });
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [submitting, setSubmitting] = useState(false);

  const queryInvite = searchParams.get('invite') || searchParams.get('ref') || '';
  const queryRecruit = searchParams.get('recruit') || '';

  useEffect(() => {
    let active = true;
    if (queryRecruit.trim()) {
      void captureSupervisorLink(queryRecruit.trim()).then((res) => {
        if (!active) return;
        if (res.supervisor) {
          setSupervisorBadge({
            uid: res.supervisor.uid,
            displayName: res.supervisor.displayName,
            code: res.supervisor.code,
          });
          setInviter(null);
          setInviteWarning('');
          void recordRecruitmentFunnelEvent({
            supervisorUid: res.supervisor.uid,
            stage: 'signup_start',
            partnerUid: firebaseUser?.uid ?? null,
          });
        } else {
          setSupervisorBadge(null);
          setInviteWarning(
            res.reason === 'supervisor_paused'
              ? 'رابط الاستقطاب متوقف مؤقتاً — تگدرين تكملين التسجيل المباشر.'
              : res.reason === 'link_disabled'
                ? 'رابط الاستقطاب معطّل حالياً — تگدرين تكملين التسجيل المباشر.'
                : res.reason === 'conflict_existing_attribution'
                  ? 'أول إحالة صالحة محفوظة مسبقاً بالمتصفح تبقى معتمدة.'
                  : 'رابط الاستقطاب غير صالح أو منتهي — تگدرين تسجلين مباشرة.',
          );
        }
      });
    } else if (pendingSupervisorUid) {
      void resolveSupervisorByRef(pendingSupervisorUid).then((found) => {
        if (!active || !found) return;
        setSupervisorBadge({
          uid: found.uid,
          displayName: found.displayName,
          code: found.code || pendingSupervisorCode || found.uid,
        });
        setInviter(null);
        void recordRecruitmentFunnelEvent({
          supervisorUid: found.uid,
          stage: 'signup_start',
          partnerUid: firebaseUser?.uid ?? null,
        });
      });
    } else {
      setSupervisorBadge(null);
    }

    return () => {
      active = false;
    };
  }, [
    queryRecruit,
    pendingSupervisorUid,
    pendingSupervisorCode,
    firebaseUser?.uid,
    captureSupervisorLink,
    resolveSupervisorByRef,
    recordRecruitmentFunnelEvent,
  ]);

  useEffect(() => {
    let active = true;
    if (queryRecruit.trim() || pendingSupervisorUid) {
      return () => {
        active = false;
      };
    }

    const target = queryInvite || pendingInviteUid;
    if (!target) {
      setInviteWarning('');
      return;
    }

    if (queryInvite) {
      void captureInviteCode(queryInvite).then((res) => {
        if (!active) return;
        if (res.partner) {
          setInviter(res.partner);
          setInviteWarning('');
          setForm((prev) => ({ ...prev, inviteCode: res.partner!.code }));
          void registerInviteVisit(res.partner.uid);
        } else {
          setInviter(null);
          if (res.reason === 'paused') {
            setInviteWarning('رابط الدعوة هذا يعود لحساب متوقف مؤقتاً، تكدرين تسجلين مباشرة أو تتأكدين من صاحبة الدعوة.');
          } else if (res.reason === 'self') {
            setInviteWarning('ما تگدرين تدعين نفسج — يرجى استخدام حساب آخر أو التسجيل مباشرة.');
          } else {
            setInviteWarning('رابط أو كود الدعوة غير صحيح أو منتهي — إذا عندج كود صحيح اكتبيه بالأسفل أو كمّلي التسجيل مباشرة.');
          }
        }
      });
    } else if (pendingInviteUid) {
      void resolvePartnerByRef(pendingInviteUid).then((found) => {
        if (!active || !found) return;
        setInviter(found);
        setInviteWarning('');
        setForm((prev) => ({ ...prev, inviteCode: found.code }));
      });
    }

    return () => {
      active = false;
    };
  }, [
    queryRecruit,
    pendingSupervisorUid,
    queryInvite,
    pendingInviteUid,
    captureInviteCode,
    registerInviteVisit,
    resolvePartnerByRef,
  ]);

  useEffect(() => {
    if (firebaseUser?.displayName && !form.displayName) {
      setForm((prev) => ({ ...prev, displayName: firebaseUser.displayName ?? '' }));
    }
  }, [firebaseUser?.displayName, form.displayName]);

  useEffect(() => {
    if (!authReady || partnerLoading || supervisorLoading || !firebaseUser) return;
    if (supervisorAccount && !partnerAccount) {
      navigate('/supervisor', { replace: true });
      return;
    }
    if (partnerAccount) {
      navigate('/partner', { replace: true });
    }
  }, [authReady, partnerLoading, supervisorLoading, firebaseUser, partnerAccount, supervisorAccount, navigate]);

  const handleOnboardingSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    const nextErrors: Record<string, string> = {};
    if (!isValidFullName(form.displayName)) {
      nextErrors.displayName = 'اكتبي اسمج الكامل (اسمين على الأقل)';
    }
    if (!isValidIraqiPhone(form.phone)) {
      nextErrors.phone = 'اكتبي رقم موبايل عراقي صحيح مثل 07701234567';
    }
    if (!form.gov) {
      nextErrors.gov = 'اختاري المحافظة';
    }
    setErrors(nextErrors);
    if (Object.keys(nextErrors).length > 0) return;

    setSubmitting(true);
    try {
      const effectiveSupervisorUid = supervisorBadge?.uid ?? pendingSupervisorUid ?? null;
      const effectiveSupervisorCode = supervisorBadge?.code ?? pendingSupervisorCode ?? null;

      let inviterUid = effectiveSupervisorUid ? null : inviter?.uid ?? pendingInviteUid ?? null;
      if (!effectiveSupervisorUid && !inviterUid && form.inviteCode.trim()) {
        const matched = await resolvePartnerByRef(form.inviteCode.trim());
        if (!matched) {
          setErrors({ inviteCode: 'كود الدعوة غير صحيح أو غير مفعّل' });
          return;
        }
        inviterUid = matched.uid;
      }

      const ok = await completePartnerRegistration({
        displayName: form.displayName,
        phone: form.phone,
        gov: form.gov,
        referredByUid: effectiveSupervisorUid ? null : inviterUid,
        supervisorUid: effectiveSupervisorUid,
        supervisorCode: effectiveSupervisorCode,
      });
      if (ok) {
        navigate('/partner', { replace: true });
      }
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="relative min-h-screen">
      <div className="ambient" />
      <div className="relative z-10 mx-auto grid min-h-screen max-w-6xl gap-6 px-4 py-6 lg:grid-cols-[0.95fr_1.05fr] lg:items-center lg:py-10">
        <Reveal>
          <Card className="p-5 sm:p-7">
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-2.5">
                <span className="grid size-10 place-items-center rounded-xl bg-gradient-to-br from-orchid-deep to-lilac text-white">
                  <Icon name="sparkles" />
                </span>
                <div className="leading-none">
                  <p className="mark text-[0.9rem] text-plum">LASER BEAUTY 3.0</p>
                  <p className="mt-1 text-[0.72rem] text-orchid">بوابة شريكة المبيعات</p>
                </div>
              </div>
              <Link
                to="/store"
                className="chip border border-sand bg-white/75 text-plum hover:border-orchid"
              >
                المتجر
              </Link>
            </div>

            {supervisorBadge && (
              <div className="mt-5 flex items-center gap-2.5 rounded-xl border border-lilac bg-lilac-soft/50 p-3 text-xs text-plum">
                <Lock className="size-4 shrink-0 text-orchid-deep" />
                <span>
                  انضمام عبر رابط الاستقطاب المعتمد من المشرف <b>{supervisorBadge.displayName}</b> (
                  <span className="mark">{supervisorBadge.code}</span>) — راح يتفعّل حسابج فوراً بعد
                  إكمال البيانات.
                </span>
              </div>
            )}

            {!supervisorBadge && inviter && (
              <div className="mt-5 flex items-center gap-2.5 rounded-xl border border-lilac bg-lilac-soft/50 p-3 text-xs text-plum">
                <Lock className="size-4 shrink-0 text-orchid-deep" />
                <span>
                  دعوة من الشريكة <b>{inviter.displayName}</b> — راح تنربطين تلقائياً بفريقها
                  (المستوى الأول).
                </span>
              </div>
            )}

            {inviteWarning && (
              <div className="mt-5 rounded-xl border border-[#eaa9b7] bg-[#fbe4e9] p-3 text-xs leading-relaxed text-[#8d3c50]">
                {inviteWarning}
              </div>
            )}

            {!authReady || partnerLoading ? (
              <div className="py-12 text-center text-sm text-mist">دا نتحقق من حسابج...</div>
            ) : !firebaseUser ? (
              <div className="mt-6 space-y-5">
                <div>
                  <h1 className="text-2xl leading-tight text-plum">
                    {initialMode === 'signup'
                      ? 'افتحي حساب شريكة مبيعات'
                      : 'دخول بوابة شريكة المبيعات'}
                  </h1>
                  <p className="mt-2 text-[0.86rem] leading-relaxed text-mist">
                    حساب واحد لكل شريكة مبيعات — ادخلي بحساب كوكل الرسمي حتى تحصلين على رابط
                    تسويق المنتج ورابط دعوة الفريق وتتابعين أرباحج بأمان.
                  </p>
                </div>

                <button
                  type="button"
                  aria-label="المتابعة بحساب Google"
                  onClick={() => void signInWithGoogle()}
                  className="btn btn-primary w-full py-3.5 text-[0.92rem]"
                >
                  <span aria-hidden="true" className="grid size-6 place-items-center rounded-full bg-white">
                    <GoogleGlyph className="size-4" />
                  </span>
                  <span>المتابعة بحساب Google</span>
                </button>

                <div className="rounded-xl border border-dashed border-sand-deep bg-shell/60 p-3 text-xs leading-relaxed text-mist">
                  إذا أول مرة تدخلين، بعد الدخول بكوكل راح نطلب منج اسمج الكامل، رقم موبايلج
                  العراقي، والمحافظة فقط حتى يتفعل حسابج فوراً.
                </div>
              </div>
            ) : (
              <form onSubmit={handleOnboardingSubmit} className="mt-6 space-y-4">
                <div className="flex items-center justify-between gap-2 rounded-xl border border-sand bg-shell/60 p-3">
                  <div className="min-w-0 text-xs">
                    <p className="text-mist">مسجّلة بحساب كوكل:</p>
                    <p className="ltr-inline truncate font-semibold text-plum">
                      {firebaseUser.email}
                    </p>
                  </div>
                  <Button
                    type="button"
                    size="sm"
                    variant="ghost"
                    onClick={() => void logout()}
                    icon={<LogOut className="size-3.5" />}
                  >
                    تبديل
                  </Button>
                </div>

                {isAdmin && (
                  <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-lilac bg-lilac-soft/45 p-3 text-xs text-plum">
                    <span>أنت داخل حالياً بحساب الإدارة الرئيسي. لتجربة الشريكة استخدمي حساب Google مستقل.</span>
                    <Link to="/admin" className="btn btn-soft px-3 py-1.5 text-xs">
                      الرجوع للوحة الإدارة
                    </Link>
                  </div>
                )}

                <div>
                  <h1 className="text-xl leading-tight text-plum">كمّلي بيانات شريكة المبيعات</h1>
                  <p className="mt-1 text-xs text-mist">
                    هاي البيانات تثبّت حسابج وتطلع رابطج الخاص فوراً.
                  </p>
                </div>

                <Field label="الاسم الكامل" required error={errors.displayName}>
                  <Input
                    value={form.displayName}
                    onChange={(e) => {
                      setForm({ ...form, displayName: e.target.value });
                      setErrors((p) => ({ ...p, displayName: '' }));
                    }}
                    placeholder="مثال: نور الهدى علي"
                    error={!!errors.displayName}
                  />
                </Field>

                <Field label="رقم الهاتف العراقي" required error={errors.phone}>
                  <Input
                    value={form.phone}
                    onChange={(e) => {
                      setForm({ ...form, phone: e.target.value });
                      setErrors((p) => ({ ...p, phone: '' }));
                    }}
                    placeholder="07701234567"
                    inputMode="tel"
                    className="ltr-inline text-right"
                    error={!!errors.phone}
                  />
                </Field>

                <Field label="المحافظة" required error={errors.gov}>
                  <Select
                    value={form.gov}
                    onChange={(e) => {
                      setForm({ ...form, gov: e.target.value });
                      setErrors((p) => ({ ...p, gov: '' }));
                    }}
                    error={!!errors.gov}
                  >
                    <option value="">اختاري المحافظة</option>
                    {GOVERNORATES.map((gov) => (
                      <option key={gov} value={gov}>
                        {gov}
                      </option>
                    ))}
                  </Select>
                </Field>

                {!supervisorBadge && (
                  <Field
                    label="كود دعوة الشريكة"
                    hint={inviter ? 'مربوط تلقائياً من رابط الدعوة' : 'اختياري'}
                    error={errors.inviteCode}
                  >
                    <Input
                      value={form.inviteCode}
                      readOnly={!!inviter}
                      onChange={(e) => {
                        setForm({ ...form, inviteCode: e.target.value });
                        setErrors((p) => ({ ...p, inviteCode: '' }));
                      }}
                      placeholder="LB3-XXXXXX"
                      className={cn('mark ltr-inline text-right', inviter && 'bg-shell/70')}
                      error={!!errors.inviteCode}
                    />
                  </Field>
                )}

                <Button type="submit" size="lg" block disabled={submitting}>
                  {submitting ? 'دا نجهّز حسابج...' : 'تفعيل حساب شريكة المبيعات'}
                </Button>
              </form>
            )}
          </Card>
        </Reveal>

        <Reveal delay={120} className="hidden lg:block">
          <div className="panel-dark relative overflow-hidden p-7">
            <div className="absolute -left-20 -bottom-24 size-80 rounded-full bg-orchid/35 blur-3xl" />
            <div className="relative">
              <p className="mark text-[0.72rem] text-lilac">LASER BEAUTY 3.0</p>
              <h2 className="mt-3 text-[1.9rem] leading-tight text-cream">
                نظام واضح لشريكة المبيعات
                <span className="mt-1 block text-lilac">بدون رأس مال ولا مخزون</span>
              </h2>
              <p className="mt-3 max-w-md text-[0.86rem] leading-relaxed text-cream/75">
                تشتغلين من موبايلج برابطج الخاص، وإحنا نتكفّل بتأكيد الطلب، التوصيل، والتحصيل.
                العمولة تنزل برصيدج بمجرد تسليم الطلب وتحصيل المبلغ.
              </p>

              <div className="mt-6 grid grid-cols-2 gap-3">
                {[
                  [
                    'عمولة الطلب الشخصي',
                    formatCurrency(partnerSettings.commissionPersonal, publicSettings.currency),
                  ],
                  [
                    'عمولة طلب الفريق (مستوى ١)',
                    formatCurrency(partnerSettings.commissionTeam, publicSettings.currency),
                  ],
                  ['سعر الجهاز للزبونة', formatCurrency(publicSettings.price, publicSettings.currency)],
                  ['نقاط لكل طلب مسلّم', `${partnerSettings.pointsPerOrder} نقطة`],
                ].map(([label, val]) => (
                  <div
                    key={label}
                    className="rounded-xl border border-white/12 bg-white/6 p-3"
                  >
                    <p className="text-[0.72rem] text-cream/65">{label}</p>
                    <p className="mt-1 font-display text-lg text-cream tabular-nums">{val}</p>
                  </div>
                ))}
              </div>

              <ul className="mt-6 space-y-2.5">
                {[
                  'رابط خاص لتسويق المنتج ورابط منفصل لدعوة الشريكات',
                  'متابعة طلباتج وطلبات فريقج (المستوى الأول) لحظة بلحظة',
                  'سحب الأرباح عبر بطاقة الماستر كارد فقط بأمان',
                  'نقاط ومكافآت حتى ٢٥٠,٠٠٠ د.ع حسب النقاط المتجمعة',
                ].map((bullet) => (
                  <li
                    key={bullet}
                    className="flex items-center gap-2.5 text-[0.84rem] text-cream/85"
                  >
                    <span className="grid size-5 place-items-center rounded-full bg-lilac/25 text-lilac">
                      <Check className="size-3.5" />
                    </span>
                    {bullet}
                  </li>
                ))}
              </ul>

              <div className="mt-7 overflow-hidden rounded-xl2 border border-white/12">
                <img
                  src={PRODUCT_IMAGES.usage}
                  alt="جهاز إزالة الشعر المنزلي LASER BEAUTY 3.0"
                  className="h-44 w-full object-cover object-center"
                />
              </div>
            </div>
          </div>
        </Reveal>
      </div>
    </div>
  );
}
