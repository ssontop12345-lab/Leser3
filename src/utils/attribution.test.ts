import test from 'node:test';
import assert from 'node:assert/strict';
import {
  buildDownloadFilename,
  clearStoredInvite,
  clearStoredReferral,
  getFileExtensionFromUrl,
  getValidStoredInvite,
  getValidStoredReferral,
  isDirectVideoFile,
  isImageMarketingCategory,
  saveFirstValidInvite,
  saveFirstValidReferral,
  shouldRecordDedupedClick,
  type StorageLike,
} from './attribution';

function createMemoryStorage(): StorageLike {
  const map = new Map<string, string>();
  return {
    getItem: (key) => map.get(key) ?? null,
    setItem: (key, value) => {
      map.set(key, value);
    },
    removeItem: (key) => {
      map.delete(key);
    },
  };
}

test('First Valid Referral preserves original partner across subsequent visits for 30 days', () => {
  const storage = createMemoryStorage();
  const day0 = 1_700_000_000_000;

  const first = saveFirstValidReferral(
    { partnerUid: 'partnerA', refCode: 'noor-a', attributionDays: 30 },
    storage,
    day0,
  );
  assert.equal(first?.partnerUid, 'partnerA');

  // Visit partner B 5 days later: First Valid Referral must keep partnerA
  const day5 = day0 + 5 * 86_400_000;
  const second = saveFirstValidReferral(
    { partnerUid: 'partnerB', refCode: 'sara-b', attributionDays: 30 },
    storage,
    day5,
  );
  assert.equal(second?.partnerUid, 'partnerA');
  assert.equal(getValidStoredReferral(storage, day5)?.partnerUid, 'partnerA');

  // After 31 days it expires cleanly and allows new attribution
  const day31 = day0 + 31 * 86_400_000;
  assert.equal(getValidStoredReferral(storage, day31), null);
  const third = saveFirstValidReferral(
    { partnerUid: 'partnerB', refCode: 'sara-b', attributionDays: 30 },
    storage,
    day31,
  );
  assert.equal(third?.partnerUid, 'partnerB');

  clearStoredReferral(storage);
  assert.equal(getValidStoredReferral(storage, day31), null);
});

test('Invite storage honors First Valid Invite and clears after registration', () => {
  const storage = createMemoryStorage();
  const now = 1_700_000_000_000;

  saveFirstValidInvite({ inviterUid: 'inviter1', inviteCode: 'LB3-INV1' }, storage, now);
  saveFirstValidInvite({ inviterUid: 'inviter2', inviteCode: 'LB3-INV2' }, storage, now + 1000);
  assert.equal(getValidStoredInvite(storage, now + 2000)?.inviterUid, 'inviter1');

  clearStoredInvite(storage);
  assert.equal(getValidStoredInvite(storage, now + 3000), null);
});

test('Click deduplication records once per session per link kind', () => {
  const storage = createMemoryStorage();
  assert.equal(shouldRecordDedupedClick('store', 'p1', storage), true);
  assert.equal(shouldRecordDedupedClick('store', 'p1', storage), false);
  // Invite click for same partner is tracked independently
  assert.equal(shouldRecordDedupedClick('invite', 'p1', storage), true);
  assert.equal(shouldRecordDedupedClick('invite', 'p1', storage), false);
  // General admin invite link (/join without invite code) deduplicates independently
  assert.equal(shouldRecordDedupedClick('invite', 'admin_direct', storage), true);
  assert.equal(shouldRecordDedupedClick('invite', 'admin_direct', storage), false);
});

test('Media format helpers preserve authentic PNG/JPG/MP4 extensions', () => {
  assert.equal(getFileExtensionFromUrl('/assets/aistudio/MKT-05_53f8bb82.png'), 'png');
  assert.equal(getFileExtensionFromUrl('/assets/aistudio/mogod_image_2.jpg?v=1'), 'jpg');
  assert.equal(isDirectVideoFile('https://cdn.example.com/reel.mp4?token=123'), true);
  assert.equal(isDirectVideoFile('https://youtube.com/watch?v=123'), false);
  assert.equal(
    buildDownloadFilename('بطاقة إرشادية', null, '/assets/aistudio/MKT-05_53f8bb82.png'),
    'بطاقة-إرشادية.png',
  );
  assert.equal(
    buildDownloadFilename('بطاقة', 'guide-card', '/assets/aistudio/MKT-05_53f8bb82.png'),
    'guide-card.png',
  );
  assert.equal(
    getFileExtensionFromUrl(
      'https://firebasestorage.googleapis.com/v0/b/gen-lang.firebasestorage.app/o/marketing-videos%2Fpromo_reel.mp4?alt=media&token=abc',
    ),
    'mp4',
  );
  assert.equal(
    isDirectVideoFile(
      'https://firebasestorage.googleapis.com/v0/b/gen-lang.firebasestorage.app/o/marketing-videos%2Fpromo_reel.mp4?alt=media&token=abc',
    ),
    true,
  );
  assert.equal(
    isDirectVideoFile('/assets/aistudio/laser_beauty_ad_rose_v4_1a6434a9.mp4'),
    true,
  );
});

test('Unified image category helper groups all image subcategories while keeping videos and text separate', () => {
  for (const cat of ['image', 'product', 'lifestyle', 'stories', 'posts', 'howto']) {
    assert.equal(isImageMarketingCategory(cat), true);
  }
  for (const cat of ['videos', 'captions', 'replies']) {
    assert.equal(isImageMarketingCategory(cat), false);
  }
});

