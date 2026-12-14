import { useEffect, useMemo, useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  AlertTriangle,
  Ban,
  BellRing,
  Download,
  Edit3,
  ExternalLink,
  Eye,
  Link2,
  Plus,
  Shield,
  Trash2,
  Upload,
} from 'lucide-react';
import { useApp } from '../../context/AppContext';
import { startRecruitmentMediaUpload } from '../../lib/firebase';
import type {
  RecruitmentAsset,
  RecruitmentAssetCategory,
  RecruitmentReferralAttempt,
  RecruitmentSupervisor,
  SupervisorInvite,
  SupervisorTrainingMaterial,
  SupervisorTrainingMaterialKind,
  SupervisorTrainingTrack,
} from '../../types';
import {
  calcRecipientPayoutSummary,
  computeSupervisorFunnelStats,
  computeSupervisorOrderCountAndTotals,
  isSupervisorInviteExpired,
} from '../../utils/recruitment';
import { formatArabicDate, formatCurrency, formatNumber } from '../../utils/calculations';
import {
  Button,
  Card,
  cn,
  CopyButton,
  EmptyState,
  Field,
  FilterTabs,
  Input,
  KeyValueRow,
  KpiCard,
  Modal,
  ProgressBar,
  Reveal,
  SearchInput,
  SectionHeading,
  Select,
  Textarea,
} from '../../components/ui/Primitives';
import { QrCodeCard } from '../../components/QrCodeCard';

const ATTEMPT_REASON_LABEL: Record<RecruitmentReferralAttempt['reason'], string> = {
  not_found: 'كود غير موجود',
  supervisor_paused: 'مشرف موقوف',
  link_disabled: 'رابط معطّل',
  self_referral: 'إحالة ذاتية مرفوضة',
  already_registered: 'شريكة مسجلة مسبقاً',
  conflict_existing_attribution: 'تعارض مع إحالة أولى صالحة',
  existing_partner_invite_conflict: 'محاولة استخدام دعوة مشرف من حساب مسوّقة (تتطلب مراجعة إدارية)',
};

const ASSET_CATEGORY_LABEL: Record<RecruitmentAssetCategory, string> = {
  copy: 'نص ودعوة',
  script: 'سكربت فيديو',
  image: 'صورة استقطاب',
  video: 'فيديو استقطاب',
  reply: 'رد جاهز',
  onboarding: 'دليل متابعة',
};

const TRAINING_TRACK_LABEL: Record<SupervisorTrainingTrack, string> = {
  start_here: 'ابدئي من هنا',
  grow_team: 'طوّري فريقكِ',
};

const TRAINING_KIND_LABEL: Record<SupervisorTrainingMaterialKind, string> = {
  text: 'دليل / نص جاهز',
  image: 'صورة / إنفوجرافيك',
  video: 'فيديو / سكربت',
};

const TRAINING_LESSON_OPTIONS: Array<{ value: string; label: string }> = [
  { value: '', label: 'بدون ربط بدرس محدد' },
  { value: 'lesson_1', label: 'الدرس ١: ما هي LASER BEAUTY؟' },
  { value: 'lesson_2', label: 'الدرس ٢: ما وظيفة مشرفة الاستقطاب؟' },
  { value: 'lesson_3', label: 'الدرس ٣: الفرق بين المشرفة والمسوّقة' },
  { value: 'lesson_4', label: 'الدرس ٤: كيف أستقطب المسوّقات؟' },
  { value: 'lesson_5', label: 'الدرس ٥: ماذا تفعل المسوّقة بعد انضمامها؟' },
  { value: 'lesson_6', label: 'الدرس ٦: كيف تربحين كمشرفة استقطاب؟' },
  { value: 'lesson_7', label: 'الدرس ٧: كيف أستلم عمولاتي؟' },
  { value: 'lesson_8', label: 'الدرس ٨: كيف أستخدم لوحة التحكم؟' },
  { value: 'lesson_9', label: 'الدرس ٩: الأسئلة والمخاوف الشائعة' },
  { value: 'lesson_10', label: 'الدرس ١٠: ابدئي الآن' },
];

export function AdminSupervisorsPage() {
  const {
    allSupervisors,
    allSupervisorInvites,
    allPartners,
    allOrders,
    allPayouts,
    allRecruitmentReferrals,
    allRecruitmentAttempts,
    allFunnelEvents,
    recruitmentAssets,
    supervisorTrainingMaterials,
    publicSettings,
    partnerSettings,
    createSupervisorInvite,
    revokeSupervisorInvite,
    setSupervisorStatus,
    toggleSupervisorLink,
    overridePartnerSupervisorReferral,
    savePartnerProgramSettings,
    saveRecruitmentAsset,
    deleteRecruitmentAsset,
    seedDefaultRecruitmentAssets,
    saveSupervisorTrainingMaterial,
    deleteSupervisorTrainingMaterial,
    seedDefaultSupervisorTrainingMaterials,
    bumpSupervisorTrainingVersion,
    toast,
  } = useApp();

  const [activeTab, setActiveTab] = useState<
    'invites' | 'supervisors' | 'referrals' | 'assets' | 'training'
  >('invites');
  const [query, setQuery] = useState('');

  // Invite issuance state
  const [inviteForm, setInviteForm] = useState({
    label: '',
    restrictedEmail: '',
    expiresInDays: 7,
    maxUses: 1,
    codePrefix: 'SUP',
    notes: '',
  });
  const [creatingInvite, setCreatingInvite] = useState(false);
  const [latestInvite, setLatestInvite] = useState<SupervisorInvite | null>(null);

  // Detail modal
  const [detailUid, setDetailUid] = useState<string | null>(null);

  // Commission & attribution settings card
  const [supCommissionDraft, setSupCommissionDraft] = useState(
    partnerSettings.commissionSupervisor ?? 5000,
  );
  const [supAttrDaysDraft, setSupAttrDaysDraft] = useState(
    partnerSettings.supervisorAttributionDays ?? 30,
  );
  const [savingSettings, setSavingSettings] = useState(false);

  useEffect(() => {
    setSupCommissionDraft(partnerSettings.commissionSupervisor ?? 5000);
    setSupAttrDaysDraft(partnerSettings.supervisorAttributionDays ?? 30);
  }, [partnerSettings.commissionSupervisor, partnerSettings.supervisorAttributionDays]);

  // Exceptional Referral Override modal
  const [overrideOpen, setOverrideOpen] = useState(false);
  const [overridePartnerUid, setOverridePartnerUid] = useState('');
  const [overrideSupUid, setOverrideSupUid] = useState('');
  const [overrideReason, setOverrideReason] = useState('');
  const [overriding, setOverriding] = useState(false);

  // Recruitment Asset CMS modal
  const [assetModalOpen, setAssetModalOpen] = useState(false);
  const [editingAssetId, setEditingAssetId] = useState<string | null>(null);
  const [assetForm, setAssetForm] = useState<{
    title: string;
    description: string;
    category: RecruitmentAssetCategory;
    subTag: string;
    body: string;
    mediaUrl: string;
    videoUrl: string;
    storagePath: string;
    storageSizeBytes: number | null;
    mimeType: string;
    fileName: string;
    fileFormat: string;
    fileSizeLabel: string;
    active: boolean;
    sortOrder: number;
  }>({
    title: '',
    description: '',
    category: 'copy',
    subTag: '',
    body: '',
    mediaUrl: '',
    videoUrl: '',
    storagePath: '',
    storageSizeBytes: null,
    mimeType: '',
    fileName: '',
    fileFormat: '',
    fileSizeLabel: '',
    active: true,
    sortOrder: 10,
  });
  const [savingAsset, setSavingAsset] = useState(false);
  const [uploadPercent, setUploadPercent] = useState<number | null>(null);
  const [uploadError, setUploadError] = useState('');
  const uploadCancelRef = useRef<(() => void) | null>(null);

  // Continuous Training Library CMS modal
  const [trainingTrackFilter, setTrainingTrackFilter] = useState<'all' | SupervisorTrainingTrack>(
    'all',
  );
  const [trainingModalOpen, setTrainingModalOpen] = useState(false);
  const [editingTrainingId, setEditingTrainingId] = useState<string | null>(null);
  const [trainingForm, setTrainingForm] = useState<{
    title: string;
    description: string;
    track: SupervisorTrainingTrack;
    kind: SupervisorTrainingMaterialKind;
    lessonRef: string;
    durationLabel: string;
    body: string;
    mediaUrl: string;
    videoUrl: string;
    storagePath: string;
    storageSizeBytes: number | null;
    mimeType: string;
    fileName: string;
    fileFormat: string;
    fileSizeLabel: string;
    active: boolean;
    sortOrder: number;
  }>({
    title: '',
    description: '',
    track: 'start_here',
    kind: 'text',
    lessonRef: '',
    durationLabel: '',
    body: '',
    mediaUrl: '',
    videoUrl: '',
    storagePath: '',
    storageSizeBytes: null,
    mimeType: '',
    fileName: '',
    fileFormat: '',
    fileSizeLabel: '',
    active: true,
    sortOrder: 10,
  });
  const [savingTraining, setSavingTraining] = useState(false);
  const [bumpingTraining, setBumpingTraining] = useState(false);
  const [trainingUploadPercent, setTrainingUploadPercent] = useState<number | null>(null);
  const [trainingUploadError, setTrainingUploadError] = useState('');
  const trainingUploadCancelRef = useRef<(() => void) | null>(null);

  const supervisorMetricsByUid = useMemo(() => {
    const map = new Map<
      string,
      {
        recruitsCount: number;
        deliveredCount: number;
        settledAmount: number;
        availableBalance: number;
        paidPayouts: number;
        pendingPayouts: number;
      }
    >();
    allSupervisors.forEach((sup) => {
      const recruitsCount = allPartners.filter((p) => p.supervisorUid === sup.uid).length;
      const orderStats = computeSupervisorOrderCountAndTotals(allOrders, sup.uid);
      const supPayouts = allPayouts.filter(
        (p) => p.partnerId === sup.uid && p.recipientType === 'supervisor',
      );
      const payoutSummary = calcRecipientPayoutSummary(sup, supPayouts);
      map.set(sup.uid, {
        recruitsCount: Math.max(sup.recruitsCount ?? 0, recruitsCount),
        deliveredCount: Math.max(sup.deliveredOrdersCount ?? 0, orderStats.deliveredCount),
        settledAmount: orderStats.settledAmount,
        availableBalance: payoutSummary.availableBalance,
        paidPayouts: payoutSummary.paidPayouts,
        pendingPayouts: payoutSummary.pendingPayouts,
      });
    });
    return map;
  }, [allSupervisors, allPartners, allOrders, allPayouts]);

  const filteredSupervisors = useMemo(() => {
    const q = query.trim().toLowerCase();
    if (!q) return allSupervisors;
    return allSupervisors.filter((s) =>
      `${s.displayName} ${s.email} ${s.code} ${s.uid}`.toLowerCase().includes(q),
    );
  }, [allSupervisors, query]);

  const detailSupervisor: RecruitmentSupervisor | null = useMemo(
    () => (detailUid ? allSupervisors.find((s) => s.uid === detailUid) ?? null : null),
    [allSupervisors, detailUid],
  );

  const detailFunnel = useMemo(() => {
    if (!detailSupervisor) return null;
    const recruits = allPartners
      .filter((p) => p.supervisorUid === detailSupervisor.uid)
      .map((p) => ({
        uid: p.uid,
        displayName: p.displayName,
        gov: p.gov,
        slug: p.slug,
        code: p.code,
        status: p.status,
        supervisorUid: p.supervisorUid,
        supervisorCode: p.supervisorCode,
        visits: p.visits,
        inviteVisits: p.inviteVisits,
        createdAt: p.createdAt,
        updatedAt: p.updatedAt,
      }));
    return computeSupervisorFunnelStats({
      supervisorUid: detailSupervisor.uid,
      supervisorLinkVisits: detailSupervisor.linkVisits ?? 0,
      recruits,
      funnelEvents: allFunnelEvents,
      period: 'all',
    });
  }, [detailSupervisor, allPartners, allFunnelEvents]);

  const originPrefix =
    typeof window !== 'undefined' ? `${window.location.origin}${window.location.pathname}` : '';

  const handleCreateInvite = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!inviteForm.label.trim()) {
      toast('اكتب اسماً أو وصفاً واضحاً للدعوة (مثلاً: مشرف بغداد الأولى).', 'warn');
      return;
    }
    setCreatingInvite(true);
    try {
      const created = await createSupervisorInvite({
        label: inviteForm.label.trim(),
        restrictedEmail: inviteForm.restrictedEmail.trim() || undefined,
        expiresInDays: Math.min(90, Math.max(1, Number(inviteForm.expiresInDays) || 7)),
        maxUses: Math.min(50, Math.max(1, Number(inviteForm.maxUses) || 1)),
        codePrefix: inviteForm.codePrefix.trim() || undefined,
        notes: inviteForm.notes.trim() || undefined,
      });
      if (created) {
        setLatestInvite(created);
        setInviteForm({
          label: '',
          restrictedEmail: '',
          expiresInDays: 7,
          maxUses: 1,
          codePrefix: 'SUP',
          notes: '',
        });
      }
    } finally {
      setCreatingInvite(false);
    }
  };

  const handleSaveSupervisorSettings = async () => {
    const cleanCommission = Math.max(0, Math.round(supCommissionDraft || 0));
    const cleanDays = Math.min(365, Math.max(1, Math.round(supAttrDaysDraft || 30)));
    setSavingSettings(true);
    try {
      await savePartnerProgramSettings({
        ...partnerSettings,
        minWithdrawal: 0,
        commissionSupervisor: cleanCommission,
        supervisorAttributionDays: cleanDays,
      });
    } finally {
      setSavingSettings(false);
    }
  };

  const handleOverrideSubmit = async () => {
    setOverriding(true);
    try {
      const ok = await overridePartnerSupervisorReferral({
        partnerUid: overridePartnerUid,
        newSupervisorUid: overrideSupUid || null,
        reason: overrideReason,
      });
      if (ok) {
        setOverrideOpen(false);
        setOverridePartnerUid('');
        setOverrideSupUid('');
        setOverrideReason('');
      }
    } finally {
      setOverriding(false);
    }
  };

  const openAssetModal = (existing?: RecruitmentAsset) => {
    setUploadError('');
    setUploadPercent(null);
    if (existing) {
      setEditingAssetId(existing.id);
      setAssetForm({
        title: existing.title,
        description: existing.description ?? '',
        category: existing.category,
        subTag: existing.subTag ?? '',
        body: existing.body ?? '',
        mediaUrl: existing.mediaUrl ?? '',
        videoUrl: existing.videoUrl ?? '',
        storagePath: existing.storagePath ?? '',
        storageSizeBytes: existing.storageSizeBytes ?? null,
        mimeType: existing.mimeType ?? '',
        fileName: existing.fileName ?? '',
        fileFormat: existing.fileFormat ?? '',
        fileSizeLabel: existing.fileSizeLabel ?? '',
        active: existing.active,
        sortOrder: existing.sortOrder,
      });
    } else {
      setEditingAssetId(null);
      setAssetForm({
        title: '',
        description: '',
        category: 'copy',
        subTag: '',
        body: '',
        mediaUrl: '',
        videoUrl: '',
        storagePath: '',
        storageSizeBytes: null,
        mimeType: '',
        fileName: '',
        fileFormat: '',
        fileSizeLabel: '',
        active: true,
        sortOrder: recruitmentAssets.length + 1,
      });
    }
    setAssetModalOpen(true);
  };

  const handleUploadMedia = (file: File, kind: 'image' | 'video') => {
    setUploadError('');
    setUploadPercent(0);
    const { cancel, promise } = startRecruitmentMediaUpload(file, kind, (pct) => {
      setUploadPercent(pct);
    });
    uploadCancelRef.current = cancel;
    void promise
      .then((res) => {
        setUploadPercent(100);
        setAssetForm((prev) => ({
          ...prev,
          mediaUrl: kind === 'image' ? res.downloadUrl : prev.mediaUrl,
          videoUrl: kind === 'video' ? res.downloadUrl : prev.videoUrl,
          storagePath: res.storagePath,
          storageSizeBytes: res.storageSizeBytes,
          mimeType: res.mimeType,
          fileName: res.fileName,
          fileFormat: res.fileFormat,
          fileSizeLabel: res.fileSizeLabel,
        }));
        toast('اكتمل رفع الملف بنجاح.');
      })
      .catch((err) => {
        setUploadPercent(null);
        setUploadError(err instanceof Error ? err.message : 'تعذر رفع الملف.');
      });
  };

  const handleSaveAsset = async () => {
    if (!assetForm.title.trim()) {
      toast('اكتبي عنواناً لمادة الاستقطاب.', 'warn');
      return;
    }
    setSavingAsset(true);
    try {
      const ok = await saveRecruitmentAsset(
        {
          title: assetForm.title.trim(),
          description: assetForm.description.trim() || null,
          category: assetForm.category,
          subTag: assetForm.subTag.trim() || null,
          body: assetForm.body.trim() || null,
          mediaUrl: assetForm.mediaUrl.trim() || null,
          videoUrl: assetForm.videoUrl.trim() || null,
          storagePath: assetForm.storagePath.trim() || null,
          storageSizeBytes: assetForm.storageSizeBytes,
          mimeType: assetForm.mimeType.trim() || null,
          fileName: assetForm.fileName.trim() || null,
          fileFormat: assetForm.fileFormat.trim() || null,
          fileSizeLabel: assetForm.fileSizeLabel.trim() || null,
          active: assetForm.active,
          sortOrder: Number(assetForm.sortOrder) || 1,
        },
        editingAssetId ?? undefined,
      );
      if (ok) {
        setAssetModalOpen(false);
      }
    } finally {
      setSavingAsset(false);
    }
  };

  const openTrainingModal = (existing?: SupervisorTrainingMaterial) => {
    setTrainingUploadError('');
    setTrainingUploadPercent(null);
    if (existing) {
      setEditingTrainingId(existing.id);
      setTrainingForm({
        title: existing.title,
        description: existing.description ?? '',
        track: existing.track,
        kind: existing.kind,
        lessonRef: existing.lessonRef ?? '',
        durationLabel: existing.durationLabel ?? '',
        body: existing.body ?? '',
        mediaUrl: existing.mediaUrl ?? '',
        videoUrl: existing.videoUrl ?? '',
        storagePath: existing.storagePath ?? '',
        storageSizeBytes: existing.storageSizeBytes ?? null,
        mimeType: existing.mimeType ?? '',
        fileName: existing.fileName ?? '',
        fileFormat: existing.fileFormat ?? '',
        fileSizeLabel: existing.fileSizeLabel ?? '',
        active: existing.active,
        sortOrder: existing.sortOrder,
      });
    } else {
      setEditingTrainingId(null);
      setTrainingForm({
        title: '',
        description: '',
        track: trainingTrackFilter === 'all' ? 'start_here' : trainingTrackFilter,
        kind: 'text',
        lessonRef: '',
        durationLabel: '',
        body: '',
        mediaUrl: '',
        videoUrl: '',
        storagePath: '',
        storageSizeBytes: null,
        mimeType: '',
        fileName: '',
        fileFormat: '',
        fileSizeLabel: '',
        active: true,
        sortOrder: supervisorTrainingMaterials.length + 1,
      });
    }
    setTrainingModalOpen(true);
  };

  const handleUploadTrainingMedia = (file: File, kind: 'image' | 'video') => {
    setTrainingUploadError('');
    setTrainingUploadPercent(0);
    const { cancel, promise } = startRecruitmentMediaUpload(file, kind, (pct) => {
      setTrainingUploadPercent(pct);
    });
    trainingUploadCancelRef.current = cancel;
    void promise
      .then((res) => {
        setTrainingUploadPercent(100);
        setTrainingForm((prev) => ({
          ...prev,
          mediaUrl: kind === 'image' ? res.downloadUrl : prev.mediaUrl,
          videoUrl: kind === 'video' ? res.downloadUrl : prev.videoUrl,
          storagePath: res.storagePath,
          storageSizeBytes: res.storageSizeBytes,
          mimeType: res.mimeType,
          fileName: res.fileName,
          fileFormat: res.fileFormat,
          fileSizeLabel: res.fileSizeLabel,
        }));
        toast('اكتمل رفع ملف التدريب بنجاح.');
      })
      .catch((err) => {
        setTrainingUploadPercent(null);
        setTrainingUploadError(err instanceof Error ? err.message : 'تعذر رفع ملف التدريب.');
      });
  };

  const handleSaveTrainingMaterial = async () => {
    if (!trainingForm.title.trim()) {
      toast('اكتبي عنواناً للمادة التدريبية.', 'warn');
      return;
    }
    setSavingTraining(true);
    try {
      const ok = await saveSupervisorTrainingMaterial(
        {
          title: trainingForm.title.trim(),
          description: trainingForm.description.trim() || null,
          track: trainingForm.track,
          kind: trainingForm.kind,
          lessonRef: trainingForm.lessonRef.trim() || null,
          durationLabel: trainingForm.durationLabel.trim() || null,
          body: trainingForm.body.trim() || null,
          mediaUrl: trainingForm.mediaUrl.trim() || null,
          videoUrl: trainingForm.videoUrl.trim() || null,
          storagePath: trainingForm.storagePath.trim() || null,
          storageSizeBytes: trainingForm.storageSizeBytes,
          mimeType: trainingForm.mimeType.trim() || null,
          fileName: trainingForm.fileName.trim() || null,
          fileFormat: trainingForm.fileFormat.trim() || null,
          fileSizeLabel: trainingForm.fileSizeLabel.trim() || null,
          active: trainingForm.active,
          sortOrder: Number(trainingForm.sortOrder) || 1,
        },
        editingTrainingId ?? undefined,
      );
      if (ok) {
        setTrainingModalOpen(false);
      }
    } finally {
      setSavingTraining(false);
    }
  };

  const exportSupervisorsCsv = () => {
    const headers = ['uid', 'displayName', 'email', 'code', 'status', 'linkActive', 'linkVisits', 'recruits', 'deliveredOrders', 'balanceDue', 'balancePaid'];
    const rows = allSupervisors.map((sup) => {
      const m = supervisorMetricsByUid.get(sup.uid);
      return [
        sup.uid,
        sup.displayName,
        sup.email,
        sup.code,
        sup.status,
        sup.linkActive ? 'active' : 'disabled',
        sup.linkVisits,
        m?.recruitsCount ?? 0,
        m?.deliveredCount ?? 0,
        sup.balanceDue,
        sup.balancePaid,
      ]
        .map((v) => `"${String(v).replace(/"/g, '""')}"`)
        .join(',');
    });
    const blob = new Blob([`\uFEFF${[headers.join(','), ...rows].join('\n')}`], {
      type: 'text/csv;charset=utf-8',
    });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `laser-beauty-supervisors-${allSupervisors.length}.csv`;
    a.click();
    URL.revokeObjectURL(url);
  };

  const totalSupBalanceDue = allSupervisors.reduce((sum, s) => sum + (s.balanceDue ?? 0), 0);
  const totalSupRecruits = allPartners.filter((p) => Boolean(p.supervisorUid)).length;
  const partnerInviteConflicts = useMemo(
    () =>
      allRecruitmentAttempts.filter(
        (att) => att.reason === 'existing_partner_invite_conflict',
      ),
    [allRecruitmentAttempts],
  );
  const activeInvitesCount = useMemo(
    () =>
      allSupervisorInvites.filter(
        (inv) =>
          !inv.revoked &&
          !isSupervisorInviteExpired(inv.expiresAt) &&
          (inv.usedCount ?? 0) < (inv.maxUses ?? 1),
      ).length,
    [allSupervisorInvites],
  );
  const detailDirectTeam = useMemo(
    () =>
      detailSupervisor
        ? allPartners.filter((p) => p.supervisorUid === detailSupervisor.uid)
        : [],
    [detailSupervisor, allPartners],
  );

  const getInviteStatus = (inv: SupervisorInvite) => {
    if (inv.revoked) return { label: 'ملغاة', cls: 'text-[#a84a5f]', active: false };
    if (isSupervisorInviteExpired(inv.expiresAt)) {
      return { label: 'منتهية الصلاحية', cls: 'text-[#92400e]', active: false };
    }
    if ((inv.usedCount ?? 0) >= (inv.maxUses ?? 1)) {
      return { label: 'مكتملة الاستخدام', cls: 'text-orchid-deep', active: false };
    }
    return { label: 'نشطة', cls: 'text-[#1f6b45]', active: true };
  };

  return (
    <div className="space-y-6">
      <SectionHeading
        overline="إدارة مشرفي الاستقطاب"
        title="دعوات المشرفين الجدد، إدارة الفريق، ومكتبة الاستقطاب"
        desc="انضمام مشرف الاستقطاب يتم حصراً عبر رابط دعوة رسمي تصدره الإدارة لحساب Google مستقل غير مسجّل كمسوّقة مبيعات."
        action={
          <div className="flex flex-wrap gap-2">
            <Button
              size="sm"
              variant="soft"
              onClick={() => setOverrideOpen(true)}
              icon={<Shield className="size-4" />}
            >
              تعديل إحالة استثنائي
            </Button>
            <Button
              size="sm"
              variant="ghost"
              onClick={exportSupervisorsCsv}
              icon={<Download className="size-4" />}
            >
              تصدير CSV
            </Button>
          </div>
        }
      />

      {partnerInviteConflicts.length > 0 && (
        <div className="rounded-xl2 border border-[#eaa9b7] bg-[#fbe4e9]/70 p-4 text-xs leading-relaxed text-[#743041]">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex items-center gap-2 font-semibold text-[#8d3c50]">
              <AlertTriangle className="size-4 shrink-0" />
              <span>
                تنبيه مراجعة إدارية: {formatNumber(partnerInviteConflicts.length)} محاولة من حسابات
                مسوّقات مبيعات لاستخدام رابط دعوة مشرف استقطاب (تم منعها تلقائياً)
              </span>
            </div>
            <Button size="sm" variant="ghost" onClick={() => setActiveTab('referrals')}>
              مراجعة السجل
            </Button>
          </div>
        </div>
      )}

      <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        <KpiCard
          label="دعوات المشرفين النشطة"
          value={formatNumber(activeInvitesCount)}
          icon="link"
          tone="plum"
          hint={`إجمالي الدعوات: ${formatNumber(allSupervisorInvites.length)}`}
        />
        <KpiCard
          label="مشرفو الاستقطاب"
          value={formatNumber(allSupervisors.length)}
          icon="badgeCheck"
          hint={`${formatNumber(allSupervisors.filter((s) => s.status === 'active').length)} نشط`}
        />
        <KpiCard
          label="الشريكات المستقطبات"
          value={formatNumber(totalSupRecruits)}
          icon="users"
          hint={`إجمالي الإحالات: ${formatNumber(allRecruitmentReferrals.length)}`}
        />
        <KpiCard
          label="إجمالي مستحقات المشرفين"
          value={formatCurrency(totalSupBalanceDue, publicSettings.currency)}
          icon="handCoins"
          tone="gold"
          hint={`عمولة المشرف: ${formatCurrency(partnerSettings.commissionSupervisor ?? 5000, publicSettings.currency)}`}
        />
      </div>

      <FilterTabs
        value={activeTab}
        onChange={(v) => setActiveTab(v as typeof activeTab)}
        options={[
          { value: 'invites', label: 'دعوات مشرفي الاستقطاب', count: allSupervisorInvites.length },
          { value: 'supervisors', label: 'المشرفون والإعدادات', count: allSupervisors.length },
          {
            value: 'referrals',
            label: 'الإحالات والتعارضات',
            count: allRecruitmentReferrals.length + allRecruitmentAttempts.length,
          },
          { value: 'assets', label: 'مكتبة مواد الاستقطاب', count: recruitmentAssets.length },
          {
            value: 'training',
            label: 'مكتبة التدريب المستمرة',
            count: supervisorTrainingMaterials.length,
          },
        ]}
      />

      {activeTab === 'invites' && (
        <div className="space-y-5">
          <div className="grid gap-4 lg:grid-cols-[1.05fr_0.95fr]">
            <Reveal>
              <Card>
                <h3 className="text-lg text-plum">إصدار رابط دعوة مشرف استقطاب جديد</h3>
                <p className="mt-1 text-xs leading-relaxed text-mist">
                  ينشئ رابطاً مشفّراً لمرة واحدة أو عدد محدود من الاستخدامات، ويفتح صفحة تسجيل
                  مستقلة تمنع تحويل حسابات مسوّقات المبيعات الحالية تلقائياً.
                </p>

                <form onSubmit={handleCreateInvite} className="mt-4 space-y-3">
                  <div className="grid gap-3 sm:grid-cols-2">
                    <Field label="عنوان / اسم تعريفي للدعوة" required>
                      <Input
                        value={inviteForm.label}
                        onChange={(e) => setInviteForm({ ...inviteForm, label: e.target.value })}
                        placeholder="مثال: دعوة مشرف استقطاب بغداد"
                      />
                    </Field>
                    <Field label="تقييد ببريد Google محدد (اختياري)">
                      <Input
                        value={inviteForm.restrictedEmail}
                        onChange={(e) =>
                          setInviteForm({ ...inviteForm, restrictedEmail: e.target.value })
                        }
                        placeholder="supervisor@gmail.com"
                        className="ltr-inline text-right"
                      />
                    </Field>
                    <Field label="مدة الصلاحية (بالأيام)">
                      <Input
                        value={inviteForm.expiresInDays}
                        onChange={(e) =>
                          setInviteForm({
                            ...inviteForm,
                            expiresInDays: Number(e.target.value.replace(/[^\d]/g, '')) || 7,
                          })
                        }
                        inputMode="numeric"
                      />
                    </Field>
                    <Field label="عدد الاستخدامات المسموح">
                      <Input
                        value={inviteForm.maxUses}
                        onChange={(e) =>
                          setInviteForm({
                            ...inviteForm,
                            maxUses: Number(e.target.value.replace(/[^\d]/g, '')) || 1,
                          })
                        }
                        inputMode="numeric"
                      />
                    </Field>
                  </div>

                  <div className="grid gap-3 sm:grid-cols-2">
                    <Field label="بادئة كود الاستقطاب (اختياري)">
                      <Input
                        value={inviteForm.codePrefix}
                        onChange={(e) =>
                          setInviteForm({
                            ...inviteForm,
                            codePrefix: e.target.value.toUpperCase(),
                          })
                        }
                        placeholder="SUP"
                        className="mark ltr-inline text-right"
                      />
                    </Field>
                    <Field label="ملاحظة إدارية داخلية">
                      <Input
                        value={inviteForm.notes}
                        onChange={(e) => setInviteForm({ ...inviteForm, notes: e.target.value })}
                        placeholder="المنطقة أو التوجيه الداخلي..."
                      />
                    </Field>
                  </div>

                  <Button type="submit" disabled={creatingInvite} icon={<Link2 className="size-4" />}>
                    {creatingInvite ? 'دا نصدر رابط الدعوة...' : 'إصدار رابط دعوة مشرف استقطاب'}
                  </Button>
                </form>

                {latestInvite && (
                  <div className="mt-4 rounded-xl border border-lilac bg-lilac-soft/45 p-3.5 text-xs">
                    <p className="font-semibold text-orchid-deep">
                      تم إصدار الدعوة بنجاح: {latestInvite.label}
                    </p>
                    <p className="ltr-inline mt-1.5 select-all break-all rounded-lg border border-sand bg-white px-2.5 py-2 font-mono text-[0.74rem] text-plum">
                      {`${originPrefix}#/supervisor-invite/${latestInvite.id}`}
                    </p>
                    <div className="mt-2.5 flex flex-wrap gap-2">
                      <CopyButton
                        text={`${originPrefix}#/supervisor-invite/${latestInvite.id}`}
                        label="نسخ رابط الدعوة"
                        size="sm"
                        variant="primary"
                      />
                      <Link
                        to={`/supervisor-invite/${latestInvite.id}`}
                        className="btn btn-ghost px-3 py-1.5 text-xs"
                      >
                        <ExternalLink className="size-3.5" />
                        معاينة صفحة الدعوة
                      </Link>
                    </div>
                  </div>
                )}
              </Card>
            </Reveal>

            <Reveal delay={60}>
              <Card className="space-y-3">
                <h3 className="text-lg text-plum">قواعد الأمان والاستقلالية للدعوات</h3>
                <ul className="space-y-2 text-xs leading-relaxed text-mist">
                  <li>
                    ١. أي حساب مسجّل مسبقاً كشريكة مبيعات يتم منعه تلقائياً من تفعيل دعوة المشرف،
                    ويُسجّل تنبيه مراجعة إدارية بدون تحويل تلقائي.
                  </li>
                  <li>
                    ٢. عند تقييد الدعوة ببريد Google محدد، لا يمكن قبولها من أي بريد إلكتروني آخر.
                  </li>
                  <li>
                    ٣. بمجرد قبول الدعوة ينشأ حساب مشرف استقطاب مستقل برابط وصفحة هبوط مستقلة
                    وبدون أي تبديل مع لوحة الشريكات.
                  </li>
                  <li>
                    ٤. يمكن إلغاء أي دعوة نشطة فوراً قبل استخدامها دون التأثير على المشرفين
                    المفعّلين سابقاً.
                  </li>
                </ul>
              </Card>
            </Reveal>
          </div>

          <Card className="space-y-3">
            <SectionHeading
              overline="سجل الدعوات الصادرة"
              title={`دعوات مشرفي الاستقطاب (${formatNumber(allSupervisorInvites.length)})`}
              className="mb-1"
            />
            {allSupervisorInvites.length === 0 ? (
              <EmptyState
                text="لم تصدر دعوات مشرفي استقطاب بعد — أنشئي أول رابط دعوة من النموذج أعلاه."
                icon="link"
              />
            ) : (
              <div className="space-y-3">
                {allSupervisorInvites.map((inv) => {
                  const statusInfo = getInviteStatus(inv);
                  const inviteUrl = `${originPrefix}#/supervisor-invite/${inv.id}`;
                  return (
                    <div
                      key={inv.id}
                      className="flex flex-wrap items-start justify-between gap-3 rounded-xl border border-sand bg-white/80 p-3.5"
                    >
                      <div className="min-w-0 flex-1 space-y-1">
                        <div className="flex flex-wrap items-center gap-2 text-sm">
                          <span className="font-semibold text-plum">{inv.label}</span>
                          <span aria-hidden="true" className="text-mist">
                            ·
                          </span>
                          <span className={cn('text-xs font-semibold', statusInfo.cls)}>
                            {statusInfo.label}
                          </span>
                        </div>
                        <p className="text-xs text-mist">
                          الاستخدام:{' '}
                          <b className="text-plum tabular-nums">
                            {formatNumber(inv.usedCount)} / {formatNumber(inv.maxUses)}
                          </b>
                          {' · '}
                          ينتهي في {formatArabicDate(inv.expiresAt)}
                          {inv.restrictedEmail ? (
                            <>
                              {' · '}مقيّد بـ{' '}
                              <span className="ltr-inline font-semibold text-plum">
                                {inv.restrictedEmail}
                              </span>
                            </>
                          ) : null}
                        </p>
                        {inv.uses && inv.uses.length > 0 && (
                          <p className="text-[0.72rem] text-orchid-deep">
                            آخر تفعيل: {inv.uses[inv.uses.length - 1].displayName} (
                            <span className="ltr-inline">{inv.uses[inv.uses.length - 1].email}</span>
                            )
                          </p>
                        )}
                      </div>

                      <div className="flex flex-wrap gap-2">
                        <CopyButton text={inviteUrl} label="نسخ رابط الدعوة" size="sm" variant="soft" />
                        <Link
                          to={`/supervisor-invite/${inv.id}`}
                          className="btn btn-ghost px-3 py-1.5 text-xs"
                        >
                          <ExternalLink className="size-3.5" />
                          فتح
                        </Link>
                        {statusInfo.active && (
                          <Button
                            size="sm"
                            variant="ghost"
                            onClick={() => void revokeSupervisorInvite(inv.id)}
                            icon={<Ban className="size-3.5 text-[#a84a5f]" />}
                          >
                            إلغاء الدعوة
                          </Button>
                        )}
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </Card>
        </div>
      )}

      {activeTab === 'supervisors' && (
        <div className="space-y-5">
          <Reveal delay={60}>
            <Card className="space-y-3">
              <div className="flex flex-wrap items-start justify-between gap-3">
                <div>
                  <h3 className="text-lg text-plum">إعدادات عمولة ونافذة مشرف الاستقطاب</h3>
                  <p className="mt-1 text-xs leading-relaxed text-mist">
                    أي تغيير بقيمة العمولة يطبّق على الطلبات المستقبلية فقط ولا يعدّل الطلبات
                    المسلّمة سابقاً. عمولة المشرف تحل محل عمولة الفريق (٣,٠٠٠ د.ع) ولا تتراكم
                    فوقها.
                  </p>
                </div>
                <Button size="sm" variant="soft" onClick={() => setActiveTab('invites')}>
                  إصدار دعوة مشرف جديد
                </Button>
              </div>
              <div className="grid gap-3 sm:grid-cols-2">
                <Field label="عمولة مشرف الاستقطاب لكل طلب مسلّم (د.ع)">
                  <Input
                    value={supCommissionDraft}
                    onChange={(e) =>
                      setSupCommissionDraft(Number(e.target.value.replace(/[^\d]/g, '')) || 0)
                    }
                    inputMode="numeric"
                  />
                </Field>
                <Field label="مدة نافذة حفظ إحالة المشرف (بالأيام)">
                  <Input
                    value={supAttrDaysDraft}
                    onChange={(e) =>
                      setSupAttrDaysDraft(Number(e.target.value.replace(/[^\d]/g, '')) || 30)
                    }
                    inputMode="numeric"
                  />
                </Field>
              </div>
              <Button
                disabled={savingSettings}
                onClick={() => void handleSaveSupervisorSettings()}
              >
                {savingSettings ? 'دا نحفظ...' : 'حفظ إعدادات مشرفي الاستقطاب'}
              </Button>
            </Card>
          </Reveal>

          <Card className="space-y-3">
            <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
              <h3 className="text-lg text-plum">قائمة مشرفي الاستقطاب المستقلين</h3>
              <SearchInput
                value={query}
                onChange={setQuery}
                placeholder="بحث بالاسم، الكود، الإيميل، أو UID..."
              />
            </div>

            {filteredSupervisors.length === 0 ? (
              <EmptyState text="ماكو مشرفي استقطاب مسجلين بعد." icon="badgeCheck" />
            ) : (
              <div className="space-y-3">
                {filteredSupervisors.map((sup) => {
                  const m = supervisorMetricsByUid.get(sup.uid);
                  const recruitUrl = `${originPrefix}#/recruit/${sup.code}`;
                  return (
                    <div
                      key={sup.uid}
                      className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-sand bg-white/80 p-3.5"
                    >
                      <div className="min-w-0 flex-1">
                        <div className="flex flex-wrap items-center gap-2">
                          <p className="text-[0.9rem] font-semibold text-plum">{sup.displayName}</p>
                          <span aria-hidden="true" className="text-mist">
                            ·
                          </span>
                          <span className="mark text-xs text-orchid-deep">{sup.code}</span>
                          <span aria-hidden="true" className="text-mist">
                            ·
                          </span>
                          <span
                            className={cn(
                              'text-xs font-semibold',
                              sup.status === 'active' ? 'text-[#1f6b45]' : 'text-[#a84a5f]',
                            )}
                          >
                            {sup.status === 'active' ? 'حساب نشط' : 'حساب موقوف'}
                          </span>
                          <span aria-hidden="true" className="text-mist">
                            ·
                          </span>
                          <span
                            className={cn(
                              'text-xs font-semibold',
                              sup.linkActive ? 'text-orchid-deep' : 'text-[#92400e]',
                            )}
                          >
                            {sup.linkActive ? 'الرابط مفعّل' : 'الرابط معطّل'}
                          </span>
                        </div>
                        <p className="mt-1 text-xs text-mist">
                          <span className="ltr-inline">{sup.email}</span> · زيارات:{' '}
                          <b className="text-plum tabular-nums">{formatNumber(sup.linkVisits)}</b> ·
                          شريكات: <b className="text-plum tabular-nums">{formatNumber(m?.recruitsCount ?? 0)}</b> ·
                          مسلّمة: <b className="text-plum tabular-nums">{formatNumber(m?.deliveredCount ?? 0)}</b> ·
                          المتاح للسحب:{' '}
                          <b className="text-orchid-deep tabular-nums">
                            {formatCurrency(m?.availableBalance ?? 0, publicSettings.currency)}
                          </b>
                        </p>
                      </div>

                      <div className="flex flex-wrap gap-2">
                        <CopyButton text={recruitUrl} label="نسخ رابط الاستقطاب" size="sm" variant="ghost" />
                        <Link
                          to={`/recruit/${sup.code}`}
                          className="btn btn-ghost px-3 py-1.5 text-xs"
                        >
                          <ExternalLink className="size-3.5" />
                          صفحة الهبوط
                        </Link>
                        <Button
                          size="sm"
                          variant="soft"
                          onClick={() => setDetailUid(sup.uid)}
                          icon={<Eye className="size-3.5" />}
                        >
                          التفاصيل والفريق
                        </Button>
                        <Button
                          size="sm"
                          variant="ghost"
                          onClick={() => void toggleSupervisorLink(sup.uid, !sup.linkActive)}
                        >
                          {sup.linkActive ? 'تعطيل الرابط' : 'تفعيل الرابط'}
                        </Button>
                        <Button
                          size="sm"
                          variant="ghost"
                          onClick={() =>
                            void setSupervisorStatus(
                              sup.uid,
                              sup.status === 'active' ? 'paused' : 'active',
                            )
                          }
                        >
                          {sup.status === 'active' ? 'إيقاف المشرف' : 'تفعيل المشرف'}
                        </Button>
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </Card>
        </div>
      )}

      {activeTab === 'referrals' && (
        <div className="grid gap-4 lg:grid-cols-2">
          <Card className="space-y-3">
            <SectionHeading
              overline="الإحالات المعتمدة"
              title={`ربط الشريكات بالمشرفين (${formatNumber(allRecruitmentReferrals.length)})`}
              className="mb-1"
            />
            {allRecruitmentReferrals.length === 0 ? (
              <EmptyState text="ماكو إحالات مشرفين مسجلة بعد." icon="users" />
            ) : (
              <div className="no-bar max-h-96 space-y-2 overflow-y-auto pl-1">
                {allRecruitmentReferrals.map((r) => (
                  <div
                    key={r.id}
                    className="rounded-xl border border-sand bg-white/80 p-3 text-xs"
                  >
                    <div className="flex items-center justify-between gap-2">
                      <span className="font-semibold text-plum">{r.partnerName}</span>
                      <span className="mark text-orchid-deep">{r.supervisorCode}</span>
                    </div>
                    <p className="mt-1 text-mist">
                      المصدر: {r.source === 'admin_override' ? 'تعديل استثنائي من الإدارة' : 'رابط المشرف'} ·{' '}
                      {formatArabicDate(r.joinedAt)}
                    </p>
                    {r.overrideReason && (
                      <p className="mt-1 text-orchid-deep">سبب التعديل: {r.overrideReason}</p>
                    )}
                  </div>
                ))}
              </div>
            )}
          </Card>

          <Card className="space-y-3">
            <SectionHeading
              overline="سجل منع التكرار والتعارض"
              title={`المحاولات المرفوضة (${formatNumber(allRecruitmentAttempts.length)})`}
              className="mb-1"
            />
            {allRecruitmentAttempts.length === 0 ? (
              <EmptyState text="ماكو محاولات مرفوضة مسجلة." icon="shield" />
            ) : (
              <div className="no-bar max-h-96 space-y-2 overflow-y-auto pl-1">
                {allRecruitmentAttempts.map((att) => (
                  <div
                    key={att.id}
                    className="rounded-xl border border-[#eaa9b7]/70 bg-[#fbe4e9]/45 p-3 text-xs"
                  >
                    <div className="flex items-center justify-between gap-2">
                      <span className="font-semibold text-[#8d3c50]">
                        {ATTEMPT_REASON_LABEL[att.reason] ?? att.reason}
                      </span>
                      <span className="mark text-plum">{att.supervisorCode}</span>
                    </div>
                    <p className="mt-1 text-mist">
                      {att.candidateEmail ? `${att.candidateEmail} · ` : ''}
                      {formatArabicDate(att.createdAt)}
                    </p>
                  </div>
                ))}
              </div>
            )}
          </Card>
        </div>
      )}

      {activeTab === 'assets' && (
        <Card className="space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div>
              <h3 className="text-lg text-plum">مكتبة مواد الاستقطاب للمشرفين</h3>
              <p className="text-xs text-mist">
                منفصلة عن مكتبة الشريكات؛ تظهر داخل صفحة «مكتبة مواد الاستقطاب» بحساب المشرف.
              </p>
            </div>
            <div className="flex flex-wrap gap-2">
              <Button size="sm" variant="soft" onClick={() => void seedDefaultRecruitmentAssets()}>
                إضافة الحزمة الافتراضية
              </Button>
              <Button size="sm" onClick={() => openAssetModal()} icon={<Plus className="size-4" />}>
                إضافة مادة استقطاب
              </Button>
            </div>
          </div>

          {recruitmentAssets.length === 0 ? (
            <EmptyState
              text="مكتبة مواد الاستقطاب فارغة حالياً — اضغطي إضافة الحزمة الافتراضية أو أضيفي مادة جديدة."
              icon="layers"
            />
          ) : (
            <div className="grid gap-3 md:grid-cols-2">
              {recruitmentAssets.map((asset) => (
                <div
                  key={asset.id}
                  className="flex flex-col justify-between gap-3 rounded-xl border border-sand bg-white/80 p-3.5"
                >
                  <div>
                    <div className="flex items-center justify-between gap-2 text-xs">
                      <span className="text-orchid-deep">
                        {ASSET_CATEGORY_LABEL[asset.category]}
                        {asset.subTag ? ` · ${asset.subTag}` : ''}
                      </span>
                      <span
                        className={cn(
                          'chip text-[0.68rem]',
                          asset.active
                            ? 'bg-[#dff3e7] text-[#1f6b45]'
                            : 'bg-[#fbe4e9] text-[#a84a5f]',
                        )}
                      >
                        {asset.active ? 'مفعّلة' : 'مخفية'}
                      </span>
                    </div>
                    <h4 className="mt-1 text-sm font-semibold text-plum">{asset.title}</h4>
                    {asset.description && (
                      <p className="mt-0.5 text-xs text-mist">{asset.description}</p>
                    )}
                    {asset.body && (
                      <p className="mt-2 line-clamp-3 rounded-lg bg-shell/70 p-2 text-xs text-plum">
                        {asset.body}
                      </p>
                    )}
                  </div>

                  <div className="flex flex-wrap gap-2 border-t border-sand/70 pt-2">
                    <Button
                      size="sm"
                      variant="ghost"
                      onClick={() => openAssetModal(asset)}
                      icon={<Edit3 className="size-3.5" />}
                    >
                      تعديل
                    </Button>
                    <Button
                      size="sm"
                      variant="ghost"
                      onClick={() =>
                        void saveRecruitmentAsset(
                          {
                            title: asset.title,
                            description: asset.description ?? null,
                            category: asset.category,
                            subTag: asset.subTag ?? null,
                            body: asset.body ?? null,
                            mediaUrl: asset.mediaUrl ?? null,
                            videoUrl: asset.videoUrl ?? null,
                            storagePath: asset.storagePath ?? null,
                            storageSizeBytes: asset.storageSizeBytes ?? null,
                            mimeType: asset.mimeType ?? null,
                            fileName: asset.fileName ?? null,
                            fileFormat: asset.fileFormat ?? null,
                            fileSizeLabel: asset.fileSizeLabel ?? null,
                            active: !asset.active,
                            sortOrder: asset.sortOrder,
                          },
                          asset.id,
                        )
                      }
                    >
                      {asset.active ? 'إخفاء' : 'تفعيل'}
                    </Button>
                    <Button
                      size="sm"
                      variant="ghost"
                      onClick={() => void deleteRecruitmentAsset(asset.id)}
                      icon={<Trash2 className="size-3.5 text-[#a84a5f]" />}
                    >
                      حذف
                    </Button>
                  </div>
                </div>
              ))}
            </div>
          )}
        </Card>
      )}

      {activeTab === 'training' && (
        <Card className="space-y-4">
          <div className="flex flex-wrap items-start justify-between gap-3">
            <div>
              <h3 className="text-lg text-plum">مكتبة التدريب المستمرة لمشرفات الاستقطاب</h3>
              <p className="mt-0.5 text-xs leading-relaxed text-mist">
                تظهر داخل تبويب «مكتبة التدريب المستمرة» في صفحة «دليل العمل والتدريب» لدى مشرفات
                الاستقطاب. الإصدار الحالي:{' '}
                <b className="text-orchid-deep tabular-nums">
                  {formatNumber(partnerSettings.trainingVersion ?? 1)}
                </b>
              </p>
            </div>
            <div className="flex flex-wrap gap-2">
              <Button
                size="sm"
                variant="soft"
                onClick={() => void seedDefaultSupervisorTrainingMaterials()}
              >
                إضافة الحزمة الافتراضية لمكتبة التدريب
              </Button>
              <Button
                size="sm"
                variant="ghost"
                disabled={bumpingTraining}
                onClick={async () => {
                  setBumpingTraining(true);
                  try {
                    await bumpSupervisorTrainingVersion();
                  } finally {
                    setBumpingTraining(false);
                  }
                }}
                icon={<BellRing className="size-4 text-orchid-deep" />}
              >
                {bumpingTraining ? 'دا نرسل الإشعار...' : 'إشعار المشرفات بتحديث تدريبي'}
              </Button>
              <Button
                size="sm"
                onClick={() => openTrainingModal()}
                icon={<Plus className="size-4" />}
              >
                إضافة مادة تدريبية
              </Button>
            </div>
          </div>

          <FilterTabs
            value={trainingTrackFilter}
            onChange={(v) => setTrainingTrackFilter(v as typeof trainingTrackFilter)}
            options={[
              {
                value: 'all',
                label: 'كل المسارات',
                count: supervisorTrainingMaterials.length,
              },
              {
                value: 'start_here',
                label: 'ابدئي من هنا',
                count: supervisorTrainingMaterials.filter((m) => m.track === 'start_here').length,
              },
              {
                value: 'grow_team',
                label: 'طوّري فريقكِ',
                count: supervisorTrainingMaterials.filter((m) => m.track === 'grow_team').length,
              },
            ]}
          />

          {supervisorTrainingMaterials.filter((m) =>
            trainingTrackFilter === 'all' ? true : m.track === trainingTrackFilter,
          ).length === 0 ? (
            <EmptyState
              text="مكتبة التدريب المستمرة فارغة حالياً في قاعدة البيانات — اضغطي «إضافة الحزمة الافتراضية لمكتبة التدريب» أو أضيفي مادة جديدة."
              icon="lightbulb"
            />
          ) : (
            <div className="grid gap-3 md:grid-cols-2">
              {supervisorTrainingMaterials
                .filter((m) =>
                  trainingTrackFilter === 'all' ? true : m.track === trainingTrackFilter,
                )
                .map((mat) => (
                  <div
                    key={mat.id}
                    className="flex flex-col justify-between gap-3 rounded-xl border border-sand bg-white/80 p-3.5"
                  >
                    <div>
                      <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
                        <span className="font-semibold text-orchid-deep">
                          {TRAINING_TRACK_LABEL[mat.track]} · {TRAINING_KIND_LABEL[mat.kind]}
                        </span>
                        <span
                          className={cn(
                            'chip text-[0.68rem]',
                            mat.active
                              ? 'bg-[#dff3e7] text-[#1f6b45]'
                              : 'bg-[#fbe4e9] text-[#a84a5f]',
                          )}
                        >
                          {mat.active ? 'مفعّلة' : 'مخفية'}
                        </span>
                      </div>
                      <h4 className="mt-1 text-sm font-semibold text-plum">{mat.title}</h4>
                      {mat.description && (
                        <p className="mt-0.5 text-xs text-mist">{mat.description}</p>
                      )}
                      {mat.durationLabel && (
                        <p className="mt-1 text-[0.7rem] text-orchid">{mat.durationLabel}</p>
                      )}
                      {mat.body && (
                        <p className="mt-2 line-clamp-3 rounded-lg bg-shell/70 p-2 text-xs text-plum">
                          {mat.body}
                        </p>
                      )}
                    </div>

                    <div className="flex flex-wrap gap-2 border-t border-sand/70 pt-2">
                      <Button
                        size="sm"
                        variant="ghost"
                        onClick={() => openTrainingModal(mat)}
                        icon={<Edit3 className="size-3.5" />}
                      >
                        تعديل
                      </Button>
                      <Button
                        size="sm"
                        variant="ghost"
                        onClick={() =>
                          void saveSupervisorTrainingMaterial(
                            {
                              title: mat.title,
                              description: mat.description ?? null,
                              track: mat.track,
                              kind: mat.kind,
                              lessonRef: mat.lessonRef ?? null,
                              durationLabel: mat.durationLabel ?? null,
                              body: mat.body ?? null,
                              mediaUrl: mat.mediaUrl ?? null,
                              videoUrl: mat.videoUrl ?? null,
                              storagePath: mat.storagePath ?? null,
                              storageSizeBytes: mat.storageSizeBytes ?? null,
                              mimeType: mat.mimeType ?? null,
                              fileName: mat.fileName ?? null,
                              fileFormat: mat.fileFormat ?? null,
                              fileSizeLabel: mat.fileSizeLabel ?? null,
                              active: !mat.active,
                              sortOrder: mat.sortOrder,
                            },
                            mat.id,
                          )
                        }
                      >
                        {mat.active ? 'إخفاء' : 'تفعيل'}
                      </Button>
                      <Button
                        size="sm"
                        variant="ghost"
                        onClick={() => void deleteSupervisorTrainingMaterial(mat.id)}
                        icon={<Trash2 className="size-3.5 text-[#a84a5f]" />}
                      >
                        حذف
                      </Button>
                    </div>
                  </div>
                ))}
            </div>
          )}
        </Card>
      )}

      {/* Supervisor Detail Modal */}
      <Modal
        open={Boolean(detailSupervisor)}
        onClose={() => setDetailUid(null)}
        wide
        title={detailSupervisor ? `تفاصيل المشرف — ${detailSupervisor.displayName}` : ''}
        subtitle={detailSupervisor ? `${detailSupervisor.code} · ${detailSupervisor.email}` : ''}
      >
        {detailSupervisor && detailFunnel && (
          <div className="grid gap-4 sm:grid-cols-[0.85fr_1.15fr]">
            <div className="space-y-3">
              <QrCodeCard
                url={`${originPrefix}#/recruit/${detailSupervisor.code}`}
                title="QR رابط الاستقطاب"
                downloadFileName={`recruit-qr-${detailSupervisor.code}.png`}
              />
              <div className="space-y-2 rounded-xl border border-sand bg-white/80 p-3 text-xs">
                <p className="font-semibold text-plum">رابط صفحة الهبوط العامة:</p>
                <p className="ltr-inline select-all break-all font-mono text-[0.72rem] text-mist">
                  {`${originPrefix}#/recruit/${detailSupervisor.code}`}
                </p>
                <div className="flex flex-wrap gap-2">
                  <CopyButton
                    text={`${originPrefix}#/recruit/${detailSupervisor.code}`}
                    label="نسخ الرابط"
                    size="sm"
                    variant="soft"
                  />
                  <Link
                    to={`/recruit/${detailSupervisor.code}`}
                    className="btn btn-ghost px-3 py-1.5 text-xs"
                  >
                    <ExternalLink className="size-3.5" />
                    فتح الصفحة
                  </Link>
                </div>
              </div>
              <div className="space-y-1 rounded-xl border border-sand bg-white/80 p-3">
                <KeyValueRow
                  k="رصيد مستحق"
                  v={formatCurrency(detailSupervisor.balanceDue, publicSettings.currency)}
                />
                <KeyValueRow
                  k="مدفوع فعلياً"
                  v={formatCurrency(detailSupervisor.balancePaid, publicSettings.currency)}
                />
                <KeyValueRow
                  k="مرتجعات/عكوسات"
                  v={formatCurrency(detailSupervisor.reversedTotal ?? 0, publicSettings.currency)}
                />
              </div>
            </div>

            <div className="space-y-4">
              <div className="space-y-2">
                <h4 className="text-sm font-semibold text-plum">أرقام القمع التراكمية</h4>
                <div className="space-y-1.5">
                  {detailFunnel.stages.map((st) => (
                    <div
                      key={st.stage}
                      className="flex items-center justify-between rounded-lg border border-sand bg-white/75 px-3 py-2 text-xs"
                    >
                      <span className="font-medium text-plum">
                        {st.step}. {st.title}
                      </span>
                      <span className="font-bold text-orchid-deep tabular-nums">
                        {formatNumber(st.count)}
                      </span>
                    </div>
                  ))}
                </div>
              </div>

              <div className="space-y-2">
                <h4 className="text-sm font-semibold text-plum">
                  فريق المسوّقات المباشر ({formatNumber(detailDirectTeam.length)})
                </h4>
                {detailDirectTeam.length === 0 ? (
                  <p className="rounded-lg border border-sand bg-white/70 p-3 text-xs text-mist">
                    لا توجد مسوّقات مرتبطات بهذا المشرف بعد.
                  </p>
                ) : (
                  <ul className="max-h-52 space-y-1.5 overflow-y-auto pl-1">
                    {detailDirectTeam.map((member) => (
                      <li
                        key={member.uid}
                        className="flex items-center justify-between gap-2 rounded-lg border border-sand bg-white/80 px-3 py-2 text-xs"
                      >
                        <div className="min-w-0">
                          <p className="truncate font-semibold text-plum">{member.displayName}</p>
                          <p className="text-[0.7rem] text-mist">
                            {member.gov} · {member.code}
                          </p>
                        </div>
                        <span
                          className={cn(
                            'text-[0.7rem] font-semibold',
                            member.status === 'active' ? 'text-[#1f6b45]' : 'text-[#a84a5f]',
                          )}
                        >
                          {member.status === 'active' ? 'نشطة' : 'موقوفة'}
                        </span>
                      </li>
                    ))}
                  </ul>
                )}
              </div>
            </div>
          </div>
        )}
      </Modal>

      {/* Exceptional Referral Override Modal */}
      <Modal
        open={overrideOpen}
        onClose={() => setOverrideOpen(false)}
        title="تعديل استثنائي لإحالة شريكة"
        subtitle="ينفّذ فقط من الإدارة الرئيسية ويُوثّق إجبارياً في سجل التدقيق"
        footer={
          <div className="flex flex-wrap gap-2">
            <Button disabled={overriding} onClick={() => void handleOverrideSubmit()}>
              {overriding ? 'دا ننفّذ التعديل...' : 'تثبيت التعديل الاستثنائي'}
            </Button>
            <Button variant="ghost" onClick={() => setOverrideOpen(false)}>
              إلغاء
            </Button>
          </div>
        }
      >
        <div className="space-y-3">
          <Field label="الشريكة المطلوب تعديل إحالتها" required>
            <Select
              value={overridePartnerUid}
              onChange={(e) => setOverridePartnerUid(e.target.value)}
            >
              <option value="">اختاري الشريكة...</option>
              {allPartners.map((p) => (
                <option key={p.uid} value={p.uid}>
                  {p.displayName} ({p.code})
                </option>
              ))}
            </Select>
          </Field>

          <Field label="مشرف الاستقطاب الجديد">
            <Select value={overrideSupUid} onChange={(e) => setOverrideSupUid(e.target.value)}>
              <option value="">إزالة الربط بالمشرف (بدون مشرف)</option>
              {allSupervisors.map((s) => (
                <option key={s.uid} value={s.uid}>
                  {s.displayName} ({s.code})
                </option>
              ))}
            </Select>
          </Field>

          <Field label="السبب الموثق (لا يقل عن ٥ أحرف)" required>
            <Textarea
              value={overrideReason}
              onChange={(e) => setOverrideReason(e.target.value)}
              placeholder="مثال: الشريكة سجلت قبل تعميم رابط المشرف وطُلب ربطها بقرار إداري..."
            />
          </Field>
        </div>
      </Modal>

      {/* Recruitment Asset Modal */}
      <Modal
        open={assetModalOpen}
        onClose={() => {
          uploadCancelRef.current?.();
          setAssetModalOpen(false);
        }}
        title={editingAssetId ? 'تعديل مادة استقطاب' : 'إضافة مادة استقطاب جديدة'}
        subtitle="تظهر مباشرة في مكتبة مواد الاستقطاب للمشرفين"
        footer={
          <div className="flex flex-wrap gap-2">
            <Button disabled={savingAsset} onClick={() => void handleSaveAsset()}>
              {savingAsset ? 'دا نحفظ...' : 'حفظ المادة'}
            </Button>
            <Button variant="ghost" onClick={() => setAssetModalOpen(false)}>
              إلغاء
            </Button>
          </div>
        }
      >
        <div className="space-y-3">
          <Field label="العنوان" required>
            <Input
              value={assetForm.title}
              onChange={(e) => setAssetForm({ ...assetForm, title: e.target.value })}
              placeholder="مثال: رسالة ترحيب بالشريكة الجديدة"
            />
          </Field>

          <div className="grid gap-3 sm:grid-cols-2">
            <Field label="التصنيف">
              <Select
                value={assetForm.category}
                onChange={(e) =>
                  setAssetForm({
                    ...assetForm,
                    category: e.target.value as RecruitmentAssetCategory,
                  })
                }
              >
                <option value="copy">نصوص ودعوات</option>
                <option value="script">سكربت فيديو</option>
                <option value="image">صورة استقطاب</option>
                <option value="video">فيديو استقطاب</option>
                <option value="reply">رد سريع</option>
                <option value="onboarding">دليل متابعة</option>
              </Select>
            </Field>
            <Field label="وسم فرعي (اختياري)">
              <Input
                value={assetForm.subTag}
                onChange={(e) => setAssetForm({ ...assetForm, subTag: e.target.value })}
                placeholder="مثال: واتساب / أول يوم"
              />
            </Field>
          </div>

          <Field label="وصف مختصر (اختياري)">
            <Input
              value={assetForm.description}
              onChange={(e) => setAssetForm({ ...assetForm, description: e.target.value })}
            />
          </Field>

          <Field label="النص الجاهز للنسخ">
            <Textarea
              value={assetForm.body}
              onChange={(e) => setAssetForm({ ...assetForm, body: e.target.value })}
              placeholder="اكتبي النص الجاهز للمشرف..."
            />
          </Field>

          {(assetForm.category === 'image' || assetForm.category === 'video') && (
            <div className="space-y-2 rounded-xl border border-dashed border-lilac bg-lilac-soft/25 p-3">
              <label className="flex cursor-pointer items-center justify-center gap-2 rounded-lg border border-sand bg-white px-3 py-2 text-xs font-semibold text-orchid-deep hover:border-orchid">
                <Upload className="size-4" />
                <span>
                  {assetForm.category === 'image'
                    ? 'رفع صورة من الجهاز (حتى 5 MB)'
                    : 'رفع فيديو من الجهاز (حتى 25 MB)'}
                </span>
                <input
                  type="file"
                  accept={assetForm.category === 'image' ? 'image/*' : 'video/*'}
                  className="hidden"
                  onChange={(e) => {
                    const file = e.target.files?.[0];
                    if (file) {
                      handleUploadMedia(file, assetForm.category === 'image' ? 'image' : 'video');
                    }
                  }}
                />
              </label>
              {uploadPercent !== null && (
                <ProgressBar value={uploadPercent} label={`جاري الرفع: ${uploadPercent}%`} />
              )}
              {uploadError && <p className="text-xs text-[#a84a5f]">{uploadError}</p>}
              <Field label="أو رابط مباشر للصورة / الفيديو">
                <Input
                  value={assetForm.category === 'image' ? assetForm.mediaUrl : assetForm.videoUrl}
                  onChange={(e) =>
                    setAssetForm({
                      ...assetForm,
                      ...(assetForm.category === 'image'
                        ? { mediaUrl: e.target.value }
                        : { videoUrl: e.target.value }),
                    })
                  }
                  className="ltr-inline text-right"
                  placeholder="https://..."
                />
              </Field>
            </div>
          )}

          <label className="flex cursor-pointer items-center gap-2 text-xs font-medium text-plum">
            <input
              type="checkbox"
              checked={assetForm.active}
              onChange={(e) => setAssetForm({ ...assetForm, active: e.target.checked })}
              className="size-4 accent-[#7b5ea7]"
            />
            تفعيل وإظهار المادة في مكتبة المشرفين
          </label>
        </div>
      </Modal>

      {/* Continuous Training Material Modal */}
      <Modal
        open={trainingModalOpen}
        onClose={() => {
          trainingUploadCancelRef.current?.();
          setTrainingModalOpen(false);
        }}
        title={editingTrainingId ? 'تعديل مادة تدريبية' : 'إضافة مادة إلى مكتبة التدريب المستمرة'}
        subtitle="تظهر مباشرة في مركز تدريب مشرفات الاستقطاب"
        footer={
          <div className="flex flex-wrap gap-2">
            <Button disabled={savingTraining} onClick={() => void handleSaveTrainingMaterial()}>
              {savingTraining ? 'دا نحفظ...' : 'حفظ المادة التدريبية'}
            </Button>
            <Button variant="ghost" onClick={() => setTrainingModalOpen(false)}>
              إلغاء
            </Button>
          </div>
        }
      >
        <div className="space-y-3">
          <Field label="عنوان المادة التدريبية" required>
            <Input
              value={trainingForm.title}
              onChange={(e) => setTrainingForm({ ...trainingForm, title: e.target.value })}
              placeholder="مثال: شلون تردين على أكثر ٣ أسئلة بالواتساب"
            />
          </Field>

          <div className="grid gap-3 sm:grid-cols-2">
            <Field label="المسار التدريبي">
              <Select
                value={trainingForm.track}
                onChange={(e) =>
                  setTrainingForm({
                    ...trainingForm,
                    track: e.target.value as SupervisorTrainingTrack,
                  })
                }
              >
                <option value="start_here">ابدئي من هنا</option>
                <option value="grow_team">طوّري فريقكِ</option>
              </Select>
            </Field>
            <Field label="نوع المادة">
              <Select
                value={trainingForm.kind}
                onChange={(e) =>
                  setTrainingForm({
                    ...trainingForm,
                    kind: e.target.value as SupervisorTrainingMaterialKind,
                  })
                }
              >
                <option value="text">دليل / نص جاهز</option>
                <option value="image">صورة / إنفوجرافيك</option>
                <option value="video">فيديو / سكربت</option>
              </Select>
            </Field>
          </div>

          <div className="grid gap-3 sm:grid-cols-3">
            <Field label="ربط بدرس تأسيسي (اختياري)" className="sm:col-span-2">
              <Select
                value={trainingForm.lessonRef}
                onChange={(e) => setTrainingForm({ ...trainingForm, lessonRef: e.target.value })}
              >
                {TRAINING_LESSON_OPTIONS.map((opt) => (
                  <option key={opt.value} value={opt.value}>
                    {opt.label}
                  </option>
                ))}
              </Select>
            </Field>
            <Field label="المدة أو التقدير">
              <Input
                value={trainingForm.durationLabel}
                onChange={(e) =>
                  setTrainingForm({ ...trainingForm, durationLabel: e.target.value })
                }
                placeholder="مثال: ٣ دقائق"
              />
            </Field>
          </div>

          <Field label="وصف مختصر (اختياري)">
            <Input
              value={trainingForm.description}
              onChange={(e) => setTrainingForm({ ...trainingForm, description: e.target.value })}
              placeholder="ملخص سريع يوضح فائدة المادة للمشرفة..."
            />
          </Field>

          <Field label="محتوى الدليل / النص الجاهز للنسخ">
            <Textarea
              value={trainingForm.body}
              onChange={(e) => setTrainingForm({ ...trainingForm, body: e.target.value })}
              placeholder="اكتبي الخطوات أو السكربت أو النص العملي..."
            />
          </Field>

          {(trainingForm.kind === 'image' || trainingForm.kind === 'video') && (
            <div className="space-y-2 rounded-xl border border-dashed border-lilac bg-lilac-soft/25 p-3">
              <label className="flex cursor-pointer items-center justify-center gap-2 rounded-lg border border-sand bg-white px-3 py-2 text-xs font-semibold text-orchid-deep hover:border-orchid">
                <Upload className="size-4" />
                <span>
                  {trainingForm.kind === 'image'
                    ? 'رفع صورة / إنفوجرافيك (حتى 5 MB)'
                    : 'رفع فيديو تدريبي (حتى 25 MB)'}
                </span>
                <input
                  type="file"
                  accept={trainingForm.kind === 'image' ? 'image/*' : 'video/*'}
                  className="hidden"
                  onChange={(e) => {
                    const file = e.target.files?.[0];
                    if (file) {
                      handleUploadTrainingMedia(
                        file,
                        trainingForm.kind === 'image' ? 'image' : 'video',
                      );
                    }
                  }}
                />
              </label>
              {trainingUploadPercent !== null && (
                <ProgressBar
                  value={trainingUploadPercent}
                  label={`جاري الرفع: ${trainingUploadPercent}%`}
                />
              )}
              {trainingUploadError && (
                <p className="text-xs text-[#a84a5f]">{trainingUploadError}</p>
              )}
              <Field label="أو رابط مباشر للصورة / الفيديو">
                <Input
                  value={
                    trainingForm.kind === 'image' ? trainingForm.mediaUrl : trainingForm.videoUrl
                  }
                  onChange={(e) =>
                    setTrainingForm({
                      ...trainingForm,
                      ...(trainingForm.kind === 'image'
                        ? { mediaUrl: e.target.value }
                        : { videoUrl: e.target.value }),
                    })
                  }
                  className="ltr-inline text-right"
                  placeholder="https://..."
                />
              </Field>
            </div>
          )}

          <div className="grid gap-3 sm:grid-cols-2 sm:items-center">
            <Field label="ترتيب العرض">
              <Input
                value={trainingForm.sortOrder}
                onChange={(e) =>
                  setTrainingForm({
                    ...trainingForm,
                    sortOrder: Number(e.target.value.replace(/[^\d]/g, '')) || 1,
                  })
                }
                inputMode="numeric"
              />
            </Field>

            <label className="flex cursor-pointer items-center gap-2 pt-3 text-xs font-medium text-plum">
              <input
                type="checkbox"
                checked={trainingForm.active}
                onChange={(e) => setTrainingForm({ ...trainingForm, active: e.target.checked })}
                className="size-4 accent-[#7b5ea7]"
              />
              تفعيل وإظهار المادة لمشرفات الاستقطاب
            </label>
          </div>
        </div>
      </Modal>
    </div>
  );
}
