import { useEffect, useMemo, useRef, useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import { AlertTriangle, Check, LogOut, Shield, ShieldAlert, Store } from 'lucide-react';
import { useApp } from '../context/AppContext';
import type { SupervisorInvite, SupervisorInvitePublic } from '../types';
import { formatArabicDate, formatNumber } from '../utils/calculations';
import { evaluateSupervisorInviteEligibility } from '../utils/recruitment';
import {
  buildInviteAttemptKey,
  clearPendingSupervisorInviteIntent,
  decideSupervisorInvitePostAuthAction,
  getValidPendingSupervisorInviteIntent,
  hasRedeemedSupervisorInviteInSession,
  markRedeemedSupervisorInviteInSession,
  resolveSafePostInviteRedirect,
  resolveSupervisorDisplayNameFromAuth,
  savePendingSupervisorInviteIntent,
} from '../utils/supervisorInviteFlow';
import { Button, Card, cn, Field, Icon, Input, Reveal } from '../components/ui/Primitives';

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

export function SupervisorInvitePage() {
  const { token = '' } = useParams();
  const navigate = useNavigate();
  const {
    authReady,
    firebaseUser,
    isAdmin,
    partnerAccount,
    partnerLoading,
    supervisorAccount,
    supervisorLoading,
    fetchSupervisorInvitePublic,
    fetchSupervisorInvitePrivate,
    logSupervisorInvitePartnerConflict,
    acceptSupervisorInvite,
    signInWithGoogle,
    logout,
  } = useApp();

  const [loadingInvite, setLoadingInvite] = useState(true);
  const [invitePublic, setInvitePublic] = useState<SupervisorInvitePublic | null>(null);
  const [invitePrivate, setInvitePrivate] = useState<SupervisorInvite | null>(null);
  const [privateLoadedKey, setPrivateLoadedKey] = useState<string | null>(null);
  const [emailDenied, setEmailDenied] = useState(false);

  const [displayName, setDisplayName] = useState('');
  const [preferredCode, setPreferredCode] = useState('');
  const [nameError, setNameError] = useState('');
  const [authNotice, setAuthNotice] = useState('');
  const [submitError, setSubmitError] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [autoActivating, setAutoActivating] = useState(false);
  const [signingIn, setSigningIn] = useState(false);
  const autoAttemptedKeysRef = useRef<Set<string>>(new Set());
  const mountedRef = useRef(true);

  useEffect(() => {
    mountedRef.current = true;
    return () => {
      mountedRef.current = false;
    };
  }, []);

  useEffect(() => {
    let active = true;
    setLoadingInvite(true);
    setEmailDenied(false);
    setInvitePrivate(null);
    setPrivateLoadedKey(null);
    void fetchSupervisorInvitePublic(token).then((pub) => {
      if (!active) return;
      setInvitePublic(pub);
      setLoadingInvite(false);
    });
    return () => {
      active = false;
    };
  }, [token, fetchSupervisorInvitePublic]);

  const expectedPrivateKey =
    authReady && firebaseUser && invitePublic && !partnerAccount && !supervisorAccount && !isAdmin
      ? `${firebaseUser.uid}:${token}`
      : null;

  useEffect(() => {
    let active = true;
    if (!expectedPrivateKey) {
      setInvitePrivate(null);
      setEmailDenied(false);
      return;
    }
    void fetchSupervisorInvitePrivate(token).then((res) => {
      if (!active) return;
      setInvitePrivate(res.invite);
      setEmailDenied(res.emailDenied);
      setPrivateLoadedKey(expectedPrivateKey);
    });
    return () => {
      active = false;
    };
  }, [expectedPrivateKey, token, fetchSupervisorInvitePrivate]);

  const loadingPrivateInvite = Boolean(
    expectedPrivateKey && privateLoadedKey !== expectedPrivateKey,
  );

  useEffect(() => {
    if (firebaseUser?.displayName && !displayName) {
      setDisplayName(firebaseUser.displayName);
    }
  }, [firebaseUser?.displayName, displayName]);

  useEffect(() => {
    if (authReady && !partnerLoading && firebaseUser && partnerAccount && token) {
      void logSupervisorInvitePartnerConflict(token);
    }
  }, [authReady, partnerLoading, firebaseUser, partnerAccount, token, logSupervisorInvitePartnerConflict]);

  const eligibility = useMemo(() => {
    return evaluateSupervisorInviteEligibility({
      invitePublic,
      invitePrivate,
      userEmail: firebaseUser?.email,
      hasExistingPartnerAccount: Boolean(partnerAccount),
      hasExistingSupervisorAccount: Boolean(supervisorAccount),
      isAdmin,
    });
  }, [invitePublic, invitePrivate, firebaseUser?.email, partnerAccount, supervisorAccount, isAdmin]);

  const pendingIntent = getValidPendingSupervisorInviteIntent();
  const hasPendingOAuthIntentForToken = Boolean(
    pendingIntent && pendingIntent.token === token.trim(),
  );
  const resolvedAuthDisplayName = resolveSupervisorDisplayNameFromAuth({
    draftDisplayName: pendingIntent?.displayName || displayName,
    authDisplayName: firebaseUser?.displayName,
    authEmail: firebaseUser?.email,
  });

  const postAuthAction = useMemo(
    () =>
      decideSupervisorInvitePostAuthAction({
        authReady,
        firebaseUserUid: firebaseUser?.uid ?? null,
        loadingInvite,
        loadingPrivateInvite,
        partnerLoading,
        supervisorLoading,
        hasPartnerAccount: Boolean(partnerAccount),
        hasSupervisorAccount: Boolean(supervisorAccount),
        isAdmin,
        emailDenied,
        eligibility,
        hasPendingOAuthIntentForToken,
        alreadyAttemptedAutoAccept: Boolean(
          firebaseUser?.uid &&
            (autoAttemptedKeysRef.current.has(buildInviteAttemptKey(firebaseUser.uid, token)) ||
              hasRedeemedSupervisorInviteInSession(firebaseUser.uid, token)),
        ),
        resolvedDisplayName: resolvedAuthDisplayName,
      }),
    [
      authReady,
      firebaseUser?.uid,
      loadingInvite,
      loadingPrivateInvite,
      partnerLoading,
      supervisorLoading,
      partnerAccount,
      supervisorAccount,
      isAdmin,
      emailDenied,
      eligibility,
      hasPendingOAuthIntentForToken,
      token,
      resolvedAuthDisplayName,
    ],
  );

  useEffect(() => {
    if (postAuthAction === 'redirect_supervisor') {
      clearPendingSupervisorInviteIntent();
      navigate(resolveSafePostInviteRedirect('/supervisor'), { replace: true });
      return;
    }

    if (
      postAuthAction === 'show_partner_conflict' ||
      postAuthAction === 'show_admin' ||
      postAuthAction === 'show_blocked'
    ) {
      clearPendingSupervisorInviteIntent();
      return;
    }

    if (postAuthAction !== 'auto_accept_and_redirect' || !firebaseUser) {
      return;
    }

    const attemptKey = buildInviteAttemptKey(firebaseUser.uid, token);
    if (autoAttemptedKeysRef.current.has(attemptKey)) {
      return;
    }
    autoAttemptedKeysRef.current.add(attemptKey);

    setAutoActivating(true);
    setSubmitError('');

    const currentUid = firebaseUser.uid;
    const codeDraft = pendingIntent?.preferredCode || preferredCode.trim() || undefined;
    const safeTarget = resolveSafePostInviteRedirect(pendingIntent?.postAuthRedirect);

    void acceptSupervisorInvite({
      token,
      displayName: resolvedAuthDisplayName,
      preferredCode: codeDraft,
    })
      .then((ok) => {
        clearPendingSupervisorInviteIntent();
        if (ok) {
          markRedeemedSupervisorInviteInSession(currentUid, token);
          if (mountedRef.current) {
            navigate(safeTarget, { replace: true });
          }
          return;
        }
        if (mountedRef.current) {
          setAutoActivating(false);
          setSubmitError('تعذّر إكمال تفعيل حساب مشرف الاستقطاب. راجعي تفاصيل الدعوة أو حاولي مجدداً.');
        }
      })
      .catch(() => {
        clearPendingSupervisorInviteIntent();
        if (mountedRef.current) {
          setAutoActivating(false);
          setSubmitError(
            'تعذّر إكمال تفعيل حساب مشرف الاستقطاب. تحقّقي من صلاحية الدعوة والاتصال وحاولي مجدداً.',
          );
        }
      });
  }, [
    postAuthAction,
    firebaseUser,
    token,
    pendingIntent?.preferredCode,
    pendingIntent?.postAuthRedirect,
    preferredCode,
    resolvedAuthDisplayName,
    acceptSupervisorInvite,
    navigate,
  ]);

  const handleActivate = async (e: React.FormEvent) => {
    e.preventDefault();
    const clean = displayName.trim();
    if (clean.length < 2) {
      setNameError('اكتب الاسم الكامل للمشرف (حرفين على الأقل).');
      return;
    }
    setNameError('');
    setSubmitError('');
    setSubmitting(true);
    try {
      const ok = await acceptSupervisorInvite({
        token,
        displayName: clean,
        preferredCode: preferredCode.trim() || undefined,
      });
      clearPendingSupervisorInviteIntent();
      if (ok) {
        if (firebaseUser) {
          markRedeemedSupervisorInviteInSession(firebaseUser.uid, token);
        }
        navigate(resolveSafePostInviteRedirect('/supervisor'), { replace: true });
      }
    } catch {
      setSubmitError('تعذّر إكمال تفعيل حساب مشرف الاستقطاب. تحقّقي من صلاحية الدعوة والاتصال وحاولي مجدداً.');
    } finally {
      setSubmitting(false);
    }
  };

  const preAuthBlockedReason = useMemo(() => {
    if (!invitePublic) return 'not_found';
    if (invitePublic.revoked) return 'revoked';
    const exp = invitePublic.expiresAt
      ? typeof invitePublic.expiresAt === 'object' &&
        invitePublic.expiresAt !== null &&
        'toDate' in invitePublic.expiresAt
        ? (invitePublic.expiresAt as { toDate: () => Date }).toDate().getTime()
        : new Date(invitePublic.expiresAt as string | number | Date).getTime()
      : 0;
    if (!exp || Date.now() >= exp) return 'expired';
    if ((invitePublic.usedCount ?? 0) >= (invitePublic.maxUses ?? 1)) return 'exhausted';
    return null;
  }, [invitePublic]);

  return (
    <div className="relative min-h-screen">
      <div className="ambient" />

      <div className="relative z-10 mx-auto grid min-h-screen max-w-5xl gap-6 px-4 py-8 lg:grid-cols-[1.05fr_0.95fr] lg:items-center">
        <Reveal>
          <Card className="p-5 sm:p-7">
            <div className="flex items-center justify-between gap-2">
              <div className="flex items-center gap-2.5">
                <span className="grid size-10 place-items-center rounded-xl bg-gradient-to-br from-plum to-orchid text-cream">
                  <Shield className="size-5" />
                </span>
                <div className="leading-none">
                  <p className="mark text-[0.88rem] text-plum">LASER BEAUTY 3.0</p>
                  <p className="mt-1 text-[0.72rem] text-orchid">دعوة تسجيل مشرف استقطاب</p>
                </div>
              </div>
              <Link
                to="/store"
                className="chip border border-sand bg-white/80 text-plum hover:border-orchid"
              >
                <Store className="size-3.5 text-orchid" />
                المتجر
              </Link>
            </div>

            {loadingInvite ||
            !authReady ||
            partnerLoading ||
            supervisorLoading ||
            loadingPrivateInvite ||
            autoActivating ||
            postAuthAction === 'redirect_supervisor' ? (
              <div className="py-12 text-center text-sm text-mist">
                {autoActivating || postAuthAction === 'redirect_supervisor'
                  ? 'تم التحقق بنجاح — دا نفتح مركز مشرف الاستقطاب...'
                  : 'دا نتحقق من صلاحية رابط الدعوة...'}
              </div>
            ) : preAuthBlockedReason ? (
              <div className="mt-6 space-y-4 text-center">
                <span className="mx-auto grid size-12 place-items-center rounded-full bg-[#fbe4e9] text-[#a84a5f]">
                  <ShieldAlert className="size-6" />
                </span>
                <h1 className="text-xl text-plum">
                  {preAuthBlockedReason === 'not_found'
                    ? 'رابط الدعوة غير موجود'
                    : preAuthBlockedReason === 'revoked'
                      ? 'تم إلغاء رابط الدعوة'
                      : preAuthBlockedReason === 'expired'
                        ? 'انتهت صلاحية رابط الدعوة'
                        : 'تم استنفاد استخدامات رابط الدعوة'}
                </h1>
                <p className="mx-auto max-w-md text-[0.84rem] leading-relaxed text-mist">
                  {preAuthBlockedReason === 'not_found'
                    ? 'تأكد من نسخ الرابط الكامل الصادر من إدارة LASER BEAUTY 3.0.'
                    : preAuthBlockedReason === 'revoked'
                      ? 'أوقفت الإدارة هذا الرابط، يرجى التواصل مع الإدارة لإصدار رابط جديد.'
                      : preAuthBlockedReason === 'expired'
                        ? 'انتهت المدة المحددة لقبول هذه الدعوة، اطلب رابطاً جديداً من الإدارة.'
                        : 'استُخدم هذا الرابط بالعدد الأقصى المسموح به مسبقاً.'}
                </p>
                <div className="flex flex-wrap justify-center gap-2 pt-2">
                  <Link to="/store" className="btn btn-ghost px-4 py-2 text-sm">
                    العودة للمتجر
                  </Link>
                  <Link to="/supervisor" className="btn btn-soft px-4 py-2 text-sm">
                    مركز مشرف الاستقطاب
                  </Link>
                </div>
              </div>
            ) : !firebaseUser ? (
              <div className="mt-6 space-y-5">
                <div className="rounded-xl border border-lilac bg-lilac-soft/45 p-4 text-xs leading-relaxed text-plum">
                  <p className="font-semibold text-orchid-deep">دعوة خاصة صالحة: {invitePublic?.label}</p>
                  <p className="mt-1 text-mist">
                    صالحة لغاية {formatArabicDate(invitePublic?.expiresAt)} · المتبقي:{' '}
                    {formatNumber(
                      Math.max(0, (invitePublic?.maxUses ?? 1) - (invitePublic?.usedCount ?? 0)),
                    )}{' '}
                    استخدام
                    {invitePublic?.emailRestricted ? ' · مقيدة ببريد إلكتروني محدد' : ''}
                  </p>
                </div>

                <div>
                  <h1 className="text-2xl leading-tight text-plum">
                    تفعيل حساب مشرف استقطاب مستقل
                  </h1>
                  <p className="mt-2 text-[0.85rem] leading-relaxed text-mist">
                    سجّل الدخول بحساب Google المخصّص لك (غير مسجّل مسبقاً كمسوّقة مبيعات) لفتح
                    «مركز مشرف الاستقطاب» وإنشاء رابط الاستقطاب وصفحة الهبوط الخاصة بك.
                  </p>
                </div>

                {authNotice && (
                  <div
                    role="status"
                    className="rounded-xl border border-[#eaa9b7] bg-[#fbe4e9]/75 px-3.5 py-2.5 text-xs leading-relaxed text-[#8d3c50]"
                  >
                    {authNotice}
                  </div>
                )}

                <button
                  type="button"
                  disabled={signingIn}
                  onClick={async () => {
                    setAuthNotice('');
                    setSubmitError('');
                    setSigningIn(true);
                    savePendingSupervisorInviteIntent({
                      token,
                      redirectPending: false,
                      displayName: displayName.trim() || undefined,
                      preferredCode: preferredCode.trim() || undefined,
                    });
                    try {
                      const signedUser = await signInWithGoogle({ allowRedirectFallback: true });
                      const currentIntent = getValidPendingSupervisorInviteIntent();
                      if (!signedUser && !currentIntent?.redirectPending) {
                        clearPendingSupervisorInviteIntent();
                        setAuthNotice(
                          'لم يكتمل تسجيل الدخول بحساب Google. لم يتم منح أي صلاحية، ويمكنك المحاولة مجدداً.',
                        );
                      }
                    } finally {
                      setSigningIn(false);
                    }
                  }}
                  className="btn btn-primary w-full py-3.5 text-[0.92rem]"
                >
                  <span aria-hidden="true" className="grid size-6 place-items-center rounded-full bg-white">
                    <GoogleGlyph className="size-4" />
                  </span>
                  <span>
                    {signingIn ? 'دا نفتح نافذة Google...' : 'المتابعة بحساب Google كمشرف استقطاب'}
                  </span>
                </button>
              </div>
            ) : (
              <div className="mt-6 space-y-4">
                <div className="flex items-center justify-between gap-2 rounded-xl border border-sand bg-shell/60 p-3">
                  <div className="min-w-0 text-xs">
                    <p className="text-mist">الحساب المتصل حالياً:</p>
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
                    تبديل الحساب
                  </Button>
                </div>

                {partnerAccount ? (
                  <div className="space-y-4 rounded-xl2 border border-[#eaa9b7] bg-[#fbe4e9]/75 p-5 text-center">
                    <span className="mx-auto grid size-11 place-items-center rounded-full bg-white text-[#a84a5f]">
                      <AlertTriangle className="size-5" />
                    </span>
                    <h1 className="text-lg text-[#8d3c50]">
                      تتطلب مراجعة إدارية — الحساب مسجّل كمسوّقة مبيعات
                    </h1>
                    <p className="text-[0.82rem] leading-relaxed text-[#743041]">
                      حساب <span className="ltr-inline font-semibold">{firebaseUser.email}</span>{' '}
                      مسجّل مسبقاً كشريكة مبيعات، ونظام LASER BEAUTY 3.0 يفصل تماماً بين حساب
                      المسوّقة وحساب مشرف الاستقطاب ولا يحوّل الحساب تلقائياً. يرجى استخدام حساب
                      Google مستقل أو مراجعة الإدارة.
                    </p>
                    <div className="flex flex-wrap justify-center gap-2">
                      <Button
                        variant="soft"
                        onClick={() => void logout()}
                        icon={<LogOut className="size-4" />}
                      >
                        الدخول بحساب Google آخر
                      </Button>
                      <Link to="/partner" className="btn btn-primary px-4 py-2 text-sm">
                        الرجوع للوحة الشريكة
                      </Link>
                    </div>
                  </div>
                ) : isAdmin ? (
                  <div className="space-y-3 rounded-xl2 border border-lilac bg-lilac-soft/50 p-5 text-center">
                    <p className="text-sm font-semibold text-plum">
                      أنت داخل حالياً بحساب الإدارة الرئيسي.
                    </p>
                    <p className="text-xs leading-relaxed text-mist">
                      افتح الرابط بمتصفح خفي أو بحساب Google جديد مخصّص لمشرف الاستقطاب لتفعيل
                      الدعوة.
                    </p>
                    <div className="flex flex-wrap justify-center gap-2">
                      <Link to="/admin/supervisors" className="btn btn-primary px-4 py-2 text-sm">
                        الرجوع لإدارة الدعوات
                      </Link>
                      <Button variant="ghost" size="sm" onClick={() => void logout()}>
                        تسجيل الخروج
                      </Button>
                    </div>
                  </div>
                ) : supervisorAccount ? (
                  <div className="space-y-3 rounded-xl2 border border-[#9bd7b6] bg-[#dff3e7]/70 p-5 text-center">
                    <h1 className="text-lg text-[#1f6b45]">حساب مشرف الاستقطاب مفعّل مسبقاً</h1>
                    <p className="text-xs leading-relaxed text-[#25543c]">
                      هذا الحساب مرتبط مسبقاً بمركز مشرف الاستقطاب باسم{' '}
                      <b>{supervisorAccount.displayName}</b> (كود:{' '}
                      <span className="mark">{supervisorAccount.code}</span>).
                    </p>
                    <Link to="/supervisor" className="btn btn-primary px-5 py-2.5 text-sm">
                      فتح مركز مشرف الاستقطاب
                    </Link>
                  </div>
                ) : emailDenied || (!eligibility.valid && eligibility.reason === 'email_mismatch') ? (
                  <div className="space-y-3 rounded-xl2 border border-[#eaa9b7] bg-[#fbe4e9]/75 p-5 text-center">
                    <h1 className="text-lg text-[#8d3c50]">الدعوة مقيدة ببريد إلكتروني مختلف</h1>
                    <p className="text-xs leading-relaxed text-[#743041]">
                      هذه الدعوة مخصصة لبريد إلكتروني محدد ولا تطابق حساب{' '}
                      <span className="ltr-inline font-semibold">{firebaseUser.email}</span>.
                    </p>
                    <Button variant="soft" onClick={() => void logout()}>
                      تبديل لحساب Google الصحيح
                    </Button>
                  </div>
                ) : !eligibility.valid ? (
                  <div className="space-y-3 rounded-xl2 border border-[#eaa9b7] bg-[#fbe4e9]/75 p-5 text-center">
                    <h1 className="text-lg text-[#8d3c50]">تعذّر قبول هذه الدعوة</h1>
                    <p className="text-xs text-[#743041]">
                      انتهت صلاحية الدعوة أو استُنفد حد استخدامها.
                    </p>
                    <Link to="/store" className="btn btn-ghost px-4 py-2 text-sm">
                      الرجوع للمتجر
                    </Link>
                  </div>
                ) : (
                  <form onSubmit={handleActivate} className="space-y-4">
                    <div className="rounded-xl border border-lilac bg-lilac-soft/45 p-3 text-xs text-plum">
                      دعوة معتمدة: <b>{invitePublic?.label}</b> — إكمال النموذج يفعّل حسابك كـ
                      «مشرف استقطاب» فوراً.
                    </div>

                    <Field label="الاسم الكامل لمشرف الاستقطاب" required error={nameError}>
                      <Input
                        value={displayName}
                        onChange={(e) => {
                          setDisplayName(e.target.value);
                          setNameError('');
                        }}
                        placeholder="مثال: مريم كريم الحسيني"
                        error={!!nameError}
                      />
                    </Field>

                    <Field
                      label="كود استقطاب مقترح"
                      hint="اختياري — أحرف إنجليزية وأرقام فقط"
                    >
                      <Input
                        value={preferredCode}
                        onChange={(e) => setPreferredCode(e.target.value.toUpperCase())}
                        placeholder={
                          invitePrivate?.codePrefix
                            ? `${invitePrivate.codePrefix}-01`
                            : 'SUP-MARYAM'
                        }
                        className="mark ltr-inline text-right"
                      />
                    </Field>

                    {submitError ? (
                      <div className="rounded-xl border border-[#eaa9b7] bg-[#fbe4e9]/80 px-3.5 py-2.5 text-xs leading-relaxed text-[#8d3c50]">
                        {submitError}
                      </div>
                    ) : null}

                    <Button type="submit" size="lg" block disabled={submitting}>
                      {submitting
                        ? 'دا نفعّل مركز مشرف الاستقطاب...'
                        : 'تفعيل حساب مشرف الاستقطاب والدخول للمركز'}
                    </Button>
                  </form>
                )}
              </div>
            )}
          </Card>
        </Reveal>

        <Reveal delay={100} className="hidden lg:block">
          <div className="panel-dark relative overflow-hidden p-7">
            <div className="absolute -bottom-24 -left-20 size-72 rounded-full bg-orchid/35 blur-3xl" />
            <div className="relative">
              <p className="mark text-[0.72rem] text-lilac">RECRUITMENT SUPERVISOR</p>
              <h2 className="mt-3 text-[1.75rem] leading-tight text-cream">
                مركز مستقل لإدارة الاستقطاب
                <span className="mt-1 block text-lilac">وبناء فريق المسوّقات</span>
              </h2>
              <p className="mt-3 text-[0.84rem] leading-relaxed text-cream/75">
                بمجرد قبول الدعوة تحصل على لوحة تحكم خاصة، رابط استقطاب فريد، وصفحة هبوط عامة
                مجهّزة لاستقطاب مسوّقات المبيعات ومتابعة أدائهن.
              </p>

              <ul className="mt-6 space-y-3">
                {[
                  'رابط استقطاب فريد + رمز QR + صفحة هبوط عامة باسمك',
                  'مكتبة مستقلة بمواد وإعلانات استقطاب المسوّقات',
                  'متابعة التسجيلات والطلبات الناجحة للفريق بدون كشف بيانات الزبائن',
                  'محفظة عمولات مستقلة وسحب آمن عبر الماستر كارد فقط',
                ].map((bullet) => (
                  <li key={bullet} className="flex items-center gap-2.5 text-[0.82rem] text-cream/85">
                    <span className="grid size-5 shrink-0 place-items-center rounded-full bg-lilac/25 text-lilac">
                      <Check className="size-3.5" />
                    </span>
                    {bullet}
                  </li>
                ))}
              </ul>
            </div>
          </div>
        </Reveal>
      </div>
    </div>
  );
}
