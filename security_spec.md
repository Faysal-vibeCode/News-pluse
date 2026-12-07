# NewsPulse AI — Firestore Security Specification (Phase 0)

## 1. Data Invariants
1. **Default Deny**: All unmatched paths are explicitly denied (`allow read, write: if false;`).
2. **PII Isolation**: `/users/{userId}` contains `email` and profile PII; `get` and `list` are strictly restricted to the authenticated owner (`userId == request.auth.uid`) or a verified admin.
3. **No Self-Assigned Admin Privileges**: A non-admin user creating `/users/{userId}` can only assign role `'Editor'` or `'Researcher'` and cannot escalate `role` on update. `/admins/{userId}` is writable only by verified admins.
4. **Verified Identity & Immutable Ownership**: All writes require `request.auth != null && request.auth.token.email_verified == true`. `ownerId`, `uid`, and `createdAt` are immutable after document creation.
5. **Temporal Integrity**: `createdAt == request.time` on create; `updatedAt == request.time` on create and update.
6. **Volumetric & Regex Bounds**: Every document ID passes `isValidId(id)` (`<= 128` chars, `^[a-zA-Z0-9_\-]+$`), every string enforces `.size()` limits synchronized with `firebase-blueprint.json`, every array enforces `.size() <= MAX`, and slugs match `^\/[a-z0-9\/_-]+$`.
7. **Secure List Queries**: `allow list` on `/workspaces` and `/posts` evaluates `resource.data` directly (`ownerId == request.auth.uid`, `isAdmin()`, or `resource.data.status == 'Live'` for public articles).

## 2. The "Dirty Dozen" Attack Payloads (All Must Return PERMISSION_DENIED)
1. **Ghost Field / Shadow Update**: `POST /posts/p1` with all valid fields plus `{ "isVerifiedAdmin": true }`.
2. **Identity Spoofing on Create**: `POST /posts/p2` as `uid: "user-a"` with `{ "ownerId": "user-b" }`.
3. **Owner Hijack on Update**: `PATCH /posts/p1` attempting to mutate `ownerId` or `createdAt`.
4. **Self-Assigned Admin Role**: `POST /users/user-a` as non-admin with `{ "role": "Admin" }`.
5. **Role Escalation Update**: `PATCH /users/user-a` attempting to change `role` from `"Editor"` to `"Admin"`.
6. **Email Spoofing (Unverified Email)**: Request with `token.email == "mdfaysalvibecoder@gmail.com"` but `token.email_verified == false`.
7. **PII Leak Cross-User Read**: `GET /users/user-b` while signed in as `user-a` (non-admin).
8. **ID Poisoning Attack**: `POST /posts/../../evil$id` or 200-char document ID failing `isValidId()`.
9. **Value Poisoning / Oversized Payload**: `PATCH /posts/p1` setting `headline` to a 500-char string or non-string boolean.
10. **Client-Forged Timestamp**: `POST /workspaces/ws1` where `createdAt != request.time` or `updatedAt != request.time`.
11. **Invalid Slug Injection**: `POST /posts/p3` with `slug: "javascript:alert(1)"` failing regex `^\/[a-z0-9\/_-]+$`.
12. **Unbounded Array / Denial-of-Wallet**: `POST /workspaces/ws1` with `cmsCategories` containing 60 items (`> 50`).
