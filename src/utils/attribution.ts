export interface StorageLike {
  getItem(key: string): string | null;
  setItem(key: string, value: string): void;
  removeItem(key: string): void;
}

export interface StoredReferral {
  partnerUid: string;
  refCode: string;
  capturedAtMs: number;
  expiresAtMs: number;
}

export interface StoredInvite {
  inviterUid: string;
  inviteCode: string;
  capturedAtMs: number;
  expiresAtMs: number;
}

export const REFERRAL_STORAGE_KEY = 'lb3_first_valid_referral';
export const INVITE_STORAGE_KEY = 'lb3_pending_invite_record';
export const LEGACY_INVITE_STORAGE_KEY = 'lb3_pending_invite_uid';
export const DEFAULT_ATTRIBUTION_DAYS = 30;

function getBrowserLocalStorage(): StorageLike | null {
  try {
    if (typeof window !== 'undefined' && window.localStorage) {
      return window.localStorage;
    }
  } catch {
    return null;
  }
  return null;
}

function getBrowserSessionStorage(): StorageLike | null {
  try {
    if (typeof window !== 'undefined' && window.sessionStorage) {
      return window.sessionStorage;
    }
  } catch {
    return null;
  }
  return null;
}

export function clampAttributionDays(days?: number): number {
  if (typeof days !== 'number' || !Number.isFinite(days)) return DEFAULT_ATTRIBUTION_DAYS;
  return Math.max(1, Math.min(365, Math.round(days)));
}

export function isRecordExpired(expiresAtMs: number, nowMs = Date.now()): boolean {
  return !Number.isFinite(expiresAtMs) || nowMs >= expiresAtMs;
}

export function getValidStoredReferral(
  storage: StorageLike | null = getBrowserLocalStorage(),
  nowMs = Date.now(),
): StoredReferral | null {
  if (!storage) return null;
  try {
    const raw = storage.getItem(REFERRAL_STORAGE_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as Partial<StoredReferral>;
    if (
      !parsed ||
      typeof parsed.partnerUid !== 'string' ||
      !parsed.partnerUid.trim() ||
      typeof parsed.capturedAtMs !== 'number' ||
      typeof parsed.expiresAtMs !== 'number'
    ) {
      storage.removeItem(REFERRAL_STORAGE_KEY);
      return null;
    }
    if (isRecordExpired(parsed.expiresAtMs, nowMs)) {
      storage.removeItem(REFERRAL_STORAGE_KEY);
      return null;
    }
    return {
      partnerUid: parsed.partnerUid,
      refCode: typeof parsed.refCode === 'string' ? parsed.refCode : parsed.partnerUid,
      capturedAtMs: parsed.capturedAtMs,
      expiresAtMs: parsed.expiresAtMs,
    };
  } catch {
    return null;
  }
}

/**
 * First Valid Referral policy:
 * Keeps the first non-expired valid referral for `attributionDays` (default 30 days)
 * and ignores subsequent referral links until expiry.
 */
export function saveFirstValidReferral(
  input: { partnerUid: string; refCode: string; attributionDays?: number },
  storage: StorageLike | null = getBrowserLocalStorage(),
  nowMs = Date.now(),
): StoredReferral | null {
  if (!input.partnerUid.trim()) return null;
  const existing = getValidStoredReferral(storage, nowMs);
  if (existing) {
    return existing;
  }
  const days = clampAttributionDays(input.attributionDays);
  const record: StoredReferral = {
    partnerUid: input.partnerUid.trim(),
    refCode: input.refCode.trim() || input.partnerUid.trim(),
    capturedAtMs: nowMs,
    expiresAtMs: nowMs + days * 86_400_000,
  };
  if (storage) {
    try {
      storage.setItem(REFERRAL_STORAGE_KEY, JSON.stringify(record));
    } catch {
      // ignore quota errors
    }
  }
  return record;
}

export function clearStoredReferral(storage: StorageLike | null = getBrowserLocalStorage()): void {
  if (!storage) return;
  try {
    storage.removeItem(REFERRAL_STORAGE_KEY);
  } catch {
    // ignore
  }
}

export function getValidStoredInvite(
  storage: StorageLike | null = getBrowserLocalStorage(),
  nowMs = Date.now(),
): StoredInvite | null {
  if (!storage) return null;
  try {
    const raw = storage.getItem(INVITE_STORAGE_KEY);
    if (raw) {
      const parsed = JSON.parse(raw) as Partial<StoredInvite>;
      if (
        parsed &&
        typeof parsed.inviterUid === 'string' &&
        parsed.inviterUid.trim() &&
        typeof parsed.expiresAtMs === 'number'
      ) {
        if (isRecordExpired(parsed.expiresAtMs, nowMs)) {
          storage.removeItem(INVITE_STORAGE_KEY);
          return null;
        }
        return {
          inviterUid: parsed.inviterUid,
          inviteCode: typeof parsed.inviteCode === 'string' ? parsed.inviteCode : parsed.inviterUid,
          capturedAtMs: typeof parsed.capturedAtMs === 'number' ? parsed.capturedAtMs : nowMs,
          expiresAtMs: parsed.expiresAtMs,
        };
      }
      storage.removeItem(INVITE_STORAGE_KEY);
    }

    const legacyUid = storage.getItem(LEGACY_INVITE_STORAGE_KEY);
    if (legacyUid && legacyUid.trim()) {
      const migrated = saveFirstValidInvite(
        { inviterUid: legacyUid.trim(), inviteCode: legacyUid.trim() },
        storage,
        nowMs,
      );
      storage.removeItem(LEGACY_INVITE_STORAGE_KEY);
      return migrated;
    }
  } catch {
    return null;
  }
  return null;
}

export function saveFirstValidInvite(
  input: { inviterUid: string; inviteCode: string; attributionDays?: number },
  storage: StorageLike | null = getBrowserLocalStorage(),
  nowMs = Date.now(),
): StoredInvite | null {
  if (!input.inviterUid.trim()) return null;
  const existing = getValidStoredInvite(storage, nowMs);
  if (existing) {
    return existing;
  }
  const days = clampAttributionDays(input.attributionDays);
  const record: StoredInvite = {
    inviterUid: input.inviterUid.trim(),
    inviteCode: input.inviteCode.trim() || input.inviterUid.trim(),
    capturedAtMs: nowMs,
    expiresAtMs: nowMs + days * 86_400_000,
  };
  if (storage) {
    try {
      storage.setItem(INVITE_STORAGE_KEY, JSON.stringify(record));
    } catch {
      // ignore
    }
  }
  return record;
}

export function clearStoredInvite(storage: StorageLike | null = getBrowserLocalStorage()): void {
  if (!storage) return;
  try {
    storage.removeItem(INVITE_STORAGE_KEY);
    storage.removeItem(LEGACY_INVITE_STORAGE_KEY);
  } catch {
    // ignore
  }
}

export function shouldRecordDedupedClick(
  kind: 'store' | 'invite' | 'supervisor',
  partnerUid: string,
  storage: StorageLike | null = getBrowserSessionStorage(),
): boolean {
  if (!partnerUid.trim()) return false;
  if (!storage) return true;
  const key = `lb3_click_${kind}_${partnerUid}`;
  try {
    if (storage.getItem(key)) return false;
    storage.setItem(key, String(Date.now()));
    return true;
  } catch {
    return true;
  }
}

export function isImageMarketingCategory(category: string): boolean {
  return ['image', 'product', 'lifestyle', 'stories', 'posts', 'howto'].includes(category);
}

export function getFileExtensionFromUrl(url?: string | null, fallbackFormat?: string | null): string {
  const rawClean = (url ?? '').split('?')[0].split('#')[0].trim();
  let decodedClean = rawClean.toLowerCase();
  try {
    decodedClean = decodeURIComponent(rawClean).toLowerCase();
  } catch {
    // ignore malformed URI sequences
  }
  const match = decodedClean.match(/\.([a-z0-9]{2,5})$/);
  if (match) {
    return match[1];
  }
  if (decodedClean.startsWith('data:image/')) {
    const mimeMatch = decodedClean.match(/^data:image\/([a-z0-9+.-]+);/);
    if (mimeMatch) {
      return mimeMatch[1] === 'jpeg' ? 'jpg' : mimeMatch[1];
    }
  }
  if (decodedClean.startsWith('data:video/')) {
    const mimeMatch = decodedClean.match(/^data:video\/([a-z0-9+.-]+);/);
    if (mimeMatch) return mimeMatch[1];
  }
  const fmt = (fallbackFormat ?? '').trim().toLowerCase();
  if (fmt === 'png' || fmt === 'jpg' || fmt === 'jpeg' || fmt === 'webp' || fmt === 'mp4' || fmt === 'mov' || fmt === 'webm') {
    return fmt === 'jpeg' ? 'jpg' : fmt;
  }
  return 'jpg';
}

export function isDirectVideoFile(url?: string | null): boolean {
  const rawClean = (url ?? '').split('?')[0].split('#')[0].trim();
  let decodedClean = rawClean.toLowerCase();
  try {
    decodedClean = decodeURIComponent(rawClean).toLowerCase();
  } catch {
    // ignore
  }
  return (
    decodedClean.endsWith('.mp4') ||
    decodedClean.endsWith('.webm') ||
    decodedClean.endsWith('.mov') ||
    decodedClean.endsWith('.m4v') ||
    decodedClean.startsWith('data:video/') ||
    decodedClean.startsWith('blob:')
  );
}

export function buildDownloadFilename(
  title: string,
  fileName?: string | null,
  url?: string | null,
  fileFormat?: string | null,
): string {
  const ext = getFileExtensionFromUrl(url, fileFormat);
  if (fileName && fileName.trim()) {
    const trimmed = fileName.trim();
    return /\.[a-z0-9]{2,5}$/i.test(trimmed) ? trimmed : `${trimmed}.${ext}`;
  }
  const base = title
    .trim()
    .replace(/[\\/:*?"<>|]+/g, '-')
    .replace(/\s+/g, '-')
    .slice(0, 60);
  return `${base || 'laser-beauty-asset'}.${ext}`;
}
