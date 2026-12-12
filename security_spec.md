# LASER BEAUTY 3.0 — Firestore Security Specification

## 1. Data Invariants
1. **Admin Isolation**: Only verified `u8t5u7i9@gmail.com` can act as Admin, hold `/admins/{uid}` (`role: 'admin'`), read `/systemSettings/private` (internal cost `17,000 د.ع`), update order statuses, settle commissions, approve payouts/rewards, or pause/activate partner accounts.
2. **No Self-Privilege Escalation**: Creating or updating `/salesPartners/{uid}` can NEVER assign `role: 'admin'`, modify `balanceDue`/`balancePending`/`balancePaid`/`pointsBalance`/`rewardClaimedTotal`, or overwrite `referredByUid` / `slug` / `code` once created.
3. **PII Separation**: `/partnerPublic/{uid}` contains zero PII (no phone, no email, no MasterCard digits). `/salesPartners/{uid}` and `/orders/{orderId}` are strictly scoped to owner (`partnerId == request.auth.uid`), L1 inviter (`inviterUid == request.auth.uid` on orders), or admin. Public guests can NEVER `get` or `list` `/orders` or `/salesPartners`.
4. **MasterCard-Only Withdrawal Safety**: `/payoutRequests/{requestId}` enforces `method == 'mastercard'`, rejects any CVV/PIN/OTP/expiry fields via strict `hasOnly(...)`, and only allows creation by the authenticated verified owner with `status == 'قيد المراجعة'`.
5. **Single-Time Commission Settlement**: Only Admin can create `/ledger/{entryId}` or mark `/orders/{orderId}` `delivered`/`commissionSettled: true`.
6. **Temporal Integrity**: All `createdAt` and `updatedAt` timestamps on write must equal `request.time`.
7. **Marketing Library & Video Privacy**: `/marketingAssets/{assetId}` (including video URLs and Storage objects) are readable only by verified registered partners and Admin — never by unauthenticated guests.
8. **Manual Partner Order Isolation**: Manual orders (`sourceType == 'manual_partner'`, `isManualOrder == true`) may be created only by active verified partners with `partnerId == request.auth.uid`, `createdByUid == request.auth.uid`, `inviterUid` locked to their `partnerPublic.referredByUid`, `status == 'new'`, `commissionSettled == false`, and server-aligned pricing. Partners cannot modify orders after creation.

## 2. The "Dirty Dozen+" Payloads (All Must Return PERMISSION_DENIED)
1. **Unverified Admin Email Spoof**: User with `email: 'u8t5u7i9@gmail.com'` and `email_verified: false` reading `/systemSettings/private`.
2. **Partner Reading Internal Cost**: Authenticated partner reading `/systemSettings/private`.
3. **Guest Reading Orders or Marketing Videos**: Unauthenticated user running `list` or `get` on `/orders` or `/marketingAssets`.
4. **Partner Cross-Read**: Partner A calling `get` or `list` on `/salesPartners/{partnerB_uid}` or `/payoutRequests` belonging to Partner B.
5. **Self-Role Escalation**: Partner writing `role: 'admin'` or creating `/admins/{selfUid}` or any non-primary email accessing Admin.
6. **Balance Forgery**: Partner updating `balanceDue: 999999` or `pointsBalance: 500` on `/salesPartners/{uid}`.
7. **Attribution Hijack**: Partner updating `referredByUid` on `/salesPartners/{uid}`, creating a manual order with `partnerId: partnerB_uid`, or modifying `partnerId` on `/orders/{orderId}`.
8. **Shadow Ghost Field Injection**: Partner adding `{ isVerified: true }` or `{ cvv: "123" }` on `/payoutRequests/{id}` or `/salesPartners/{uid}`.
9. **Client-Side Order Status Forgery**: Guest or partner creating `/orders/{id}` with `status: 'delivered'` or `commissionSettled: true`, or Partner trying to update an order after creation.
10. **Forged Ledger Entry**: Partner attempting to `create` a doc in `/ledger/{id}` to credit themselves commission.
11. **Self-Approving Reward/Payout**: Partner updating `/payoutRequests/{id}` to `status: 'تم التحويل'` or `/rewardRequests/{id}` to `status: 'approved'`.
12. **Resource Poisoning / Invalid ID**: Writing document ID exceeding 128 chars or containing invalid characters (`../bad`), or bypassing string `.size()` bounds.
