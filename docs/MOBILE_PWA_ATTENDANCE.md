# Mobile PWA, MinIO Private Storage, Persistent Login & Smart Attendance Guide

## 1. Architecture Overview

- **Mobile-First Fit-to-Screen Module (`/m/*`):**
  - `/m/attendance` — Single-tap Check-in / Check-out (`100dvh` with `env(safe-area-inset-*)`).
  - `/m/history` — Employee's personal attendance history.
  - `/m/account` — Profile, persistent session status, Desktop switcher, PWA install guide, Sign out.
- **Admin Desktop Views:**
  - `/operations/attendance` — All employee attendance records + private WebP evidence modal.
  - `/operations/sites` — Manage 3 company sites (`NONG_KHAI`, `NAKHON_PHANOM`, `LAEM_CHABANG`) & geofences.
- **Backend APIs:**
  - `GET /api/attendance/today`
  - `POST /api/attendance/check-in` (`multipart/form-data`, `Idempotency-Key`)
  - `POST /api/attendance/check-out` (`multipart/form-data`, `Idempotency-Key`)
  - `GET /api/attendance/me`
  - `GET /api/attendance/admin/records` (`attendance.manage`)
  - `GET /api/attendance/admin/validation-events` (`attendance.manage`)
  - `GET/POST/PATCH /api/attendance/sites` & `/api/attendance/geofences` (`attendance.manage`)
  - `GET /api/storage/objects/:id/content` (authenticated private MinIO proxy with `Cache-Control: private, no-store`)

## 2. Persistent Login & Cookie Behavior

- Managed by Better Auth database-backed sessions (`drizzle/schema/auth.ts`).
- Defaults: `SESSION_EXPIRES_IN_SECONDS=2592000` (30 days), `SESSION_UPDATE_AGE_SECONDS=86400` (24h sliding refresh).
- Cookies are `HttpOnly`, `SameSite=Lax`, `Secure` in production HTTPS. No tokens are stored in `localStorage`.
- Deactivating a user (`user.isActive = false`) or Admin session revocation (`POST /api/admin/accounts/:id/revoke-sessions`) immediately invalidates active sessions.
- **iOS / Android Note:** Installed PWAs on iOS Safari (iOS 16.4+) and Android Chrome maintain first-party `HttpOnly` cookies on the same HTTPS origin. Always test on physical devices over HTTPS before claiming device/browser sign-off.

## 3. Private MinIO & Evidence Retention (365 Days)

- Bucket: `employee-private` (no anonymous/public access; MinIO ports are NEVER published in `compose.prod.yaml`).
- Object keys are randomized UUIDs (`attendance/YYYY/MM/<uuid>.webp`) with zero PII.
- Retention: `storage_objects.retention_until = created_at + 365 days`. Deleting a database row never cascades to delete evidence.
- **Backup & Restore:**
  1. Run `./scripts/db-backup.sh` and `./scripts/minio-backup.sh` together.
  2. To restore MinIO volume: stop `api` and `minio`, extract the `.tar.gz` into `employee-platform_minio_data`, then restore PostgreSQL with `./scripts/db-restore.sh` and start services.

## 4. Real-Device Verification Checklist (Requires HTTPS)

- [ ] Android Chrome: Install prompt appears on first visit, launches in standalone mode, stays signed in after app close/reopen.
- [ ] iPhone Safari: Share → Add to Home Screen guide works, launches standalone, stays signed in after app close/reopen.
- [ ] Camera & GPS permission prompts explain clearly on first tap and show recovery steps if denied.
- [ ] Check-in inside each of the 3 sites auto-detects the correct site; outside all sites returns Thai rejection message.
- [ ] Double-tap / retry with same `Idempotency-Key` never creates duplicate attendance records.
- [ ] Private photo endpoint returns `200` for owner & Admin, `403` for unrelated employee, and `401` when logged out.
