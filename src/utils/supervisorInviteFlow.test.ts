import test from 'node:test';
import assert from 'node:assert/strict';
import {
  clearPendingSupervisorInviteIntent,
  decideSupervisorInvitePostAuthAction,
  getValidPendingSupervisorInviteIntent,
  hasRedeemedSupervisorInviteInSession,
  markRedeemedSupervisorInviteInSession,
  resolveSafePostInviteRedirect,
  resolveSupervisorDisplayNameFromAuth,
  savePendingSupervisorInviteIntent,
  type StorageLike,
} from './supervisorInviteFlow.ts';

function createMemoryStorage(): StorageLike {
  const map = new Map<string, string>();
  return {
    getItem: (k) => map.get(k) ?? null,
    setItem: (k, v) => {
      map.set(k, v);
    },
    removeItem: (k) => {
      map.delete(k);
    },
  };
}

test('pending invite state persists across session/local storage during OAuth redirect and clears cleanly', () => {
  const session = createMemoryStorage();
  const local = createMemoryStorage();
  const now = 1_700_000_000_000;

  const saved = savePendingSupervisorInviteIntent(
    {
      token: 'inv_ValidToken12345',
      redirectPending: true,
      displayName: 'مريم كريم',
      preferredCode: 'sup-maryam',
    },
    [session, local],
    now,
  );
  assert.ok(saved);
  assert.equal(saved.token, 'inv_ValidToken12345');
  assert.equal(saved.preferredCode, 'SUP-MARYAM');

  // Even if sessionStorage is cleared during external OAuth navigation, localStorage preserves it
  session.removeItem('lb3_pending_supervisor_invite_v1');
  const recovered = getValidPendingSupervisorInviteIntent([session, local], now + 60_000);
  assert.ok(recovered);
  assert.equal(recovered.token, 'inv_ValidToken12345');
  assert.equal(recovered.redirectPending, true);
  assert.equal(recovered.postAuthRedirect, '/supervisor');

  // Expired pending intent is discarded safely
  assert.equal(
    getValidPendingSupervisorInviteIntent([session, local], now + 20 * 60 * 1000),
    null,
  );

  savePendingSupervisorInviteIntent({ token: 'inv_ValidToken12345' }, [session, local], now);
  clearPendingSupervisorInviteIntent([session, local]);
  assert.equal(getValidPendingSupervisorInviteIntent([session, local], now + 1000), null);
});

test('resolveSafePostInviteRedirect rejects unauthorized external, traversal, admin, and partner routes', () => {
  assert.equal(resolveSafePostInviteRedirect('/supervisor'), '/supervisor');
  assert.equal(resolveSafePostInviteRedirect('/supervisor/training?lesson=lesson_1'), '/supervisor/training?lesson=lesson_1');
  assert.equal(resolveSafePostInviteRedirect('https://evil.example/phish'), '/supervisor');
  assert.equal(resolveSafePostInviteRedirect('//evil.example'), '/supervisor');
  assert.equal(resolveSafePostInviteRedirect('/admin'), '/supervisor');
  assert.equal(resolveSafePostInviteRedirect('/partner'), '/supervisor');
  assert.equal(resolveSafePostInviteRedirect('/supervisor/../admin'), '/supervisor');
  assert.equal(resolveSafePostInviteRedirect('javascript:alert(1)'), '/supervisor');
});

test('post-auth state machine handles new user, existing supervisor, invalid invite, partner conflict, and reload idempotency', () => {
  const base = {
    authReady: true,
    firebaseUserUid: 'uid_new_sup',
    loadingInvite: false,
    loadingPrivateInvite: false,
    partnerLoading: false,
    supervisorLoading: false,
    hasPartnerAccount: false,
    hasSupervisorAccount: false,
    isAdmin: false,
    emailDenied: false,
    eligibility: { valid: true } as const,
    hasPendingOAuthIntentForToken: true,
    alreadyAttemptedAutoAccept: false,
    resolvedDisplayName: 'زينب علي',
  };

  // 1. New eligible user who signed in via Google on the invite -> auto-activate & redirect to /supervisor
  assert.equal(decideSupervisorInvitePostAuthAction(base), 'auto_accept_and_redirect');

  // 2. While private invite or account snapshots are still loading -> wait (never flash error or auto-accept prematurely)
  assert.equal(
    decideSupervisorInvitePostAuthAction({ ...base, loadingPrivateInvite: true }),
    'wait',
  );
  assert.equal(
    decideSupervisorInvitePostAuthAction({ ...base, supervisorLoading: true }),
    'wait',
  );

  // 3. Reload / repeated callback after auto-attempt already ran -> do not auto-consume again
  assert.equal(
    decideSupervisorInvitePostAuthAction({ ...base, alreadyAttemptedAutoAccept: true }),
    'show_manual_form',
  );

  // 4. Existing supervisor opening invite link -> redirect straight to /supervisor without consuming invite
  assert.equal(
    decideSupervisorInvitePostAuthAction({
      ...base,
      hasSupervisorAccount: true,
      eligibility: { valid: false, reason: 'already_supervisor' },
    }),
    'redirect_supervisor',
  );

  // 5. Invalid/expired/exhausted invite even after Google OAuth success -> show blocked, never grant role or redirect
  assert.equal(
    decideSupervisorInvitePostAuthAction({
      ...base,
      eligibility: { valid: false, reason: 'expired' },
    }),
    'show_blocked',
  );
  assert.equal(
    decideSupervisorInvitePostAuthAction({
      ...base,
      emailDenied: true,
    }),
    'show_blocked',
  );

  // 6. Existing partner cannot become supervisor via invite link
  assert.equal(
    decideSupervisorInvitePostAuthAction({
      ...base,
      hasPartnerAccount: true,
    }),
    'show_partner_conflict',
  );

  // 7. Merely visiting invite page while already logged in without pending OAuth intent does not silent-consume
  assert.equal(
    decideSupervisorInvitePostAuthAction({
      ...base,
      hasPendingOAuthIntentForToken: false,
    }),
    'show_manual_form',
  );
});

test('one-time session redemption marker prevents duplicate consumption and display name falls back cleanly', () => {
  const session = createMemoryStorage();
  assert.equal(hasRedeemedSupervisorInviteInSession('uid_1', 'inv_abc123', [session]), false);
  markRedeemedSupervisorInviteInSession('uid_1', 'inv_abc123', [session]);
  assert.equal(hasRedeemedSupervisorInviteInSession('uid_1', 'inv_abc123', [session]), true);
  assert.equal(hasRedeemedSupervisorInviteInSession('uid_2', 'inv_abc123', [session]), false);

  assert.equal(
    resolveSupervisorDisplayNameFromAuth({
      draftDisplayName: '',
      authDisplayName: 'نور الهدى',
      authEmail: 'noor@gmail.com',
    }),
    'نور الهدى',
  );
  assert.equal(
    resolveSupervisorDisplayNameFromAuth({
      draftDisplayName: '',
      authDisplayName: '',
      authEmail: 'maryam.kareem@gmail.com',
    }),
    'maryam kareem',
  );
});
