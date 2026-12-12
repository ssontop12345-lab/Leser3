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
  onAuthStateChanged,
  signInWithPopup,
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
  Order,
  OrderStatus,
  OrderStatusHistoryEntry,
  PartnerProgramSettings,
  PartnerPublic,
  PartnerStatus,
  PayoutRequest,
  PayoutStatus,
  PrivateSettings,
  PublicSettings,
  RewardRequest,
  RewardTier,
  SalesPartner,
  SourceType,
  ToastKind,
  ToastMessage,
} from '../types';
import {
  buildSlugAndCode,
  calcFixedOrderCommissions,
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
  publicSettings: PublicSettings;
  partnerSettings: PartnerProgramSettings;
  privateSettings: PrivateSettings;
  marketingAssets: MarketingAsset[];
  // Partner-scoped live data
  partnerOrders: Order[];
  teamOrders: Order[];
  teamMembers: PartnerPublic[];
  partnerLedger: LedgerEntry[];
  partnerPayouts: PayoutRequest[];
  partnerRewardRequests: RewardRequest[];
  partnerNotifications: AppNotification[];
  // Admin-scoped live data
  allOrders: Order[];
  allPartners: SalesPartner[];
  allLedger: LedgerEntry[];
  allPayouts: PayoutRequest[];
  allRewardRequests: RewardRequest[];
  auditLogs: AuditLog[];
  adminInviteVisits: number;
  // Auth & onboarding actions
  signInWithGoogle: () => Promise<User | null>;
  logout: () => Promise<void>;
  pendingInviteUid: string | null;
  captureInviteCode: (codeOrUid: string) => Promise<{
    partner: PartnerPublic | null;
    reason?: 'invalid' | 'self' | 'paused';
  }>;
  completePartnerRegistration: (input: {
    displayName: string;
    phone: string;
    gov: string;
    referredByUid?: string | null;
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
  // Partner financial & reward actions
  requestMasterCardPayout: (input: {
    amount: number;
    cardHolder: string;
    cardNumber: string;
  }) => Promise<boolean>;
  correctPayoutCardDetails: (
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

export function AppProvider({ children }: { children: React.ReactNode }) {
  const [authReady, setAuthReady] = useState(false);
  const [firebaseUser, setFirebaseUser] = useState<User | null>(null);
  const [isAdmin, setIsAdmin] = useState(false);
  const [partnerAccount, setPartnerAccount] = useState<SalesPartner | null>(null);
  const [partnerLoading, setPartnerLoading] = useState(false);

  const [publicSettings, setPublicSettings] = useState<PublicSettings>(DEFAULT_PUBLIC_SETTINGS);
  const [partnerSettings, setPartnerSettings] = useState<PartnerProgramSettings>(
    DEFAULT_PARTNER_PROGRAM_SETTINGS,
  );
  const [privateSettings, setPrivateSettings] = useState<PrivateSettings>(
    DEFAULT_PRIVATE_SETTINGS,
  );
  const [marketingAssets, setMarketingAssets] = useState<MarketingAsset[]>([]);

  const [partnerOrders, setPartnerOrders] = useState<Order[]>([]);
  const [teamOrders, setTeamOrders] = useState<Order[]>([]);
  const [teamMembers, setTeamMembers] = useState<PartnerPublic[]>([]);
  const [partnerLedger, setPartnerLedger] = useState<LedgerEntry[]>([]);
  const [partnerPayouts, setPartnerPayouts] = useState<PayoutRequest[]>([]);
  const [partnerRewardRequests, setPartnerRewardRequests] = useState<RewardRequest[]>([]);
  const [partnerNotifications, setPartnerNotifications] = useState<AppNotification[]>([]);

  const [allOrders, setAllOrders] = useState<Order[]>([]);
  const [allPartners, setAllPartners] = useState<SalesPartner[]>([]);
  const [allLedger, setAllLedger] = useState<LedgerEntry[]>([]);
  const [allPayouts, setAllPayouts] = useState<PayoutRequest[]>([]);
  const [allRewardRequests, setAllRewardRequests] = useState<RewardRequest[]>([]);
  const [auditLogs, setAuditLogs] = useState<AuditLog[]>([]);
  const [adminInviteVisits, setAdminInviteVisits] = useState<number>(0);

  const [pendingInviteUid, setPendingInviteUid] = useState<string | null>(() => {
    return getValidStoredInvite()?.inviterUid ?? null;
  });
  const [checklistFlags, setChecklistFlags] = useState<Record<string, boolean>>({});

  const [toasts, setToasts] = useState<ToastMessage[]>([]);
  const nextToastSeq = useRef(1);
  const manualOrderLockRef = useRef(false);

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

  // Auth listener
  useEffect(() => {
    const unsub = onAuthStateChanged(auth, (user) => {
      setFirebaseUser(user);
      if (!user) {
        setIsAdmin(false);
        setPartnerAccount(null);
        setPartnerLoading(false);
        setAuthReady(true);
        return;
      }

      setPartnerLoading(true);
      setIsAdmin(isPrimaryAdminUser(user));
      setAuthReady(true);
    });
    return unsub;
  }, []);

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

  const hasPartnerAccount = Boolean(partnerAccount);

  // Marketing assets listener (strictly restricted to verified registered partners and admin)
  useEffect(() => {
    if (!authReady || !firebaseUser?.uid || (!isAdmin && !hasPartnerAccount)) {
      setMarketingAssets([]);
      return;
    }
    const path = 'marketingAssets';
    const q = isAdmin
      ? query(collection(db, path), limit(150))
      : query(collection(db, path), where('active', '==', true), limit(100));

    const unsub = onSnapshot(
      q,
      (snap) => {
        const list = snap.docs
          .map((d) => ({ id: d.id, ...(d.data() as Omit<MarketingAsset, 'id'>) }))
          .sort((a, b) => (a.sortOrder ?? 999) - (b.sortOrder ?? 999));
        setMarketingAssets(list);
      },
      (error) => handleFirestoreError(error, OperationType.LIST, path),
    );
    return unsub;
  }, [authReady, firebaseUser?.uid, isAdmin, hasPartnerAccount]);

  // Partner program settings & personal partner doc listener
  useEffect(() => {
    if (!authReady || !firebaseUser) {
      setPartnerSettings(DEFAULT_PARTNER_PROGRAM_SETTINGS);
      setPartnerAccount(null);
      setPartnerLoading(false);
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
      (snap) => {
        if (snap.exists()) {
          setPartnerAccount({
            uid: snap.id,
            ...(snap.data() as Omit<SalesPartner, 'uid'>),
          });
        } else {
          setPartnerAccount(null);
        }
        setPartnerLoading(false);
      },
      (error) => {
        setPartnerLoading(false);
        handleFirestoreError(error, OperationType.GET, partnerPath);
      },
    );

    return () => {
      unsubProg();
      unsubPartner();
    };
  }, [authReady, firebaseUser]);

  // Partner-scoped live data (orders, teamOrders, L1 team, ledger, payouts, rewardRequests, notifications)
  useEffect(() => {
    const uid = firebaseUser?.uid;
    if (!authReady || !uid || !hasPartnerAccount) {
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
            snap.docs.map((d) => ({ id: d.id, ...(d.data() as Omit<LedgerEntry, 'id'>) })),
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
            snap.docs.map((d) => ({ id: d.id, ...(d.data() as Omit<PayoutRequest, 'id'>) })),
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
            snap.docs.map((d) => ({ id: d.id, ...(d.data() as Omit<AppNotification, 'id'>) })),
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
  }, [authReady, firebaseUser?.uid, hasPartnerAccount]);

  // Admin-scoped live data & first-time settings bootstrap
  useEffect(() => {
    if (!authReady || !firebaseUser || !isAdmin || !isPrimaryAdminUser(firebaseUser)) {
      setPrivateSettings(DEFAULT_PRIVATE_SETTINGS);
      setAllOrders([]);
      setAllPartners([]);
      setAllLedger([]);
      setAllPayouts([]);
      setAllRewardRequests([]);
      setAuditLogs([]);
      setAdminInviteVisits(0);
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

    return () => {
      unsubPriv();
      unsubOrders();
      unsubPartners();
      unsubLedger();
      unsubPayouts();
      unsubRewards();
      unsubAudit();
      unsubRecruitStats();
    };
  }, [authReady, firebaseUser, isAdmin]);

  const signInWithGoogle = useCallback(async (): Promise<User | null> => {
    try {
      const cred = await signInWithPopup(auth, googleProvider);
      return cred.user;
    } catch (err) {
      const msg = err instanceof Error ? err.message : '';
      if (msg.includes('popup-closed-by-user')) {
        toast('انسدت نافذة تسجيل الدخول قبل ما يكتمل.', 'info');
      } else {
        toast('تعذّر تسجيل الدخول بحساب كوكل، حاولي مرة ثانية.', 'warn');
      }
      return null;
    }
  }, [toast]);

  const logout = useCallback(async () => {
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
        // Prevent duplicate partner creation and never overwrite existing referredByUid/balances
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
          setPendingInviteUid(null);
          toast('تم استرجاع حسابج وتحديث البيانات الناقصة بدون تكرار.');
          return true;
        }
      } catch (err) {
        handleFirestoreError(err, OperationType.GET, `salesPartners/${user.uid}`);
      }

      let validInviter: string | null = null;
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
        visits: 0,
        inviteVisits: 0,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });

      if (validInviter) {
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
        clearStoredInvite();
        setPendingInviteUid(null);
        toast('أهلاً بيج! انفتح حساب شريكة المبيعات بنجاح.');
        return true;
      } catch (err) {
        handleFirestoreError(err, OperationType.WRITE, `salesPartners/${user.uid}`);
      }
    },
    [pendingInviteUid, toast],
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
      let sourceType = input.sourceType;
      let sourceLabel = input.sourceLabel;
      let sourceCode = input.sourceCode;

      if (partnerId) {
        try {
          const pSnap = await withOrderTimeout(getDoc(doc(db, 'partnerPublic', partnerId)), 10000);
          if (pSnap.exists() && (pSnap.data() as PartnerPublic).status === 'active') {
            const pData = pSnap.data() as PartnerPublic;
            inviterUid = pData.referredByUid ?? null;
          } else {
            partnerId = null;
            inviterUid = null;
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
          sourceType = 'website';
          sourceLabel = ORDER_SOURCES.website.label;
          sourceCode = 'DIRECT';
        }
      } else {
        inviterUid = null;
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
        pointsAwarded: 0,
        clientRequestId,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      };

      try {
        await withOrderTimeout(setDoc(doc(db, 'orders', orderId), payload), 18000);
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
    [publicSettings],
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

        let safeInviterUid = partnerAccount.referredByUid ?? null;
        try {
          const partnerSnap = await withOrderTimeout(getDoc(doc(db, 'salesPartners', firebaseUser.uid)), 10000);
          if (partnerSnap.exists()) {
            const pData = partnerSnap.data() as SalesPartner;
            if (pData.status !== 'active') {
              throw new Error('حسابج موقوف مؤقتاً من الإدارة، ما تكدرين تضيفين طلب يدوي حالياً.');
            }
            safeInviterUid = pData.referredByUid ?? null;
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
          isManualOrder: true,
          createdByUid: firebaseUser.uid,
          createdByName: partnerDisplayName,
          statusHistory: initialHistory,
          commissionSettled: false,
          settledPersonalAmount: 0,
          settledTeamAmount: 0,
          pointsAwarded: 0,
          clientRequestId,
          createdAt: serverTimestamp(),
          updatedAt: serverTimestamp(),
        };

        await withOrderTimeout(setDoc(doc(db, 'orders', orderId), payload), 18000);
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
    [firebaseUser, partnerAccount, publicSettings, toast],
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
          const inviterRef = order.inviterUid ? doc(db, 'salesPartners', order.inviterUid) : null;

          const partnerSnap = partnerRef ? await tx.get(partnerRef) : null;
          const inviterSnap = inviterRef ? await tx.get(inviterRef) : null;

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
            const hasInviter = Boolean(inviterSnap?.exists());
            const { personalCommission, teamCommission, points } = calcFixedOrderCommissions(
              partnerSettings,
              hasInviter,
            );

            const appliedPersonal = hasPartner ? personalCommission : 0;
            const appliedTeam = hasPartner && hasInviter ? teamCommission : 0;
            const appliedPoints = hasPartner ? points : 0;

            orderPatch.commissionSettled = true;
            orderPatch.settledPersonalAmount = appliedPersonal;
            orderPatch.settledTeamAmount = appliedTeam;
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

            if (appliedTeam > 0 && hasInviter && inviterRef && inviterSnap && order.inviterUid) {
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
            const revPoints = order.pointsAwarded ?? 0;

            orderPatch.commissionSettled = false;
            orderPatch.settledPersonalAmount = 0;
            orderPatch.settledTeamAmount = 0;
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
          const oldInviterRef = order.inviterUid ? doc(db, 'salesPartners', order.inviterUid) : null;

          let newPartnerId = input.partnerId ? input.partnerId.trim() : null;
          if (input.sourceType !== 'partner_link' && !newPartnerId) {
            newPartnerId = null;
          }

          const newPartnerRef = newPartnerId ? doc(db, 'salesPartners', newPartnerId) : null;

          const oldPartnerSnap = oldPartnerRef ? await tx.get(oldPartnerRef) : null;
          const oldInviterSnap = oldInviterRef ? await tx.get(oldInviterRef) : null;
          const newPartnerSnap = newPartnerRef ? await tx.get(newPartnerRef) : null;

          if (newPartnerId && (!newPartnerSnap || !newPartnerSnap.exists())) {
            throw new Error('حساب الشريكة المختار غير موجود');
          }

          const newPartnerData = newPartnerSnap?.exists()
            ? (newPartnerSnap.data() as SalesPartner)
            : null;
          const newInviterUid = newPartnerData?.referredByUid ?? null;
          const newInviterRef = newInviterUid ? doc(db, 'salesPartners', newInviterUid) : null;
          const newInviterSnap = newInviterRef ? await tx.get(newInviterRef) : null;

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
            sourceCorrectedAt: serverTimestamp(),
            sourceCorrectedBy: actor,
            sourceCorrectionReason: cleanReason,
            updatedAt: serverTimestamp(),
          };

          // Keep balances/ledger consistent if order already had settled commission
          if (order.commissionSettled) {
            const revPersonal = order.settledPersonalAmount ?? 0;
            const revTeam = order.settledTeamAmount ?? 0;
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
              const hasNewInviter = Boolean(newInviterSnap?.exists());
              const { personalCommission, teamCommission, points } = calcFixedOrderCommissions(
                partnerSettings,
                hasNewInviter,
              );
              const nextPersonal = personalCommission;
              const nextTeam = hasNewInviter ? teamCommission : 0;

              patch.settledPersonalAmount = nextPersonal;
              patch.settledTeamAmount = nextTeam;
              patch.pointsAwarded = points;

              // Note: oldPartner could theoretically differ from newPartner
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

              if (nextTeam > 0 && newInviterRef && newInviterSnap?.exists() && newInviterUid) {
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
        toast('لازم تكتب سبب الرفض بوضوح حتى يظهر للشريكة.', 'warn');
        return false;
      }

      const reqRef = doc(db, 'payoutRequests', requestId);

      try {
        await runTransaction(db, async (tx) => {
          const reqSnap = await tx.get(reqRef);
          if (!reqSnap.exists()) throw new Error('طلب السحب غير موجود');
          const reqData = reqSnap.data() as PayoutRequest;
          const partnerRef = doc(db, 'salesPartners', reqData.partnerId);
          const partnerSnap = await tx.get(partnerRef);

          if (partnerSnap.exists()) {
            const pData = partnerSnap.data() as SalesPartner;
            if (status === 'تم التحويل' && reqData.status !== 'تم التحويل') {
              tx.update(partnerRef, {
                balancePaid: (pData.balancePaid ?? 0) + reqData.amount,
                updatedAt: serverTimestamp(),
              });
            } else if (reqData.status === 'تم التحويل' && status !== 'تم التحويل') {
              tx.update(partnerRef, {
                balancePaid: Math.max(0, (pData.balancePaid ?? 0) - reqData.amount),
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
              ? `انحوّل مبلغ ${reqData.amount.toLocaleString('en-US')} د.ع لبطاقتج (${reqData.maskedCard})${cleanRef ? ` — مرجع: ${cleanRef}` : ''}.`
              : status === 'مرفوض'
                ? `انرفض طلب السحب (${reqData.amount.toLocaleString('en-US')} د.ع) — السبب: ${cleanNote}${cardIssueFlag ? ' (تكدرين تصحّحين بيانات البطاقة من المحفظة).' : '.'}`
                : cardIssueFlag
                  ? `تنبيه بخصوص طلب السحب (${reqData.amount.toLocaleString('en-US')} د.ع): ${cleanNote || 'يرجى تصحيح بيانات الماستر كارد'}.`
                  : `طلب السحب بمبلغ ${reqData.amount.toLocaleString('en-US')} د.ع حالته هسه: ${status}.`;

          tx.set(doc(db, 'notifications', `notif_pay_${requestId}_${statusSlug}`), {
            partnerId: reqData.partnerId,
            type: 'payout_updated',
            title: `تحدّثت حالة طلب السحب إلى «${status}»`,
            body: notifBody,
            linkTo: '/partner/earnings',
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
              `تحديث طلب سحب ${reqData.partnerName} (${reqData.amount.toLocaleString('en-US')} د.ع) إلى ${status}${cardIssueFlag ? ' [مشكلة ببيانات البطاقة]' : ''}`,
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

  const value = useMemo<AppContextValue>(
    () => ({
      authReady,
      firebaseUser,
      isAdmin,
      partnerAccount,
      partnerLoading,
      publicSettings,
      partnerSettings,
      privateSettings,
      marketingAssets,
      partnerOrders,
      teamOrders,
      teamMembers,
      partnerLedger,
      partnerPayouts,
      partnerRewardRequests,
      partnerNotifications,
      allOrders,
      allPartners,
      allLedger,
      allPayouts,
      allRewardRequests,
      auditLogs,
      adminInviteVisits,
      signInWithGoogle,
      logout,
      pendingInviteUid,
      captureInviteCode,
      completePartnerRegistration,
      updatePartnerProfile,
      markOnboardingCompleted,
      checklistFlags,
      markChecklistAction,
      toggleChecklistAction,
      markNotificationRead,
      markAllNotificationsRead,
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
      correctPayoutCardDetails,
      claimRewardTier,
      updateOrderStatus,
      updateOrderAdminNote,
      correctOrderSource,
      togglePartnerStatus,
      updatePayoutStatus,
      reviewRewardRequest,
      savePublicSettings,
      savePartnerProgramSettings,
      savePrivateSettings,
      saveMarketingAsset,
      deleteMarketingAsset,
      seedDefaultMarketingAssets,
      syncPromoVideosToLibrary,
      toasts,
      toast,
    }),
    [
      authReady,
      firebaseUser,
      isAdmin,
      partnerAccount,
      partnerLoading,
      publicSettings,
      partnerSettings,
      privateSettings,
      marketingAssets,
      partnerOrders,
      teamOrders,
      teamMembers,
      partnerLedger,
      partnerPayouts,
      partnerRewardRequests,
      partnerNotifications,
      allOrders,
      allPartners,
      allLedger,
      allPayouts,
      allRewardRequests,
      auditLogs,
      adminInviteVisits,
      signInWithGoogle,
      logout,
      pendingInviteUid,
      captureInviteCode,
      completePartnerRegistration,
      updatePartnerProfile,
      markOnboardingCompleted,
      checklistFlags,
      markChecklistAction,
      toggleChecklistAction,
      markNotificationRead,
      markAllNotificationsRead,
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
      correctPayoutCardDetails,
      claimRewardTier,
      updateOrderStatus,
      updateOrderAdminNote,
      correctOrderSource,
      togglePartnerStatus,
      updatePayoutStatus,
      reviewRewardRequest,
      savePublicSettings,
      savePartnerProgramSettings,
      savePrivateSettings,
      saveMarketingAsset,
      deleteMarketingAsset,
      seedDefaultMarketingAssets,
      syncPromoVideosToLibrary,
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
