export type OrderStatus =
  | 'new'
  | 'awaiting_confirm'
  | 'confirmed'
  | 'preparing'
  | 'shipped'
  | 'delivered'
  | 'cancelled'
  | 'returned';

export type SourceType =
  | 'partner_link'
  | 'manual_partner'
  | 'instagram'
  | 'tiktok'
  | 'whatsapp'
  | 'website'
  | 'ads'
  | 'referral';

export type PartnerStatus = 'active' | 'paused';
export type PayoutStatus =
  | 'قيد المراجعة'
  | 'مقبول'
  | 'قيد التحويل'
  | 'تم التحويل'
  | 'مرفوض'
  | 'طلب جديد';
export type RewardRequestStatus = 'pending' | 'approved' | 'rejected';
export type LedgerKind =
  | 'personal_commission'
  | 'team_commission'
  | 'supervisor_commission'
  | 'supervisor_reversal'
  | 'reward_payout'
  | 'reversal';
export type LedgerStatus = 'credited' | 'reversed' | 'paid';
export type MarketingCategory =
  | 'image'
  | 'product'
  | 'lifestyle'
  | 'stories'
  | 'posts'
  | 'copy'
  | 'howto'
  | 'reply'
  | 'video';
export type ToastKind = 'ok' | 'warn' | 'info';

export type SupervisorStatus = 'active' | 'paused';
export type RecruitmentPeriodFilter = 'today' | '7d' | 'month' | 'all';
export type RecruitmentAssetCategory =
  | 'copy'
  | 'script'
  | 'image'
  | 'video'
  | 'reply'
  | 'onboarding';

export type RecruitmentFunnelStage =
  | 'link_open'
  | 'landing_view'
  | 'cta_click'
  | 'signup_start'
  | 'signup_complete'
  | 'dashboard_visit'
  | 'marketing_view'
  | 'first_order_created'
  | 'first_order_delivered';

export interface ProductSpecs {
  flashCount: string;
  energyLevels: string;
  skinSensor: string;
  flashWindowArea: string;
  accessories: string;
  powerMethod: string;
  extraSpecs: string;
}

export interface FaqItem {
  q: string;
  a: string;
}

export interface PublicSettings {
  productName: string;
  brandName: string;
  price: number;
  currency: string;
  shippingBaghdad: number;
  shippingProvinces: number;
  deliveryDays: string;
  attributionDays: number;
  supportPhone?: string;
  privacyNotice?: string;
  productAvailable: boolean;
  scheduleEnabled: boolean;
  schedulePauseMessage: string;
  specs: ProductSpecs;
  faqs: FaqItem[];
}

export interface RewardTier {
  id: string;
  points: number;
  rewardAmount: number;
  title: string;
  desc: string;
}

export interface PartnerProgramSettings {
  commissionPersonal: number;
  commissionTeam: number;
  commissionSupervisor?: number;
  supervisorAttributionDays?: number;
  trainingVersion?: number;
  pointsPerOrder: number;
  minWithdrawal: number;
  rewardCap: number;
  rewardTiers: RewardTier[];
  futureExtensionsEnabled?: boolean;
  seasonalBonusEnabled?: boolean;
  leaderIncentiveEnabled?: boolean;
}

export interface PrivateSettings {
  internalCost: number;
}

export interface PartnerPublic {
  uid: string;
  displayName: string;
  slug: string;
  code: string;
  gov?: string;
  avatar?: string;
  status: PartnerStatus;
  referredByUid?: string | null;
  supervisorUid?: string | null;
  supervisorCode?: string | null;
  firstDeliveredAt?: unknown;
  lastActivityAt?: unknown;
  supervisorDeliveredCount?: number;
  supervisorEarnedTotal?: number;
  visits: number;
  inviteVisits: number;
  createdAt?: unknown;
  updatedAt?: unknown;
}

export interface SalesPartner {
  uid: string;
  displayName: string;
  email: string;
  phone: string;
  gov: string;
  avatar?: string;
  slug: string;
  code: string;
  referredByUid?: string | null;
  supervisorUid?: string | null;
  supervisorCode?: string | null;
  status: PartnerStatus;
  role: 'partner';
  visits: number;
  inviteVisits: number;
  onboardingCompleted?: boolean;
  balanceDue: number;
  balancePending: number;
  balancePaid: number;
  pointsBalance: number;
  rewardClaimedTotal: number;
  createdAt?: unknown;
  updatedAt?: unknown;
}

export interface SupervisorPublic {
  uid: string;
  displayName: string;
  code: string;
  status: SupervisorStatus;
  linkActive: boolean;
  linkVisits: number;
  createdAt?: unknown;
  updatedAt?: unknown;
}

export interface RecruitmentSupervisor {
  uid: string;
  displayName: string;
  email: string;
  code: string;
  role?: 'supervisor';
  inviteId?: string | null;
  status: SupervisorStatus;
  linkActive: boolean;
  linkVisits: number;
  recruitsCount: number;
  deliveredOrdersCount: number;
  balanceDue: number;
  balancePending: number;
  balancePaid: number;
  reversedTotal: number;
  assignedBy?: string | null;
  notes?: string | null;
  createdAt?: unknown;
  updatedAt?: unknown;
}

export interface SupervisorInviteUse {
  uid: string;
  email: string;
  displayName: string;
  usedAtIso: string;
}

export interface SupervisorInvitePublic {
  id: string;
  label: string;
  revoked: boolean;
  emailRestricted: boolean;
  maxUses: number;
  usedCount: number;
  expiresAt: unknown;
  createdAt?: unknown;
  updatedAt?: unknown;
}

export interface SupervisorInvite {
  id: string;
  label: string;
  restrictedEmail?: string | null;
  codePrefix?: string | null;
  notes?: string | null;
  revoked: boolean;
  maxUses: number;
  usedCount: number;
  expiresAt: unknown;
  createdBy: string;
  lastUsedByUid?: string | null;
  lastUsedByEmail?: string | null;
  lastUsedByName?: string | null;
  lastUsedAt?: unknown;
  uses?: SupervisorInviteUse[];
  createdAt?: unknown;
  updatedAt?: unknown;
}

export interface RecruitmentReferral {
  id: string;
  partnerUid: string;
  partnerName: string;
  supervisorUid: string;
  supervisorCode: string;
  source: 'link' | 'admin_override';
  overrideReason?: string | null;
  assignedBy?: string | null;
  joinedAt?: unknown;
  updatedAt?: unknown;
}

export interface RecruitmentReferralAttempt {
  id: string;
  supervisorUid?: string | null;
  supervisorCode: string;
  candidateUid?: string | null;
  candidateEmail?: string | null;
  reason:
    | 'not_found'
    | 'supervisor_paused'
    | 'link_disabled'
    | 'self_referral'
    | 'already_registered'
    | 'conflict_existing_attribution'
    | 'existing_partner_invite_conflict';
  existingSupervisorUid?: string | null;
  createdAt?: unknown;
}

export interface RecruitmentFunnelEvent {
  id: string;
  supervisorUid: string;
  stage: RecruitmentFunnelStage;
  actorKey: string;
  partnerUid?: string | null;
  createdAt?: unknown;
}

export interface RecruitmentAsset {
  id: string;
  title: string;
  description?: string | null;
  category: RecruitmentAssetCategory;
  subTag?: string | null;
  body?: string | null;
  mediaUrl?: string | null;
  videoUrl?: string | null;
  storagePath?: string | null;
  storageSizeBytes?: number | null;
  mimeType?: string | null;
  fileName?: string | null;
  fileFormat?: string | null;
  fileSizeLabel?: string | null;
  ratio?: string | null;
  active: boolean;
  sortOrder: number;
  createdAt?: unknown;
  updatedAt?: unknown;
}

export interface OrderStatusHistoryEntry {
  status: OrderStatus;
  at: string;
  by: string;
  note?: string | null;
}

export interface Order {
  id: string;
  orderCode: string;
  customerName: string;
  customerPhone: string;
  altPhone?: string | null;
  gov: string;
  area: string;
  landmark: string;
  note?: string | null;
  qty: number;
  unitPrice: number;
  shippingFee: number;
  totalAmount: number;
  status: OrderStatus;
  sourceType: SourceType;
  sourceLabel: string;
  sourceCode: string;
  partnerId?: string | null;
  inviterUid?: string | null;
  supervisorUid?: string | null;
  isManualOrder?: boolean;
  createdByUid?: string | null;
  createdByName?: string | null;
  statusHistory?: OrderStatusHistoryEntry[];
  duplicatePhoneFlag?: boolean;
  duplicateCount?: number;
  adminNote?: string | null;
  sourceCorrectedAt?: unknown;
  sourceCorrectedBy?: string | null;
  sourceCorrectionReason?: string | null;
  lastStatusBy?: string | null;
  commissionSettled: boolean;
  settledPersonalAmount: number;
  settledTeamAmount: number;
  settledSupervisorAmount?: number;
  pointsAwarded: number;
  clientRequestId?: string | null;
  createdAt?: unknown;
  updatedAt?: unknown;
}

export interface NewOrderInput {
  customerName: string;
  customerPhone: string;
  altPhone?: string;
  gov: string;
  area: string;
  landmark: string;
  qty: number;
  note?: string;
  sourceType: SourceType;
  sourceLabel: string;
  sourceCode: string;
  partnerId: string | null;
  inviterUid: string | null;
  supervisorUid?: string | null;
  clientOrderId?: string;
  clientOrderCode?: string;
  clientRequestId?: string;
  isRetry?: boolean;
}

export interface ManualOrderInput {
  customerName: string;
  customerPhone: string;
  altPhone?: string;
  gov: string;
  area: string;
  landmark: string;
  qty: number;
  note?: string;
  clientOrderId?: string;
  clientOrderCode?: string;
  clientRequestId?: string;
  isRetry?: boolean;
}

export interface LedgerEntry {
  id: string;
  orderId?: string | null;
  orderCode?: string | null;
  partnerId: string;
  sourcePartnerId?: string | null;
  sourcePartnerName?: string | null;
  orderQty?: number | null;
  orderGov?: string | null;
  kind: LedgerKind;
  amount: number;
  pointsDelta: number;
  reason: string;
  status: LedgerStatus;
  createdAt?: unknown;
}

export interface PayoutRequest {
  id: string;
  partnerId: string;
  partnerName: string;
  recipientType?: 'partner' | 'supervisor';
  amount: number;
  method: 'mastercard';
  cardHolder: string;
  cardLast4: string;
  maskedCard: string;
  status: PayoutStatus;
  transferRef?: string | null;
  adminNote?: string | null;
  executedAt?: unknown;
  cardIssueFlag?: boolean;
  cardCorrectionNote?: string | null;
  cardUpdatedAt?: unknown;
  createdAt?: unknown;
  updatedAt?: unknown;
}

export interface RewardRequest {
  id: string;
  partnerId: string;
  partnerName: string;
  tierPoints: number;
  rewardAmount: number;
  status: RewardRequestStatus;
  adminNote?: string | null;
  createdAt?: unknown;
  updatedAt?: unknown;
}

export interface MarketingAsset {
  id: string;
  title: string;
  description?: string | null;
  category: MarketingCategory;
  subTag?: string | null;
  body?: string | null;
  mediaUrl?: string | null;
  videoUrl?: string | null;
  storagePath?: string | null;
  storageSizeBytes?: number | null;
  mimeType?: string | null;
  fileName?: string | null;
  fileFormat?: string | null;
  fileSizeLabel?: string | null;
  dimensions?: string | null;
  ratio?: string | null;
  bgFrom?: string | null;
  bgTo?: string | null;
  active: boolean;
  featured?: boolean;
  sortOrder: number;
  createdAt?: unknown;
  updatedAt?: unknown;
}

export interface RecruitmentStats {
  adminInviteVisits: number;
  updatedAt?: unknown;
}

export interface AuditLog {
  id: string;
  actorUid: string;
  actorEmail?: string | null;
  action: string;
  targetType: string;
  targetId: string;
  summary: string;
  createdAt?: unknown;
}

export type NotificationType =
  | 'team_join'
  | 'new_order'
  | 'order_status'
  | 'order_delivered'
  | 'commission_credited'
  | 'payout_updated'
  | 'reward_reviewed'
  | 'marketing_published'
  | 'supervisor_recruit_joined'
  | 'supervisor_commission_credited'
  | 'supervisor_payout_updated';

export interface AppNotification {
  id: string;
  partnerId: string;
  type: NotificationType;
  title: string;
  body: string;
  linkTo: string;
  eventKey: string;
  read: boolean;
  createdAt?: unknown;
}

export interface ToastMessage {
  id: number;
  text: string;
  kind: ToastKind;
}

export interface PartnerComputedStats {
  personalOrdersCount: number;
  deliveredCount: number;
  activeOrdersCount: number;
  cancelledOrReturnedCount: number;
  newOrdersCount: number;
  inDeliveryCount: number;
  personalSalesGross: number;
  expectedPersonalCommission: number;
  earnedPersonalCommission: number;
  teamOrdersCount: number;
  teamDeliveredCount: number;
  earnedTeamCommission: number;
  teamMembers: PartnerPublic[];
  availableBalance: number;
  pendingPayouts: number;
  paidPayouts: number;
  pointsBalance: number;
  rewardClaimedTotal: number;
  statusCounts: Record<OrderStatus, number>;
}

export type SupervisorTrainingTrack = 'start_here' | 'grow_team';
export type SupervisorTrainingMaterialKind = 'video' | 'image' | 'text';

export interface SupervisorTrainingMaterial {
  id: string;
  title: string;
  description?: string | null;
  track: SupervisorTrainingTrack;
  kind: SupervisorTrainingMaterialKind;
  lessonRef?: string | null;
  body?: string | null;
  mediaUrl?: string | null;
  videoUrl?: string | null;
  storagePath?: string | null;
  storageSizeBytes?: number | null;
  mimeType?: string | null;
  fileName?: string | null;
  fileFormat?: string | null;
  fileSizeLabel?: string | null;
  durationLabel?: string | null;
  active: boolean;
  sortOrder: number;
  createdAt?: unknown;
  updatedAt?: unknown;
}

export interface SupervisorTrainingProgress {
  uid: string;
  welcomeSeen: boolean;
  completedLessonIds: string[];
  lastLessonId?: string | null;
  startedAt?: unknown;
  completedAt?: unknown;
  seenCommissionSupervisor?: number | null;
  seenTrainingVersion?: number | null;
  seenMaterialCount?: number | null;
  updatedAt?: unknown;
}

export type ProductReviewStatus = 'pending' | 'approved' | 'rejected';
export type ProductReviewPurchaseType = 'visitor' | 'verified';

export interface ProductReview {
  id: string;
  authorName: string;
  city?: string | null;
  rating: number;
  comment: string;
  status: ProductReviewStatus;
  purchaseType: ProductReviewPurchaseType;
  verifiedPurchase: boolean;
  clientSubmissionKey?: string | null;
  moderationNote?: string | null;
  moderatedBy?: string | null;
  moderatedAt?: unknown;
  createdAt?: unknown;
  updatedAt?: unknown;
}

export interface NewProductReviewInput {
  authorName: string;
  city?: string;
  rating: number;
  comment: string;
}

