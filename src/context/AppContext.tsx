import React, {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
} from 'react';
import {
  getRedirectResult,
  onAuthStateChanged,
  signInWithPopup,
  signInWithRedirect,
  signOut,
  type User,
} from 'firebase/auth';
import {
  collection,
  deleteDoc,
  doc,
  getDoc,
  getDocs,
  increment,
  limit,
  onSnapshot,
  query,
  runTransaction,
  serverTimestamp,
  setDoc,
  Timestamp,
  updateDoc,
  where,
  writeBatch,
} from 'firebase/firestore';
import {
  auth,
  db,
  deleteStorageObjectByPath,
  googleProvider,
  handleFirestoreError,
  isPrimaryAdminUser,
  OperationType,
  PRIMARY_ADMIN_EMAIL,
  testConnection,
} from '../lib/firebase';
import {
  DEFAULT_MARKETING_ASSETS,
  DEFAULT_PARTNER_PROGRAM_SETTINGS,
  DEFAULT_PRIVATE_SETTINGS,
  DEFAULT_PUBLIC_SETTINGS,
  DEFAULT_RECRUITMENT_ASSETS,
  ORDER_SOURCES,
} from '../data/seed';
import { ORDER_STATUS_META } from '../data/defaults';
import type {
  AppNotification,
  AuditLog,
  LedgerEntry,
  ManualOrderInput,
  MarketingAsset,
  NewOrderInput,
  NewProductReviewInput,
  Order,
  OrderStatus,
  OrderStatusHistoryEntry,
  PartnerProgramSettings,
  PartnerPublic,
  PartnerStatus,
  PayoutRequest,
  PayoutStatus,
  PrivateSettings,
  ProductReview,
  ProductReviewStatus,
  PublicSettings,
  RecruitmentAsset,
  RecruitmentFunnelEvent,
  RecruitmentFunnelStage,
  RecruitmentReferral,
  RecruitmentReferralAttempt,
  RecruitmentSupervisor,
  RewardRequest,
  RewardTier,
  SalesPartner,
  SourceType,
  SupervisorInvite,
  SupervisorInvitePublic,
  SupervisorInviteUse,
  SupervisorPublic,
  SupervisorStatus,
  SupervisorTrainingMaterial,
  SupervisorTrainingProgress,
  ToastKind,
  ToastMessage,
} from '../types';
import {
  buildReviewFingerprint,
  checkReviewAntiSpamGuard,
  recordReviewSubmissionGuard,
  validateReviewInput,
} from '../utils/reviews';
import { DEFAULT_TRAINING_MATERIALS } from '../utils/supervisorTraining';
import {
  buildSlugAndCode,
  calcOrderTotalAmount,
  calcPartnerPayoutSummary,
  canClaimRewardTier,
  normalizeDateValue,
  normalizeIraqiPhone,
  validateManualOrderInput,
  validateMasterCardInput,
} from '../utils/calculations';
import {
  clearStoredInvite,
  clearStoredReferral,
  getValidStoredInvite,
  getValidStoredReferral,
  saveFirstValidInvite,
  saveFirstValidReferral,
  shouldRecordDedupedClick,
} from '../utils/attribution';
import {
  buildSupervisorCode,
  calcOrderCommissionsWithSupervisor,
  calcRecipientPayoutSummary,
  clearStoredSupervisorReferral,
  evaluateSupervisorInviteEligibility,
  generateSupervisorInviteToken,
  getValidStoredSupervisorReferral,
  resolveSupervisorAttributionOutcome,
  saveFirstValidSupervisorReferral,
} from '../utils/recruitment';
import {
  clearPendingSupervisorInviteIntent,
  getValidPendingSupervisorInviteIntent,
  markRedeemedSupervisorInviteInSession,
  savePendingSupervisorInviteIntent,
} from '../utils/supervisorInviteFlow';
import {
  clampText,
  createOrderAttemptTokens,
  isUncertainOrderError,
  isValidFirestoreIdFormat,
  OrderOfflineError,
  withOrderTimeout,
} from '../utils/orderErrors';

const ORDER_SUMMARY_PREFIX = 'lb3_order_summary_';
const CHECKLIST_PREFIX = 'lb3_checklist_';
const TOUR_DONE_PREFIX = 'lb3_tour_done_';

export interface SubmittedOrderSummary {
  id: string;
  orderCode: string;
  customerName: string;
  customerPhone: string;
  gov: string;
  area: string;
  landmark: string;
  qty: number;
  unitPrice: number;
  shippingFee: number;
  totalAmount: number;
  deliveryDays: string;
  createdAtIso: string;
}

interface AppContextValue {
  authReady: boolean;
  firebaseUser: User | null;
  isAdmin: boolean;
  partnerAccount: SalesPartner | null;
  partnerLoading: boolean;
  supervisorAccount: RecruitmentSupervisor | null;
  supervisorLoading: boolean;
  publicSettings: PublicSettings;
  partnerSettings: PartnerProgramSettings;
  privateSettings: PrivateSettings;
  marketingAssets: MarketingAsset[];
  recruitmentAssets: RecruitmentAsset[];
  supervisorTrainingMaterials: SupervisorTrainingMaterial[];
  supervisorTrainingProgress: SupervisorTrainingProgress | null;
  supervisorTrainingLoaded: boolean;
  // Partner-scoped live data
  partnerOrders: Order[];
  teamOrders: Order[];
  teamMembers: PartnerPublic[];
  partnerLedger: LedgerEntry[];
  partnerPayouts: PayoutRequest[];
  partnerRewardRequests: RewardRequest[];
  partnerNotifications: AppNotification[];
  // Supervisor-scoped live data (strictly non-PII)
  supervisorRecruits: PartnerPublic[];
  supervisorReferrals: RecruitmentReferral[];
  supervisorFunnelEvents: RecruitmentFunnelEvent[];
  supervisorLedger: LedgerEntry[];
  supervisorPayouts: PayoutRequest[];
  supervisorNotifications: AppNotification[];
  // Admin-scoped live data
  allOrders: Order[];
  allPartners: SalesPartner[];
  allSupervisors: RecruitmentSupervisor[];
  allSupervisorPublic: SupervisorPublic[];
  allSupervisorInvites: SupervisorInvite[];
  allRecruitmentReferrals: RecruitmentReferral[];
  allRecruitmentAttempts: RecruitmentReferralAttempt[];
  allFunnelEvents: RecruitmentFunnelEvent[];
  allLedger: LedgerEntry[];
  allPayouts: PayoutRequest[];
  allRewardRequests: RewardRequest[];
  auditLogs: AuditLog[];
  adminInviteVisits: number;
  approvedReviews: ProductReview[];
  allReviews: ProductReview[];
  // Auth & onboarding actions
  signInWithGoogle: (options?: { allowRedirectFallback?: boolean }) => Promise<User | null>;
  logout: () => Promise<void>;
  pendingInviteUid: string | null;
  pendingSupervisorUid: string | null;
  pendingSupervisorCode: string | null;
  captureInviteCode: (codeOrUid: string) => Promise<{
    partner: PartnerPublic | null;
    reason?: 'invalid' | 'self' | 'paused';
  }>;
  resolveSupervisorByRef: (codeOrUid: string) => Promise<SupervisorPublic | null>;
  captureSupervisorLink: (codeOrUid: string) => Promise<{
    supervisor: SupervisorPublic | null;
    reason?: RecruitmentReferralAttempt['reason'];
  }>;
  registerSupervisorVisit: (supervisorUid: string) => Promise<void>;
  recordRecruitmentFunnelEvent: (params: {
    supervisorUid: string;
    stage: RecruitmentFunnelStage;
    partnerUid?: string | null;
    actorKey?: string;
  }) => Promise<void>;
  completePartnerRegistration: (input: {
    displayName: string;
    phone: string;
    gov: string;
    referredByUid?: string | null;
    supervisorUid?: string | null;
    supervisorCode?: string | null;
  }) => Promise<boolean>;
  updatePartnerProfile: (input: {
    displayName: string;
    phone: string;
    gov: string;
  }) => Promise<boolean>;
  markOnboardingCompleted: () => Promise<void>;
  checklistFlags: Record<string, boolean>;
  markChecklistAction: (actionKey: string) => void;
  toggleChecklistAction: (actionKey: string) => void;
  markNotificationRead: (notificationId: string) => Promise<void>;
  markAllNotificationsRead: () => Promise<void>;
  markAllSupervisorNotificationsRead: () => Promise<void>;
  // Storefront actions
  resolvePartnerByRef: (refOrCode: string) => Promise<PartnerPublic | null>;
  captureStoreReferral: (refOrCode: string) => Promise<PartnerPublic | null>;
  getActiveAttributionPartner: () => Promise<PartnerPublic | null>;
  registerVisit: (partnerUid: string) => Promise<void>;
  registerInviteVisit: (partnerUid: string) => Promise<void>;
  registerAdminInviteVisit: () => Promise<void>;
  submitOrder: (input: NewOrderInput) => Promise<SubmittedOrderSummary | null>;
  submitManualOrder: (input: ManualOrderInput) => Promise<SubmittedOrderSummary | null>;
  getStoredOrderSummary: (orderId: string) => SubmittedOrderSummary | null;
  // Partner & supervisor financial & reward actions
  requestMasterCardPayout: (input: {
    amount: number;
    cardHolder: string;
    cardNumber: string;
  }) => Promise<boolean>;
  requestSupervisorPayout: (input: {
    amount: number;
    cardHolder: string;
    cardNumber: string;
  }) => Promise<boolean>;
  correctPayoutCardDetails: (
    requestId: string,
    input: { cardHolder: string; cardNumber: string },
  ) => Promise<boolean>;
  correctSupervisorPayoutCardDetails: (
    requestId: string,
    input: { cardHolder: string; cardNumber: string },
  ) => Promise<boolean>;
  claimRewardTier: (tier: RewardTier) => Promise<boolean>;
  // Admin actions
  updateOrderStatus: (
    orderId: string,
    status: OrderStatus,
    adminNote?: string,
  ) => Promise<boolean>;
  updateOrderAdminNote: (orderId: string, adminNote: string) => Promise<boolean>;
  correctOrderSource: (
    orderId: string,
    input: { sourceType: SourceType; partnerId: string | null; reason: string },
  ) => Promise<boolean>;
  togglePartnerStatus: (partnerUid: string, nextStatus: PartnerStatus) => Promise<boolean>;
  createSupervisorInvite: (input: {
    label: string;
    restrictedEmail?: string;
    expiresInDays: number;
    maxUses?: number;
    codePrefix?: string;
    notes?: string;
  }) => Promise<SupervisorInvite | null>;
  revokeSupervisorInvite: (inviteId: string) => Promise<boolean>;
  fetchSupervisorInvitePublic: (token: string) => Promise<SupervisorInvitePublic | null>;
  fetchSupervisorInvitePrivate: (token: string) => Promise<{
    invite: SupervisorInvite | null;
    emailDenied: boolean;
  }>;
  logSupervisorInvitePartnerConflict: (token: string) => Promise<void>;
  acceptSupervisorInvite: (input: {
    token: string;
    displayName: string;
    preferredCode?: string;
  }) => Promise<boolean>;
  grantSupervisorRole: (input: {
    uid: string;
    displayName: string;
    email: string;
    code?: string;
    notes?: string;
  }) => Promise<boolean>;
  setSupervisorStatus: (supervisorUid: string, status: SupervisorStatus) => Promise<boolean>;
  toggleSupervisorLink: (supervisorUid: string, linkActive: boolean) => Promise<boolean>;
  overridePartnerSupervisorReferral: (input: {
    partnerUid: string;
    newSupervisorUid: string | null;
    reason: string;
  }) => Promise<boolean>;
  updatePayoutStatus: (
    requestId: string,
    status: PayoutStatus,
    transferRef?: string,
    adminNote?: string,
    options?: { cardIssueFlag?: boolean },
  ) => Promise<boolean>;
  reviewRewardRequest: (
    requestId: string,
    decision: 'approved' | 'rejected',
    adminNote?: string,
  ) => Promise<boolean>;
  savePublicSettings: (next: PublicSettings) => Promise<boolean>;
  savePartnerProgramSettings: (next: PartnerProgramSettings) => Promise<boolean>;
  savePrivateSettings: (next: PrivateSettings) => Promise<boolean>;
  saveMarketingAsset: (
    asset: Omit<MarketingAsset, 'id' | 'createdAt' | 'updatedAt'>,
    existingId?: string,
  ) => Promise<boolean>;
  deleteMarketingAsset: (assetId: string) => Promise<boolean>;
  seedDefaultMarketingAssets: () => Promise<boolean>;
  syncPromoVideosToLibrary: () => Promise<boolean>;
  saveRecruitmentAsset: (
    asset: Omit<RecruitmentAsset, 'id' | 'createdAt' | 'updatedAt'>,
    existingId?: string,
  ) => Promise<boolean>;
  deleteRecruitmentAsset: (assetId: string) => Promise<boolean>;
  seedDefaultRecruitmentAssets: () => Promise<boolean>;
  markSupervisorWelcomeSeen: (forceValue?: boolean) => Promise<void>;
  toggleSupervisorLessonCompleted: (
    lessonId: string,
    complete?: boolean,
    lastLessonId?: string,
  ) => Promise<void>;
  setSupervisorLastLesson: (lessonId: string) => Promise<void>;
  acknowledgeSupervisorTrainingUpdates: () => Promise<void>;
  saveSupervisorTrainingMaterial: (
    material: Omit<SupervisorTrainingMaterial, 'id' | 'createdAt' | 'updatedAt'>,
    existingId?: string,
  ) => Promise<boolean>;
  deleteSupervisorTrainingMaterial: (materialId: string) => Promise<boolean>;
  seedDefaultSupervisorTrainingMaterials: () => Promise<boolean>;
  bumpSupervisorTrainingVersion: () => Promise<boolean>;
  // Product Reviews actions
  submitProductReview: (
    input: NewProductReviewInput,
  ) => Promise<{ ok: boolean; error?: string }>;
  moderateProductReview: (
    reviewId: string,
    decision: Exclude<ProductReviewStatus, 'pending'>,
    options?: { moderationNote?: string; verifiedPurchase?: boolean },
  ) => Promise<boolean>;
  deleteProductReview: (reviewId: string) => Promise<boolean>;
  // UI helpers
  toasts: ToastMessage[];
  toast: (text: string, kind?: ToastKind) => void;
}

const AppContext = createContext<AppContextValue | null>(null);

function makeId(prefix: string): string {
  const rand =
    typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function'
      ? crypto.randomUUID().replace(/-/g, '').slice(0, 12)
      : `${Date.now().toString(36)}${Math.random().toString(36).slice(2, 8)}`;
  return `${prefix}_${rand}`;
}

function sortByCreatedDesc<T extends { createdAt?: unknown }>(items: T[]): T[] {
  return [...items].sort(
    (a, b) =>
      normalizeDateValue(b.createdAt).getTime() -
      normalizeDateValue(a.createdAt).getTime(),
  );
}

function getOrCreateRecruitActorKey(): string {
  try {
    const existing = localStorage.getItem('lb3_recruit_actor_key');
    if (existing && /^[a-zA-Z0-9_-]{6,64}$/.test(existing)) {
      return existing;
    }
    const created = makeId('vis');
    localStorage.setItem('lb3_recruit_actor_key', created);
    return created;
  } catch {
    return makeId('vis');
  }
}

export function AppProvider({ children }: { children: React.ReactNode }) {
  const [authReady, setAuthReady] = useState(false);
  const [firebaseUser, setFirebaseUser] = useState<User | null>(null);
  const [isAdmin, setIsAdmin] = useState(false);
  const [partnerAccount, setPartnerAccount] = useState<SalesPartner | null>(null);
  const [partnerConfirmedOnServer, setPartnerConfirmedOnServer] = useState(false);
  const [partnerLoading, setPartnerLoading] = useState(false);
  const [supervisorAccount, setSupervisorAccount] = useState<RecruitmentSupervisor | null>(null);
  const [supervisorConfirmedOnServer, setSupervisorConfirmedOnServer] = useState(false);
  const [supervisorLoading, setSupervisorLoading] = useState(false);

  const [publicSettings, setPublicSettings] = useState<PublicSettings>(DEFAULT_PUBLIC_SETTINGS);
  const [partnerSettings, setPartnerSettings] = useState<PartnerProgramSettings>(
    DEFAULT_PARTNER_PROGRAM_SETTINGS,
  );
  const [privateSettings, setPrivateSettings] = useState<PrivateSettings>(
    DEFAULT_PRIVATE_SETTINGS,
  );
  const [marketingAssets, setMarketingAssets] = useState<MarketingAsset[]>([]);
  const [recruitmentAssets, setRecruitmentAssets] = useState<RecruitmentAsset[]>([]);
  const [supervisorTrainingMaterials, setSupervisorTrainingMaterials] = useState<
    SupervisorTrainingMaterial[]
  >([]);
  const [supervisorTrainingProgress, setSupervisorTrainingProgress] =
    useState<SupervisorTrainingProgress | null>(null);
  const [supervisorTrainingLoaded, setSupervisorTrainingLoaded] = useState(false);

  const [partnerOrders, setPartnerOrders] = useState<Order[]>([]);
  const [teamOrders, setTeamOrders] = useState<Order[]>([]);
  const [teamMembers, setTeamMembers] = useState<PartnerPublic[]>([]);
  const [partnerLedger, setPartnerLedger] = useState<LedgerEntry[]>([]);
  const [partnerPayouts, setPartnerPayouts] = useState<PayoutRequest[]>([]);
  const [partnerRewardRequests, setPartnerRewardRequests] = useState<RewardRequest[]>([]);
  const [partnerNotifications, setPartnerNotifications] = useState<AppNotification[]>([]);

  const [supervisorRecruits, setSupervisorRecruits] = useState<PartnerPublic[]>([]);
  const [supervisorReferrals, setSupervisorReferrals] = useState<RecruitmentReferral[]>([]);
  const [supervisorFunnelEvents, setSupervisorFunnelEvents] = useState<RecruitmentFunnelEvent[]>([]);
  const [supervisorLedger, setSupervisorLedger] = useState<LedgerEntry[]>([]);
  const [supervisorPayouts, setSupervisorPayouts] = useState<PayoutRequest[]>([]);
  const [supervisorNotifications, setSupervisorNotifications] = useState<AppNotification[]>([]);

  const [allOrders, setAllOrders] = useState<Order[]>([]);
  const [allPartners, setAllPartners] = useState<SalesPartner[]>([]);
  const [allSupervisors, setAllSupervisors] = useState<RecruitmentSupervisor[]>([]);
  const [allSupervisorPublic, setAllSupervisorPublic] = useState<SupervisorPublic[]>([]);
  const [allSupervisorInvites, setAllSupervisorInvites] = useState<SupervisorInvite[]>([]);
  const [allRecruitmentReferrals, setAllRecruitmentReferrals] = useState<RecruitmentReferral[]>([]);
  const [allRecruitmentAttempts, setAllRecruitmentAttempts] = useState<RecruitmentReferralAttempt[]>([]);
  const [allFunnelEvents, setAllFunnelEvents] = useState<RecruitmentFunnelEvent[]>([]);
  const [allLedger, setAllLedger] = useState<LedgerEntry[]>([]);
  const [allPayouts, setAllPayouts] = useState<PayoutRequest[]>([]);
  const [allRewardRequests, setAllRewardRequests] = useState<RewardRequest[]>([]);
  const [auditLogs, setAuditLogs] = useState<AuditLog[]>([]);
  const [adminInviteVisits, setAdminInviteVisits] = useState<number>(0);
  const [approvedReviews, setApprovedReviews] = useState<ProductReview[]>([]);
  const [allReviews, setAllReviews] = useState<ProductReview[]>([]);

  const [pendingInviteUid, setPendingInviteUid] = useState<string | null>(() => {
    return getValidStoredInvite()?.inviterUid ?? null;
  });
  const [pendingSupervisorUid, setPendingSupervisorUid] = useState<string | null>(() => {
    return getValidStoredSupervisorReferral()?.supervisorUid ?? null;
  });
  const [pendingSupervisorCode, setPendingSupervisorCode] = useState<string | null>(() => {
    return getValidStoredSupervisorReferral()?.supervisorCode ?? null;
  });
  const [checklistFlags, setChecklistFlags] = useState<Record<string, boolean>>({});

  const [toasts, setToasts] = useState<ToastMessage[]>([]);
  const nextToastSeq = useRef(1);
  const manualOrderLockRef = useRef(false);
  const recordedFunnelKeysRef = useRef<Set<string>>(new Set());
  const loggedConflictTokensRef = useRef<Set<string>>(new Set());
  const acceptingSupervisorInviteRef = useRef<Map<string, Promise<boolean>>>(new Map());

  const toast = useCallback((text: string, kind: ToastKind = 'ok') => {
    const id = nextToastSeq.current++;
    setToasts((prev) => [...prev, { id, text, kind }]);
    window.setTimeout(() => {
      setToasts((prev) => prev.filter((item) => item.id !== id));
    }, 3800);
  }, []);

  useEffect(() => {
    document.documentElement.style.setProperty('color-scheme', 'light');
    void testConnection();
  }, []);

  // Auth listener & OAuth redirect completion recovery
  useEffect(() => {
    void getRedirectResult(auth).catch((err) => {
      const code = (err as { code?: string })?.code ?? '';
      if (code && !code.includes('no-auth-event')) {
        clearPendingSupervisorInviteIntent();
        toast('تعذّر إكمال تسجيل الدخول بحساب Google، يرجى المحاولة مجدداً.', 'warn');
      }
    });

    const unsub = onAuthStateChanged(auth, (user) => {
      setFirebaseUser(user);
      if (!user) {
        setIsAdmin(false);
        setPartnerAccount(null);
        setPartnerConfirmedOnServer(false);
        setPartnerLoading(false);
        setSupervisorAccount(null);
        setSupervisorConfirmedOnServer(false);
        setSupervisorLoading(false);
        setAuthReady(true);
        return;
      }

      setPartnerConfirmedOnServer(false);
      setSupervisorConfirmedOnServer(false);
      setPartnerLoading(true);
      setSupervisorLoading(true);
      setIsAdmin(isPrimaryAdminUser(user));
      setAuthReady(true);
    });
    return unsub;
  }, [toast]);

  // Public settings listener
  useEffect(() => {
    const path = 'systemSettings/public';
    const unsub = onSnapshot(
      doc(db, 'systemSettings', 'public'),
      (snap) => {
        if (snap.exists()) {
          const data = snap.data() as Partial<PublicSettings>;
          setPublicSettings({
            ...DEFAULT_PUBLIC_SETTINGS,
            ...data,
            specs: {
              ...DEFAULT_PUBLIC_SETTINGS.specs,
              ...(data.specs ?? {}),
            },
            faqs: Array.isArray(data.faqs) && data.faqs.length > 0 ? data.faqs : DEFAULT_PUBLIC_SETTINGS.faqs,
          });
        }
      },
      (error) => handleFirestoreError(error, OperationType.GET, path),
    );
    return unsub;
  }, []);

  // Approved storefront product reviews listener (public, read-only, strictly status == 'approved')
  useEffect(() => {
    const path = 'productReviews';
    const q = query(
      collection(db, path),
      where('status', '==', 'approved'),
      limit(60),
    );
    const unsub = onSnapshot(
      q,
      (snap) => {
        setApprovedReviews(
          sortByCreatedDesc(
            snap.docs.map((d) => ({
              id: d.id,
              ...(d.data() as Omit<ProductReview, 'id'>),
            })),
          ),
        );
      },
      (error) => handleFirestoreError(error, OperationType.LIST, path),
    );
    return unsub;
  }, []);

  const hasConfirmedPartnerAccount = Boolean(
    partnerAccount && partnerConfirmedOnServer && firebaseUser?.emailVerified,
  );
  const hasConfirmedSupervisorAccount = Boolean(
    supervisorAccount && supervisorConfirmedOnServer && firebaseUser?.emailVerified,
  );

  // Marketing assets listener (strictly restricted to verified registered partners and admin)
  useEffect(() => {
    if (!authReady || !firebaseUser?.uid || (!isAdmin && !hasConfirmedPartnerAccount)) {
      setMarketingAssets([]);
      return;
    }
    const path = 'marketingAssets';
    const q = isAdmin
      ? query(collection(db, path), limit(150))
      : query(collection(db, path), where('active', '==', true), limit(100));

    let active = true;
    let unsub: (() => void) | null = null;
    let retryTimer: number | null = null;
    let retried = false;

    const subscribe = () => {
      unsub = onSnapshot(
        q,
        (snap) => {
          if (!active) return;
          const list = snap.docs
            .map((d) => ({ id: d.id, ...(d.data() as Omit<MarketingAsset, 'id'>) }))
            .sort((a, b) => (a.sortOrder ?? 999) - (b.sortOrder ?? 999));
          setMarketingAssets(list);
        },
        (error) => {
          if (!active) return;
          if (!isAdmin && !retried) {
            retried = true;
            retryTimer = window.setTimeout(() => {
              if (!active) return;
              unsub?.();
              subscribe();
            }, 900);
            return;
          }
          handleFirestoreError(error, OperationType.LIST, path);
        },
      );
    };

    subscribe();
    return () => {
      active = false;
      if (retryTimer !== null) window.clearTimeout(retryTimer);
      unsub?.();
    };
  }, [authReady, firebaseUser?.uid, isAdmin, hasConfirmedPartnerAccount]);

  // Recruitment assets listener (strictly restricted to verified registered supervisors and admin)
  useEffect(() => {
    if (!authReady || !firebaseUser?.uid || (!isAdmin && !hasConfirmedSupervisorAccount)) {
      setRecruitmentAssets([]);
      return;
    }
    const path = 'recruitmentAssets';
    const q = isAdmin
      ? query(collection(db, path), limit(150))
      : query(collection(db, path), where('active', '==', true), limit(100));

    let active = true;
    let unsub: (() => void) | null = null;
    let retryTimer: number | null = null;
    let retried = false;

    const subscribe = () => {
      unsub = onSnapshot(
        q,
        (snap) => {
          if (!active) return;
          const list = snap.docs
            .map((d) => ({ id: d.id, ...(d.data() as Omit<RecruitmentAsset, 'id'>) }))
            .sort((a, b) => (a.sortOrder ?? 999) - (b.sortOrder ?? 999));
          setRecruitmentAssets(list);
        },
        (error) => {
          if (!active) return;
          if (!isAdmin && !retried) {
            retried = true;
            retryTimer = window.setTimeout(() => {
              if (!active) return;
              unsub?.();
              subscribe();
            }, 900);
            return;
          }
          handleFirestoreError(error, OperationType.LIST, path);
        },
      );
    };

    subscribe();
    return () => {
      active = false;
      if (retryTimer !== null) window.clearTimeout(retryTimer);
      unsub?.();
    };
  }, [authReady, firebaseUser?.uid, isAdmin, hasConfirmedSupervisorAccount]);

  // Continuous supervisor training materials listener (restricted to verified registered supervisors and admin)
  useEffect(() => {
    if (!authReady || !firebaseUser?.uid || (!isAdmin && !hasConfirmedSupervisorAccount)) {
      setSupervisorTrainingMaterials([]);
      return;
    }
    const path = 'supervisorTrainingMaterials';
    const q = isAdmin
      ? query(collection(db, path), limit(150))
      : query(collection(db, path), where('active', '==', true), limit(100));

    let active = true;
    let unsub: (() => void) | null = null;
    let retryTimer: number | null = null;
    let retried = false;

    const subscribe = () => {
      unsub = onSnapshot(
        q,
        (snap) => {
          if (!active) return;
          const list = snap.docs
            .map((d) => ({
              id: d.id,
              ...(d.data() as Omit<SupervisorTrainingMaterial, 'id'>),
            }))
            .sort((a, b) => (a.sortOrder ?? 999) - (b.sortOrder ?? 999));
          setSupervisorTrainingMaterials(list);
        },
        (error) => {
          if (!active) return;
          if (!isAdmin && !retried) {
            retried = true;
            retryTimer = window.setTimeout(() => {
              if (!active) return;
              unsub?.();
              subscribe();
            }, 900);
            return;
          }
          handleFirestoreError(error, OperationType.LIST, path);
        },
      );
    };

    subscribe();
    return () => {
      active = false;
      if (retryTimer !== null) window.clearTimeout(retryTimer);
      unsub?.();
    };
  }, [authReady, firebaseUser?.uid, isAdmin, hasConfirmedSupervisorAccount]);

  // Partner program settings & personal partner + supervisor doc listeners
  useEffect(() => {
    if (!authReady || !firebaseUser) {
      setPartnerSettings(DEFAULT_PARTNER_PROGRAM_SETTINGS);
      setPartnerAccount(null);
      setPartnerConfirmedOnServer(false);
      setPartnerLoading(false);
      setSupervisorAccount(null);
      setSupervisorConfirmedOnServer(false);
      setSupervisorLoading(false);
      return;
    }

    const progPath = 'systemSettings/partnerProgram';
    const unsubProg = onSnapshot(
      doc(db, 'systemSettings', 'partnerProgram'),
      (snap) => {
        if (snap.exists()) {
          const data = snap.data() as Partial<PartnerProgramSettings>;
          setPartnerSettings({
            ...DEFAULT_PARTNER_PROGRAM_SETTINGS,
            ...data,
            rewardTiers:
              Array.isArray(data.rewardTiers) && data.rewardTiers.length > 0
                ? data.rewardTiers
                : DEFAULT_PARTNER_PROGRAM_SETTINGS.rewardTiers,
          });
        }
      },
      (error) => handleFirestoreError(error, OperationType.GET, progPath),
    );

    const partnerPath = `salesPartners/${firebaseUser.uid}`;
    const unsubPartner = onSnapshot(
      doc(db, 'salesPartners', firebaseUser.uid),
      { includeMetadataChanges: true },
      (snap) => {
        if (snap.exists()) {
          setPartnerAccount({
            uid: snap.id,
            ...(snap.data() as Omit<SalesPartner, 'uid'>),
          });
          if (!snap.metadata.hasPendingWrites) {
            setPartnerConfirmedOnServer(true);
          }
        } else {
          setPartnerAccount(null);
          setPartnerConfirmedOnServer(false);
        }
        setPartnerLoading(false);
      },
      (error) => {
        setPartnerLoading(false);
        handleFirestoreError(error, OperationType.GET, partnerPath);
      },
    );

    const supPath = `recruitmentSupervisors/${firebaseUser.uid}`;
    const unsubSupervisor = onSnapshot(
      doc(db, 'recruitmentSupervisors', firebaseUser.uid),
      { includeMetadataChanges: true },
      (snap) => {
        if (snap.exists()) {
          setSupervisorAccount({
            uid: snap.id,
            ...(snap.data() as Omit<RecruitmentSupervisor, 'uid'>),
          });
          if (!snap.metadata.hasPendingWrites) {
            setSupervisorConfirmedOnServer(true);
          }
        } else {
          setSupervisorAccount(null);
          setSupervisorConfirmedOnServer(false);
        }
        setSupervisorLoading(false);
      },
      (error) => {
        setSupervisorLoading(false);
        handleFirestoreError(error, OperationType.GET, supPath);
      },
    );

    return () => {
      unsubProg();
      unsubPartner();
      unsubSupervisor();
    };
  }, [authReady, firebaseUser]);

  // Partner-scoped live data (orders, teamOrders, L1 team, ledger, payouts, rewardRequests, notifications)
  useEffect(() => {
    const uid = firebaseUser?.uid;
    if (!authReady || !uid || !hasConfirmedPartnerAccount) {
      setPartnerOrders([]);
      setTeamOrders([]);
      setTeamMembers([]);
      setPartnerLedger([]);
      setPartnerPayouts([]);
      setPartnerRewardRequests([]);
      setPartnerNotifications([]);
      setChecklistFlags({});
      return;
    }

    try {
      const rawFlags = localStorage.getItem(`${CHECKLIST_PREFIX}${uid}`);
      setChecklistFlags(rawFlags ? (JSON.parse(rawFlags) as Record<string, boolean>) : {});
    } catch {
      setChecklistFlags({});
    }

    const unsubMyOrders = onSnapshot(
      query(collection(db, 'orders'), where('partnerId', '==', uid), limit(150)),
      (snap) => {
        setPartnerOrders(
          sortByCreatedDesc(snap.docs.map((d) => ({ id: d.id, ...(d.data() as Omit<Order, 'id'>) }))),
        );
      },
      (error) => handleFirestoreError(error, OperationType.LIST, 'orders'),
    );

    const unsubTeamOrders = onSnapshot(
      query(collection(db, 'orders'), where('inviterUid', '==', uid), limit(150)),
      (snap) => {
        setTeamOrders(
          sortByCreatedDesc(snap.docs.map((d) => ({ id: d.id, ...(d.data() as Omit<Order, 'id'>) }))),
        );
      },
      (error) => handleFirestoreError(error, OperationType.LIST, 'orders'),
    );

    const unsubTeam = onSnapshot(
      query(
        collection(db, 'partnerPublic'),
        where('status', '==', 'active'),
        where('referredByUid', '==', uid),
        limit(100),
      ),
      (snap) => {
        setTeamMembers(
          sortByCreatedDesc(
            snap.docs.map((d) => ({ uid: d.id, ...(d.data() as Omit<PartnerPublic, 'uid'>) })),
          ),
        );
      },
      (error) => handleFirestoreError(error, OperationType.LIST, 'partnerPublic'),
    );

    const unsubLedger = onSnapshot(
      query(collection(db, 'ledger'), where('partnerId', '==', uid), limit(200)),
      (snap) => {
        setPartnerLedger(
          sortByCreatedDesc(
            snap.docs
              .map((d) => ({ id: d.id, ...(d.data() as Omit<LedgerEntry, 'id'>) }))
              .filter((e) => e.kind !== 'supervisor_commission' && e.kind !== 'supervisor_reversal'),
          ),
        );
      },
      (error) => handleFirestoreError(error, OperationType.LIST, 'ledger'),
    );

    const unsubPayouts = onSnapshot(
      query(collection(db, 'payoutRequests'), where('partnerId', '==', uid), limit(100)),
      (snap) => {
        setPartnerPayouts(
          sortByCreatedDesc(
            snap.docs
              .map((d) => ({ id: d.id, ...(d.data() as Omit<PayoutRequest, 'id'>) }))
              .filter((p) => p.recipientType !== 'supervisor'),
          ),
        );
      },
      (error) => handleFirestoreError(error, OperationType.LIST, 'payoutRequests'),
    );

    const unsubRewards = onSnapshot(
      query(collection(db, 'rewardRequests'), where('partnerId', '==', uid), limit(100)),
      (snap) => {
        setPartnerRewardRequests(
          sortByCreatedDesc(
            snap.docs.map((d) => ({ id: d.id, ...(d.data() as Omit<RewardRequest, 'id'>) })),
          ),
        );
      },
      (error) => handleFirestoreError(error, OperationType.LIST, 'rewardRequests'),
    );

    const unsubNotifs = onSnapshot(
      query(collection(db, 'notifications'), where('partnerId', '==', uid), limit(80)),
      (snap) => {
        setPartnerNotifications(
          sortByCreatedDesc(
            snap.docs
              .map((d) => ({ id: d.id, ...(d.data() as Omit<AppNotification, 'id'>) }))
              .filter((n) => !String(n.type).startsWith('supervisor_')),
          ),
        );
      },
      (error) => handleFirestoreError(error, OperationType.LIST, 'notifications'),
    );

    return () => {
      unsubMyOrders();
      unsubTeamOrders();
      unsubTeam();
      unsubLedger();
      unsubPayouts();
      unsubRewards();
      unsubNotifs();
    };
  }, [authReady, firebaseUser?.uid, hasConfirmedPartnerAccount]);

  // Supervisor-scoped live data (strictly non-PII: partnerPublic recruits, referrals, funnel, ledger, payouts, notifications, training progress)
  useEffect(() => {
    const uid = firebaseUser?.uid;
    if (!authReady || !uid || !hasConfirmedSupervisorAccount) {
      setSupervisorRecruits([]);
      setSupervisorReferrals([]);
      setSupervisorFunnelEvents([]);
      setSupervisorLedger([]);
      setSupervisorPayouts([]);
      setSupervisorNotifications([]);
      setSupervisorTrainingProgress(null);
      setSupervisorTrainingLoaded(false);
      return;
    }

    const unsubRecruits = onSnapshot(
      query(collection(db, 'partnerPublic'), where('supervisorUid', '==', uid), limit(200)),
      (snap) => {
        setSupervisorRecruits(
          sortByCreatedDesc(
            snap.docs.map((d) => ({ uid: d.id, ...(d.data() as Omit<PartnerPublic, 'uid'>) })),
          ),
        );
      },
      (error) => handleFirestoreError(error, OperationType.LIST, 'partnerPublic'),
    );

    const unsubRefs = onSnapshot(
      query(collection(db, 'recruitmentReferrals'), where('supervisorUid', '==', uid), limit(200)),
      (snap) => {
        setSupervisorReferrals(
          snap.docs.map((d) => ({ id: d.id, ...(d.data() as Omit<RecruitmentReferral, 'id'>) })),
        );
      },
      (error) => handleFirestoreError(error, OperationType.LIST, 'recruitmentReferrals'),
    );

    const unsubFunnel = onSnapshot(
      query(collection(db, 'recruitmentFunnelEvents'), where('supervisorUid', '==', uid), limit(500)),
      (snap) => {
        setSupervisorFunnelEvents(
          snap.docs.map((d) => ({ id: d.id, ...(d.data() as Omit<RecruitmentFunnelEvent, 'id'>) })),
        );
      },
      (error) => handleFirestoreError(error, OperationType.LIST, 'recruitmentFunnelEvents'),
    );

    const unsubSupLedger = onSnapshot(
      query(collection(db, 'ledger'), where('partnerId', '==', uid), limit(250)),
      (snap) => {
        setSupervisorLedger(
          sortByCreatedDesc(
            snap.docs
              .map((d) => ({ id: d.id, ...(d.data() as Omit<LedgerEntry, 'id'>) }))
              .filter((e) => e.kind === 'supervisor_commission' || e.kind === 'supervisor_reversal'),
          ),
        );
      },
      (error) => handleFirestoreError(error, OperationType.LIST, 'ledger'),
    );

    const unsubSupPayouts = onSnapshot(
      query(collection(db, 'payoutRequests'), where('partnerId', '==', uid), limit(150)),
      (snap) => {
        setSupervisorPayouts(
          sortByCreatedDesc(
            snap.docs
              .map((d) => ({ id: d.id, ...(d.data() as Omit<PayoutRequest, 'id'>) }))
              .filter((p) => p.recipientType === 'supervisor'),
          ),
        );
      },
      (error) => handleFirestoreError(error, OperationType.LIST, 'payoutRequests'),
    );

    const unsubSupNotifs = onSnapshot(
      query(collection(db, 'notifications'), where('partnerId', '==', uid), limit(80)),
      (snap) => {
        setSupervisorNotifications(
          sortByCreatedDesc(
            snap.docs
              .map((d) => ({ id: d.id, ...(d.data() as Omit<AppNotification, 'id'>) }))
              .filter((n) => String(n.type).startsWith('supervisor_')),
          ),
        );
      },
      (error) => handleFirestoreError(error, OperationType.LIST, 'notifications'),
    );

    const trainingPath = `supervisorTrainingProgress/${uid}`;
    const unsubTrainingProgress = onSnapshot(
      doc(db, 'supervisorTrainingProgress', uid),
      (snap) => {
        if (snap.exists()) {
          setSupervisorTrainingProgress({
            uid: snap.id,
            ...(snap.data() as Omit<SupervisorTrainingProgress, 'uid'>),
          });
        } else {
          setSupervisorTrainingProgress(null);
        }
        setSupervisorTrainingLoaded(true);
      },
      (error) => {
        setSupervisorTrainingLoaded(true);
        handleFirestoreError(error, OperationType.GET, trainingPath);
      },
    );

    return () => {
      unsubRecruits();
      unsubRefs();
      unsubFunnel();
      unsubSupLedger();
      unsubSupPayouts();
      unsubSupNotifs();
      unsubTrainingProgress();
    };
  }, [authReady, firebaseUser?.uid, hasConfirmedSupervisorAccount]);

  // Admin-scoped live data & first-time settings bootstrap
  useEffect(() => {
    if (!authReady || !firebaseUser || !isAdmin || !isPrimaryAdminUser(firebaseUser)) {
      setPrivateSettings(DEFAULT_PRIVATE_SETTINGS);
      setAllOrders([]);
      setAllPartners([]);
      setAllSupervisors([]);
      setAllSupervisorPublic([]);
      setAllSupervisorInvites([]);
      setAllRecruitmentReferrals([]);
      setAllRecruitmentAttempts([]);
      setAllFunnelEvents([]);
      setAllLedger([]);
      setAllPayouts([]);
      setAllRewardRequests([]);
      setAuditLogs([]);
      setAdminInviteVisits(0);
      setAllReviews([]);
      return;
    }

    // Bootstrap primary admin doc & missing settings docs once verified primary admin signs in
    void (async () => {
      try {
        const adminRef = doc(db, 'admins', firebaseUser.uid);
        const adminSnap = await getDoc(adminRef);
        if (!adminSnap.exists()) {
          await setDoc(adminRef, {
            uid: firebaseUser.uid,
            email: PRIMARY_ADMIN_EMAIL,
            role: 'admin',
            createdAt: serverTimestamp(),
          });
        }
        const pubRef = doc(db, 'systemSettings', 'public');
        const pubSnap = await getDoc(pubRef);
        if (!pubSnap.exists()) {
          await setDoc(pubRef, { ...DEFAULT_PUBLIC_SETTINGS, updatedAt: serverTimestamp() });
        }
        const progRef = doc(db, 'systemSettings', 'partnerProgram');
        const progSnap = await getDoc(progRef);
        if (!progSnap.exists()) {
          await setDoc(progRef, {
            ...DEFAULT_PARTNER_PROGRAM_SETTINGS,
            updatedAt: serverTimestamp(),
          });
        }
        const privRef = doc(db, 'systemSettings', 'private');
        const privSnap = await getDoc(privRef);
        if (!privSnap.exists()) {
          await setDoc(privRef, { ...DEFAULT_PRIVATE_SETTINGS, updatedAt: serverTimestamp() });
        }
      } catch (err) {
        console.error('Settings bootstrap error:', err);
      }
    })();

    const unsubPriv = onSnapshot(
      doc(db, 'systemSettings', 'private'),
      (snap) => {
        if (snap.exists()) {
          setPrivateSettings({
            ...DEFAULT_PRIVATE_SETTINGS,
            ...(snap.data() as Partial<PrivateSettings>),
          });
        }
      },
      (error) => handleFirestoreError(error, OperationType.GET, 'systemSettings/private'),
    );

    const unsubOrders = onSnapshot(
      query(collection(db, 'orders'), limit(300)),
      (snap) => {
        setAllOrders(
          sortByCreatedDesc(snap.docs.map((d) => ({ id: d.id, ...(d.data() as Omit<Order, 'id'>) }))),
        );
      },
      (error) => handleFirestoreError(error, OperationType.LIST, 'orders'),
    );

    const unsubPartners = onSnapshot(
      query(collection(db, 'salesPartners'), limit(300)),
      (snap) => {
        setAllPartners(
          sortByCreatedDesc(
            snap.docs.map((d) => ({ uid: d.id, ...(d.data() as Omit<SalesPartner, 'uid'>) })),
          ),
        );
      },
      (error) => handleFirestoreError(error, OperationType.LIST, 'salesPartners'),
    );

    const unsubSupervisors = onSnapshot(
      query(collection(db, 'recruitmentSupervisors'), limit(200)),
      (snap) => {
        setAllSupervisors(
          sortByCreatedDesc(
            snap.docs.map((d) => ({ uid: d.id, ...(d.data() as Omit<RecruitmentSupervisor, 'uid'>) })),
          ),
        );
      },
      (error) => handleFirestoreError(error, OperationType.LIST, 'recruitmentSupervisors'),
    );

    const unsubSupPub = onSnapshot(
      query(collection(db, 'supervisorPublic'), limit(200)),
      (snap) => {
        setAllSupervisorPublic(
          snap.docs.map((d) => ({ uid: d.id, ...(d.data() as Omit<SupervisorPublic, 'uid'>) })),
        );
      },
      (error) => handleFirestoreError(error, OperationType.LIST, 'supervisorPublic'),
    );

    const unsubRecruitRefs = onSnapshot(
      query(collection(db, 'recruitmentReferrals'), limit(300)),
      (snap) => {
        setAllRecruitmentReferrals(
          snap.docs.map((d) => ({ id: d.id, ...(d.data() as Omit<RecruitmentReferral, 'id'>) })),
        );
      },
      (error) => handleFirestoreError(error, OperationType.LIST, 'recruitmentReferrals'),
    );

    const unsubRecruitAttempts = onSnapshot(
      query(collection(db, 'recruitmentReferralAttempts'), limit(200)),
      (snap) => {
        setAllRecruitmentAttempts(
          sortByCreatedDesc(
            snap.docs.map((d) => ({ id: d.id, ...(d.data() as Omit<RecruitmentReferralAttempt, 'id'>) })),
          ),
        );
      },
      (error) => handleFirestoreError(error, OperationType.LIST, 'recruitmentReferralAttempts'),
    );

    const unsubAllFunnel = onSnapshot(
      query(collection(db, 'recruitmentFunnelEvents'), limit(500)),
      (snap) => {
        setAllFunnelEvents(
          snap.docs.map((d) => ({ id: d.id, ...(d.data() as Omit<RecruitmentFunnelEvent, 'id'>) })),
        );
      },
      (error) => handleFirestoreError(error, OperationType.LIST, 'recruitmentFunnelEvents'),
    );

    const unsubLedger = onSnapshot(
      query(collection(db, 'ledger'), limit(400)),
      (snap) => {
        setAllLedger(
          sortByCreatedDesc(
            snap.docs.map((d) => ({ id: d.id, ...(d.data() as Omit<LedgerEntry, 'id'>) })),
          ),
        );
      },
      (error) => handleFirestoreError(error, OperationType.LIST, 'ledger'),
    );

    const unsubPayouts = onSnapshot(
      query(collection(db, 'payoutRequests'), limit(200)),
      (snap) => {
        setAllPayouts(
          sortByCreatedDesc(
            snap.docs.map((d) => ({ id: d.id, ...(d.data() as Omit<PayoutRequest, 'id'>) })),
          ),
        );
      },
      (error) => handleFirestoreError(error, OperationType.LIST, 'payoutRequests'),
    );

    const unsubRewards = onSnapshot(
      query(collection(db, 'rewardRequests'), limit(200)),
      (snap) => {
        setAllRewardRequests(
          sortByCreatedDesc(
            snap.docs.map((d) => ({ id: d.id, ...(d.data() as Omit<RewardRequest, 'id'>) })),
          ),
        );
      },
      (error) => handleFirestoreError(error, OperationType.LIST, 'rewardRequests'),
    );

    const unsubAudit = onSnapshot(
      query(collection(db, 'auditLogs'), limit(150)),
      (snap) => {
        setAuditLogs(
          sortByCreatedDesc(
            snap.docs.map((d) => ({ id: d.id, ...(d.data() as Omit<AuditLog, 'id'>) })),
          ),
        );
      },
      (error) => handleFirestoreError(error, OperationType.LIST, 'auditLogs'),
    );

    const unsubSupInvites = onSnapshot(
      query(collection(db, 'supervisorInvites'), limit(150)),
      (snap) => {
        setAllSupervisorInvites(
          sortByCreatedDesc(
            snap.docs.map((d) => ({ id: d.id, ...(d.data() as Omit<SupervisorInvite, 'id'>) })),
          ),
        );
      },
      (error) => handleFirestoreError(error, OperationType.LIST, 'supervisorInvites'),
    );

    const unsubRecruitStats = onSnapshot(
      doc(db, 'recruitmentStats', 'adminInvite'),
      (snap) => {
        if (snap.exists()) {
          const v = (snap.data() as { adminInviteVisits?: number }).adminInviteVisits;
          setAdminInviteVisits(typeof v === 'number' ? v : 0);
        } else {
          setAdminInviteVisits(0);
        }
      },
      () => {
        // non-fatal if stat doc hasn't been created yet
      },
    );

    const unsubReviews = onSnapshot(
      query(collection(db, 'productReviews'), limit(150)),
      (snap) => {
        setAllReviews(
          sortByCreatedDesc(
            snap.docs.map((d) => ({
              id: d.id,
              ...(d.data() as Omit<ProductReview, 'id'>),
            })),
          ),
        );
      },
      (error) => handleFirestoreError(error, OperationType.LIST, 'productReviews'),
    );

    return () => {
      unsubPriv();
      unsubOrders();
      unsubPartners();
      unsubSupervisors();
      unsubSupPub();
      unsubSupInvites();
      unsubRecruitRefs();
      unsubRecruitAttempts();
      unsubAllFunnel();
      unsubLedger();
      unsubPayouts();
      unsubRewards();
      unsubAudit();
      unsubRecruitStats();
      unsubReviews();
    };
  }, [authReady, firebaseUser, isAdmin]);

  const signInWithGoogle = useCallback(
    async (options?: { allowRedirectFallback?: boolean }): Promise<User | null> => {
      try {
        const cred = await signInWithPopup(auth, googleProvider);
        return cred.user;
      } catch (err) {
        const code = (err as { code?: string })?.code ?? '';
        const msg = err instanceof Error ? err.message : '';
        const canUseRedirect =
          Boolean(options?.allowRedirectFallback) &&
          typeof window !== 'undefined' &&
          window.self === window.top &&
          (code === 'auth/popup-blocked' ||
            code === 'auth/operation-not-supported-in-this-environment' ||
            msg.includes('popup-blocked'));

        if (canUseRedirect) {
          const pendingInvite = getValidPendingSupervisorInviteIntent();
          if (pendingInvite) {
            savePendingSupervisorInviteIntent({
              ...pendingInvite,
              redirectPending: true,
            });
          }
          try {
            await signInWithRedirect(auth, googleProvider);
            return null;
          } catch {
            clearPendingSupervisorInviteIntent();
          }
        }

        if (
          code === 'auth/popup-closed-by-user' ||
          code === 'auth/cancelled-popup-request' ||
          msg.includes('popup-closed-by-user')
        ) {
          toast('انسدت نافذة تسجيل الدخول قبل ما يكتمل.', 'info');
        } else {
          toast('تعذّر تسجيل الدخول بحساب كوكل، حاولي مرة ثانية.', 'warn');
        }
        return null;
      }
    },
    [toast],
  );

  const logout = useCallback(async () => {
    clearPendingSupervisorInviteIntent();
    await signOut(auth);
    toast('تم تسجيل الخروج', 'info');
  }, [toast]);

  const resolvePartnerByRef = useCallback(async (refOrCode: string): Promise<PartnerPublic | null> => {
    const clean = refOrCode.trim();
    if (!clean) return null;
    try {
      // 1) Try direct UID get
      if (/^[a-zA-Z0-9_-]{6,128}$/.test(clean)) {
        const directSnap = await getDoc(doc(db, 'partnerPublic', clean));
        if (directSnap.exists()) {
          const data = directSnap.data() as Omit<PartnerPublic, 'uid'>;
          if (data.status === 'active') {
            return { uid: directSnap.id, ...data };
          }
        }
      }

      // 2) Try slug match (must include status == 'active' per Firestore rules)
      const slugSnap = await getDocs(
        query(
          collection(db, 'partnerPublic'),
          where('status', '==', 'active'),
          where('slug', '==', clean.toLowerCase()),
          limit(1),
        ),
      );
      if (!slugSnap.empty) {
        const d = slugSnap.docs[0];
        return { uid: d.id, ...(d.data() as Omit<PartnerPublic, 'uid'>) };
      }

      // 3) Try code match
      const codeSnap = await getDocs(
        query(
          collection(db, 'partnerPublic'),
          where('status', '==', 'active'),
          where('code', '==', clean.toUpperCase()),
          limit(1),
        ),
      );
      if (!codeSnap.empty) {
        const d = codeSnap.docs[0];
        return { uid: d.id, ...(d.data() as Omit<PartnerPublic, 'uid'>) };
      }

      return null;
    } catch {
      return null;
    }
  }, []);

  const captureInviteCode = useCallback(
    async (
      codeOrUid: string,
    ): Promise<{ partner: PartnerPublic | null; reason?: 'invalid' | 'self' | 'paused' }> => {
      const clean = codeOrUid.trim();
      if (!clean) return { partner: null, reason: 'invalid' };
      const resolved = await resolvePartnerByRef(clean);
      if (!resolved) {
        // Check if paused directly by UID when possible
        if (/^[a-zA-Z0-9_-]{6,128}$/.test(clean)) {
          try {
            const directSnap = await getDoc(doc(db, 'partnerPublic', clean));
            if (directSnap.exists() && (directSnap.data() as PartnerPublic).status === 'paused') {
              return { partner: null, reason: 'paused' };
            }
          } catch {
            // ignore
          }
        }
        return { partner: null, reason: 'invalid' };
      }
      if (auth.currentUser?.uid && resolved.uid === auth.currentUser.uid) {
        return { partner: null, reason: 'self' };
      }
      const stored = saveFirstValidInvite({
        inviterUid: resolved.uid,
        inviteCode: resolved.code || clean,
        attributionDays: publicSettings.attributionDays,
      });
      if (stored) {
        setPendingInviteUid(stored.inviterUid);
      }
      return { partner: resolved };
    },
    [publicSettings.attributionDays, resolvePartnerByRef],
  );

  const registerVisit = useCallback(async (partnerUid: string) => {
    if (!partnerUid || !shouldRecordDedupedClick('store', partnerUid)) return;
    try {
      await updateDoc(doc(db, 'partnerPublic', partnerUid), {
        visits: increment(1),
        updatedAt: serverTimestamp(),
      });
    } catch {
      // non-fatal if partner paused/offline
    }
  }, []);

  const registerInviteVisit = useCallback(async (partnerUid: string) => {
    if (!partnerUid || !shouldRecordDedupedClick('invite', partnerUid)) return;
    try {
      await updateDoc(doc(db, 'partnerPublic', partnerUid), {
        inviteVisits: increment(1),
        updatedAt: serverTimestamp(),
      });
    } catch {
      // non-fatal if partner paused/offline
    }
  }, []);

  const registerAdminInviteVisit = useCallback(async () => {
    if (!shouldRecordDedupedClick('invite', 'admin_direct')) return;
    const statsRef = doc(db, 'recruitmentStats', 'adminInvite');
    try {
      await updateDoc(statsRef, {
        adminInviteVisits: increment(1),
        updatedAt: serverTimestamp(),
      });
    } catch {
      try {
        await setDoc(statsRef, {
          adminInviteVisits: 1,
          updatedAt: serverTimestamp(),
        });
      } catch {
        // non-fatal
      }
    }
  }, []);

  const recordRecruitmentFunnelEvent = useCallback(
    async (params: {
      supervisorUid: string;
      stage: RecruitmentFunnelStage;
      partnerUid?: string | null;
      actorKey?: string;
    }) => {
      const supUid = params.supervisorUid?.trim();
      if (!supUid) return;
      const rawActor = params.actorKey || params.partnerUid || getOrCreateRecruitActorKey();
      const safeActor = rawActor.replace(/[^a-zA-Z0-9_-]/g, '_').slice(0, 64) || 'anon';
      const safeSup = supUid.replace(/[^a-zA-Z0-9_-]/g, '_').slice(0, 40);
      const eventId = `evt_${safeActor}_${params.stage}_${safeSup}`.slice(0, 128);

      if (recordedFunnelKeysRef.current.has(eventId)) return;
      try {
        if (localStorage.getItem(`lb3_funnel_${eventId}`) === '1') {
          recordedFunnelKeysRef.current.add(eventId);
          return;
        }
      } catch {
        // ignore storage access issues
      }

      recordedFunnelKeysRef.current.add(eventId);
      try {
        await setDoc(doc(db, 'recruitmentFunnelEvents', eventId), {
          supervisorUid: supUid,
          stage: params.stage,
          actorKey: safeActor,
          partnerUid: params.partnerUid ?? null,
          createdAt: serverTimestamp(),
        });
        try {
          localStorage.setItem(`lb3_funnel_${eventId}`, '1');
        } catch {
          // ignore
        }
      } catch {
        // Non-fatal if deterministic event doc already exists
      }
    },
    [],
  );

  const registerSupervisorVisit = useCallback(async (supervisorUid: string) => {
    if (!supervisorUid || !shouldRecordDedupedClick('supervisor', supervisorUid)) return;
    try {
      await updateDoc(doc(db, 'supervisorPublic', supervisorUid), {
        linkVisits: increment(1),
        updatedAt: serverTimestamp(),
      });
    } catch {
      // non-fatal if paused/disabled/offline
    }
  }, []);

  const resolveSupervisorByRef = useCallback(async (codeOrUid: string): Promise<SupervisorPublic | null> => {
    const clean = codeOrUid.trim();
    if (!clean) return null;
    try {
      if (/^[a-zA-Z0-9_-]{6,128}$/.test(clean)) {
        const directSnap = await getDoc(doc(db, 'supervisorPublic', clean));
        if (directSnap.exists()) {
          return {
            uid: directSnap.id,
            ...(directSnap.data() as Omit<SupervisorPublic, 'uid'>),
          };
        }
      }
      const codeSnap = await getDocs(
        query(
          collection(db, 'supervisorPublic'),
          where('status', '==', 'active'),
          where('code', '==', clean.toUpperCase()),
          limit(1),
        ),
      );
      if (!codeSnap.empty) {
        const d = codeSnap.docs[0];
        return { uid: d.id, ...(d.data() as Omit<SupervisorPublic, 'uid'>) };
      }
      return null;
    } catch {
      return null;
    }
  }, []);

  const captureSupervisorLink = useCallback(
    async (
      codeOrUid: string,
    ): Promise<{
      supervisor: SupervisorPublic | null;
      reason?: RecruitmentReferralAttempt['reason'];
    }> => {
      const clean = codeOrUid.trim();
      if (!clean) return { supervisor: null, reason: 'not_found' };

      const candidate = await resolveSupervisorByRef(clean);
      const existingSup = getValidStoredSupervisorReferral();
      const existingL1Invite = getValidStoredInvite();
      const existingAttributionUid =
        existingSup?.supervisorUid ?? (existingL1Invite ? existingL1Invite.inviterUid : null);

      const outcome = resolveSupervisorAttributionOutcome({
        candidate,
        currentUserUid: auth.currentUser?.uid ?? null,
        hasExistingPartnerAccount: Boolean(partnerAccount),
        existingPartnerAttributionUid: existingAttributionUid,
      });

      if (!outcome.accepted) {
        try {
          await setDoc(doc(db, 'recruitmentReferralAttempts', makeId('att')), {
            supervisorUid: candidate?.uid ?? null,
            supervisorCode: (candidate?.code || clean).slice(0, 60),
            candidateUid: auth.currentUser?.uid ?? null,
            candidateEmail: auth.currentUser?.email ?? null,
            reason: outcome.reason,
            existingSupervisorUid: existingSup?.supervisorUid ?? null,
            createdAt: serverTimestamp(),
          });
        } catch {
          // non-fatal audit attempt log
        }
        return { supervisor: candidate, reason: outcome.reason };
      }

      const saved = saveFirstValidSupervisorReferral({
        supervisorUid: outcome.supervisor.uid,
        supervisorCode: outcome.supervisor.code,
        attributionDays: partnerSettings.supervisorAttributionDays ?? 30,
      });
      if (saved) {
        setPendingSupervisorUid(saved.supervisorUid);
        setPendingSupervisorCode(saved.supervisorCode);
      }

      void registerSupervisorVisit(outcome.supervisor.uid);
      void recordRecruitmentFunnelEvent({
        supervisorUid: outcome.supervisor.uid,
        stage: 'link_open',
      });
      return { supervisor: outcome.supervisor };
    },
    [
      partnerAccount,
      partnerSettings.supervisorAttributionDays,
      recordRecruitmentFunnelEvent,
      registerSupervisorVisit,
      resolveSupervisorByRef,
    ],
  );

  const captureStoreReferral = useCallback(
    async (refOrCode: string): Promise<PartnerPublic | null> => {
      const resolved = await resolvePartnerByRef(refOrCode);
      if (!resolved || resolved.status !== 'active') return null;

      const existingRef = getValidStoredReferral();
      const saved = saveFirstValidReferral({
        partnerUid: resolved.uid,
        refCode: resolved.slug || resolved.code,
        attributionDays: publicSettings.attributionDays,
      });

      if (!existingRef && saved) {
        void registerVisit(resolved.uid);
        return resolved;
      }

      if (saved && saved.partnerUid !== resolved.uid) {
        // First Valid Referral wins: keep original active partner
        const origSnap = await resolvePartnerByRef(saved.partnerUid);
        if (origSnap && origSnap.status === 'active') {
          return origSnap;
        }
        // Original partner no longer active — clear and save new valid one
        clearStoredReferral();
        const replaced = saveFirstValidReferral({
          partnerUid: resolved.uid,
          refCode: resolved.slug || resolved.code,
          attributionDays: publicSettings.attributionDays,
        });
        if (replaced) void registerVisit(resolved.uid);
        return resolved;
      }

      void registerVisit(resolved.uid);
      return resolved;
    },
    [publicSettings.attributionDays, registerVisit, resolvePartnerByRef],
  );

  const getActiveAttributionPartner = useCallback(async (): Promise<PartnerPublic | null> => {
    const stored = getValidStoredReferral();
    if (!stored) return null;
    const resolved = await resolvePartnerByRef(stored.partnerUid);
    if (!resolved || resolved.status !== 'active') {
      clearStoredReferral();
      return null;
    }
    return resolved;
  }, [resolvePartnerByRef]);

  const completePartnerRegistration = useCallback(
    async (input: {
      displayName: string;
      phone: string;
      gov: string;
      referredByUid?: string | null;
      supervisorUid?: string | null;
      supervisorCode?: string | null;
    }): Promise<boolean> => {
      const user = auth.currentUser;
      if (!user) {
        toast('لازم تسجّلين بحساب كوكل بالأول.', 'warn');
        return false;
      }
      const cleanPhone = normalizeIraqiPhone(input.phone);
      const displayName = input.displayName.trim();
      const { slug, code } = buildSlugAndCode(displayName || user.email || 'partner', user.uid);

      const salesRef = doc(db, 'salesPartners', user.uid);
      const pubRef = doc(db, 'partnerPublic', user.uid);

      try {
        // Strict mutual role exclusivity: an existing Recruitment Supervisor cannot register as a SalesPartner
        const existingSupSnap = await getDoc(doc(db, 'recruitmentSupervisors', user.uid));
        if (existingSupSnap.exists()) {
          toast('هذا الحساب مخصّص كمشرف استقطاب ولا يمكن استخدامه كحساب مسوّقة مبيعات.', 'warn');
          return false;
        }

        // Prevent duplicate partner creation and never overwrite existing referredByUid/supervisorUid/balances
        const existingPartnerSnap = await getDoc(salesRef);
        if (existingPartnerSnap.exists()) {
          const batchExisting = writeBatch(db);
          batchExisting.update(salesRef, {
            displayName,
            phone: cleanPhone,
            gov: input.gov,
            updatedAt: serverTimestamp(),
          });
          batchExisting.update(pubRef, {
            displayName,
            gov: input.gov,
            updatedAt: serverTimestamp(),
          });
          await batchExisting.commit();
          clearStoredInvite();
          clearStoredSupervisorReferral();
          setPendingInviteUid(null);
          setPendingSupervisorUid(null);
          setPendingSupervisorCode(null);
          toast('تم استرجاع حسابج وتحديث البيانات الناقصة بدون تكرار.');
          return true;
        }
      } catch (err) {
        handleFirestoreError(err, OperationType.GET, `salesPartners/${user.uid}`);
      }

      // Check Supervisor Attribution first (mutually exclusive from partner L1 invite)
      let validSupervisorUid: string | null = null;
      let validSupervisorCode: string | null = null;
      const storedSup = getValidStoredSupervisorReferral();
      const candidateSupUid =
        input.supervisorUid ?? pendingSupervisorUid ?? storedSup?.supervisorUid ?? null;

      if (candidateSupUid && candidateSupUid !== user.uid) {
        try {
          const supSnap = await getDoc(doc(db, 'supervisorPublic', candidateSupUid));
          if (supSnap.exists()) {
            const supData = supSnap.data() as SupervisorPublic;
            if (supData.status === 'active' && supData.linkActive) {
              validSupervisorUid = candidateSupUid;
              validSupervisorCode = input.supervisorCode || supData.code || storedSup?.supervisorCode || null;
            }
          }
        } catch {
          validSupervisorUid = null;
        }
      }

      // Only resolve L1 inviter if NO valid supervisor attribution exists (Anti-Stacking Rule)
      let validInviter: string | null = null;
      if (!validSupervisorUid) {
        const candidateInviter = input.referredByUid ?? pendingInviteUid ?? getValidStoredInvite()?.inviterUid;
        if (candidateInviter && candidateInviter !== user.uid) {
          try {
            const inviterSnap = await getDoc(doc(db, 'partnerPublic', candidateInviter));
            if (inviterSnap.exists() && (inviterSnap.data() as PartnerPublic).status === 'active') {
              validInviter = candidateInviter;
            }
          } catch {
            validInviter = null;
          }
        }
      }

      const batch = writeBatch(db);

      batch.set(salesRef, {
        uid: user.uid,
        displayName,
        email: user.email ?? '',
        phone: cleanPhone,
        gov: input.gov,
        avatar: user.photoURL ?? '',
        slug,
        code,
        referredByUid: validInviter,
        supervisorUid: validSupervisorUid,
        supervisorCode: validSupervisorCode,
        status: 'active',
        role: 'partner',
        visits: 0,
        inviteVisits: 0,
        onboardingCompleted: false,
        balanceDue: 0,
        balancePending: 0,
        balancePaid: 0,
        pointsBalance: 0,
        rewardClaimedTotal: 0,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });

      batch.set(pubRef, {
        uid: user.uid,
        displayName,
        slug,
        code,
        gov: input.gov,
        avatar: user.photoURL ?? '',
        status: 'active',
        referredByUid: validInviter,
        supervisorUid: validSupervisorUid,
        supervisorCode: validSupervisorCode,
        supervisorDeliveredCount: 0,
        supervisorEarnedTotal: 0,
        visits: 0,
        inviteVisits: 0,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });

      if (validSupervisorUid && validSupervisorCode) {
        batch.set(doc(db, 'recruitmentReferrals', user.uid), {
          partnerUid: user.uid,
          partnerName: displayName,
          supervisorUid: validSupervisorUid,
          supervisorCode: validSupervisorCode,
          source: 'link',
          overrideReason: null,
          assignedBy: null,
          joinedAt: serverTimestamp(),
          updatedAt: serverTimestamp(),
        });
        batch.set(doc(db, 'notifications', `notif_sup_join_${user.uid}`), {
          partnerId: validSupervisorUid,
          type: 'supervisor_recruit_joined',
          title: 'انضمت شريكة مبيعات جديدة من رابطج',
          body: `${displayName} أكملت التسجيل وتم ربطها مباشرة بحساب الاستقطاب الخاص بيج.`,
          linkTo: '/supervisor/team',
          eventKey: `sup_join_${user.uid}`,
          read: false,
          createdAt: serverTimestamp(),
        });
      } else if (validInviter) {
        batch.set(doc(db, 'notifications', `notif_join_${user.uid}`), {
          partnerId: validInviter,
          type: 'team_join',
          title: 'انضمت مسوّقة جديدة لفريقج',
          body: `${displayName} سجّلت بحساب شريكة مبيعات من رابط دعوتج المباشر.`,
          linkTo: '/partner/team',
          eventKey: `join_${user.uid}`,
          read: false,
          createdAt: serverTimestamp(),
        });
      }

      try {
        await batch.commit();
        if (validSupervisorUid) {
          void recordRecruitmentFunnelEvent({
            supervisorUid: validSupervisorUid,
            stage: 'signup_complete',
            partnerUid: user.uid,
            actorKey: user.uid,
          });
        }
        clearStoredInvite();
        clearStoredSupervisorReferral();
        setPendingInviteUid(null);
        setPendingSupervisorUid(null);
        setPendingSupervisorCode(null);
        toast('أهلاً بيج! انفتح حساب شريكة المبيعات بنجاح.');
        return true;
      } catch (err) {
        handleFirestoreError(err, OperationType.WRITE, `salesPartners/${user.uid}`);
      }
    },
    [pendingInviteUid, pendingSupervisorUid, recordRecruitmentFunnelEvent, toast],
  );

  const updatePartnerProfile = useCallback(
    async (input: { displayName: string; phone: string; gov: string }): Promise<boolean> => {
      const user = auth.currentUser;
      if (!user) return false;
      const displayName = input.displayName.trim();
      const phone = normalizeIraqiPhone(input.phone);

      const batch = writeBatch(db);
      batch.update(doc(db, 'salesPartners', user.uid), {
        displayName,
        phone,
        gov: input.gov,
        updatedAt: serverTimestamp(),
      });
      batch.update(doc(db, 'partnerPublic', user.uid), {
        displayName,
        gov: input.gov,
        updatedAt: serverTimestamp(),
      });

      try {
        await batch.commit();
        toast('انحفظت بيانات حسابج بنجاح.');
        return true;
      } catch (err) {
        handleFirestoreError(err, OperationType.UPDATE, `salesPartners/${user.uid}`);
      }
    },
    [toast],
  );

  const markOnboardingCompleted = useCallback(async () => {
    const user = auth.currentUser;
    if (!user) return;
    try {
      localStorage.setItem(`${TOUR_DONE_PREFIX}${user.uid}`, '1');
    } catch {
      // ignore
    }
    try {
      await updateDoc(doc(db, 'salesPartners', user.uid), {
        onboardingCompleted: true,
        updatedAt: serverTimestamp(),
      });
    } catch {
      // ignore non-fatal rule sync edge
    }
  }, []);

  const markChecklistAction = useCallback((actionKey: string) => {
    const uid = auth.currentUser?.uid;
    if (!uid || !actionKey) return;
    setChecklistFlags((prev) => {
      if (prev[actionKey]) return prev;
      const next = { ...prev, [actionKey]: true };
      try {
        localStorage.setItem(`${CHECKLIST_PREFIX}${uid}`, JSON.stringify(next));
      } catch {
        // ignore
      }
      return next;
    });
  }, []);

  const toggleChecklistAction = useCallback((actionKey: string) => {
    const uid = auth.currentUser?.uid;
    if (!uid || !actionKey) return;
    setChecklistFlags((prev) => {
      const next = { ...prev, [actionKey]: !prev[actionKey] };
      try {
        localStorage.setItem(`${CHECKLIST_PREFIX}${uid}`, JSON.stringify(next));
      } catch {
        // ignore
      }
      return next;
    });
  }, []);

  const markNotificationRead = useCallback(async (notificationId: string) => {
    if (!notificationId || notificationId.startsWith('live_')) return;
    try {
      await updateDoc(doc(db, 'notifications', notificationId), { read: true });
    } catch {
      // non-fatal
    }
  }, []);

  const markAllNotificationsRead = useCallback(async () => {
    const unread = partnerNotifications.filter((n) => !n.read && !n.id.startsWith('live_'));
    if (unread.length === 0) return;
    try {
      const batch = writeBatch(db);
      unread.slice(0, 40).forEach((item) => {
        batch.update(doc(db, 'notifications', item.id), { read: true });
      });
      await batch.commit();
    } catch {
      // non-fatal
    }
  }, [partnerNotifications]);

  const markAllSupervisorNotificationsRead = useCallback(async () => {
    const unread = supervisorNotifications.filter((n) => !n.read && !n.id.startsWith('live_'));
    if (unread.length === 0) return;
    try {
      const batch = writeBatch(db);
      unread.slice(0, 40).forEach((item) => {
        batch.update(doc(db, 'notifications', item.id), { read: true });
      });
      await batch.commit();
    } catch {
      // non-fatal
    }
  }, [supervisorNotifications]);

  const submitOrder = useCallback(
    async (input: NewOrderInput): Promise<SubmittedOrderSummary | null> => {
      if (typeof navigator !== 'undefined' && navigator.onLine === false) {
        throw new OrderOfflineError();
      }
      let effectiveSettings = publicSettings;
      try {
        const settingsSnap = await withOrderTimeout(getDoc(doc(db, 'systemSettings', 'public')), 10000);
        if (settingsSnap.exists()) {
          const data = settingsSnap.data() as Partial<PublicSettings>;
          effectiveSettings = {
            ...DEFAULT_PUBLIC_SETTINGS,
            ...data,
            specs: {
              ...DEFAULT_PUBLIC_SETTINGS.specs,
              ...(data.specs ?? {}),
            },
            faqs:
              Array.isArray(data.faqs) && data.faqs.length > 0
                ? data.faqs
                : DEFAULT_PUBLIC_SETTINGS.faqs,
          };
        }
      } catch (err) {
        if (isUncertainOrderError(err)) {
          handleFirestoreError(err, OperationType.GET, 'systemSettings/public');
        }
      }

      if (!effectiveSettings.productAvailable) {
        throw new Error('الجهاز غير متوفر للطلب حالياً.');
      }

      const fallbackTokens = createOrderAttemptTokens();
      const orderId =
        input.clientOrderId && isValidFirestoreIdFormat(input.clientOrderId)
          ? input.clientOrderId
          : fallbackTokens.orderId;
      const orderCode =
        input.clientOrderCode && input.clientOrderCode.trim().length >= 4
          ? clampText(input.clientOrderCode, 40)
          : fallbackTokens.orderCode;
      const clientRequestId =
        input.clientRequestId && input.clientRequestId.trim().length >= 6
          ? clampText(input.clientRequestId, 80)
          : fallbackTokens.clientRequestId;

      const pricing = calcOrderTotalAmount(input.qty, input.gov, effectiveSettings);
      const cleanPhone = normalizeIraqiPhone(input.customerPhone);
      const cleanAlt = input.altPhone ? normalizeIraqiPhone(input.altPhone) : null;

      let partnerId = input.partnerId;
      let inviterUid = input.inviterUid;
      let supervisorUid: string | null = input.supervisorUid ?? null;
      let sourceType = input.sourceType;
      let sourceLabel = input.sourceLabel;
      let sourceCode = input.sourceCode;

      if (partnerId) {
        try {
          const pSnap = await withOrderTimeout(getDoc(doc(db, 'partnerPublic', partnerId)), 10000);
          if (pSnap.exists() && (pSnap.data() as PartnerPublic).status === 'active') {
            const pData = pSnap.data() as PartnerPublic;
            supervisorUid = pData.supervisorUid ?? null;
            inviterUid = supervisorUid ? null : (pData.referredByUid ?? null);
          } else {
            partnerId = null;
            inviterUid = null;
            supervisorUid = null;
            sourceType = 'website';
            sourceLabel = ORDER_SOURCES.website.label;
            sourceCode = 'DIRECT';
            clearStoredReferral();
          }
        } catch (err) {
          if (isUncertainOrderError(err)) {
            handleFirestoreError(err, OperationType.GET, `partnerPublic/${partnerId}`);
          }
          partnerId = null;
          inviterUid = null;
          supervisorUid = null;
          sourceType = 'website';
          sourceLabel = ORDER_SOURCES.website.label;
          sourceCode = 'DIRECT';
        }
      } else {
        inviterUid = null;
        supervisorUid = null;
      }

      const safeSourceLabel = clampText(sourceLabel || ORDER_SOURCES.website.label, 160) || ORDER_SOURCES.website.label;
      const safeSourceCode = clampText(sourceCode || 'DIRECT', 60) || 'DIRECT';

      const payload = {
        orderCode,
        customerName: clampText(input.customerName, 120),
        customerPhone: cleanPhone,
        altPhone: cleanAlt || null,
        gov: clampText(input.gov, 60),
        area: clampText(input.area, 100),
        landmark: clampText(input.landmark, 240),
        note: input.note?.trim() ? clampText(input.note, 400) : null,
        qty: Math.max(1, Math.min(5, Math.round(input.qty))),
        unitPrice: pricing.unitPrice,
        shippingFee: pricing.shippingFee,
        totalAmount: pricing.totalAmount,
        status: 'new' as const,
        sourceType,
        sourceLabel: safeSourceLabel,
        sourceCode: safeSourceCode,
        partnerId,
        inviterUid,
        supervisorUid,
        isManualOrder: false,
        createdByUid: null,
        createdByName: null,
        statusHistory: [
          {
            status: 'new' as const,
            at: new Date().toISOString(),
            by: 'المتجر الإلكتروني',
            note: null,
          },
        ],
        commissionSettled: false,
        settledPersonalAmount: 0,
        settledTeamAmount: 0,
        settledSupervisorAmount: 0,
        pointsAwarded: 0,
        clientRequestId,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      };

      try {
        await withOrderTimeout(setDoc(doc(db, 'orders', orderId), payload), 18000);
        if (supervisorUid && partnerId) {
          void recordRecruitmentFunnelEvent({
            supervisorUid,
            stage: 'first_order_created',
            partnerUid: partnerId,
            actorKey: partnerId,
          });
        }
        const summary: SubmittedOrderSummary = {
          id: orderId,
          orderCode,
          customerName: payload.customerName,
          customerPhone: payload.customerPhone,
          gov: payload.gov,
          area: payload.area,
          landmark: payload.landmark,
          qty: payload.qty,
          unitPrice: payload.unitPrice,
          shippingFee: payload.shippingFee,
          totalAmount: payload.totalAmount,
          deliveryDays: effectiveSettings.deliveryDays,
          createdAtIso: new Date().toISOString(),
        };
        try {
          sessionStorage.setItem(`${ORDER_SUMMARY_PREFIX}${orderId}`, JSON.stringify(summary));
        } catch {
          // ignore
        }
        return summary;
      } catch (err) {
        handleFirestoreError(err, OperationType.CREATE, `orders/${orderId}`);
      }
    },
    [publicSettings, recordRecruitmentFunnelEvent],
  );

  const submitManualOrder = useCallback(
    async (input: ManualOrderInput): Promise<SubmittedOrderSummary | null> => {
      if (manualOrderLockRef.current) {
        throw new Error('دا نسجّل الطلب حالياً، لحظة واحدة.');
      }
      if (typeof navigator !== 'undefined' && navigator.onLine === false) {
        throw new OrderOfflineError();
      }
      if (!firebaseUser || !partnerAccount) {
        throw new Error('لازم تدخلين بحساب شريكة المبيعات أولاً.');
      }
      if (firebaseUser.emailVerified !== true) {
        throw new Error('حساب Google غير موثق البريد الإلكتروني، سجّلي الخروج وأعيدي الدخول بحساب موثق.');
      }
      if (partnerAccount.status !== 'active') {
        throw new Error('حسابج موقوف مؤقتاً من الإدارة، ما تكدرين تضيفين طلب يدوي حالياً.');
      }

      const check = validateManualOrderInput(input);
      if (!check.valid) {
        const firstErr = Object.values(check.errors)[0];
        throw new Error(firstErr ?? 'تأكدي من صحة بيانات الطلب.');
      }

      manualOrderLockRef.current = true;
      const fallbackTokens = createOrderAttemptTokens();
      const orderId =
        input.clientOrderId && isValidFirestoreIdFormat(input.clientOrderId)
          ? input.clientOrderId
          : fallbackTokens.orderId;
      const orderCode =
        input.clientOrderCode && input.clientOrderCode.trim().length >= 4
          ? clampText(input.clientOrderCode, 40)
          : fallbackTokens.orderCode;
      const clientRequestId =
        input.clientRequestId && input.clientRequestId.trim().length >= 6
          ? clampText(input.clientRequestId, 80)
          : fallbackTokens.clientRequestId;

      try {
        let effectiveSettings = publicSettings;
        try {
          const settingsSnap = await withOrderTimeout(getDoc(doc(db, 'systemSettings', 'public')), 10000);
          if (settingsSnap.exists()) {
            const data = settingsSnap.data() as Partial<PublicSettings>;
            effectiveSettings = {
              ...DEFAULT_PUBLIC_SETTINGS,
              ...data,
              specs: {
                ...DEFAULT_PUBLIC_SETTINGS.specs,
                ...(data.specs ?? {}),
              },
              faqs:
                Array.isArray(data.faqs) && data.faqs.length > 0
                  ? data.faqs
                  : DEFAULT_PUBLIC_SETTINGS.faqs,
            };
          }
        } catch (err) {
          if (isUncertainOrderError(err)) {
            handleFirestoreError(err, OperationType.GET, 'systemSettings/public');
          }
        }

        if (!effectiveSettings.productAvailable) {
          throw new Error('الجهاز غير متوفر للطلب حالياً.');
        }

        // Idempotent retry check: if the previous uncertain attempt actually landed on the server, return it instead of duplicating
        if (input.isRetry) {
          try {
            const existingOrderSnap = await withOrderTimeout(getDoc(doc(db, 'orders', orderId)), 8000);
            if (existingOrderSnap.exists()) {
              const existingOrder = existingOrderSnap.data() as Omit<Order, 'id'>;
              const existingSummary: SubmittedOrderSummary = {
                id: existingOrderSnap.id,
                orderCode: existingOrder.orderCode,
                customerName: existingOrder.customerName,
                customerPhone: existingOrder.customerPhone,
                gov: existingOrder.gov,
                area: existingOrder.area,
                landmark: existingOrder.landmark,
                qty: existingOrder.qty,
                unitPrice: existingOrder.unitPrice,
                shippingFee: existingOrder.shippingFee,
                totalAmount: existingOrder.totalAmount,
                deliveryDays: effectiveSettings.deliveryDays,
                createdAtIso: normalizeDateValue(existingOrder.createdAt).toISOString(),
              };
              toast(`الطلب اليدوي (${existingOrder.orderCode}) محفوظ مسبقاً بدون تكرار.`);
              return existingSummary;
            }
          } catch {
            // Expected permission-denied when the document does not exist yet
          }
        }

        let safeSupervisorUid: string | null = partnerAccount.supervisorUid ?? null;
        let safeInviterUid = safeSupervisorUid ? null : (partnerAccount.referredByUid ?? null);
        try {
          const partnerSnap = await withOrderTimeout(getDoc(doc(db, 'salesPartners', firebaseUser.uid)), 10000);
          if (partnerSnap.exists()) {
            const pData = partnerSnap.data() as SalesPartner;
            if (pData.status !== 'active') {
              throw new Error('حسابج موقوف مؤقتاً من الإدارة، ما تكدرين تضيفين طلب يدوي حالياً.');
            }
            safeSupervisorUid = pData.supervisorUid ?? null;
            safeInviterUid = safeSupervisorUid ? null : (pData.referredByUid ?? null);
          }
        } catch (err) {
          if (err instanceof Error && /[\u0600-\u06FF]/.test(err.message)) {
            throw err;
          }
          if (isUncertainOrderError(err)) {
            handleFirestoreError(err, OperationType.GET, `salesPartners/${firebaseUser.uid}`);
          }
        }

        const qty = Math.max(1, Math.min(5, Math.round(input.qty)));
        const pricing = calcOrderTotalAmount(qty, input.gov.trim(), effectiveSettings);
        const nowIso = new Date().toISOString();
        const partnerDisplayName =
          clampText(partnerAccount.displayName || partnerAccount.email || 'شريكة المبيعات', 120) ||
          'شريكة المبيعات';
        const partnerCode = clampText(partnerAccount.code || 'PARTNER', 60) || 'PARTNER';

        const initialHistory: OrderStatusHistoryEntry[] = [
          {
            status: 'new',
            at: nowIso,
            by: partnerDisplayName,
            note: 'طلب يدوي مسجّل من حساب الشريكة',
          },
        ];

        const payload = {
          orderCode,
          customerName: clampText(input.customerName, 120),
          customerPhone: check.normalizedPhone,
          altPhone: check.normalizedAltPhone || null,
          gov: clampText(input.gov, 60),
          area: clampText(input.area, 100),
          landmark: clampText(input.landmark, 240),
          note: input.note?.trim() ? clampText(input.note, 400) : null,
          qty,
          unitPrice: pricing.unitPrice,
          shippingFee: pricing.shippingFee,
          totalAmount: pricing.totalAmount,
          status: 'new' as const,
          sourceType: 'manual_partner' as const,
          sourceLabel: clampText(partnerDisplayName, 160),
          sourceCode: partnerCode,
          partnerId: firebaseUser.uid,
          inviterUid: safeInviterUid,
          supervisorUid: safeSupervisorUid,
          isManualOrder: true,
          createdByUid: firebaseUser.uid,
          createdByName: partnerDisplayName,
          statusHistory: initialHistory,
          commissionSettled: false,
          settledPersonalAmount: 0,
          settledTeamAmount: 0,
          settledSupervisorAmount: 0,
          pointsAwarded: 0,
          clientRequestId,
          createdAt: serverTimestamp(),
          updatedAt: serverTimestamp(),
        };

        await withOrderTimeout(setDoc(doc(db, 'orders', orderId), payload), 18000);
        if (safeSupervisorUid) {
          void recordRecruitmentFunnelEvent({
            supervisorUid: safeSupervisorUid,
            stage: 'first_order_created',
            partnerUid: firebaseUser.uid,
            actorKey: firebaseUser.uid,
          });
        }
        toast(`اتسجّل الطلب اليدوي (${orderCode}) وظهر فوراً عند الإدارة.`);

        return {
          id: orderId,
          orderCode,
          customerName: payload.customerName,
          customerPhone: payload.customerPhone,
          gov: payload.gov,
          area: payload.area,
          landmark: payload.landmark,
          qty: payload.qty,
          unitPrice: payload.unitPrice,
          shippingFee: payload.shippingFee,
          totalAmount: payload.totalAmount,
          deliveryDays: effectiveSettings.deliveryDays,
          createdAtIso: nowIso,
        };
      } catch (err) {
        if (err instanceof Error && /[\u0600-\u06FF]/.test(err.message) && !err.message.trim().startsWith('{')) {
          throw err;
        }
        handleFirestoreError(err, OperationType.CREATE, `orders/${orderId}`);
      } finally {
        manualOrderLockRef.current = false;
      }
    },
    [firebaseUser, partnerAccount, publicSettings, recordRecruitmentFunnelEvent, toast],
  );

  const getStoredOrderSummary = useCallback((orderId: string): SubmittedOrderSummary | null => {
    try {
      const raw = sessionStorage.getItem(`${ORDER_SUMMARY_PREFIX}${orderId}`);
      return raw ? (JSON.parse(raw) as SubmittedOrderSummary) : null;
    } catch {
      return null;
    }
  }, []);

  const requestMasterCardPayout = useCallback(
    async (input: { amount: number; cardHolder: string; cardNumber: string }): Promise<boolean> => {
      if (!firebaseUser || !partnerAccount) return false;
      if (partnerAccount.status !== 'active') {
        toast('حسابج موقوف مؤقتاً من الإدارة، ما تكدرين تطلبين سحب حالياً.', 'warn');
        return false;
      }

      const summary = calcPartnerPayoutSummary(partnerAccount, partnerPayouts);
      if (!Number.isFinite(input.amount) || input.amount <= 0) {
        toast('اكتبي مبلغ سحب صحيح أكبر من صفر.', 'warn');
        return false;
      }
      if (input.amount > summary.availableBalance) {
        toast('المبلغ المطلوب أكبر من رصيدج المتاح للسحب حالياً.', 'warn');
        return false;
      }

      const cardCheck = validateMasterCardInput({
        cardHolder: input.cardHolder,
        cardNumber: input.cardNumber,
      });
      if (!cardCheck.valid) {
        toast(cardCheck.error ?? 'تأكدي من بيانات الماستر كارد.', 'warn');
        return false;
      }

      const reqId = makeId('wd');
      try {
        await setDoc(doc(db, 'payoutRequests', reqId), {
          partnerId: firebaseUser.uid,
          partnerName: partnerAccount.displayName,
          recipientType: 'partner',
          amount: Math.round(input.amount),
          method: 'mastercard',
          cardHolder: cardCheck.cardHolder,
          cardLast4: cardCheck.cardLast4,
          maskedCard: cardCheck.maskedCard,
          status: 'قيد المراجعة',
          cardIssueFlag: false,
          createdAt: serverTimestamp(),
          updatedAt: serverTimestamp(),
        });
        toast('انرفع طلب السحب وداخل المراجعة من الإدارة.');
        return true;
      } catch (err) {
        handleFirestoreError(err, OperationType.CREATE, `payoutRequests/${reqId}`);
      }
    },
    [firebaseUser, partnerAccount, partnerPayouts, toast],
  );

  const requestSupervisorPayout = useCallback(
    async (input: { amount: number; cardHolder: string; cardNumber: string }): Promise<boolean> => {
      if (!firebaseUser || !supervisorAccount) return false;
      if (supervisorAccount.status !== 'active') {
        toast('حساب مشرف الاستقطاب موقوف مؤقتاً من الإدارة، لا يمكن طلب سحب حالياً.', 'warn');
        return false;
      }

      const summary = calcRecipientPayoutSummary(supervisorAccount, supervisorPayouts);
      if (!Number.isFinite(input.amount) || input.amount <= 0) {
        toast('اكتبي مبلغ سحب صحيح أكبر من صفر.', 'warn');
        return false;
      }
      if (input.amount > summary.availableBalance) {
        toast('المبلغ المطلوب أكبر من الرصيد المتاح للسحب في محفظة الاستقطاب.', 'warn');
        return false;
      }

      const cardCheck = validateMasterCardInput({
        cardHolder: input.cardHolder,
        cardNumber: input.cardNumber,
      });
      if (!cardCheck.valid) {
        toast(cardCheck.error ?? 'تأكد من بيانات الماستر كارد.', 'warn');
        return false;
      }

      const reqId = makeId('wdsup');
      try {
        await setDoc(doc(db, 'payoutRequests', reqId), {
          partnerId: firebaseUser.uid,
          partnerName: supervisorAccount.displayName,
          recipientType: 'supervisor',
          amount: Math.round(input.amount),
          method: 'mastercard',
          cardHolder: cardCheck.cardHolder,
          cardLast4: cardCheck.cardLast4,
          maskedCard: cardCheck.maskedCard,
          status: 'قيد المراجعة',
          cardIssueFlag: false,
          createdAt: serverTimestamp(),
          updatedAt: serverTimestamp(),
        });
        toast('انرفع طلب سحب أرباح الاستقطاب وداخل المراجعة من الإدارة.');
        return true;
      } catch (err) {
        handleFirestoreError(err, OperationType.CREATE, `payoutRequests/${reqId}`);
      }
    },
    [firebaseUser, supervisorAccount, supervisorPayouts, toast],
  );

  const correctPayoutCardDetails = useCallback(
    async (
      requestId: string,
      input: { cardHolder: string; cardNumber: string },
    ): Promise<boolean> => {
      if (!firebaseUser || !partnerAccount) return false;
      const existingReq = partnerPayouts.find((p) => p.id === requestId);
      if (!existingReq || !existingReq.cardIssueFlag || existingReq.status === 'تم التحويل') {
        toast('هذا الطلب ما متاح لتعديل البطاقة حالياً.', 'warn');
        return false;
      }

      if (existingReq.status === 'مرفوض') {
        const summary = calcPartnerPayoutSummary(partnerAccount, partnerPayouts);
        if (existingReq.amount > summary.availableBalance) {
          toast('الرصيد المتاح حالياً أقل من مبلغ هذا الطلب، ما ينكدر ينعاد تفعيله.', 'warn');
          return false;
        }
      }

      const cardCheck = validateMasterCardInput({
        cardHolder: input.cardHolder,
        cardNumber: input.cardNumber,
      });
      if (!cardCheck.valid) {
        toast(cardCheck.error ?? 'تأكدي من بيانات الماستر كارد.', 'warn');
        return false;
      }

      try {
        await updateDoc(doc(db, 'payoutRequests', requestId), {
          cardHolder: cardCheck.cardHolder,
          cardLast4: cardCheck.cardLast4,
          maskedCard: cardCheck.maskedCard,
          cardIssueFlag: false,
          cardCorrectionNote: null,
          cardUpdatedAt: serverTimestamp(),
          status: 'قيد المراجعة',
          updatedAt: serverTimestamp(),
        });
        toast('انحفظت بيانات البطاقة المصحّحة ورجع الطلب لقيد المراجعة.');
        return true;
      } catch (err) {
        handleFirestoreError(err, OperationType.UPDATE, `payoutRequests/${requestId}`);
      }
    },
    [firebaseUser, partnerAccount, partnerPayouts, toast],
  );

  const correctSupervisorPayoutCardDetails = useCallback(
    async (
      requestId: string,
      input: { cardHolder: string; cardNumber: string },
    ): Promise<boolean> => {
      if (!firebaseUser || !supervisorAccount) return false;
      const existingReq = supervisorPayouts.find((p) => p.id === requestId);
      if (!existingReq || !existingReq.cardIssueFlag || existingReq.status === 'تم التحويل') {
        toast('هذا الطلب غير متاح لتعديل البطاقة حالياً.', 'warn');
        return false;
      }

      if (existingReq.status === 'مرفوض') {
        const summary = calcRecipientPayoutSummary(supervisorAccount, supervisorPayouts);
        if (existingReq.amount > summary.availableBalance) {
          toast('الرصيد المتاح أقل من مبلغ هذا الطلب، لا يمكن إعادة تفعيله.', 'warn');
          return false;
        }
      }

      const cardCheck = validateMasterCardInput({
        cardHolder: input.cardHolder,
        cardNumber: input.cardNumber,
      });
      if (!cardCheck.valid) {
        toast(cardCheck.error ?? 'تأكد من بيانات الماستر كارد.', 'warn');
        return false;
      }

      try {
        await updateDoc(doc(db, 'payoutRequests', requestId), {
          cardHolder: cardCheck.cardHolder,
          cardLast4: cardCheck.cardLast4,
          maskedCard: cardCheck.maskedCard,
          cardIssueFlag: false,
          cardCorrectionNote: null,
          cardUpdatedAt: serverTimestamp(),
          status: 'قيد المراجعة',
          updatedAt: serverTimestamp(),
        });
        toast('تم حفظ بيانات البطاقة المصحّحة وإعادة الطلب للمراجعة.');
        return true;
      } catch (err) {
        handleFirestoreError(err, OperationType.UPDATE, `payoutRequests/${requestId}`);
      }
    },
    [firebaseUser, supervisorAccount, supervisorPayouts, toast],
  );

  const claimRewardTier = useCallback(
    async (tier: RewardTier): Promise<boolean> => {
      if (!firebaseUser || !partnerAccount) return false;
      if (partnerAccount.status !== 'active') {
        toast('حسابج موقوف مؤقتاً من الإدارة.', 'warn');
        return false;
      }

      const alreadyPending = partnerRewardRequests.some(
        (r) => r.status === 'pending' && r.tierPoints === tier.points,
      );
      if (alreadyPending) {
        toast('عندج طلب معلق بنفس فئة النقاط بانتظار موافقة الإدارة.', 'info');
        return false;
      }

      const pendingRewardsAmount = partnerRewardRequests
        .filter((r) => r.status === 'pending')
        .reduce((sum, r) => sum + r.rewardAmount, 0);

      const check = canClaimRewardTier({
        pointsBalance: partnerAccount.pointsBalance,
        rewardClaimedTotal: partnerAccount.rewardClaimedTotal,
        pendingRewardsAmount,
        tier,
        rewardCap: partnerSettings.rewardCap,
      });

      if (!check.allowed) {
        toast(check.reason ?? 'ما تكدرين تطلبين هاي المكافأة حالياً.', 'warn');
        return false;
      }

      const reqId = makeId('rew');
      try {
        await setDoc(doc(db, 'rewardRequests', reqId), {
          partnerId: firebaseUser.uid,
          partnerName: partnerAccount.displayName,
          tierPoints: tier.points,
          rewardAmount: tier.rewardAmount,
          status: 'pending',
          createdAt: serverTimestamp(),
          updatedAt: serverTimestamp(),
        });
        toast(`انرسل طلب ${tier.title} للإدارة للمراجعة والموافقة.`);
        return true;
      } catch (err) {
        handleFirestoreError(err, OperationType.CREATE, `rewardRequests/${reqId}`);
      }
    },
    [firebaseUser, partnerAccount, partnerRewardRequests, partnerSettings.rewardCap, toast],
  );

  const writeAudit = useCallback(
    (action: string, targetType: string, targetId: string, summary: string) => ({
      actorUid: auth.currentUser?.uid ?? 'admin',
      actorEmail: auth.currentUser?.email ?? null,
      action,
      targetType,
      targetId,
      summary,
      createdAt: serverTimestamp(),
    }),
    [],
  );

  const updateOrderStatus = useCallback(
    async (orderId: string, status: OrderStatus, adminNote?: string): Promise<boolean> => {
      if (!isAdmin) return false;
      const orderRef = doc(db, 'orders', orderId);

      try {
        await runTransaction(db, async (tx) => {
          const orderSnap = await tx.get(orderRef);
          if (!orderSnap.exists()) throw new Error('الطلب غير موجود');
          const order = { id: orderSnap.id, ...(orderSnap.data() as Omit<Order, 'id'>) };

          const partnerRef = order.partnerId ? doc(db, 'salesPartners', order.partnerId) : null;
          const partnerPubRef = order.partnerId ? doc(db, 'partnerPublic', order.partnerId) : null;
          const inviterRef = order.inviterUid ? doc(db, 'salesPartners', order.inviterUid) : null;
          const supervisorRef = order.supervisorUid
            ? doc(db, 'recruitmentSupervisors', order.supervisorUid)
            : null;

          const partnerSnap = partnerRef ? await tx.get(partnerRef) : null;
          const partnerPubSnap = partnerPubRef ? await tx.get(partnerPubRef) : null;
          const inviterSnap = inviterRef ? await tx.get(inviterRef) : null;
          const supervisorSnap = supervisorRef ? await tx.get(supervisorRef) : null;

          const prevHistory = Array.isArray(order.statusHistory) ? order.statusHistory : [];
          const nextHistoryEntry: OrderStatusHistoryEntry = {
            status,
            at: new Date().toISOString(),
            by: auth.currentUser?.email ?? 'admin',
            note: adminNote?.trim() || null,
          };
          const nextHistory = [...prevHistory, nextHistoryEntry].slice(-25);

          const orderPatch: Record<string, unknown> = {
            status,
            lastStatusBy: auth.currentUser?.email ?? 'admin',
            statusHistory: nextHistory,
            updatedAt: serverTimestamp(),
          };
          if (adminNote !== undefined) {
            orderPatch.adminNote = adminNote.trim() || null;
          }

          // Case 1: Settle once when transitioning to delivered
          if (status === 'delivered' && !order.commissionSettled) {
            const hasPartner = Boolean(partnerSnap?.exists());
            const supData = supervisorSnap?.exists()
              ? (supervisorSnap.data() as RecruitmentSupervisor)
              : null;
            const hasValidSupervisor = Boolean(
              order.supervisorUid && supData && supData.status === 'active',
            );
            const hasInviter = !order.supervisorUid && Boolean(inviterSnap?.exists());

            const {
              personalCommission,
              teamCommission,
              supervisorCommission,
              points,
            } = calcOrderCommissionsWithSupervisor({
              orderStatus: status,
              hasPartner,
              hasInviter,
              hasValidSupervisor,
              partnerSettings,
            });

            const appliedPersonal = hasPartner ? personalCommission : 0;
            const appliedTeam = hasPartner && hasInviter && !hasValidSupervisor ? teamCommission : 0;
            const appliedSupervisor = hasPartner && hasValidSupervisor ? supervisorCommission : 0;
            const appliedPoints = hasPartner ? points : 0;

            orderPatch.commissionSettled = true;
            orderPatch.settledPersonalAmount = appliedPersonal;
            orderPatch.settledTeamAmount = appliedTeam;
            orderPatch.settledSupervisorAmount = appliedSupervisor;
            orderPatch.pointsAwarded = appliedPoints;

            if (hasPartner && partnerRef && partnerSnap && order.partnerId) {
              const pData = partnerSnap.data() as SalesPartner;
              tx.update(partnerRef, {
                balanceDue: (pData.balanceDue ?? 0) + appliedPersonal,
                pointsBalance: (pData.pointsBalance ?? 0) + appliedPoints,
                updatedAt: serverTimestamp(),
              });
              tx.set(doc(db, 'ledger', `comm_${orderId}_personal`), {
                orderId,
                orderCode: order.orderCode,
                partnerId: order.partnerId,
                kind: 'personal_commission',
                amount: appliedPersonal,
                pointsDelta: appliedPoints,
                reason: `عمولة طلب مباشر رقم ${order.orderCode}`,
                status: 'credited',
                createdAt: serverTimestamp(),
              });
              tx.set(doc(db, 'notifications', `notif_deliv_${orderId}_p`), {
                partnerId: order.partnerId,
                type: 'commission_credited',
                title: `تحقّق طلب ناجح واستحقّت عمولتج`,
                body: `الطلب ${order.orderCode} اتسلّم وتحصّل — انضافت ${appliedPersonal.toLocaleString('en-US')} د.ع و ${appliedPoints} نقطة لمحفظتج.`,
                linkTo: '/partner/earnings',
                eventKey: `deliv_${orderId}_p`,
                read: false,
                createdAt: serverTimestamp(),
              });
            }

            if (appliedSupervisor > 0 && hasValidSupervisor && supervisorRef && supData && order.supervisorUid) {
              const partnerName =
                (partnerSnap?.data() as SalesPartner | undefined)?.displayName ?? null;
              tx.update(supervisorRef, {
                balanceDue: (supData.balanceDue ?? 0) + appliedSupervisor,
                deliveredOrdersCount: (supData.deliveredOrdersCount ?? 0) + 1,
                updatedAt: serverTimestamp(),
              });
              tx.set(doc(db, 'ledger', `comm_${orderId}_supervisor`), {
                orderId,
                orderCode: order.orderCode,
                partnerId: order.supervisorUid,
                sourcePartnerId: order.partnerId ?? null,
                sourcePartnerName: partnerName,
                orderQty: order.qty,
                orderGov: order.gov,
                kind: 'supervisor_commission',
                amount: appliedSupervisor,
                pointsDelta: 0,
                reason: `عمولة استقطاب مشرف — طلب ${order.orderCode}`,
                status: 'credited',
                createdAt: serverTimestamp(),
              });
              tx.set(doc(db, 'notifications', `notif_deliv_${orderId}_s`), {
                partnerId: order.supervisorUid,
                type: 'supervisor_commission_credited',
                title: `عمولة استقطاب من طلب ${order.orderCode}`,
                body: `أتمّت ${partnerName ?? 'شريكة مستقطبة'} تسليم طلب ناجح — انضافت ${appliedSupervisor.toLocaleString('en-US')} د.ع لمحفظة الاستقطاب.`,
                linkTo: '/supervisor/wallet',
                eventKey: `deliv_${orderId}_s`,
                read: false,
                createdAt: serverTimestamp(),
              });

              if (partnerPubRef && partnerPubSnap?.exists() && order.partnerId) {
                const pubData = partnerPubSnap.data() as PartnerPublic;
                const isFirstDelivery = !pubData.firstDeliveredAt;
                tx.update(partnerPubRef, {
                  supervisorDeliveredCount: (pubData.supervisorDeliveredCount ?? 0) + 1,
                  supervisorEarnedTotal: (pubData.supervisorEarnedTotal ?? 0) + appliedSupervisor,
                  firstDeliveredAt: pubData.firstDeliveredAt ?? serverTimestamp(),
                  lastActivityAt: serverTimestamp(),
                  updatedAt: serverTimestamp(),
                });
                if (isFirstDelivery) {
                  const safeActor = order.partnerId.replace(/[^a-zA-Z0-9_-]/g, '_').slice(0, 64);
                  const safeSup = order.supervisorUid.replace(/[^a-zA-Z0-9_-]/g, '_').slice(0, 40);
                  const evtId = `evt_${safeActor}_first_order_delivered_${safeSup}`.slice(0, 128);
                  tx.set(doc(db, 'recruitmentFunnelEvents', evtId), {
                    supervisorUid: order.supervisorUid,
                    stage: 'first_order_delivered',
                    actorKey: safeActor,
                    partnerUid: order.partnerId,
                    createdAt: serverTimestamp(),
                  });
                }
              }
            } else if (appliedTeam > 0 && hasInviter && inviterRef && inviterSnap && order.inviterUid) {
              const iData = inviterSnap.data() as SalesPartner;
              const partnerName =
                (partnerSnap?.data() as SalesPartner | undefined)?.displayName ?? null;
              tx.update(inviterRef, {
                balanceDue: (iData.balanceDue ?? 0) + appliedTeam,
                updatedAt: serverTimestamp(),
              });
              tx.set(doc(db, 'ledger', `comm_${orderId}_team`), {
                orderId,
                orderCode: order.orderCode,
                partnerId: order.inviterUid,
                sourcePartnerId: order.partnerId ?? null,
                sourcePartnerName: partnerName,
                kind: 'team_commission',
                amount: appliedTeam,
                pointsDelta: 0,
                reason: `عمولة فريق مستوى أول — طلب ${order.orderCode}`,
                status: 'credited',
                createdAt: serverTimestamp(),
              });
              tx.set(doc(db, 'notifications', `notif_deliv_${orderId}_t`), {
                partnerId: order.inviterUid,
                type: 'order_delivered',
                title: `عمولة فريق من طلب ${order.orderCode}`,
                body: `${partnerName ?? 'شريكة بفريقج'} أكملت طلب ناجح — استحقت لج ${appliedTeam.toLocaleString('en-US')} د.ع عمولة فريق.`,
                linkTo: '/partner/team-orders',
                eventKey: `deliv_${orderId}_t`,
                read: false,
                createdAt: serverTimestamp(),
              });
            }
          }

          // Case 2: Reverse if cancelled or returned AFTER settlement
          if (
            (status === 'cancelled' || status === 'returned') &&
            order.commissionSettled
          ) {
            const revPersonal = order.settledPersonalAmount ?? 0;
            const revTeam = order.settledTeamAmount ?? 0;
            const revSupervisor = order.settledSupervisorAmount ?? 0;
            const revPoints = order.pointsAwarded ?? 0;

            orderPatch.commissionSettled = false;
            orderPatch.settledPersonalAmount = 0;
            orderPatch.settledTeamAmount = 0;
            orderPatch.settledSupervisorAmount = 0;
            orderPatch.pointsAwarded = 0;

            if (revPersonal > 0 && partnerRef && partnerSnap?.exists()) {
              const pData = partnerSnap.data() as SalesPartner;
              tx.update(partnerRef, {
                balanceDue: Math.max(0, (pData.balanceDue ?? 0) - revPersonal),
                pointsBalance: Math.max(0, (pData.pointsBalance ?? 0) - revPoints),
                updatedAt: serverTimestamp(),
              });
              tx.set(doc(db, 'ledger', makeId(`rev_${orderId}_p`)), {
                orderId,
                orderCode: order.orderCode,
                partnerId: order.partnerId,
                kind: 'reversal',
                amount: -revPersonal,
                pointsDelta: -revPoints,
                reason: `عكس عمولة طلب ${order.orderCode} (${status === 'cancelled' ? 'ملغي' : 'مرتجع'})`,
                status: 'reversed',
                createdAt: serverTimestamp(),
              });
            }

            if (revSupervisor > 0 && supervisorRef && supervisorSnap?.exists() && order.supervisorUid) {
              const supData = supervisorSnap.data() as RecruitmentSupervisor;
              tx.update(supervisorRef, {
                balanceDue: Math.max(0, (supData.balanceDue ?? 0) - revSupervisor),
                deliveredOrdersCount: Math.max(0, (supData.deliveredOrdersCount ?? 0) - 1),
                reversedTotal: (supData.reversedTotal ?? 0) + revSupervisor,
                updatedAt: serverTimestamp(),
              });
              tx.set(doc(db, 'ledger', makeId(`rev_${orderId}_s`)), {
                orderId,
                orderCode: order.orderCode,
                partnerId: order.supervisorUid,
                sourcePartnerId: order.partnerId ?? null,
                sourcePartnerName:
                  (partnerSnap?.data() as SalesPartner | undefined)?.displayName ?? null,
                orderQty: order.qty,
                orderGov: order.gov,
                kind: 'supervisor_reversal',
                amount: -revSupervisor,
                pointsDelta: 0,
                reason: `عكس عمولة مشرف الاستقطاب — طلب ${order.orderCode} (${status === 'cancelled' ? 'ملغي' : 'مرتجع'})`,
                status: 'reversed',
                createdAt: serverTimestamp(),
              });
              if (partnerPubRef && partnerPubSnap?.exists()) {
                const pubData = partnerPubSnap.data() as PartnerPublic;
                tx.update(partnerPubRef, {
                  supervisorDeliveredCount: Math.max(0, (pubData.supervisorDeliveredCount ?? 0) - 1),
                  supervisorEarnedTotal: Math.max(0, (pubData.supervisorEarnedTotal ?? 0) - revSupervisor),
                  updatedAt: serverTimestamp(),
                });
              }
            }

            if (revTeam > 0 && inviterRef && inviterSnap?.exists()) {
              const iData = inviterSnap.data() as SalesPartner;
              tx.update(inviterRef, {
                balanceDue: Math.max(0, (iData.balanceDue ?? 0) - revTeam),
                updatedAt: serverTimestamp(),
              });
              tx.set(doc(db, 'ledger', makeId(`rev_${orderId}_t`)), {
                orderId,
                orderCode: order.orderCode,
                partnerId: order.inviterUid,
                sourcePartnerId: order.partnerId ?? null,
                kind: 'reversal',
                amount: -revTeam,
                pointsDelta: 0,
                reason: `عكس عمولة فريق — طلب ${order.orderCode}`,
                status: 'reversed',
                createdAt: serverTimestamp(),
              });
            }
          }

          if (status !== 'delivered' && order.status !== status && order.partnerId) {
            const statusLabel = ORDER_STATUS_META[status]?.label ?? status;
            tx.set(doc(db, 'notifications', `notif_ord_${orderId}_${status}`), {
              partnerId: order.partnerId,
              type: 'order_status',
              title: `تحديث حالة الطلب ${order.orderCode}`,
              body: `تغيّرت حالة الطلب إلى «${statusLabel}»${adminNote?.trim() ? ` — ملاحظة: ${adminNote.trim()}` : ''}.`,
              linkTo: '/partner/orders',
              eventKey: `ord_${orderId}_${status}`,
              read: false,
              createdAt: serverTimestamp(),
            });
          }

          tx.update(orderRef, orderPatch);
          tx.set(
            doc(db, 'auditLogs', makeId('aud')),
            writeAudit(
              'order_status_change',
              'order',
              orderId,
              `تغيير حالة الطلب ${order.orderCode} إلى ${status}${adminNote ? ` (${adminNote.trim()})` : ''}`,
            ),
          );
        });
        toast('تحدّثت حالة الطلب بنجاح.');
        return true;
      } catch (err) {
        handleFirestoreError(err, OperationType.UPDATE, `orders/${orderId}`);
      }
    },
    [isAdmin, partnerSettings, toast, writeAudit],
  );

  const updateOrderAdminNote = useCallback(
    async (orderId: string, adminNote: string): Promise<boolean> => {
      if (!isAdmin) return false;
      try {
        await updateDoc(doc(db, 'orders', orderId), {
          adminNote: adminNote.trim() || null,
          updatedAt: serverTimestamp(),
        });
        toast('انحفظت ملاحظة الإدارة.');
        return true;
      } catch (err) {
        handleFirestoreError(err, OperationType.UPDATE, `orders/${orderId}`);
      }
    },
    [isAdmin, toast],
  );

  const correctOrderSource = useCallback(
    async (
      orderId: string,
      input: { sourceType: SourceType; partnerId: string | null; reason: string },
    ): Promise<boolean> => {
      if (!isAdmin) return false;
      const cleanReason = input.reason.trim();
      if (cleanReason.length < 3) {
        toast('لازم تكتب سبب واضح وموثق لتصحيح مصدر الطلب.', 'warn');
        return false;
      }

      const orderRef = doc(db, 'orders', orderId);
      const actor = auth.currentUser?.email ?? 'admin';

      try {
        await runTransaction(db, async (tx) => {
          const orderSnap = await tx.get(orderRef);
          if (!orderSnap.exists()) throw new Error('الطلب غير موجود');
          const order = { id: orderSnap.id, ...(orderSnap.data() as Omit<Order, 'id'>) };

          const oldPartnerRef = order.partnerId ? doc(db, 'salesPartners', order.partnerId) : null;
          const oldPartnerPubRef = order.partnerId ? doc(db, 'partnerPublic', order.partnerId) : null;
          const oldInviterRef = order.inviterUid ? doc(db, 'salesPartners', order.inviterUid) : null;
          const oldSupervisorRef = order.supervisorUid
            ? doc(db, 'recruitmentSupervisors', order.supervisorUid)
            : null;

          let newPartnerId = input.partnerId ? input.partnerId.trim() : null;
          if (input.sourceType !== 'partner_link' && !newPartnerId) {
            newPartnerId = null;
          }

          const newPartnerRef = newPartnerId ? doc(db, 'salesPartners', newPartnerId) : null;
          const newPartnerPubRef = newPartnerId ? doc(db, 'partnerPublic', newPartnerId) : null;

          const oldPartnerSnap = oldPartnerRef ? await tx.get(oldPartnerRef) : null;
          const oldPartnerPubSnap = oldPartnerPubRef ? await tx.get(oldPartnerPubRef) : null;
          const oldInviterSnap = oldInviterRef ? await tx.get(oldInviterRef) : null;
          const oldSupervisorSnap = oldSupervisorRef ? await tx.get(oldSupervisorRef) : null;
          const newPartnerSnap = newPartnerRef ? await tx.get(newPartnerRef) : null;
          const newPartnerPubSnap = newPartnerPubRef ? await tx.get(newPartnerPubRef) : null;

          if (newPartnerId && (!newPartnerSnap || !newPartnerSnap.exists())) {
            throw new Error('حساب الشريكة المختار غير موجود');
          }

          const newPartnerData = newPartnerSnap?.exists()
            ? (newPartnerSnap.data() as SalesPartner)
            : null;
          const newSupervisorUid = newPartnerData?.supervisorUid ?? null;
          const newInviterUid = newSupervisorUid ? null : (newPartnerData?.referredByUid ?? null);

          const newInviterRef = newInviterUid ? doc(db, 'salesPartners', newInviterUid) : null;
          const newSupervisorRef = newSupervisorUid
            ? doc(db, 'recruitmentSupervisors', newSupervisorUid)
            : null;
          const newInviterSnap = newInviterRef ? await tx.get(newInviterRef) : null;
          const newSupervisorSnap = newSupervisorRef ? await tx.get(newSupervisorRef) : null;

          let nextSourceLabel = ORDER_SOURCES[input.sourceType].label;
          let nextSourceCode = input.sourceType === 'website' ? 'DIRECT' : input.sourceType.toUpperCase();
          if (newPartnerData) {
            nextSourceLabel = newPartnerData.displayName;
            nextSourceCode = newPartnerData.code;
          }

          const patch: Record<string, unknown> = {
            sourceType: newPartnerData ? 'partner_link' : input.sourceType,
            sourceLabel: nextSourceLabel,
            sourceCode: nextSourceCode,
            partnerId: newPartnerId,
            inviterUid: newInviterUid,
            supervisorUid: newSupervisorUid,
            sourceCorrectedAt: serverTimestamp(),
            sourceCorrectedBy: actor,
            sourceCorrectionReason: cleanReason,
            updatedAt: serverTimestamp(),
          };

          // Keep balances/ledger consistent if order already had settled commission
          if (order.commissionSettled) {
            const revPersonal = order.settledPersonalAmount ?? 0;
            const revTeam = order.settledTeamAmount ?? 0;
            const revSupervisor = order.settledSupervisorAmount ?? 0;
            const revPoints = order.pointsAwarded ?? 0;

            if (revPersonal > 0 && oldPartnerRef && oldPartnerSnap?.exists()) {
              const op = oldPartnerSnap.data() as SalesPartner;
              tx.update(oldPartnerRef, {
                balanceDue: Math.max(0, (op.balanceDue ?? 0) - revPersonal),
                pointsBalance: Math.max(0, (op.pointsBalance ?? 0) - revPoints),
                updatedAt: serverTimestamp(),
              });
              tx.set(doc(db, 'ledger', makeId(`rev_src_${orderId}_p`)), {
                orderId,
                orderCode: order.orderCode,
                partnerId: order.partnerId,
                kind: 'reversal',
                amount: -revPersonal,
                pointsDelta: -revPoints,
                reason: `تصحيح مصدر طلب ${order.orderCode}: ${cleanReason}`,
                status: 'reversed',
                createdAt: serverTimestamp(),
              });
            }

            if (revSupervisor > 0 && oldSupervisorRef && oldSupervisorSnap?.exists() && order.supervisorUid) {
              const os = oldSupervisorSnap.data() as RecruitmentSupervisor;
              tx.update(oldSupervisorRef, {
                balanceDue: Math.max(0, (os.balanceDue ?? 0) - revSupervisor),
                deliveredOrdersCount: Math.max(0, (os.deliveredOrdersCount ?? 0) - 1),
                reversedTotal: (os.reversedTotal ?? 0) + revSupervisor,
                updatedAt: serverTimestamp(),
              });
              tx.set(doc(db, 'ledger', makeId(`rev_src_${orderId}_s`)), {
                orderId,
                orderCode: order.orderCode,
                partnerId: order.supervisorUid,
                sourcePartnerId: order.partnerId ?? null,
                sourcePartnerName:
                  (oldPartnerSnap?.data() as SalesPartner | undefined)?.displayName ?? null,
                orderQty: order.qty,
                orderGov: order.gov,
                kind: 'supervisor_reversal',
                amount: -revSupervisor,
                pointsDelta: 0,
                reason: `عكس عمولة مشرف لتصحيح مصدر ${order.orderCode}: ${cleanReason}`,
                status: 'reversed',
                createdAt: serverTimestamp(),
              });
              if (oldPartnerPubRef && oldPartnerPubSnap?.exists()) {
                const opp = oldPartnerPubSnap.data() as PartnerPublic;
                tx.update(oldPartnerPubRef, {
                  supervisorDeliveredCount: Math.max(0, (opp.supervisorDeliveredCount ?? 0) - 1),
                  supervisorEarnedTotal: Math.max(0, (opp.supervisorEarnedTotal ?? 0) - revSupervisor),
                  updatedAt: serverTimestamp(),
                });
              }
            }

            if (revTeam > 0 && oldInviterRef && oldInviterSnap?.exists()) {
              const oi = oldInviterSnap.data() as SalesPartner;
              tx.update(oldInviterRef, {
                balanceDue: Math.max(0, (oi.balanceDue ?? 0) - revTeam),
                updatedAt: serverTimestamp(),
              });
              tx.set(doc(db, 'ledger', makeId(`rev_src_${orderId}_t`)), {
                orderId,
                orderCode: order.orderCode,
                partnerId: order.inviterUid,
                sourcePartnerId: order.partnerId ?? null,
                kind: 'reversal',
                amount: -revTeam,
                pointsDelta: 0,
                reason: `عكس عمولة فريق لتصحيح مصدر ${order.orderCode}: ${cleanReason}`,
                status: 'reversed',
                createdAt: serverTimestamp(),
              });
            }

            if (newPartnerData && newPartnerRef && newPartnerId) {
              const newSupData = newSupervisorSnap?.exists()
                ? (newSupervisorSnap.data() as RecruitmentSupervisor)
                : null;
              const hasNewValidSupervisor = Boolean(
                newSupervisorUid && newSupData && newSupData.status === 'active',
              );
              const hasNewInviter = !newSupervisorUid && Boolean(newInviterSnap?.exists());

              const {
                personalCommission,
                teamCommission,
                supervisorCommission,
                points,
              } = calcOrderCommissionsWithSupervisor({
                orderStatus: 'delivered',
                hasPartner: true,
                hasInviter: hasNewInviter,
                hasValidSupervisor: hasNewValidSupervisor,
                partnerSettings,
              });

              const nextPersonal = personalCommission;
              const nextTeam = hasNewInviter && !hasNewValidSupervisor ? teamCommission : 0;
              const nextSupervisor = hasNewValidSupervisor ? supervisorCommission : 0;

              patch.settledPersonalAmount = nextPersonal;
              patch.settledTeamAmount = nextTeam;
              patch.settledSupervisorAmount = nextSupervisor;
              patch.pointsAwarded = points;

              const baseNewP =
                newPartnerId === order.partnerId
                  ? Math.max(0, (newPartnerData.balanceDue ?? 0) - revPersonal)
                  : newPartnerData.balanceDue ?? 0;
              const baseNewPts =
                newPartnerId === order.partnerId
                  ? Math.max(0, (newPartnerData.pointsBalance ?? 0) - revPoints)
                  : newPartnerData.pointsBalance ?? 0;

              tx.update(newPartnerRef, {
                balanceDue: baseNewP + nextPersonal,
                pointsBalance: baseNewPts + points,
                updatedAt: serverTimestamp(),
              });
              tx.set(doc(db, 'ledger', makeId(`comm_src_${orderId}_p`)), {
                orderId,
                orderCode: order.orderCode,
                partnerId: newPartnerId,
                kind: 'personal_commission',
                amount: nextPersonal,
                pointsDelta: points,
                reason: `عمولة بعد تصحيح مصدر ${order.orderCode}`,
                status: 'credited',
                createdAt: serverTimestamp(),
              });

              if (nextSupervisor > 0 && newSupervisorRef && newSupData && newSupervisorUid) {
                const baseSupDue =
                  newSupervisorUid === order.supervisorUid
                    ? Math.max(0, (newSupData.balanceDue ?? 0) - revSupervisor)
                    : newSupData.balanceDue ?? 0;
                const baseSupCount =
                  newSupervisorUid === order.supervisorUid
                    ? Math.max(0, (newSupData.deliveredOrdersCount ?? 0) - 1)
                    : newSupData.deliveredOrdersCount ?? 0;
                tx.update(newSupervisorRef, {
                  balanceDue: baseSupDue + nextSupervisor,
                  deliveredOrdersCount: baseSupCount + 1,
                  updatedAt: serverTimestamp(),
                });
                tx.set(doc(db, 'ledger', makeId(`comm_src_${orderId}_s`)), {
                  orderId,
                  orderCode: order.orderCode,
                  partnerId: newSupervisorUid,
                  sourcePartnerId: newPartnerId,
                  sourcePartnerName: newPartnerData.displayName,
                  orderQty: order.qty,
                  orderGov: order.gov,
                  kind: 'supervisor_commission',
                  amount: nextSupervisor,
                  pointsDelta: 0,
                  reason: `عمولة مشرف بعد تصحيح مصدر ${order.orderCode}`,
                  status: 'credited',
                  createdAt: serverTimestamp(),
                });
                if (newPartnerPubRef && newPartnerPubSnap?.exists()) {
                  const npp = newPartnerPubSnap.data() as PartnerPublic;
                  const basePubCount =
                    newPartnerId === order.partnerId
                      ? Math.max(0, (npp.supervisorDeliveredCount ?? 0) - 1)
                      : npp.supervisorDeliveredCount ?? 0;
                  const basePubEarned =
                    newPartnerId === order.partnerId
                      ? Math.max(0, (npp.supervisorEarnedTotal ?? 0) - revSupervisor)
                      : npp.supervisorEarnedTotal ?? 0;
                  tx.update(newPartnerPubRef, {
                    supervisorDeliveredCount: basePubCount + 1,
                    supervisorEarnedTotal: basePubEarned + nextSupervisor,
                    updatedAt: serverTimestamp(),
                  });
                }
              } else if (nextTeam > 0 && newInviterRef && newInviterSnap?.exists() && newInviterUid) {
                const ni = newInviterSnap.data() as SalesPartner;
                const baseNewI =
                  newInviterUid === order.inviterUid
                    ? Math.max(0, (ni.balanceDue ?? 0) - revTeam)
                    : ni.balanceDue ?? 0;
                tx.update(newInviterRef, {
                  balanceDue: baseNewI + nextTeam,
                  updatedAt: serverTimestamp(),
                });
                tx.set(doc(db, 'ledger', makeId(`comm_src_${orderId}_t`)), {
                  orderId,
                  orderCode: order.orderCode,
                  partnerId: newInviterUid,
                  sourcePartnerId: newPartnerId,
                  sourcePartnerName: newPartnerData.displayName,
                  kind: 'team_commission',
                  amount: nextTeam,
                  pointsDelta: 0,
                  reason: `عمولة فريق بعد تصحيح مصدر ${order.orderCode}`,
                  status: 'credited',
                  createdAt: serverTimestamp(),
                });
              }
            } else {
              patch.commissionSettled = false;
              patch.settledPersonalAmount = 0;
              patch.settledTeamAmount = 0;
              patch.settledSupervisorAmount = 0;
              patch.pointsAwarded = 0;
            }
          }

          tx.update(orderRef, patch);
          tx.set(
            doc(db, 'auditLogs', makeId('aud')),
            writeAudit(
              'source_correction',
              'order',
              orderId,
              `تصحيح مصدر الطلب ${order.orderCode} من «${order.sourceLabel}» إلى «${nextSourceLabel}» — السبب: ${cleanReason}`,
            ),
          );
        });

        toast('تم تصحيح مصدر الطلب وتسجيله بسجل التدقيق.');
        return true;
      } catch (err) {
        const msg = err instanceof Error ? err.message : '';
        if (msg.includes('غير موجود')) {
          toast(msg, 'warn');
          return false;
        }
        handleFirestoreError(err, OperationType.UPDATE, `orders/${orderId}`);
      }
    },
    [isAdmin, partnerSettings, toast, writeAudit],
  );

  const togglePartnerStatus = useCallback(
    async (partnerUid: string, nextStatus: PartnerStatus): Promise<boolean> => {
      if (!isAdmin) return false;
      const batch = writeBatch(db);
      batch.update(doc(db, 'salesPartners', partnerUid), {
        status: nextStatus,
        updatedAt: serverTimestamp(),
      });
      batch.update(doc(db, 'partnerPublic', partnerUid), {
        status: nextStatus,
        updatedAt: serverTimestamp(),
      });
      batch.set(
        doc(db, 'auditLogs', makeId('aud')),
        writeAudit(
          'partner_status_change',
          'salesPartner',
          partnerUid,
          `تغيير حالة الشريكة إلى ${nextStatus === 'active' ? 'نشطة' : 'موقوفة'}`,
        ),
      );

      try {
        await batch.commit();
        toast(nextStatus === 'active' ? 'تفعّل حساب الشريكة.' : 'توقّف حساب الشريكة مؤقتاً.');
        return true;
      } catch (err) {
        handleFirestoreError(err, OperationType.UPDATE, `salesPartners/${partnerUid}`);
      }
    },
    [isAdmin, toast, writeAudit],
  );

  const createSupervisorInvite = useCallback(
    async (input: {
      label: string;
      restrictedEmail?: string;
      expiresInDays: number;
      maxUses?: number;
      codePrefix?: string;
      notes?: string;
    }): Promise<SupervisorInvite | null> => {
      if (!isAdmin || !auth.currentUser) return null;
      const label = input.label.trim();
      if (!label) {
        toast('اكتبي وصفاً واضحاً لدعوة مشرف الاستقطاب.', 'warn');
        return null;
      }
      const restrictedEmail = input.restrictedEmail?.trim().toLowerCase() || null;
      if (restrictedEmail && !restrictedEmail.includes('@')) {
        toast('أدخلي بريداً إلكترونياً صحيحاً أو اتركي الحقل فارغاً.', 'warn');
        return null;
      }
      const maxUses = Math.min(100, Math.max(1, Math.floor(input.maxUses ?? 1)));
      const days = Math.min(365, Math.max(1, Math.floor(input.expiresInDays || 7)));
      const codePrefix =
        input.codePrefix?.trim().toUpperCase().replace(/[^A-Z0-9_-]/g, '').slice(0, 16) || null;
      const notes = input.notes?.trim().slice(0, 400) || null;
      const token = generateSupervisorInviteToken();
      const expiresAtDate = new Date(Date.now() + days * 86_400_000);
      const expiresAtTs = Timestamp.fromDate(expiresAtDate);
      const createdBy = auth.currentUser.email ?? PRIMARY_ADMIN_EMAIL;

      const invitePayload = {
        label: label.slice(0, 140),
        restrictedEmail,
        codePrefix,
        notes,
        revoked: false,
        maxUses,
        usedCount: 0,
        expiresAt: expiresAtTs,
        createdBy,
        lastUsedByUid: null,
        lastUsedByEmail: null,
        lastUsedByName: null,
        lastUsedAt: null,
        uses: [],
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      };

      const publicPayload = {
        label: label.slice(0, 140),
        revoked: false,
        emailRestricted: Boolean(restrictedEmail),
        maxUses,
        usedCount: 0,
        expiresAt: expiresAtTs,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      };

      const batch = writeBatch(db);
      batch.set(doc(db, 'supervisorInvites', token), invitePayload);
      batch.set(doc(db, 'supervisorInvitePublic', token), publicPayload);
      batch.set(
        doc(db, 'auditLogs', makeId('aud')),
        writeAudit(
          'create_supervisor_invite',
          'supervisorInvite',
          token,
          `إصدار رابط دعوة مشرف استقطاب (${label})${restrictedEmail ? ` — مخصص لـ ${restrictedEmail}` : ''} لمدة ${days} يوم`,
        ),
      );

      try {
        await batch.commit();
        toast('تم إصدار رابط دعوة مشرف الاستقطاب بنجاح.');
        return {
          id: token,
          ...invitePayload,
          expiresAt: expiresAtDate,
        };
      } catch (err) {
        handleFirestoreError(err, OperationType.WRITE, `supervisorInvites/${token}`);
      }
    },
    [isAdmin, toast, writeAudit],
  );

  const revokeSupervisorInvite = useCallback(
    async (inviteId: string): Promise<boolean> => {
      if (!isAdmin) return false;
      const cleanId = inviteId.trim();
      if (!isValidFirestoreIdFormat(cleanId)) return false;

      const batch = writeBatch(db);
      batch.update(doc(db, 'supervisorInvites', cleanId), {
        revoked: true,
        updatedAt: serverTimestamp(),
      });
      batch.update(doc(db, 'supervisorInvitePublic', cleanId), {
        revoked: true,
        updatedAt: serverTimestamp(),
      });
      batch.set(
        doc(db, 'auditLogs', makeId('aud')),
        writeAudit(
          'revoke_supervisor_invite',
          'supervisorInvite',
          cleanId,
          `إلغاء رابط دعوة مشرف الاستقطاب ${cleanId}`,
        ),
      );
      try {
        await batch.commit();
        toast('تم إلغاء رابط الدعوة بنجاح.');
        return true;
      } catch (err) {
        handleFirestoreError(err, OperationType.UPDATE, `supervisorInvites/${cleanId}`);
      }
    },
    [isAdmin, toast, writeAudit],
  );

  const fetchSupervisorInvitePublic = useCallback(
    async (token: string): Promise<SupervisorInvitePublic | null> => {
      const clean = token.trim();
      if (!isValidFirestoreIdFormat(clean)) return null;
      try {
        const snap = await getDoc(doc(db, 'supervisorInvitePublic', clean));
        if (!snap.exists()) return null;
        return { id: snap.id, ...(snap.data() as Omit<SupervisorInvitePublic, 'id'>) };
      } catch {
        return null;
      }
    },
    [],
  );

  const fetchSupervisorInvitePrivate = useCallback(
    async (token: string): Promise<{ invite: SupervisorInvite | null; emailDenied: boolean }> => {
      const clean = token.trim();
      if (!isValidFirestoreIdFormat(clean) || !auth.currentUser) {
        return { invite: null, emailDenied: false };
      }
      try {
        const snap = await getDoc(doc(db, 'supervisorInvites', clean));
        if (!snap.exists()) return { invite: null, emailDenied: false };
        return {
          invite: { id: snap.id, ...(snap.data() as Omit<SupervisorInvite, 'id'>) },
          emailDenied: false,
        };
      } catch (err) {
        const msg = err instanceof Error ? err.message.toLowerCase() : '';
        if (msg.includes('permission') || msg.includes('insufficient')) {
          return { invite: null, emailDenied: true };
        }
        return { invite: null, emailDenied: false };
      }
    },
    [],
  );

  const logSupervisorInvitePartnerConflict = useCallback(async (token: string): Promise<void> => {
    const user = auth.currentUser;
    const clean = token.trim();
    if (!user || !clean) return;
    const key = `${clean}_${user.uid}`;
    if (loggedConflictTokensRef.current.has(key)) return;
    loggedConflictTokensRef.current.add(key);
    try {
      const attemptId = makeId('att_sup_conflict');
      await setDoc(doc(db, 'recruitmentReferralAttempts', attemptId), {
        supervisorUid: null,
        supervisorCode: clean.slice(0, 60),
        candidateUid: user.uid,
        candidateEmail: (user.email ?? '').slice(0, 160) || null,
        reason: 'existing_partner_invite_conflict',
        existingSupervisorUid: null,
        createdAt: serverTimestamp(),
      });
    } catch {
      // best-effort conflict audit
    }
  }, []);

  const acceptSupervisorInvite = useCallback(
    async (input: {
      token: string;
      displayName: string;
      preferredCode?: string;
    }): Promise<boolean> => {
      const user = auth.currentUser;
      if (!user) {
        toast('يرجى تسجيل الدخول بحساب Google أولاً.', 'warn');
        return false;
      }
      const cleanToken = input.token.trim();
      if (!isValidFirestoreIdFormat(cleanToken)) {
        toast('رابط الدعوة غير صالح.', 'warn');
        return false;
      }
      const cleanName = input.displayName.trim();
      if (cleanName.length < 2 || cleanName.length > 120) {
        toast('اكتب الاسم الكامل بشكل صحيح (حرفين على الأقل).', 'warn');
        return false;
      }

      const attemptKey = `${user.uid}:${cleanToken}`;
      const existingInFlight = acceptingSupervisorInviteRef.current.get(attemptKey);
      if (existingInFlight) {
        return existingInFlight;
      }

      const run = (async (): Promise<boolean> => {
        let pubInviteSnap;
        let privInviteSnap;
        let partnerSnap;
        let supSnap;
        try {
          [pubInviteSnap, privInviteSnap, partnerSnap, supSnap] = await Promise.all([
            getDoc(doc(db, 'supervisorInvitePublic', cleanToken)),
            getDoc(doc(db, 'supervisorInvites', cleanToken)).catch(() => null),
            getDoc(doc(db, 'salesPartners', user.uid)),
            getDoc(doc(db, 'recruitmentSupervisors', user.uid)),
          ]);
        } catch (err) {
          handleFirestoreError(err, OperationType.GET, `supervisorInvitePublic/${cleanToken}`);
        }

        // Idempotent recovery: if this supervisor already activated with this same invite,
        // ensure local state is synced and return true without re-consuming the invite.
        if (supSnap.exists()) {
          const existingSupData = supSnap.data() as Omit<RecruitmentSupervisor, 'uid'>;
          if (existingSupData.inviteId === cleanToken) {
            markRedeemedSupervisorInviteInSession(user.uid, cleanToken);
            if (auth.currentUser?.uid === user.uid) {
              setSupervisorAccount({ uid: supSnap.id, ...existingSupData });
              setSupervisorConfirmedOnServer(true);
              setSupervisorLoading(false);
            }
            return true;
          }
        }

        const invitePublic = pubInviteSnap.exists()
          ? ({
              id: pubInviteSnap.id,
              ...(pubInviteSnap.data() as Omit<SupervisorInvitePublic, 'id'>),
            } satisfies SupervisorInvitePublic)
          : null;
        const invitePrivate =
          privInviteSnap && privInviteSnap.exists()
            ? ({
                id: privInviteSnap.id,
                ...(privInviteSnap.data() as Omit<SupervisorInvite, 'id'>),
              } satisfies SupervisorInvite)
            : null;

        if (partnerSnap.exists()) {
          void logSupervisorInvitePartnerConflict(cleanToken);
          toast(
            'هذا الحساب مسجّل مسبقاً كشريكة مبيعات — لا يتم تحويله تلقائياً، يتطلب مراجعة إدارية.',
            'warn',
          );
          return false;
        }

        if (invitePublic && invitePublic.emailRestricted && !invitePrivate) {
          toast('هذه الدعوة مخصصة لبريد إلكتروني محدد ولا تطابق حسابك الحالي.', 'warn');
          return false;
        }

        const eligibility = evaluateSupervisorInviteEligibility({
          invitePublic,
          invitePrivate,
          userEmail: user.email,
          hasExistingPartnerAccount: partnerSnap.exists(),
          hasExistingSupervisorAccount: supSnap.exists(),
          isAdmin: isPrimaryAdminUser(user),
        });

        if (!eligibility.valid) {
          const reasonMap: Record<string, string> = {
            not_found: 'رابط الدعوة غير موجود.',
            revoked: 'تم إلغاء رابط الدعوة من الإدارة.',
            expired: 'انتهت صلاحية رابط الدعوة.',
            exhausted: 'استُنفد الحد الأقصى لاستخدام هذا الرابط.',
            email_mismatch: 'هذه الدعوة مخصصة لبريد إلكتروني مختلف.',
            existing_partner: 'هذا الحساب مسجّل مسبقاً كشريكة مبيعات — يتطلب مراجعة إدارية.',
            already_supervisor: 'هذا الحساب مفعّل مسبقاً كمشرف استقطاب.',
            admin_account: 'حساب الإدارة الرئيسي لا يسجّل كمشرف عبر رابط دعوة.',
          };
          toast(reasonMap[eligibility.reason] || 'تعذّر قبول الدعوة.', 'warn');
          return false;
        }

        if (!invitePublic || !invitePrivate) {
          toast('تعذّر قراءة بيانات الدعوة.', 'warn');
          return false;
        }

        const prefixClean = invitePrivate.codePrefix
          ? invitePrivate.codePrefix.toUpperCase().replace(/[^A-Z0-9_-]/g, '')
          : '';
        const prefClean = input.preferredCode
          ? input.preferredCode.toUpperCase().replace(/[^A-Z0-9_-]/g, '')
          : '';
        const shortUid = user.uid.replace(/[^a-zA-Z0-9]/g, '').slice(0, 6).toUpperCase() || 'SUP';
        let finalCode =
          prefClean.length >= 3 && /[A-Z0-9]/.test(prefClean)
            ? prefClean.slice(0, 36)
            : prefixClean.length >= 2 && /[A-Z0-9]/.test(prefixClean)
              ? `${prefixClean}-${shortUid}`.slice(0, 36)
              : buildSupervisorCode(cleanName, user.uid);

        try {
          const codeSnap = await getDocs(
            query(
              collection(db, 'supervisorPublic'),
              where('status', '==', 'active'),
              where('code', '==', finalCode),
              limit(1),
            ),
          );
          if (!codeSnap.empty) {
            finalCode = `${finalCode.slice(0, 30)}-${Math.random().toString(36).slice(2, 5).toUpperCase() || shortUid.slice(0, 3)}`;
          }
        } catch {
          // Optional uniqueness pre-check must never block invite activation
        }

        const userEmail = (user.email ?? '').trim().toLowerCase();
        const nextUsedCount = (invitePrivate.usedCount ?? 0) + 1;
        const nextUseEntry: SupervisorInviteUse = {
          uid: user.uid,
          email: userEmail,
          displayName: cleanName,
          usedAtIso: new Date().toISOString(),
        };
        const nextUses = [...(invitePrivate.uses ?? []), nextUseEntry].slice(-100);

        const supervisorPayload = {
          uid: user.uid,
          displayName: cleanName,
          email: userEmail,
          code: finalCode,
          role: 'supervisor' as const,
          inviteId: cleanToken,
          status: 'active' as const,
          linkActive: true,
          linkVisits: 0,
          recruitsCount: 0,
          deliveredOrdersCount: 0,
          balanceDue: 0,
          balancePending: 0,
          balancePaid: 0,
          reversedTotal: 0,
          assignedBy: invitePrivate.createdBy ?? PRIMARY_ADMIN_EMAIL,
          notes: invitePrivate.notes ?? undefined,
        };

        const batch = writeBatch(db);
        batch.set(doc(db, 'recruitmentSupervisors', user.uid), {
          ...supervisorPayload,
          notes: invitePrivate.notes ?? null,
          createdAt: serverTimestamp(),
          updatedAt: serverTimestamp(),
        });
        batch.set(doc(db, 'supervisorPublic', user.uid), {
          uid: user.uid,
          displayName: cleanName,
          code: finalCode,
          status: 'active',
          linkActive: true,
          linkVisits: 0,
          createdAt: serverTimestamp(),
          updatedAt: serverTimestamp(),
        });
        batch.update(doc(db, 'supervisorInvites', cleanToken), {
          usedCount: nextUsedCount,
          lastUsedByUid: user.uid,
          lastUsedByEmail: userEmail || null,
          lastUsedByName: cleanName,
          lastUsedAt: serverTimestamp(),
          uses: nextUses,
          updatedAt: serverTimestamp(),
        });
        batch.update(doc(db, 'supervisorInvitePublic', cleanToken), {
          usedCount: nextUsedCount,
          updatedAt: serverTimestamp(),
        });

        try {
          await batch.commit();
          markRedeemedSupervisorInviteInSession(user.uid, cleanToken);
          if (auth.currentUser?.uid === user.uid) {
            setSupervisorAccount({
              ...supervisorPayload,
              createdAt: new Date(),
              updatedAt: new Date(),
            });
            setSupervisorConfirmedOnServer(true);
            setSupervisorLoading(false);
          }
          toast('تم تفعيل حساب مشرف الاستقطاب بنجاح! أهلاً بك في مركز الاستقطاب.');
          return true;
        } catch (err) {
          handleFirestoreError(err, OperationType.WRITE, `supervisorInvites/${cleanToken}`);
        }
      })();

      acceptingSupervisorInviteRef.current.set(attemptKey, run);
      try {
        return await run;
      } finally {
        acceptingSupervisorInviteRef.current.delete(attemptKey);
      }
    },
    [logSupervisorInvitePartnerConflict, toast],
  );

  const grantSupervisorRole = useCallback(
    async (input: {
      uid: string;
      displayName: string;
      email: string;
      code?: string;
      notes?: string;
    }): Promise<boolean> => {
      if (!isAdmin) return false;
      const uid = input.uid.trim();
      const displayName = input.displayName.trim();
      const email = input.email.trim().toLowerCase();

      if (!isValidFirestoreIdFormat(uid)) {
        toast('معرّف المستخدم (UID) غير صالح.', 'warn');
        return false;
      }
      if (!displayName || !email.includes('@')) {
        toast('أدخلي الاسم والبريد الإلكتروني بشكل صحيح.', 'warn');
        return false;
      }

      const rawCode = (input.code?.trim() || buildSupervisorCode(displayName, uid))
        .toUpperCase()
        .replace(/[^A-Z0-9_-]/g, '');
      const finalCode = rawCode.length >= 3 ? rawCode.slice(0, 40) : buildSupervisorCode(displayName, uid);

      const codeConflict = allSupervisorPublic.find(
        (s) => s.uid !== uid && s.code.toUpperCase() === finalCode,
      );
      if (codeConflict) {
        toast('هذا الكود مستخدم لمشرف آخر، اختاري كوداً فريداً.', 'warn');
        return false;
      }

      try {
        const existingPartnerSnap = await getDoc(doc(db, 'salesPartners', uid));
        if (existingPartnerSnap.exists()) {
          toast('هذا الحساب مسجّل مسبقاً كشريكة مبيعات — لا يُمنح صلاحية مشرف بدون مراجعة إدارية.', 'warn');
          return false;
        }

        const supRef = doc(db, 'recruitmentSupervisors', uid);
        const pubRef = doc(db, 'supervisorPublic', uid);
        const existingSnap = await getDoc(supRef);

        if (existingSnap.exists()) {
          const batch = writeBatch(db);
          batch.update(supRef, {
            displayName,
            email,
            code: finalCode,
            status: 'active',
            linkActive: true,
            notes: input.notes?.trim() || null,
            updatedAt: serverTimestamp(),
          });
          batch.update(pubRef, {
            displayName,
            code: finalCode,
            status: 'active',
            linkActive: true,
            updatedAt: serverTimestamp(),
          });
          batch.set(
            doc(db, 'auditLogs', makeId('aud')),
            writeAudit('update_supervisor_role', 'recruitmentSupervisor', uid, `تحديث/تفعيل صلاحية مشرف الاستقطاب لـ ${displayName} (${finalCode})`),
          );
          await batch.commit();
          toast('تم تحديث وتفعيل حساب مشرف الاستقطاب بنجاح.');
          return true;
        }

        const batch = writeBatch(db);
        batch.set(supRef, {
          uid,
          displayName,
          email,
          code: finalCode,
          role: 'supervisor',
          inviteId: null,
          status: 'active',
          linkActive: true,
          linkVisits: 0,
          recruitsCount: 0,
          deliveredOrdersCount: 0,
          balanceDue: 0,
          balancePending: 0,
          balancePaid: 0,
          reversedTotal: 0,
          assignedBy: auth.currentUser?.email ?? PRIMARY_ADMIN_EMAIL,
          notes: input.notes?.trim() || null,
          createdAt: serverTimestamp(),
          updatedAt: serverTimestamp(),
        });
        batch.set(pubRef, {
          uid,
          displayName,
          code: finalCode,
          status: 'active',
          linkActive: true,
          linkVisits: 0,
          createdAt: serverTimestamp(),
          updatedAt: serverTimestamp(),
        });
        batch.set(
          doc(db, 'auditLogs', makeId('aud')),
          writeAudit('grant_supervisor_role', 'recruitmentSupervisor', uid, `منح صلاحية مشرف استقطاب لـ ${displayName} (${email}) بكود ${finalCode}`),
        );
        await batch.commit();
        toast(`تم تعيين ${displayName} كمشرف استقطاب بكود ${finalCode}.`);
        return true;
      } catch (err) {
        handleFirestoreError(err, OperationType.WRITE, `recruitmentSupervisors/${uid}`);
      }
    },
    [allSupervisorPublic, isAdmin, toast, writeAudit],
  );

  const setSupervisorStatus = useCallback(
    async (supervisorUid: string, status: SupervisorStatus): Promise<boolean> => {
      if (!isAdmin) return false;
      const batch = writeBatch(db);
      batch.update(doc(db, 'recruitmentSupervisors', supervisorUid), {
        status,
        updatedAt: serverTimestamp(),
      });
      batch.update(doc(db, 'supervisorPublic', supervisorUid), {
        status,
        updatedAt: serverTimestamp(),
      });
      batch.set(
        doc(db, 'auditLogs', makeId('aud')),
        writeAudit(
          'supervisor_status_change',
          'recruitmentSupervisor',
          supervisorUid,
          `تغيير حالة مشرف الاستقطاب إلى ${status === 'active' ? 'نشط' : 'موقوف'}`,
        ),
      );
      try {
        await batch.commit();
        toast(status === 'active' ? 'تم تفعيل حساب مشرف الاستقطاب.' : 'تم إيقاف مشرف الاستقطاب مع حفظ السجلات المالية.');
        return true;
      } catch (err) {
        handleFirestoreError(err, OperationType.UPDATE, `recruitmentSupervisors/${supervisorUid}`);
      }
    },
    [isAdmin, toast, writeAudit],
  );

  const toggleSupervisorLink = useCallback(
    async (supervisorUid: string, linkActive: boolean): Promise<boolean> => {
      if (!isAdmin) return false;
      const batch = writeBatch(db);
      batch.update(doc(db, 'recruitmentSupervisors', supervisorUid), {
        linkActive,
        updatedAt: serverTimestamp(),
      });
      batch.update(doc(db, 'supervisorPublic', supervisorUid), {
        linkActive,
        updatedAt: serverTimestamp(),
      });
      batch.set(
        doc(db, 'auditLogs', makeId('aud')),
        writeAudit(
          'supervisor_link_toggle',
          'recruitmentSupervisor',
          supervisorUid,
          `${linkActive ? 'تفعيل' : 'تعطيل'} رابط الاستقطاب للمشرف ${supervisorUid}`,
        ),
      );
      try {
        await batch.commit();
        toast(linkActive ? 'تم تفعيل رابط الاستقطاب.' : 'تم تعطيل رابط الاستقطاب مؤقتاً.');
        return true;
      } catch (err) {
        handleFirestoreError(err, OperationType.UPDATE, `supervisorPublic/${supervisorUid}`);
      }
    },
    [isAdmin, toast, writeAudit],
  );

  const overridePartnerSupervisorReferral = useCallback(
    async (input: {
      partnerUid: string;
      newSupervisorUid: string | null;
      reason: string;
    }): Promise<boolean> => {
      if (!isAdmin) return false;
      const cleanReason = input.reason.trim();
      if (cleanReason.length < 5) {
        toast('لازم تكتب سبباً موثقاً لا يقل عن 5 أحرف للتعديل الاستثنائي.', 'warn');
        return false;
      }

      const partnerUid = input.partnerUid.trim();
      const newSupUid = input.newSupervisorUid?.trim() || null;
      if (newSupUid && newSupUid === partnerUid) {
        toast('لا يمكن ربط الشريكة بنفسها كمشرف استقطاب.', 'warn');
        return false;
      }

      try {
        await runTransaction(db, async (tx) => {
          const pRef = doc(db, 'salesPartners', partnerUid);
          const pubRef = doc(db, 'partnerPublic', partnerUid);
          const refDoc = doc(db, 'recruitmentReferrals', partnerUid);
          const newSupRef = newSupUid ? doc(db, 'recruitmentSupervisors', newSupUid) : null;

          const pSnap = await tx.get(pRef);
          const pubSnap = await tx.get(pubRef);
          const existingRefSnap = await tx.get(refDoc);
          const newSupSnap = newSupRef ? await tx.get(newSupRef) : null;

          if (!pSnap.exists() || !pubSnap.exists()) {
            throw new Error('حساب الشريكة غير موجود');
          }

          const pData = pSnap.data() as SalesPartner;
          const oldSupUid = pData.supervisorUid ?? null;
          const oldSupRef =
            oldSupUid && oldSupUid !== newSupUid
              ? doc(db, 'recruitmentSupervisors', oldSupUid)
              : null;
          const oldSupSnap = oldSupRef ? await tx.get(oldSupRef) : null;

          if (newSupUid && (!newSupSnap || !newSupSnap.exists())) {
            throw new Error('حساب مشرف الاستقطاب المختار غير موجود');
          }
          const newSupData = newSupSnap?.exists()
            ? (newSupSnap.data() as RecruitmentSupervisor)
            : null;

          tx.update(pRef, {
            supervisorUid: newSupUid,
            supervisorCode: newSupData?.code ?? null,
            ...(newSupUid ? { referredByUid: null } : {}),
            updatedAt: serverTimestamp(),
          });
          tx.update(pubRef, {
            supervisorUid: newSupUid,
            supervisorCode: newSupData?.code ?? null,
            ...(newSupUid ? { referredByUid: null } : {}),
            updatedAt: serverTimestamp(),
          });

          if (oldSupRef && oldSupSnap?.exists()) {
            const os = oldSupSnap.data() as RecruitmentSupervisor;
            tx.update(oldSupRef, {
              recruitsCount: Math.max(0, (os.recruitsCount ?? 0) - 1),
              updatedAt: serverTimestamp(),
            });
          }

          if (newSupUid && newSupRef && newSupData) {
            if (oldSupUid !== newSupUid) {
              tx.update(newSupRef, {
                recruitsCount: (newSupData.recruitsCount ?? 0) + 1,
                updatedAt: serverTimestamp(),
              });
            }
            const refPayload = {
              partnerUid,
              partnerName: pData.displayName,
              supervisorUid: newSupUid,
              supervisorCode: newSupData.code,
              source: 'admin_override' as const,
              overrideReason: cleanReason,
              assignedBy: auth.currentUser?.email ?? PRIMARY_ADMIN_EMAIL,
              updatedAt: serverTimestamp(),
            };
            if (existingRefSnap.exists()) {
              tx.update(refDoc, refPayload);
            } else {
              tx.set(refDoc, {
                ...refPayload,
                joinedAt: serverTimestamp(),
              });
            }
          }

          tx.set(
            doc(db, 'auditLogs', makeId('aud')),
            writeAudit(
              'override_supervisor_referral',
              'recruitmentReferral',
              partnerUid,
              `تعديل استثنائي لإحالة ${pData.displayName} إلى ${newSupData ? `${newSupData.displayName} (${newSupData.code})` : 'بدون مشرف'} — السبب: ${cleanReason}`,
            ),
          );
        });
        toast('تم تنفيذ التعديل الاستثنائي للإحالة وتوثيقه بسجل التدقيق.');
        return true;
      } catch (err) {
        const msg = err instanceof Error ? err.message : '';
        if (msg.includes('غير موجود')) {
          toast(msg, 'warn');
          return false;
        }
        handleFirestoreError(err, OperationType.UPDATE, `recruitmentReferrals/${partnerUid}`);
      }
    },
    [isAdmin, toast, writeAudit],
  );

  const updatePayoutStatus = useCallback(
    async (
      requestId: string,
      status: PayoutStatus,
      transferRef?: string,
      adminNote?: string,
      options?: { cardIssueFlag?: boolean },
    ): Promise<boolean> => {
      if (!isAdmin) return false;
      const cleanNote = adminNote?.trim() ?? '';
      const cleanRef = transferRef?.trim() ?? '';
      if (status === 'مرفوض' && cleanNote.length < 3) {
        toast('لازم تكتب سبب الرفض بوضوح حتى يظهر للمستفيد.', 'warn');
        return false;
      }

      const reqRef = doc(db, 'payoutRequests', requestId);

      try {
        await runTransaction(db, async (tx) => {
          const reqSnap = await tx.get(reqRef);
          if (!reqSnap.exists()) throw new Error('طلب السحب غير موجود');
          const reqData = reqSnap.data() as PayoutRequest;
          const isSupPayout = reqData.recipientType === 'supervisor';
          const accountRef = doc(
            db,
            isSupPayout ? 'recruitmentSupervisors' : 'salesPartners',
            reqData.partnerId,
          );
          const accountSnap = await tx.get(accountRef);

          if (accountSnap.exists()) {
            const accData = accountSnap.data() as SalesPartner | RecruitmentSupervisor;
            if (status === 'تم التحويل' && reqData.status !== 'تم التحويل') {
              tx.update(accountRef, {
                balancePaid: (accData.balancePaid ?? 0) + reqData.amount,
                updatedAt: serverTimestamp(),
              });
            } else if (reqData.status === 'تم التحويل' && status !== 'تم التحويل') {
              tx.update(accountRef, {
                balancePaid: Math.max(0, (accData.balancePaid ?? 0) - reqData.amount),
                updatedAt: serverTimestamp(),
              });
            }
          }

          const cardIssueFlag =
            options?.cardIssueFlag !== undefined
              ? options.cardIssueFlag
              : status === 'تم التحويل'
                ? false
                : Boolean(reqData.cardIssueFlag);

          const updatePayload: Record<string, unknown> = {
            status,
            transferRef: cleanRef || reqData.transferRef || null,
            adminNote: cleanNote || reqData.adminNote || null,
            cardIssueFlag,
            cardCorrectionNote: cardIssueFlag
              ? cleanNote || reqData.cardCorrectionNote || 'يرجى مراجعة بيانات الماستر كارد وتصحيحها'
              : null,
            updatedAt: serverTimestamp(),
          };

          if (status === 'تم التحويل') {
            updatePayload.executedAt = reqData.executedAt ?? serverTimestamp();
          }

          tx.update(reqRef, updatePayload);

          const statusSlug =
            status === 'قيد المراجعة'
              ? 'review'
              : status === 'مقبول'
                ? 'approved'
                : status === 'قيد التحويل'
                  ? 'transferring'
                  : status === 'تم التحويل'
                    ? 'paid'
                    : status === 'مرفوض'
                      ? 'rejected'
                      : 'new';

          const notifBody =
            status === 'تم التحويل'
              ? `انحوّل مبلغ ${reqData.amount.toLocaleString('en-US')} د.ع لبطاقتك (${reqData.maskedCard})${cleanRef ? ` — مرجع: ${cleanRef}` : ''}.`
              : status === 'مرفوض'
                ? `انرفض طلب السحب (${reqData.amount.toLocaleString('en-US')} د.ع) — السبب: ${cleanNote}${cardIssueFlag ? ' (يمكن تصحيح بيانات البطاقة من المحفظة).' : '.'}`
                : cardIssueFlag
                  ? `تنبيه بخصوص طلب السحب (${reqData.amount.toLocaleString('en-US')} د.ع): ${cleanNote || 'يرجى تصحيح بيانات الماستر كارد'}.`
                  : `طلب السحب بمبلغ ${reqData.amount.toLocaleString('en-US')} د.ع حالته الآن: ${status}.`;

          tx.set(doc(db, 'notifications', `notif_pay_${requestId}_${statusSlug}`), {
            partnerId: reqData.partnerId,
            type: isSupPayout ? 'supervisor_payout_updated' : 'payout_updated',
            title: `تحدّثت حالة طلب السحب إلى «${status}»`,
            body: notifBody,
            linkTo: isSupPayout ? '/supervisor/wallet' : '/partner/earnings',
            eventKey: `pay_${requestId}_${statusSlug}`,
            read: false,
            createdAt: serverTimestamp(),
          });

          tx.set(
            doc(db, 'auditLogs', makeId('aud')),
            writeAudit(
              'payout_status_change',
              'payoutRequest',
              requestId,
              `تحديث طلب سحب ${isSupPayout ? '[مشرف استقطاب] ' : ''}${reqData.partnerName} (${reqData.amount.toLocaleString('en-US')} د.ع) إلى ${status}${cardIssueFlag ? ' [مشكلة ببيانات البطاقة]' : ''}`,
            ),
          );
        });
        toast(`تحدّثت حالة السحب إلى «${status}».`);
        return true;
      } catch (err) {
        handleFirestoreError(err, OperationType.UPDATE, `payoutRequests/${requestId}`);
      }
    },
    [isAdmin, toast, writeAudit],
  );

  const reviewRewardRequest = useCallback(
    async (
      requestId: string,
      decision: 'approved' | 'rejected',
      adminNote?: string,
    ): Promise<boolean> => {
      if (!isAdmin) return false;
      const reqRef = doc(db, 'rewardRequests', requestId);

      try {
        await runTransaction(db, async (tx) => {
          const reqSnap = await tx.get(reqRef);
          if (!reqSnap.exists()) throw new Error('طلب المكافأة غير موجود');
          const reqData = reqSnap.data() as RewardRequest;
          if (reqData.status !== 'pending') {
            throw new Error('تمت مراجعة هذا الطلب مسبقاً');
          }

          const partnerRef = doc(db, 'salesPartners', reqData.partnerId);
          const partnerSnap = await tx.get(partnerRef);
          if (!partnerSnap.exists()) throw new Error('حساب الشريكة غير موجود');
          const pData = partnerSnap.data() as SalesPartner;

          if (decision === 'approved') {
            if ((pData.pointsBalance ?? 0) < reqData.tierPoints) {
              throw new Error('نقاط الشريكة غير كافية');
            }
            if ((pData.rewardClaimedTotal ?? 0) + reqData.rewardAmount > partnerSettings.rewardCap) {
              throw new Error('تتجاوز المكافأة السقف المسموح');
            }
            tx.update(partnerRef, {
              pointsBalance: (pData.pointsBalance ?? 0) - reqData.tierPoints,
              balanceDue: (pData.balanceDue ?? 0) + reqData.rewardAmount,
              rewardClaimedTotal: (pData.rewardClaimedTotal ?? 0) + reqData.rewardAmount,
              updatedAt: serverTimestamp(),
            });
            tx.set(doc(db, 'ledger', `rew_${requestId}`), {
              orderId: null,
              orderCode: null,
              partnerId: reqData.partnerId,
              kind: 'reward_payout',
              amount: reqData.rewardAmount,
              pointsDelta: -reqData.tierPoints,
              reason: `مكافأة نقاط (${reqData.tierPoints} نقطة)`,
              status: 'credited',
              createdAt: serverTimestamp(),
            });
          }

          tx.update(reqRef, {
            status: decision,
            adminNote: adminNote?.trim() || null,
            updatedAt: serverTimestamp(),
          });

          tx.set(doc(db, 'notifications', `notif_rew_${requestId}_${decision}`), {
            partnerId: reqData.partnerId,
            type: 'reward_reviewed',
            title: decision === 'approved' ? 'تمت الموافقة على مكافأتج' : 'تحديث بخصوص طلب المكافأة',
            body:
              decision === 'approved'
                ? `مبارك! انصرفت مكافأة ${reqData.tierPoints} نقطة (${reqData.rewardAmount.toLocaleString('en-US')} د.ع) وانضافت لمحفظتج.`
                : `انرفض طلب مكافأة ${reqData.tierPoints} نقطة${adminNote?.trim() ? ` — السبب: ${adminNote.trim()}` : ''}.`,
            linkTo: '/partner/rewards',
            eventKey: `rew_${requestId}_${decision}`,
            read: false,
            createdAt: serverTimestamp(),
          });

          tx.set(
            doc(db, 'auditLogs', makeId('aud')),
            writeAudit(
              'reward_review',
              'rewardRequest',
              requestId,
              `${decision === 'approved' ? 'موافقة على' : 'رفض'} مكافأة ${reqData.partnerName} (${reqData.tierPoints} نقطة)`,
            ),
          );
        });
        toast(decision === 'approved' ? 'انصرفت المكافأة وانضافت لمحفظة الشريكة.' : 'انرفض طلب المكافأة.', decision === 'approved' ? 'ok' : 'info');
        return true;
      } catch (err) {
        const msg = err instanceof Error ? err.message : '';
        if (msg.includes('غير كافية') || msg.includes('السقف') || msg.includes('مسبقاً')) {
          toast(msg, 'warn');
          return false;
        }
        handleFirestoreError(err, OperationType.UPDATE, `rewardRequests/${requestId}`);
      }
    },
    [isAdmin, partnerSettings.rewardCap, toast, writeAudit],
  );

  const savePublicSettings = useCallback(
    async (next: PublicSettings): Promise<boolean> => {
      if (!isAdmin) return false;
      try {
        await setDoc(doc(db, 'systemSettings', 'public'), {
          ...next,
          updatedAt: serverTimestamp(),
        });
        await setDoc(
          doc(db, 'auditLogs', makeId('aud')),
          writeAudit('update_public_settings', 'systemSettings', 'public', 'تحديث إعدادات المتجر والأسعار والمواصفات'),
        );
        toast('انحفظت إعدادات المتجر والمواصفات.');
        return true;
      } catch (err) {
        handleFirestoreError(err, OperationType.WRITE, 'systemSettings/public');
      }
    },
    [isAdmin, toast, writeAudit],
  );

  const savePartnerProgramSettings = useCallback(
    async (next: PartnerProgramSettings): Promise<boolean> => {
      if (!isAdmin) return false;
      try {
        await setDoc(doc(db, 'systemSettings', 'partnerProgram'), {
          ...next,
          updatedAt: serverTimestamp(),
        });
        await setDoc(
          doc(db, 'auditLogs', makeId('aud')),
          writeAudit('update_partner_settings', 'systemSettings', 'partnerProgram', 'تحديث العمولات والنقاط والمكافآت'),
        );
        toast('انحفظت إعدادات برنامج الشريكات.');
        return true;
      } catch (err) {
        handleFirestoreError(err, OperationType.WRITE, 'systemSettings/partnerProgram');
      }
    },
    [isAdmin, toast, writeAudit],
  );

  const savePrivateSettings = useCallback(
    async (next: PrivateSettings): Promise<boolean> => {
      if (!isAdmin) return false;
      try {
        await setDoc(doc(db, 'systemSettings', 'private'), {
          ...next,
          updatedAt: serverTimestamp(),
        });
        await setDoc(
          doc(db, 'auditLogs', makeId('aud')),
          writeAudit('update_private_settings', 'systemSettings', 'private', 'تحديث التكلفة الداخلية للجهاز'),
        );
        toast('انحفظت التكلفة الداخلية للإدارة.');
        return true;
      } catch (err) {
        handleFirestoreError(err, OperationType.WRITE, 'systemSettings/private');
      }
    },
    [isAdmin, toast, writeAudit],
  );

  const saveMarketingAsset = useCallback(
    async (
      asset: Omit<MarketingAsset, 'id' | 'createdAt' | 'updatedAt'>,
      existingId?: string,
    ): Promise<boolean> => {
      if (!isAdmin) return false;
      const assetId = existingId ?? makeId('mkt');
      try {
          if (existingId) {
          await updateDoc(doc(db, 'marketingAssets', assetId), {
            ...asset,
            updatedAt: serverTimestamp(),
          });
          await setDoc(
            doc(db, 'auditLogs', makeId('aud')),
            writeAudit('update_marketing_asset', 'marketingAsset', assetId, `تحديث مادة تسويقية: ${asset.title}`),
          );
        } else {
          await setDoc(doc(db, 'marketingAssets', assetId), {
            ...asset,
            createdAt: serverTimestamp(),
            updatedAt: serverTimestamp(),
          });
          await setDoc(
            doc(db, 'auditLogs', makeId('aud')),
            writeAudit('create_marketing_asset', 'marketingAsset', assetId, `إضافة مادة تسويقية: ${asset.title}`),
          );
          if (asset.active && allPartners.length > 0) {
            try {
              const notifyBatch = writeBatch(db);
              allPartners
                .filter((p) => p.status === 'active')
                .slice(0, 60)
                .forEach((partner) => {
                  notifyBatch.set(doc(db, 'notifications', `notif_mkt_${assetId}_${partner.uid}`), {
                    partnerId: partner.uid,
                    type: 'marketing_published',
                    title: 'مادة تسويقية جديدة بالمكتبة',
                    body: `نُشرت مادة جديدة: «${asset.title}» — تكدرين تحفظينها وتشاركيها هسه.`,
                    linkTo: '/partner/marketing',
                    eventKey: `mkt_${assetId}`,
                    read: false,
                    createdAt: serverTimestamp(),
                  });
                });
              await notifyBatch.commit();
            } catch {
              // non-fatal notification fanout error
            }
          }
        }
        toast(existingId ? 'تحدّثت المادة التسويقية.' : 'انضافت المادة التسويقية.');
        return true;
      } catch (err) {
        handleFirestoreError(err, OperationType.WRITE, `marketingAssets/${assetId}`);
      }
    },
    [allPartners, isAdmin, toast, writeAudit],
  );

  const deleteMarketingAsset = useCallback(
    async (assetId: string): Promise<boolean> => {
      if (!isAdmin) return false;
      const target = marketingAssets.find((a) => a.id === assetId);
      try {
        await deleteDoc(doc(db, 'marketingAssets', assetId));
        if (target?.storagePath) {
          void deleteStorageObjectByPath(target.storagePath);
        }
        await setDoc(
          doc(db, 'auditLogs', makeId('aud')),
          writeAudit('delete_marketing_asset', 'marketingAsset', assetId, `حذف المادة التسويقية ${assetId}`),
        );
        toast('انحذفت المادة التسويقية.', 'info');
        return true;
      } catch (err) {
        handleFirestoreError(err, OperationType.DELETE, `marketingAssets/${assetId}`);
      }
    },
    [isAdmin, marketingAssets, toast, writeAudit],
  );

  const seedDefaultMarketingAssets = useCallback(async (): Promise<boolean> => {
    if (!isAdmin) return false;
    try {
      const batch = writeBatch(db);
      DEFAULT_MARKETING_ASSETS.forEach((item, idx) => {
        const ref = doc(db, 'marketingAssets', `starter_${idx + 1}`);
        batch.set(ref, {
          ...item,
          createdAt: serverTimestamp(),
          updatedAt: serverTimestamp(),
        });
      });
      await batch.commit();
      toast('انضافت الحزمة الأساسية لمكتبة التسويق.');
      return true;
    } catch (err) {
      handleFirestoreError(err, OperationType.WRITE, 'marketingAssets');
    }
  }, [isAdmin, toast]);

  const syncPromoVideosToLibrary = useCallback(async (): Promise<boolean> => {
    if (!isAdmin) return false;
    try {
      const videoItems = DEFAULT_MARKETING_ASSETS.filter(
        (item) => item.category === 'video' && item.videoUrl,
      );
      const existingUrls = new Set(marketingAssets.map((a) => a.videoUrl).filter(Boolean));
      const missing = videoItems.filter((item) => !existingUrls.has(item.videoUrl));
      if (missing.length === 0) {
        toast('كل الفيديوهات الترويجية الأربعة موجودة بالفعل بالمكتبة.', 'info');
        return true;
      }
      const batch = writeBatch(db);
      missing.forEach((item, idx) => {
        const ref = doc(db, 'marketingAssets', `promo_video_${idx + 1}_${Date.now().toString(36)}`);
        batch.set(ref, {
          ...item,
          createdAt: serverTimestamp(),
          updatedAt: serverTimestamp(),
        });
      });
      await batch.commit();
      toast(`انضاف ${missing.length} فيديوهات ترويجية لمكتبة التسويق.`);
      return true;
    } catch (err) {
      handleFirestoreError(err, OperationType.WRITE, 'marketingAssets');
    }
  }, [isAdmin, marketingAssets, toast]);

  const saveRecruitmentAsset = useCallback(
    async (
      asset: Omit<RecruitmentAsset, 'id' | 'createdAt' | 'updatedAt'>,
      existingId?: string,
    ): Promise<boolean> => {
      if (!isAdmin) return false;
      const assetId = existingId ?? makeId('rec_asset');
      try {
        if (existingId) {
          await updateDoc(doc(db, 'recruitmentAssets', assetId), {
            ...asset,
            updatedAt: serverTimestamp(),
          });
          await setDoc(
            doc(db, 'auditLogs', makeId('aud')),
            writeAudit('update_recruitment_asset', 'recruitmentAsset', assetId, `تحديث مادة استقطاب: ${asset.title}`),
          );
        } else {
          await setDoc(doc(db, 'recruitmentAssets', assetId), {
            ...asset,
            createdAt: serverTimestamp(),
            updatedAt: serverTimestamp(),
          });
          await setDoc(
            doc(db, 'auditLogs', makeId('aud')),
            writeAudit('create_recruitment_asset', 'recruitmentAsset', assetId, `إضافة مادة استقطاب: ${asset.title}`),
          );
        }
        toast(existingId ? 'تم تحديث مادة الاستقطاب.' : 'تمت إضافة مادة الاستقطاب لمكتبة المشرفين.');
        return true;
      } catch (err) {
        handleFirestoreError(err, OperationType.WRITE, `recruitmentAssets/${assetId}`);
      }
    },
    [isAdmin, toast, writeAudit],
  );

  const deleteRecruitmentAsset = useCallback(
    async (assetId: string): Promise<boolean> => {
      if (!isAdmin) return false;
      const target = recruitmentAssets.find((a) => a.id === assetId);
      try {
        await deleteDoc(doc(db, 'recruitmentAssets', assetId));
        if (target?.storagePath) {
          void deleteStorageObjectByPath(target.storagePath);
        }
        await setDoc(
          doc(db, 'auditLogs', makeId('aud')),
          writeAudit('delete_recruitment_asset', 'recruitmentAsset', assetId, `حذف مادة استقطاب ${assetId}`),
        );
        toast('تم حذف مادة الاستقطاب.', 'info');
        return true;
      } catch (err) {
        handleFirestoreError(err, OperationType.DELETE, `recruitmentAssets/${assetId}`);
      }
    },
    [isAdmin, recruitmentAssets, toast, writeAudit],
  );

  const seedDefaultRecruitmentAssets = useCallback(async (): Promise<boolean> => {
    if (!isAdmin) return false;
    try {
      const batch = writeBatch(db);
      DEFAULT_RECRUITMENT_ASSETS.forEach((item, idx) => {
        const ref = doc(db, 'recruitmentAssets', `rec_starter_${idx + 1}`);
        batch.set(ref, {
          ...item,
          createdAt: serverTimestamp(),
          updatedAt: serverTimestamp(),
        });
      });
      await batch.commit();
      toast('تمت إضافة الحزمة الافتراضية لمواد الاستقطاب.');
      return true;
    } catch (err) {
      handleFirestoreError(err, OperationType.WRITE, 'recruitmentAssets');
    }
  }, [isAdmin, toast]);

  const markSupervisorWelcomeSeen = useCallback(
    async (forceValue = true): Promise<void> => {
      const uid = firebaseUser?.uid;
      if (!uid || !hasConfirmedSupervisorAccount) return;
      const progressRef = doc(db, 'supervisorTrainingProgress', uid);
      const currentComm = partnerSettings.commissionSupervisor ?? 5000;
      const currentVersion = partnerSettings.trainingVersion ?? 1;
      const activeMatCount = supervisorTrainingMaterials.filter((m) => m.active).length;

      try {
        if (supervisorTrainingProgress) {
          await updateDoc(progressRef, {
            welcomeSeen: forceValue,
            seenCommissionSupervisor:
              supervisorTrainingProgress.seenCommissionSupervisor ?? currentComm,
            seenTrainingVersion:
              supervisorTrainingProgress.seenTrainingVersion ?? currentVersion,
            seenMaterialCount:
              supervisorTrainingProgress.seenMaterialCount ?? activeMatCount,
            startedAt: supervisorTrainingProgress.startedAt ?? serverTimestamp(),
            updatedAt: serverTimestamp(),
          });
        } else {
          await setDoc(progressRef, {
            uid,
            welcomeSeen: forceValue,
            completedLessonIds: [],
            lastLessonId: 'lesson_1',
            startedAt: serverTimestamp(),
            completedAt: null,
            seenCommissionSupervisor: currentComm,
            seenTrainingVersion: currentVersion,
            seenMaterialCount: activeMatCount,
            updatedAt: serverTimestamp(),
          });
        }
      } catch (err) {
        handleFirestoreError(err, OperationType.WRITE, `supervisorTrainingProgress/${uid}`);
      }
    },
    [
      firebaseUser?.uid,
      hasConfirmedSupervisorAccount,
      partnerSettings.commissionSupervisor,
      partnerSettings.trainingVersion,
      supervisorTrainingMaterials,
      supervisorTrainingProgress,
    ],
  );

  const toggleSupervisorLessonCompleted = useCallback(
    async (lessonId: string, complete?: boolean, lastLessonId?: string): Promise<void> => {
      const uid = firebaseUser?.uid;
      if (!uid || !hasConfirmedSupervisorAccount) return;
      const progressRef = doc(db, 'supervisorTrainingProgress', uid);
      const existingIds = supervisorTrainingProgress?.completedLessonIds ?? [];
      const alreadyDone = existingIds.includes(lessonId);
      const shouldComplete = typeof complete === 'boolean' ? complete : !alreadyDone;

      const nextIds = shouldComplete
        ? Array.from(new Set([...existingIds, lessonId])).slice(0, 20)
        : existingIds.filter((id) => id !== lessonId).slice(0, 20);
      const allCompletedNow = nextIds.length >= 10;

      const currentComm = partnerSettings.commissionSupervisor ?? 5000;
      const currentVersion = partnerSettings.trainingVersion ?? 1;
      const activeMatCount = supervisorTrainingMaterials.filter((m) => m.active).length;

      try {
        if (supervisorTrainingProgress) {
          await updateDoc(progressRef, {
            welcomeSeen: true,
            completedLessonIds: nextIds,
            lastLessonId: (lastLessonId ?? lessonId).slice(0, 40),
            completedAt: allCompletedNow
              ? supervisorTrainingProgress.completedAt ?? serverTimestamp()
              : null,
            updatedAt: serverTimestamp(),
          });
        } else {
          await setDoc(progressRef, {
            uid,
            welcomeSeen: true,
            completedLessonIds: nextIds,
            lastLessonId: (lastLessonId ?? lessonId).slice(0, 40),
            startedAt: serverTimestamp(),
            completedAt: allCompletedNow ? serverTimestamp() : null,
            seenCommissionSupervisor: currentComm,
            seenTrainingVersion: currentVersion,
            seenMaterialCount: activeMatCount,
            updatedAt: serverTimestamp(),
          });
        }
      } catch (err) {
        handleFirestoreError(err, OperationType.WRITE, `supervisorTrainingProgress/${uid}`);
      }
    },
    [
      firebaseUser?.uid,
      hasConfirmedSupervisorAccount,
      partnerSettings.commissionSupervisor,
      partnerSettings.trainingVersion,
      supervisorTrainingMaterials,
      supervisorTrainingProgress,
    ],
  );

  const setSupervisorLastLesson = useCallback(
    async (lessonId: string): Promise<void> => {
      const uid = firebaseUser?.uid;
      if (!uid || !hasConfirmedSupervisorAccount) return;
      const safeLesson = lessonId.slice(0, 40);
      if (supervisorTrainingProgress?.lastLessonId === safeLesson) return;
      const progressRef = doc(db, 'supervisorTrainingProgress', uid);
      const currentComm = partnerSettings.commissionSupervisor ?? 5000;
      const currentVersion = partnerSettings.trainingVersion ?? 1;
      const activeMatCount = supervisorTrainingMaterials.filter((m) => m.active).length;

      try {
        if (supervisorTrainingProgress) {
          await updateDoc(progressRef, {
            welcomeSeen: true,
            lastLessonId: safeLesson,
            updatedAt: serverTimestamp(),
          });
        } else {
          await setDoc(progressRef, {
            uid,
            welcomeSeen: true,
            completedLessonIds: [],
            lastLessonId: safeLesson,
            startedAt: serverTimestamp(),
            completedAt: null,
            seenCommissionSupervisor: currentComm,
            seenTrainingVersion: currentVersion,
            seenMaterialCount: activeMatCount,
            updatedAt: serverTimestamp(),
          });
        }
      } catch (err) {
        handleFirestoreError(err, OperationType.WRITE, `supervisorTrainingProgress/${uid}`);
      }
    },
    [
      firebaseUser?.uid,
      hasConfirmedSupervisorAccount,
      partnerSettings.commissionSupervisor,
      partnerSettings.trainingVersion,
      supervisorTrainingMaterials,
      supervisorTrainingProgress,
    ],
  );

  const acknowledgeSupervisorTrainingUpdates = useCallback(async (): Promise<void> => {
    const uid = firebaseUser?.uid;
    if (!uid || !hasConfirmedSupervisorAccount) return;
    const progressRef = doc(db, 'supervisorTrainingProgress', uid);
    const currentComm = partnerSettings.commissionSupervisor ?? 5000;
    const currentVersion = partnerSettings.trainingVersion ?? 1;
    const activeMatCount = supervisorTrainingMaterials.filter((m) => m.active).length;

    try {
      if (supervisorTrainingProgress) {
        await updateDoc(progressRef, {
          welcomeSeen: true,
          seenCommissionSupervisor: currentComm,
          seenTrainingVersion: currentVersion,
          seenMaterialCount: activeMatCount,
          updatedAt: serverTimestamp(),
        });
      } else {
        await setDoc(progressRef, {
          uid,
          welcomeSeen: true,
          completedLessonIds: [],
          lastLessonId: 'lesson_1',
          startedAt: serverTimestamp(),
          completedAt: null,
          seenCommissionSupervisor: currentComm,
          seenTrainingVersion: currentVersion,
          seenMaterialCount: activeMatCount,
          updatedAt: serverTimestamp(),
        });
      }
      toast('تم تأكيد الاطلاع على آخر تحديثات التدريب والعمولات.');
    } catch (err) {
      handleFirestoreError(err, OperationType.WRITE, `supervisorTrainingProgress/${uid}`);
    }
  }, [
    firebaseUser?.uid,
    hasConfirmedSupervisorAccount,
    partnerSettings.commissionSupervisor,
    partnerSettings.trainingVersion,
    supervisorTrainingMaterials,
    supervisorTrainingProgress,
    toast,
  ]);

  const saveSupervisorTrainingMaterial = useCallback(
    async (
      material: Omit<SupervisorTrainingMaterial, 'id' | 'createdAt' | 'updatedAt'>,
      existingId?: string,
    ): Promise<boolean> => {
      if (!isAdmin) return false;
      const materialId = existingId ?? makeId('trn_mat');
      const payload = {
        title: clampText(material.title, 140),
        description: material.description ? clampText(material.description, 400) : null,
        track: material.track,
        kind: material.kind,
        lessonRef: material.lessonRef ? clampText(material.lessonRef, 40) : null,
        body: material.body ? clampText(material.body, 4000) : null,
        mediaUrl: material.mediaUrl ? clampText(material.mediaUrl, 300000) : null,
        videoUrl: material.videoUrl ? clampText(material.videoUrl, 2000) : null,
        storagePath: material.storagePath ? clampText(material.storagePath, 300) : null,
        storageSizeBytes:
          typeof material.storageSizeBytes === 'number' ? material.storageSizeBytes : null,
        mimeType: material.mimeType ? clampText(material.mimeType, 80) : null,
        fileName: material.fileName ? clampText(material.fileName, 160) : null,
        fileFormat: material.fileFormat ? clampText(material.fileFormat, 24) : null,
        fileSizeLabel: material.fileSizeLabel ? clampText(material.fileSizeLabel, 40) : null,
        durationLabel: material.durationLabel ? clampText(material.durationLabel, 40) : null,
        active: Boolean(material.active),
        sortOrder: Number.isFinite(material.sortOrder) ? material.sortOrder : 1,
      };

      try {
        if (existingId) {
          await updateDoc(doc(db, 'supervisorTrainingMaterials', materialId), {
            ...payload,
            updatedAt: serverTimestamp(),
          });
          await setDoc(
            doc(db, 'auditLogs', makeId('aud')),
            writeAudit(
              'update_supervisor_training',
              'supervisorTrainingMaterial',
              materialId,
              `تحديث مادة تدريبية للمشرفات: ${payload.title}`,
            ),
          );
        } else {
          await setDoc(doc(db, 'supervisorTrainingMaterials', materialId), {
            ...payload,
            createdAt: serverTimestamp(),
            updatedAt: serverTimestamp(),
          });
          await setDoc(
            doc(db, 'auditLogs', makeId('aud')),
            writeAudit(
              'create_supervisor_training',
              'supervisorTrainingMaterial',
              materialId,
              `إضافة مادة تدريبية للمشرفات: ${payload.title}`,
            ),
          );
        }
        toast(existingId ? 'تم تحديث المادة التدريبية.' : 'تمت إضافة المادة إلى مكتبة التدريب المستمرة.');
        return true;
      } catch (err) {
        handleFirestoreError(err, OperationType.WRITE, `supervisorTrainingMaterials/${materialId}`);
      }
    },
    [isAdmin, toast, writeAudit],
  );

  const deleteSupervisorTrainingMaterial = useCallback(
    async (materialId: string): Promise<boolean> => {
      if (!isAdmin) return false;
      const target = supervisorTrainingMaterials.find((m) => m.id === materialId);
      try {
        await deleteDoc(doc(db, 'supervisorTrainingMaterials', materialId));
        if (target?.storagePath) {
          void deleteStorageObjectByPath(target.storagePath);
        }
        await setDoc(
          doc(db, 'auditLogs', makeId('aud')),
          writeAudit(
            'delete_supervisor_training',
            'supervisorTrainingMaterial',
            materialId,
            `حذف مادة تدريبية ${materialId}`,
          ),
        );
        toast('تم حذف المادة التدريبية.', 'info');
        return true;
      } catch (err) {
        handleFirestoreError(err, OperationType.DELETE, `supervisorTrainingMaterials/${materialId}`);
      }
    },
    [isAdmin, supervisorTrainingMaterials, toast, writeAudit],
  );

  const seedDefaultSupervisorTrainingMaterials = useCallback(async (): Promise<boolean> => {
    if (!isAdmin) return false;
    try {
      const batch = writeBatch(db);
      DEFAULT_TRAINING_MATERIALS.forEach((item) => {
        const ref = doc(db, 'supervisorTrainingMaterials', item.id);
        batch.set(ref, {
          title: clampText(item.title, 140),
          description: item.description ? clampText(item.description, 400) : null,
          track: item.track,
          kind: item.kind,
          lessonRef: item.lessonRef ? clampText(item.lessonRef, 40) : null,
          body: item.body ? clampText(item.body, 4000) : null,
          mediaUrl: null,
          videoUrl: null,
          storagePath: null,
          storageSizeBytes: null,
          mimeType: null,
          fileName: null,
          fileFormat: null,
          fileSizeLabel: null,
          durationLabel: item.durationLabel ? clampText(item.durationLabel, 40) : null,
          active: item.active,
          sortOrder: item.sortOrder,
          createdAt: serverTimestamp(),
          updatedAt: serverTimestamp(),
        });
      });
      await batch.commit();
      await setDoc(
        doc(db, 'auditLogs', makeId('aud')),
        writeAudit(
          'seed_supervisor_training',
          'supervisorTrainingMaterial',
          'starter_pack',
          'إضافة الحزمة الافتراضية لمكتبة التدريب المستمرة',
        ),
      );
      toast('تمت إضافة الحزمة الافتراضية لمكتبة التدريب المستمرة.');
      return true;
    } catch (err) {
      handleFirestoreError(err, OperationType.WRITE, 'supervisorTrainingMaterials');
    }
  }, [isAdmin, toast, writeAudit]);

  const bumpSupervisorTrainingVersion = useCallback(async (): Promise<boolean> => {
    if (!isAdmin) return false;
    const nextVersion = (partnerSettings.trainingVersion ?? 1) + 1;
    try {
      await setDoc(
        doc(db, 'systemSettings', 'partnerProgram'),
        {
          ...partnerSettings,
          trainingVersion: nextVersion,
          updatedAt: serverTimestamp(),
        },
        { merge: true },
      );
      await setDoc(
        doc(db, 'auditLogs', makeId('aud')),
        writeAudit(
          'bump_supervisor_training_version',
          'systemSettings',
          'partnerProgram',
          `إرسال إشعار تحديث تدريبي للمشرفات (النسخة ${nextVersion})`,
        ),
      );
      toast(`تم إرسال تنبيه التحديث التدريبي (الإصدار ${nextVersion}) لجميع مشرفات الاستقطاب.`);
      return true;
    } catch (err) {
      handleFirestoreError(err, OperationType.WRITE, 'systemSettings/partnerProgram');
    }
  }, [isAdmin, partnerSettings, toast, writeAudit]);

  const submitProductReview = useCallback(
    async (
      input: NewProductReviewInput,
    ): Promise<{ ok: boolean; error?: string }> => {
      const validation = validateReviewInput(input);
      if (!validation.ok || !validation.cleaned) {
        const firstErr =
          validation.errors.authorName ||
          validation.errors.rating ||
          validation.errors.comment ||
          validation.errors.city ||
          'تحققي من بيانات التقييم وحاولي مرة ثانية.';
        return { ok: false, error: firstErr };
      }

      const guard = checkReviewAntiSpamGuard({
        authorName: validation.cleaned.authorName,
        comment: validation.cleaned.comment,
      });
      if (!guard.allowed) {
        return { ok: false, error: guard.reason ?? 'يرجى الانتظار قبل إرسال تقييم جديد.' };
      }

      const reviewId = makeId('rev');
      const clientSubmissionKey = buildReviewFingerprint(
        validation.cleaned.authorName,
        validation.cleaned.comment,
      );

      try {
        await setDoc(doc(db, 'productReviews', reviewId), {
          authorName: validation.cleaned.authorName,
          city: validation.cleaned.city,
          rating: validation.cleaned.rating,
          comment: validation.cleaned.comment,
          status: 'pending',
          purchaseType: 'visitor',
          verifiedPurchase: false,
          clientSubmissionKey,
          createdAt: serverTimestamp(),
          updatedAt: serverTimestamp(),
        });

        recordReviewSubmissionGuard({
          authorName: validation.cleaned.authorName,
          comment: validation.cleaned.comment,
        });

        toast('تم استلام تقييمج وسينشر بعد مراجعة الإدارة.', 'ok');
        return { ok: true };
      } catch (err) {
        console.error('Review submission failed:', err);
        return {
          ok: false,
          error: 'تعذّر إرسال التقييم حالياً، تحققي من الاتصال وحاولي مجدداً.',
        };
      }
    },
    [toast],
  );

  const moderateProductReview = useCallback(
    async (
      reviewId: string,
      decision: Exclude<ProductReviewStatus, 'pending'>,
      options: { moderationNote?: string; verifiedPurchase?: boolean } = {},
    ): Promise<boolean> => {
      if (!isAdmin || !firebaseUser?.email) return false;
      const target = allReviews.find((r) => r.id === reviewId);
      const nextVerified =
        typeof options.verifiedPurchase === 'boolean'
          ? options.verifiedPurchase
          : Boolean(target?.verifiedPurchase);
      const cleanNote = (options.moderationNote ?? '').trim().slice(0, 300);

      try {
        await updateDoc(doc(db, 'productReviews', reviewId), {
          status: decision,
          verifiedPurchase: nextVerified,
          purchaseType: nextVerified ? 'verified' : 'visitor',
          moderationNote: cleanNote || null,
          moderatedBy: firebaseUser.email,
          moderatedAt: serverTimestamp(),
          updatedAt: serverTimestamp(),
        });

        await setDoc(
          doc(db, 'auditLogs', makeId('aud')),
          writeAudit(
            `moderate_review_${decision}`,
            'productReview',
            reviewId,
            `${decision === 'approved' ? 'اعتماد ونشر' : 'رفض'} تقييم (${target?.authorName ?? reviewId})${cleanNote ? ` — ${cleanNote}` : ''}`,
          ),
        );

        toast(decision === 'approved' ? 'تم نشر التقييم بالمتجر.' : 'تم رفض التقييم.');
        return true;
      } catch (err) {
        handleFirestoreError(err, OperationType.UPDATE, `productReviews/${reviewId}`);
      }
    },
    [allReviews, firebaseUser?.email, isAdmin, toast, writeAudit],
  );

  const deleteProductReview = useCallback(
    async (reviewId: string): Promise<boolean> => {
      if (!isAdmin) return false;
      const target = allReviews.find((r) => r.id === reviewId);
      try {
        await deleteDoc(doc(db, 'productReviews', reviewId));
        await setDoc(
          doc(db, 'auditLogs', makeId('aud')),
          writeAudit(
            'delete_product_review',
            'productReview',
            reviewId,
            `حذف تقييم (${target?.authorName ?? reviewId})`,
          ),
        );
        toast('تم حذف التقييم نهائياً.');
        return true;
      } catch (err) {
        handleFirestoreError(err, OperationType.DELETE, `productReviews/${reviewId}`);
      }
    },
    [allReviews, isAdmin, toast, writeAudit],
  );

  const value = useMemo<AppContextValue>(
    () => ({
      authReady,
      firebaseUser,
      isAdmin,
      partnerAccount,
      partnerLoading,
      supervisorAccount,
      supervisorLoading,
      publicSettings,
      partnerSettings,
      privateSettings,
      marketingAssets,
      recruitmentAssets,
      supervisorTrainingMaterials,
      supervisorTrainingProgress,
      supervisorTrainingLoaded,
      partnerOrders,
      teamOrders,
      teamMembers,
      partnerLedger,
      partnerPayouts,
      partnerRewardRequests,
      partnerNotifications,
      supervisorRecruits,
      supervisorReferrals,
      supervisorFunnelEvents,
      supervisorLedger,
      supervisorPayouts,
      supervisorNotifications,
      allOrders,
      allPartners,
      allSupervisors,
      allSupervisorPublic,
      allSupervisorInvites,
      allRecruitmentReferrals,
      allRecruitmentAttempts,
      allFunnelEvents,
      allLedger,
      allPayouts,
      allRewardRequests,
      auditLogs,
      adminInviteVisits,
      approvedReviews,
      allReviews,
      signInWithGoogle,
      logout,
      pendingInviteUid,
      pendingSupervisorUid,
      pendingSupervisorCode,
      captureInviteCode,
      resolveSupervisorByRef,
      captureSupervisorLink,
      registerSupervisorVisit,
      recordRecruitmentFunnelEvent,
      completePartnerRegistration,
      updatePartnerProfile,
      markOnboardingCompleted,
      checklistFlags,
      markChecklistAction,
      toggleChecklistAction,
      markNotificationRead,
      markAllNotificationsRead,
      markAllSupervisorNotificationsRead,
      resolvePartnerByRef,
      captureStoreReferral,
      getActiveAttributionPartner,
      registerVisit,
      registerInviteVisit,
      registerAdminInviteVisit,
      submitOrder,
      submitManualOrder,
      getStoredOrderSummary,
      requestMasterCardPayout,
      requestSupervisorPayout,
      correctPayoutCardDetails,
      correctSupervisorPayoutCardDetails,
      claimRewardTier,
      updateOrderStatus,
      updateOrderAdminNote,
      correctOrderSource,
      togglePartnerStatus,
      createSupervisorInvite,
      revokeSupervisorInvite,
      fetchSupervisorInvitePublic,
      fetchSupervisorInvitePrivate,
      logSupervisorInvitePartnerConflict,
      acceptSupervisorInvite,
      grantSupervisorRole,
      setSupervisorStatus,
      toggleSupervisorLink,
      overridePartnerSupervisorReferral,
      updatePayoutStatus,
      reviewRewardRequest,
      savePublicSettings,
      savePartnerProgramSettings,
      savePrivateSettings,
      saveMarketingAsset,
      deleteMarketingAsset,
      seedDefaultMarketingAssets,
      syncPromoVideosToLibrary,
      saveRecruitmentAsset,
      deleteRecruitmentAsset,
      seedDefaultRecruitmentAssets,
      markSupervisorWelcomeSeen,
      toggleSupervisorLessonCompleted,
      setSupervisorLastLesson,
      acknowledgeSupervisorTrainingUpdates,
      saveSupervisorTrainingMaterial,
      deleteSupervisorTrainingMaterial,
      seedDefaultSupervisorTrainingMaterials,
      bumpSupervisorTrainingVersion,
      submitProductReview,
      moderateProductReview,
      deleteProductReview,
      toasts,
      toast,
    }),
    [
      authReady,
      firebaseUser,
      isAdmin,
      partnerAccount,
      partnerLoading,
      supervisorAccount,
      supervisorLoading,
      publicSettings,
      partnerSettings,
      privateSettings,
      marketingAssets,
      recruitmentAssets,
      supervisorTrainingMaterials,
      supervisorTrainingProgress,
      supervisorTrainingLoaded,
      partnerOrders,
      teamOrders,
      teamMembers,
      partnerLedger,
      partnerPayouts,
      partnerRewardRequests,
      partnerNotifications,
      supervisorRecruits,
      supervisorReferrals,
      supervisorFunnelEvents,
      supervisorLedger,
      supervisorPayouts,
      supervisorNotifications,
      allOrders,
      allPartners,
      allSupervisors,
      allSupervisorPublic,
      allSupervisorInvites,
      allRecruitmentReferrals,
      allRecruitmentAttempts,
      allFunnelEvents,
      allLedger,
      allPayouts,
      allRewardRequests,
      auditLogs,
      adminInviteVisits,
      approvedReviews,
      allReviews,
      signInWithGoogle,
      logout,
      pendingInviteUid,
      pendingSupervisorUid,
      pendingSupervisorCode,
      captureInviteCode,
      resolveSupervisorByRef,
      captureSupervisorLink,
      registerSupervisorVisit,
      recordRecruitmentFunnelEvent,
      completePartnerRegistration,
      updatePartnerProfile,
      markOnboardingCompleted,
      checklistFlags,
      markChecklistAction,
      toggleChecklistAction,
      markNotificationRead,
      markAllNotificationsRead,
      markAllSupervisorNotificationsRead,
      resolvePartnerByRef,
      captureStoreReferral,
      getActiveAttributionPartner,
      registerVisit,
      registerInviteVisit,
      registerAdminInviteVisit,
      submitOrder,
      submitManualOrder,
      getStoredOrderSummary,
      requestMasterCardPayout,
      requestSupervisorPayout,
      correctPayoutCardDetails,
      correctSupervisorPayoutCardDetails,
      claimRewardTier,
      updateOrderStatus,
      updateOrderAdminNote,
      correctOrderSource,
      togglePartnerStatus,
      createSupervisorInvite,
      revokeSupervisorInvite,
      fetchSupervisorInvitePublic,
      fetchSupervisorInvitePrivate,
      logSupervisorInvitePartnerConflict,
      acceptSupervisorInvite,
      grantSupervisorRole,
      setSupervisorStatus,
      toggleSupervisorLink,
      overridePartnerSupervisorReferral,
      updatePayoutStatus,
      reviewRewardRequest,
      savePublicSettings,
      savePartnerProgramSettings,
      savePrivateSettings,
      saveMarketingAsset,
      deleteMarketingAsset,
      seedDefaultMarketingAssets,
      syncPromoVideosToLibrary,
      saveRecruitmentAsset,
      deleteRecruitmentAsset,
      seedDefaultRecruitmentAssets,
      markSupervisorWelcomeSeen,
      toggleSupervisorLessonCompleted,
      setSupervisorLastLesson,
      acknowledgeSupervisorTrainingUpdates,
      saveSupervisorTrainingMaterial,
      deleteSupervisorTrainingMaterial,
      seedDefaultSupervisorTrainingMaterials,
      bumpSupervisorTrainingVersion,
      submitProductReview,
      moderateProductReview,
      deleteProductReview,
      toasts,
      toast,
    ],
  );

  return <AppContext.Provider value={value}>{children}</AppContext.Provider>;
}

export function useApp() {
  const ctx = useContext(AppContext);
  if (!ctx) throw new Error('useApp must be used inside AppProvider');
  return ctx;
}

export function useCopy() {
  const { toast } = useApp();
  const [copied, setCopied] = useState<string | null>(null);

  const copy = useCallback(
    async (text: string, message = 'تم النسخ للحافظة') => {
      try {
        if (navigator.clipboard && window.isSecureContext) {
          await navigator.clipboard.writeText(text);
        } else {
          const area = document.createElement('textarea');
          area.value = text;
          area.style.position = 'fixed';
          area.style.opacity = '0';
          document.body.appendChild(area);
          area.select();
          document.execCommand('copy');
          document.body.removeChild(area);
        }
        setCopied(text);
        toast(message);
        window.setTimeout(() => {
          setCopied((current) => (current === text ? null : current));
        }, 2000);
      } catch {
        toast('تعذّر النسخ — حدّدي النص يدوياً', 'warn');
      }
    },
    [toast],
  );

  return { copy, copied };
}
