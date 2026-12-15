import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';

const RULES_PATH = path.resolve(process.cwd(), 'firestore.rules');
const SPEC_PATH = path.resolve(process.cwd(), 'security_spec.md');

const dirtyDozenExpectations: Array<{
  id: number;
  title: string;
  verify: (rules: string) => void;
}> = [
  {
    id: 1,
    title: 'Self-assignment to recruitmentSupervisors without valid invite blocked',
    verify: (rules) => {
      assert.match(rules, /match \/recruitmentSupervisors\/\{uid\}[\s\S]*allow create: if isValidId\(uid\)[\s\S]*isEligibleForInviteRedemption/);
    },
  },
  {
    id: 2,
    title: 'Unverified admin email spoof blocked via email_verified == true',
    verify: (rules) => {
      assert.match(rules, /function isVerifiedUser\(\)\s*\{\s*return isSignedIn\(\) && request\.auth\.token\.email_verified == true;/);
      assert.match(rules, /function isAdmin\(\)\s*\{\s*return isVerifiedUser\(\)/);
    },
  },
  {
    id: 3,
    title: 'Supervisor reading customer order PII blocked in /orders/{orderId}',
    verify: (rules) => {
      const ordersBlock = rules.match(/match \/orders\/\{orderId\}[\s\S]*?match \/ledger/)?.[0] ?? '';
      assert.ok(ordersBlock.length > 0);
      assert.equal(/supervisorUid/.test(ordersBlock.split('allow create:')[0]), false);
    },
  },
  {
    id: 4,
    title: 'Supervisor reading recruit private PII blocked in /salesPartners/{uid}',
    verify: (rules) => {
      const spBlock = rules.match(/match \/salesPartners\/\{uid\}[\s\S]*?function isMatchingOrderPricing/)?.[0] ?? '';
      assert.match(spBlock, /allow get: if isValidId\(uid\) && \(isOwner\(uid\) \|\| isAdmin\(\)\)/);
    },
  },
  {
    id: 5,
    title: 'Cross-supervisor snooping blocked on recruitmentReferrals and recruitmentSupervisors',
    verify: (rules) => {
      assert.match(rules, /match \/recruitmentReferrals\/\{partnerUid\}[\s\S]*allow list: if isAdmin\(\) \|\| \(isSignedIn\(\) && \(resource\.data\.supervisorUid == request\.auth\.uid/);
      assert.match(rules, /match \/recruitmentSupervisors\/\{uid\}[\s\S]*allow get: if isValidId\(uid\) && \(isOwner\(uid\) \|\| isAdmin\(\)\)/);
    },
  },
  {
    id: 6,
    title: 'Regular sales partner without supervisor role blocked from reading recruitmentAssets',
    verify: (rules) => {
      assert.match(rules, /function isRegisteredSupervisor\(\)/);
      assert.match(rules, /match \/recruitmentAssets\/\{assetId\}[\s\S]*isRegisteredSupervisor\(\)/);
    },
  },
  {
    id: 7,
    title: 'Shadow fields blocked via strict hasAll/hasOnly validation blueprints',
    verify: (rules) => {
      assert.match(rules, /function isValidSupervisorPublic\(data\)/);
      assert.match(rules, /function isValidRecruitmentSupervisor\(data\)/);
      assert.match(rules, /function isValidRecruitmentAsset\(data\)/);
      assert.match(rules, /function isValidSupervisorInvite\(data\)/);
    },
  },
  {
    id: 8,
    title: 'Self-referral and paused/disabled supervisor link blocked on salesPartners create',
    verify: (rules) => {
      assert.match(rules, /incoming\(\)\.supervisorUid != uid/);
      assert.match(rules, /supervisorPublic\/\$\(incoming\(\)\.supervisorUid\)\)\.data\.status == 'active'/);
      assert.match(rules, /supervisorPublic\/\$\(incoming\(\)\.supervisorUid\)\)\.data\.linkActive == true/);
    },
  },
  {
    id: 9,
    title: 'Commission stacking blocked via mutual exclusivity between referredByUid and supervisorUid',
    verify: (rules) => {
      assert.match(rules, /\(!incoming\(\)\.keys\(\)\.hasAny\(\['referredByUid'\]\) \|\| incoming\(\)\.referredByUid == null\)/);
    },
  },
  {
    id: 10,
    title: 'Pre-settled supervisor amount forgery blocked on order create',
    verify: (rules) => {
      assert.match(rules, /\(!\('settledSupervisorAmount' in data\) \|\| data\.settledSupervisorAmount == 0\)/);
    },
  },
  {
    id: 11,
    title: 'Supervisor balance tampering & fake ledger creation blocked',
    verify: (rules) => {
      assert.match(rules, /match \/recruitmentSupervisors\/\{uid\}[\s\S]*allow update: if isValidId\(uid\) && isAdmin\(\)/);
      assert.match(rules, /match \/ledger\/\{entryId\}[\s\S]*allow create: if isValidId\(entryId\) && isAdmin\(\)/);
    },
  },
  {
    id: 12,
    title: 'Supervisor payout requires active recruitmentSupervisors record',
    verify: (rules) => {
      assert.match(rules, /get\(\/databases\/\$\(database\)\/documents\/recruitmentSupervisors\/\$\(request\.auth\.uid\)\)\.data\.status == 'active'/);
    },
  },
  {
    id: 13,
    title: 'Existing salesPartner blocked from redeeming supervisor invite or creating supervisor docs',
    verify: (rules) => {
      assert.match(rules, /match \/recruitmentSupervisors\/\{uid\}[\s\S]*!exists\(\/databases\/\$\(database\)\/documents\/salesPartners\/\$\(uid\)\)/);
      assert.match(rules, /match \/supervisorPublic\/\{uid\}[\s\S]*!exists\(\/databases\/\$\(database\)\/documents\/salesPartners\/\$\(uid\)\)/);
      assert.match(rules, /match \/supervisorInvites\/\{inviteId\}[\s\S]*!exists\(\/databases\/\$\(database\)\/documents\/salesPartners\/\$\(request\.auth\.uid\)\)/);
    },
  },
  {
    id: 14,
    title: 'Existing supervisor blocked from creating salesPartners or partnerPublic docs',
    verify: (rules) => {
      assert.match(rules, /match \/salesPartners\/\{uid\}[\s\S]*!exists\(\/databases\/\$\(database\)\/documents\/recruitmentSupervisors\/\$\(uid\)\)/);
      assert.match(rules, /match \/partnerPublic\/\{uid\}[\s\S]*!exists\(\/databases\/\$\(database\)\/documents\/recruitmentSupervisors\/\$\(uid\)\)/);
    },
  },
  {
    id: 15,
    title: 'Admin-only supervisorInvites creation/listing and invite expiration/revocation/maxUses enforced',
    verify: (rules) => {
      assert.match(rules, /match \/supervisorInvites\/\{inviteId\}[\s\S]*allow list: if isAdmin\(\);[\s\S]*allow create: if isValidId\(inviteId\) && isAdmin\(\)/);
      assert.match(rules, /function isEligibleForInviteRedemption\(inviteData\)[\s\S]*inviteData\.revoked == false[\s\S]*inviteData\.usedCount < inviteData\.maxUses[\s\S]*request\.time < inviteData\.expiresAt/);
    },
  },
  {
    id: 16,
    title: 'Continuous supervisor training materials strictly isolated from partners and public',
    verify: (rules) => {
      assert.match(rules, /function isValidSupervisorTrainingMaterial\(data\)/);
      assert.match(rules, /match \/supervisorTrainingMaterials\/\{materialId\}[\s\S]*allow list: if isAdmin\(\) \|\| \(isRegisteredSupervisor\(\) && resource\.data\.active == true\)/);
      assert.match(rules, /match \/supervisorTrainingMaterials\/\{materialId\}[\s\S]*allow create: if isValidId\(materialId\) && isAdmin\(\)/);
    },
  },
  {
    id: 17,
    title: 'Supervisor training progress scoped strictly to owner supervisor and admin without touching supervisor balances',
    verify: (rules) => {
      assert.match(rules, /function isValidSupervisorTrainingProgress\(data\)/);
      assert.match(rules, /match \/supervisorTrainingProgress\/\{uid\}[\s\S]*allow get: if isValidId\(uid\) && \(isAdmin\(\) \|\| \(isVerifiedUser\(\) && isOwner\(uid\) && isRegisteredSupervisor\(\)\)\)/);
      assert.match(rules, /match \/supervisorTrainingProgress\/\{uid\}[\s\S]*allow create: if isValidId\(uid\)[\s\S]*isRegisteredSupervisor\(\)/);
    },
  },
  {
    id: 18,
    title: 'Product reviews public reads restricted to approved reviews only while pending/rejected remain admin-only',
    verify: (rules) => {
      assert.match(rules, /match \/productReviews\/\{reviewId\}[\s\S]*allow get: if isValidId\(reviewId\) && \(isAdmin\(\) \|\| existing\(\)\.status == 'approved'\)/);
      assert.match(rules, /match \/productReviews\/\{reviewId\}[\s\S]*allow list: if isAdmin\(\) \|\| resource\.data\.status == 'approved'/);
    },
  },
  {
    id: 19,
    title: 'Product review creation enforces pending status, non-verified visitor default, and bounded integer rating',
    verify: (rules) => {
      assert.match(rules, /function isValidNewProductReview\(data\)[\s\S]*data\.status == 'pending'[\s\S]*data\.purchaseType == 'visitor'[\s\S]*data\.verifiedPurchase == false[\s\S]*data\.rating is int && data\.rating >= 1 && data\.rating <= 5/);
    },
  },
  {
    id: 20,
    title: 'Product review moderation updates and deletion restricted strictly to primary admin without altering author text',
    verify: (rules) => {
      assert.match(rules, /match \/productReviews\/\{reviewId\}[\s\S]*allow update: if isValidId\(reviewId\)[\s\S]*isAdmin\(\)[\s\S]*incoming\(\)\.authorName == existing\(\)\.authorName[\s\S]*incoming\(\)\.rating == existing\(\)\.rating[\s\S]*incoming\(\)\.comment == existing\(\)\.comment/);
      assert.match(rules, /match \/productReviews\/\{reviewId\}[\s\S]*allow delete: if isValidId\(reviewId\) && isAdmin\(\)/);
    },
  },
];

test('Security spec and hardened Firestore rules satisfy all Dirty Dozen + Invite + Reviews invariants', () => {
  assert.equal(fs.existsSync(SPEC_PATH), true, 'security_spec.md must exist');
  assert.equal(fs.existsSync(RULES_PATH), true, 'firestore.rules must exist');
  const rules = fs.readFileSync(RULES_PATH, 'utf8');

  for (const item of dirtyDozenExpectations) {
    item.verify(rules);
  }
});
