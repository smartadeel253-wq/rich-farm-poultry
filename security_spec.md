# Rich Poultry Farm — Firestore Security Specification

## 1. Data Invariants
1. A `/users/{uid}` document contains PII (`whatsapp`, `email`) and may only be read or modified by its owner (`uid == request.auth.uid`) or verified admin (`richpoultryfarm33@gmail.com`). Only the verified admin may `list` `/users`.
2. A `/referrals/{referralCode}` document contains zero PII and links a referral code to its owner UID and optional verified upline UIDs (`uplineL2Uid`, `uplineL3Uid`). Only verified authenticated owners can create their own lookup document once; no updates or deletes by members.
3. A `/teamEdges/{edgeId}` document must have `memberUid == request.auth.uid` on create and must reference an existing `/referrals/{referralCode}` document matching `referrerUid` (level 1), `uplineL2Uid` (level 2), or `uplineL3Uid` (level 3). Only `referrerUid`, `memberUid`, or verified admin can list/get an edge.
4. A `/farms/{uid}` document is owned strictly by `uid == request.auth.uid`. Every numeric balance/counter stays non-negative within bounded ranges.
5. `/farms/{uid}/transactions/{txId}` enforces the Master Gate (`exists(/databases/$(database)/documents/farms/$(uid))`) and owner identity. Entries are append-only (`update`/`delete` denied).
6. `/depositRequests/{requestId}` can only be created with `status == 'Pending Integration'` (preventing client-side self-approval or auto-crediting). Terminal statuses (`Approved`, `Rejected`) are immutable for non-admins.
7. `/withdrawRequests/{requestId}` can only be created with `status == 'Pending Review'`, stores only masked account digits, and requires an atomic `existsAfter` / `getAfter` update to `/farms/{uid}`. Terminal statuses are locked for non-admins.
8. Every write requires `request.auth != null && request.auth.token.email_verified == true`. Every string enforces `.size()` bounds. Every document ID enforces `isValidId()`. Every timestamp uses `request.time`.

## 2. Dirty Dozen Malicious Payloads (All Must Return `PERMISSION_DENIED`)
1. **Identity Spoofing on User Create**: `POST /users/victimUid` as `attackerUid` with `{ uid: "victimUid", ... }`.
2. **Shadow Field Injection on User Create**: `POST /users/me` with extra field `isAdmin: true`.
3. **Unverified Email Admin Spoof**: Token `{ email: "richpoultryfarm33@gmail.com", email_verified: false }` attempting `GET /users/otherUid`.
4. **PII Blanket Read**: Non-owner authenticated user attempting `GET /users/otherUid` or `LIST /users`.
5. **Immutable Field Tampering**: Owner updating `/users/me` to change `createdAt` or `referralCode`.
6. **Referral Hijack**: Attacker creating `/referrals/EXISTING-1234` with `ownerUid: "attackerUid"`.
7. **Fake Team Edge**: Attacker creating `/teamEdges/edge1` pointing to arbitrary `referrerUid` without matching `/referrals/{code}`.
8. **Negative Balance Poisoning**: Owner updating `/farms/me` with `coins: -500`.
9. **Deposit Self-Approval**: User creating `/depositRequests/dep1` with `status: "Approved"`.
10. **Withdraw Self-Approval / Missing Farm Sync**: User creating `/withdrawRequests/w1` with `status: "Approved"` or without atomically updating `/farms/me`.
11. **Terminal State Re-open**: Non-admin updating an `Approved` withdraw request back to `Pending Review`.
12. **Resource Poisoning via Oversized ID / String**: Writing `/farms/me/transactions/{200-char-id}` or `detail` > 200 chars.
