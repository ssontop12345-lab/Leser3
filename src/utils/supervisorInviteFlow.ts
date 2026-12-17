import type { SupervisorInviteEligibilityResult } from './recruitment';

export const PENDING_SUPERVISOR_INVITE_STORAGE_KEY = 'lb3_pending_supervisor_invite_v1';
export const REDEEMED_SUPERVISOR_INVITE_STORAGE_KEY = 'lb3_redeemed_supervisor_invite_v1';
export const PENDING_SUPERVISOR_INVITE_TTL_MS = 15 * 60 * 1000;
export const DEFAULT_SUPERVISOR_HOME_PATH = '/supervisor';

const VALID_TOKEN_RE = /^[a-zA-Z0-9_-]{6,128}$/;

export interface StorageLike {
  getItem(key: string): string | null;
  setItem(key: string, value: string): void;
  removeItem(key: string): void;
}

export interface PendingSupervisorInviteIntent {
  token: string;
  initiatedAtMs: number;
  expiresAtMs: number;
  redirectPending: boolean;
  displayName?: string;
  preferredCode?: string;
  postAuthRedirect: typeof DEFAULT_SUPERVISOR_HOME_PATH;
}

export type SupervisorInvitePostAuthAction =
  | 'wait'
  | 'redirect_supervisor'
  | 'auto_accept_and_redirect'
  | 'show_partner_conflict'
  | 'show_admin'
  | 'show_blocked'
  | 'show_manual_form';

function getBrowserStorages(): StorageLike[] {
  if (typeof window === 'undefined') return [];
  const storages: StorageLike[] = [];
  try {
    if (window.sessionStorage) storages.push(window.sessionStorage);
  } catch {
    // ignore storage access errors in private contexts
  }
  try {
    if (window.localStorage) storages.push(window.localStorage);
  } catch {
    // ignore storage access errors in private contexts
  }
  return storages;
}

export function isValidSupervisorInviteTokenFormat(token: string | null | undefined): boolean {
  if (typeof token !== 'string') return false;
  return VALID_TOKEN_RE.test(token.trim());
}

/**
 * Strictly restricts post-invite navigation targets to approved internal
 * supervisor routes. Rejects external URLs, protocol-relative URLs,
 * path-traversal attempts, or non-supervisor routes even if manipulated.
 */
export function resolveSafePostInviteRedirect(
  requestedPath?: string | null,
): string {
  if (typeof requestedPath !== 'string') {
    return DEFAULT_SUPERVISOR_HOME_PATH;
  }
  const clean = requestedPath.trim();
  if (
    !clean ||
    clean.startsWith('//') ||
    clean.includes('://') ||
    clean.includes('\\') ||
    clean.includes('..') ||
    !/^\/supervisor(\/[a-z0-9-]+)?(\?[a-zA-Z0-9_=&%-]+)?$/.test(clean)
  ) {
    return DEFAULT_SUPERVISOR_HOME_PATH;
  }
  return clean;
}

export function savePendingSupervisorInviteIntent(
  input: {
    token: string;
    redirectPending?: boolean;
    displayName?: string;
    preferredCode?: string;
  },
  storages: StorageLike[] = getBrowserStorages(),
  nowMs = Date.now(),
): PendingSupervisorInviteIntent | null {
  const cleanToken = input.token.trim();
  if (!isValidSupervisorInviteTokenFormat(cleanToken)) {
    return null;
  }
  const record: PendingSupervisorInviteIntent = {
    token: cleanToken,
    initiatedAtMs: nowMs,
    expiresAtMs: nowMs + PENDING_SUPERVISOR_INVITE_TTL_MS,
    redirectPending: Boolean(input.redirectPending),
    displayName: input.displayName?.trim().slice(0, 120) || undefined,
    preferredCode: input.preferredCode?.trim().toUpperCase().slice(0, 36) || undefined,
    postAuthRedirect: DEFAULT_SUPERVISOR_HOME_PATH,
  };
  const serialized = JSON.stringify(record);
  for (const store of storages) {
    try {
      store.setItem(PENDING_SUPERVISOR_INVITE_STORAGE_KEY, serialized);
    } catch {
      // ignore quota or restricted storage errors
    }
  }
  return record;
}

export function getValidPendingSupervisorInviteIntent(
  storages: StorageLike[] = getBrowserStorages(),
  nowMs = Date.now(),
): PendingSupervisorInviteIntent | null {
  for (const store of storages) {
    try {
      const raw = store.getItem(PENDING_SUPERVISOR_INVITE_STORAGE_KEY);
      if (!raw) continue;
      const parsed = JSON.parse(raw) as Partial<PendingSupervisorInviteIntent>;
      if (
        !parsed ||
        typeof parsed.token !== 'string' ||
        !isValidSupervisorInviteTokenFormat(parsed.token) ||
        typeof parsed.initiatedAtMs !== 'number' ||
        typeof parsed.expiresAtMs !== 'number' ||
        nowMs >= parsed.expiresAtMs
      ) {
        clearPendingSupervisorInviteIntent(storages);
        return null;
      }
      return {
        token: parsed.token.trim(),
        initiatedAtMs: parsed.initiatedAtMs,
        expiresAtMs: parsed.expiresAtMs,
        redirectPending: Boolean(parsed.redirectPending),
        displayName:
          typeof parsed.displayName === 'string' ? parsed.displayName.trim() : undefined,
        preferredCode:
          typeof parsed.preferredCode === 'string' ? parsed.preferredCode.trim() : undefined,
        postAuthRedirect: DEFAULT_SUPERVISOR_HOME_PATH,
      };
    } catch {
      clearPendingSupervisorInviteIntent(storages);
      return null;
    }
  }
  return null;
}

export function clearPendingSupervisorInviteIntent(
  storages: StorageLike[] = getBrowserStorages(),
): void {
  for (const store of storages) {
    try {
      store.removeItem(PENDING_SUPERVISOR_INVITE_STORAGE_KEY);
    } catch {
      // ignore
    }
  }
}

export function buildInviteAttemptKey(uid: string, token: string): string {
  return `${uid.trim()}:${token.trim()}`;
}

export function hasRedeemedSupervisorInviteInSession(
  uid: string,
  token: string,
  storages: StorageLike[] = getBrowserStorages(),
): boolean {
  const expected = buildInviteAttemptKey(uid, token);
  for (const store of storages) {
    try {
      const raw = store.getItem(REDEEMED_SUPERVISOR_INVITE_STORAGE_KEY);
      if (!raw) continue;
      const parsed = JSON.parse(raw) as { keys?: unknown };
      if (Array.isArray(parsed?.keys) && parsed.keys.includes(expected)) {
        return true;
      }
    } catch {
      // ignore
    }
  }
  return false;
}

export function markRedeemedSupervisorInviteInSession(
  uid: string,
  token: string,
  storages: StorageLike[] = getBrowserStorages(),
): void {
  const key = buildInviteAttemptKey(uid, token);
  for (const store of storages) {
    try {
      const raw = store.getItem(REDEEMED_SUPERVISOR_INVITE_STORAGE_KEY);
      let keys: string[] = [];
      if (raw) {
        const parsed = JSON.parse(raw) as { keys?: unknown };
        if (Array.isArray(parsed?.keys)) {
          keys = parsed.keys.filter((k): k is string => typeof k === 'string');
        }
      }
      if (!keys.includes(key)) {
        const next = [...keys, key].slice(-25);
        store.setItem(REDEEMED_SUPERVISOR_INVITE_STORAGE_KEY, JSON.stringify({ keys: next }));
      }
    } catch {
      // ignore
    }
  }
}

export function resolveSupervisorDisplayNameFromAuth(params: {
  draftDisplayName?: string | null;
  authDisplayName?: string | null;
  authEmail?: string | null;
}): string {
  const draft = (params.draftDisplayName ?? '').trim();
  if (draft.length >= 2) {
    return draft.slice(0, 120);
  }
  const googleName = (params.authDisplayName ?? '').trim();
  if (googleName.length >= 2) {
    return googleName.slice(0, 120);
  }
  const localPart = (params.authEmail ?? '').split('@')[0]?.replace(/[._-]+/g, ' ').trim() ?? '';
  if (localPart.length >= 2) {
    return localPart.slice(0, 120);
  }
  return '';
}

export function decideSupervisorInvitePostAuthAction(params: {
  authReady: boolean;
  firebaseUserUid: string | null;
  loadingInvite: boolean;
  loadingPrivateInvite: boolean;
  partnerLoading: boolean;
  supervisorLoading: boolean;
  hasPartnerAccount: boolean;
  hasSupervisorAccount: boolean;
  isAdmin: boolean;
  emailDenied: boolean;
  eligibility: SupervisorInviteEligibilityResult;
  hasPendingOAuthIntentForToken: boolean;
  alreadyAttemptedAutoAccept: boolean;
  resolvedDisplayName: string;
}): SupervisorInvitePostAuthAction {
  const {
    authReady,
    firebaseUserUid,
    loadingInvite,
    loadingPrivateInvite,
    partnerLoading,
    supervisorLoading,
    hasPartnerAccount,
    hasSupervisorAccount,
    isAdmin,
    emailDenied,
    eligibility,
    hasPendingOAuthIntentForToken,
    alreadyAttemptedAutoAccept,
    resolvedDisplayName,
  } = params;

  if (!authReady || !firebaseUserUid || partnerLoading || supervisorLoading) {
    return 'wait';
  }

  // Existing supervisors opening an invite link go straight to their dashboard
  // without touching or re-consuming the invite.
  if (hasSupervisorAccount) {
    return 'redirect_supervisor';
  }

  if (hasPartnerAccount) {
    return 'show_partner_conflict';
  }

  if (isAdmin) {
    return 'show_admin';
  }

  if (loadingInvite || loadingPrivateInvite) {
    return 'wait';
  }

  if (emailDenied || !eligibility.valid) {
    return 'show_blocked';
  }

  if (
    hasPendingOAuthIntentForToken &&
    !alreadyAttemptedAutoAccept &&
    resolvedDisplayName.trim().length >= 2
  ) {
    return 'auto_accept_and_redirect';
  }

  return 'show_manual_form';
}
