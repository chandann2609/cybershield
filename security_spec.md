# CyberShield Security Specification

## Data Invariants

1. Every user profile in `/users/{userId}` must have `uid == userId == request.auth.uid`, immutable `email` and `createdAt`, server-verified timestamps (`request.time`), and `role == 'user'` / `status == 'active'` on creation.
2. Every private scan record in `/users/{userId}/scans/{scanId}` belongs strictly to `{userId}` (`userId == request.auth.uid`) and is unreadable by any other user, including administrators.
3. Every anonymized telemetry record in `/scanTelemetry/{telemetryId}` contains zero message text, URLs, file hashes, or user email addresses, and is readable only by verified administrators (`isAdmin()`).
4. Administrator privileges require either `request.auth.token.email == 'chandann6340@gmail.com'` with `request.auth.token.email_verified == true` or a valid `/admins/{uid}` grant document.

## Adversarial Payload Checks

1. Unauthenticated read/write to `/users/{uid}` -> `PERMISSION_DENIED`
2. Self-elevation on user profile create (`role: 'admin'`) -> `PERMISSION_DENIED`
3. Non-admin updating `role` or `status` on `/users/{uid}` -> `PERMISSION_DENIED`
4. Shadow/ghost field injection (`isVerified: true`) on `/users/{uid}` or `/users/{uid}/scans/{scanId}` -> `PERMISSION_DENIED`
5. Cross-user read/list on `/users/{otherUid}/scans` -> `PERMISSION_DENIED`
6. Admin attempting to read private `/users/{otherUid}/scans/{scanId}` -> `PERMISSION_DENIED`
7. Spoofed admin email without `email_verified == true` -> `PERMISSION_DENIED`
8. Non-admin listing `/users` or `/scanTelemetry` -> `PERMISSION_DENIED`
9. Client-forged `createdAt` timestamp not equal to `request.time` -> `PERMISSION_DENIED`
10. Oversized ID (>128 chars) or invalid ID characters (`../`) -> `PERMISSION_DENIED`
11. Out-of-bounds `score` (`-1` or `101`) or invalid `level` enum -> `PERMISSION_DENIED`
12. Suspended user attempting to create a new scan or telemetry entry -> `PERMISSION_DENIED`
