# Security Specification — منصة الشيخ محمد حامد جازية

## 1. Data Invariants
1. Public visitors have **read-only** access strictly to documents where `status == 'published'` in `/videos` and `/series`, plus single-document `get` on `/siteSettings/platform`.
2. Draft content (`status == 'draft'`) in `/videos` and `/series` must never be readable or listable by unauthenticated visitors or non-admin authenticated users.
3. No public user registration or visitor profile writes exist.
4. Only a verified (`email_verified == true`) authorized administrator — either matching the configured primary admin email or holding a document in `/admins/{uid}` — may create, update, publish, unpublish, or delete content.
5. All IDs follow `^[a-zA-Z0-9_-]+$` with length `<= 128`.
6. Every string has an explicit `.size()` cap matching `firebase-blueprint.json`. Every array (`searchTokens`) is bounded to `<= 40` items with index-0 type checking.
7. Every video referencing a non-empty `seriesId` must pass an `exists()` check verifying the parent series exists (preventing orphaned references).
8. `createdAt` and `authorId` are immutable on update; `createdAt` and `updatedAt` must strictly equal `request.time`.
9. PII (`email` in `/admins/{adminUid}`) is strictly isolated to `isAdmin()` or self-read by UID.
10. Unknown/shadow fields are rejected via `hasAll` and `hasOnly` on `create` and `affectedKeys().hasOnly(...)` on `update`.

## 2. Dirty Dozen Attack Payloads (Expected: `PERMISSION_DENIED`)
1. Unauthenticated read of a draft video (`videos/draft1`, `status: 'draft'`).
2. Unauthenticated unrestricted list query on `videos` (without `where('status', '==', 'published')`).
3. Unauthenticated creation of a published video.
4. Signed-in non-admin Google account attempting to create or delete a video.
5. Admin-email spoofing attack where `token.email == adminEmail` but `token.email_verified == false`.
6. Shadow field injection on `videos` create (adding `isVerified: true`).
7. Value poisoning on `videos` update (setting `youtubeVideoId` to `"short"` or a 1MB string).
8. Orphaned video creation referencing a non-existent `seriesId: "ghost_series_999"`.
9. Identity spoofing on `videos` create (`authorId: "someone_elses_uid"`).
10. Timestamp forgery on `videos` create (`createdAt: Timestamp.fromMillis(1000)` instead of `serverTimestamp()`).
11. Unauthenticated read/list of `/admins` (PII leak attempt).
12. Path ID poisoning (`videos/` + 200-char ID or invalid characters `bad$id`).
