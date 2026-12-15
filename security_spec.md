# Security Specification — LASER BEAUTY 3.0 (Recruitment Supervisor Extension)

## 1. Core Data & Role Invariants
1. **Primary Admin Exclusivity**: Only verified `u8t5u7i9@gmail.com` (`isAdmin()`) may assign/pause/revoke supervisors, update `systemSettings/*`, read `systemSettings/private` (internal cost `17,000` IQD), read all `orders`, write `ledger`, settle commissions, approve payouts, override referrals, or manage `recruitmentAssets`.
2. **No Self-Assignment / No Escalation**: Neither anonymous users nor existing `salesPartners` may create or modify `recruitmentSupervisors/{uid}`, `supervisorPublic/{uid}` (except deduped `linkVisits += 1` when active & linkActive), or mutate their own `balanceDue` / `supervisorUid`.
3. **Strict PII & Scope Isolation**:
   - Customer PII (`customerName`, `customerPhone`, `area`, `landmark`) inside `orders` is NEVER readable (`get` or `list`) by a `supervisorUid`.
   - Supervisors may only read non-PII direct partner metrics (`partnerPublic` where `supervisorUid == request.auth.uid`, `recruitmentReferrals` where `supervisorUid == request.auth.uid`, `recruitmentFunnelEvents` where `supervisorUid == request.auth.uid`, and their own `ledger`/`payoutRequests`/`notifications` where `partnerId == request.auth.uid`).
   - Supervisors cannot access distant downlines, other supervisors' accounts/teams, or `salesPartners` PII documents belonging to recruits.
4. **Mutual Exclusivity & Anti-Stacking**:
   - On `salesPartners` creation, `referredByUid` (L1 partner team) and `supervisorUid` (recruitment supervisor) are mutually exclusive; a partner cannot attribute themselves (`supervisorUid != uid`) or attribute to a paused supervisor or disabled link.
   - `orders` creation forbids client-settled commissions (`commissionSettled == false`, `settledPersonalAmount == 0`, `settledTeamAmount == 0`, `settledSupervisorAmount == 0`).
5. **Verified Identity & Strict Schema Keys**: All authenticated writes require `email_verified == true` and strict `hasAll`/`hasOnly` + string `.size()` + server timestamps (`request.time`).

## 2. Role Mutual Exclusivity & Invite Security
6. **Admin-Only Supervisor Invites (`/supervisorInvites`, `/supervisorInvitePublic`)**:
   - Only `isAdmin()` (`u8t5u7i9@gmail.com`) may create, list, or revoke supervisor invites.
   - Public invite metadata (`supervisorInvitePublic/{inviteId}`) exposes zero PII (`restrictedEmail` / user emails live strictly inside `supervisorInvites/{inviteId}`).
   - Redeeming an invite requires a valid, unrevoked, non-expired invite (`request.time < expiresAt`, `usedCount < maxUses`), matching `restrictedEmail` if set, and atomically increments `usedCount`.
7. **Strict Mutual Role Exclusivity**:
   - Existing `salesPartners/{uid}` users are **blocked by Firestore Rules** from redeeming supervisor invites or creating `recruitmentSupervisors/{uid}` / `supervisorPublic/{uid}` (must undergo administrative review instead of auto-conversion).
   - Existing `recruitmentSupervisors/{uid}` users are **blocked by Firestore Rules** from creating `salesPartners/{uid}` / `partnerPublic/{uid}` accounts.

## 3. The "Dirty Dozen" + Invite Adversarial Payloads (Must All Return PERMISSION_DENIED)
1. **Self-Assignment to Supervisor Without Valid Invite**: Non-admin user tries `setDoc('/recruitmentSupervisors/userA', { uid: 'userA', status: 'active', ... })` without an active unrevoked invite increment.
2. **Unverified Admin Email Spoof**: User with email `u8t5u7i9@gmail.com` and `email_verified: false` tries updating `systemSettings/private` or `/recruitmentSupervisors/sup1` or creating `/supervisorInvites/*`.
3. **Supervisor Reading Customer Order PII**: Active supervisor `sup1` runs `getDoc('/orders/ord1')` or `list('/orders')` with `where('supervisorUid', '==', 'sup1')`.
4. **Supervisor Reading Recruit Private PII**: Active supervisor `sup1` runs `getDoc('/salesPartners/partner1')` belonging to their recruit.
5. **Cross-Supervisor Data Snooping**: Active supervisor `sup1` runs `list('/recruitmentReferrals')` without `supervisorUid == 'sup1'` or `getDoc('/recruitmentSupervisors/sup2')`.
6. **Regular Partner Reading Recruitment Assets**: Regular `salesPartner` (not a supervisor) runs `list('/recruitmentAssets')` or `getDoc('/recruitmentAssets/asset1')`.
7. **Shadow Field Injection on `supervisorPublic` / `supervisorInvites`**: Active supervisor or attacker adds `{ isSuperAdmin: true }` or mutates `status` / `code` on `/supervisorPublic/sup1`.
8. **Self-Referral or Paused Supervisor Signup**: User `sup1` creates `/salesPartners/sup1` with `supervisorUid: 'sup1'`, OR new partner creates `/salesPartners/p2` with `supervisorUid` pointing to a paused supervisor or `linkActive == false`.
9. **Commission Stacking on Partner Signup**: New partner creates `/salesPartners/p3` with BOTH `referredByUid: 'p1'` AND `supervisorUid: 'sup1'`.
10. **Pre-Settled Order Forgery**: Client attempts to create `/orders/ord_fake` with `settledSupervisorAmount: 5000` or `commissionSettled: true`.
11. **Supervisor Wallet Balance Tampering / Fake Ledger**: Supervisor `sup1` updates `/recruitmentSupervisors/sup1` `balanceDue: 999999` or creates `/ledger/fake_comm`.
12. **Supervisor Withdrawal Without Active Account**: Paused supervisor (`status == 'paused'`) or non-supervisor creates `/payoutRequests/wd_fake` with `recipientType: 'supervisor'`.
13. **Existing Partner Redeeming Supervisor Invite**: Account with existing `/salesPartners/{uid}` attempts to create `/recruitmentSupervisors/{uid}` via invite token.
14. **Existing Supervisor Signing Up as Sales Partner**: Account with existing `/recruitmentSupervisors/{uid}` attempts to create `/salesPartners/{uid}` via `/recruit/:code`.
15. **Non-Admin Listing/Creating Invites or Reusing Expired/Revoked/Exhausted Invite**: Supervisor or regular user attempts `setDoc('/supervisorInvites/inv_fake', ...)` or `list('/supervisorInvites')` or redeems an expired/revoked invite.

## 4. Customer Reviews Security (`/productReviews/{reviewId}`)
16. **Moderation-Before-Publish & PII Exclusion**:
    - Public/anonymous visitors may create `/productReviews/{reviewId}` ONLY with `status == 'pending'`, `purchaseType == 'visitor'`, `verifiedPurchase == false`, integer `rating` in `1..5`, bounded `authorName`/`comment`/`city`, and server timestamps (`request.time`).
    - Public `get`/`list` is restricted strictly to `status == 'approved'` (unless `isAdmin()`). Pending or rejected reviews are unreadable to public visitors, sales partners, and supervisors.
    - Non-admins cannot update (`approve`/`reject`/forge `verifiedPurchase`) or delete any review.
    - Admin updates cannot alter original customer `authorName`, `rating`, `comment`, or `createdAt` — only moderation metadata (`status`, `purchaseType`, `verifiedPurchase`, `moderationNote`, `moderatedBy`, `moderatedAt`, `updatedAt`).
    - No phone numbers, emails, or order codes are stored in `productReviews`.


