# Architecture Decisions (`docs/architecture-decisions.md`)

## 1. Multi-Tenancy Strategy: Single Database (`tenant_id` + Global Scope) vs `stancl/tenancy`

### Decision
Use a **single shared database** with a mandatory `tenant_id` foreign key on every tenant-owned table, enforced automatically by:
1. `BelongsToTenant` Eloquent trait (automatically sets `tenant_id` on `creating` and registers `TenantScope`).
2. `TenantScope` global scope (appends `WHERE tenant_id = ?` whenever a tenant context is active, and fails closed / denies unscoped writes in tenant routes).
3. Dedicated tenant resolution middleware:
   - `ResolveAuthenticatedTenant` for dashboard endpoints (derives `tenant_id` from the authenticated user or active audited impersonation session — never trusting a client-supplied `tenant_id` in request bodies).
   - `ResolveStorefrontTenant` for mobile customer endpoints (resolves `tenant_id` from `X-Tenant-ID` UUID or `X-Tenant-Slug` header, rejects suspended or un-onboarded tenants with `403`/`404`).

### Justification vs `stancl/tenancy` (Database-per-Tenant / Multi-DB)
- **Zero provisioning latency on merchant creation:** Super Admin creating a new merchant (`POST /api/v1/admin/tenants`) inserts a `tenants` row + initial `merchant_admin` user immediately without running schema migrations across separate DBs. On first login, the merchant completes the Onboarding Wizard (`POST /api/v1/merchant/onboarding`) before accessing store operations.
- **Super Admin cross-tenant visibility:** Super Admin read-only views (all orders, all active carts, platform GMV analytics) are native indexed SQL queries using `withoutGlobalScope(TenantScope::class)` instead of iterating N database connections.
- **Connection pooling & operational simplicity:** One migration pipeline, one backup schedule, one connection pool, predictable PHP-FPM/Octane memory usage.
- **Tradeoff & mitigation:** Single-DB increases the blast radius of a forgotten query scope. We mitigate this with: (a) global scope on every tenant model, (b) Form Requests + Policies verifying tenant ownership on route model bindings, (c) Larastan static analysis, and (d) automated Pest feature tests asserting zero cross-tenant reads/writes across every resource endpoint.

---

## 2. Authentication & Session Architecture

- **Dashboard (`dashboard/`):** Laravel Sanctum SPA stateful cookie authentication (`/sanctum/csrf-cookie` + HTTP-only session cookie) for `super_admin`, `merchant_admin`, and `staff`. Supports bearer token fallback if needed for API testing.
- **Mobile (`mobile/`):** Laravel Sanctum Personal Access Tokens (`createToken`) stored securely in `expo-secure-store`, scoped to the customer's `tenant_id`. Every mobile request passes `X-Tenant-ID` (or `X-Tenant-Slug`), and middleware verifies `auth()->user()->tenant_id === currentTenant()->id`.

---

## 3. Super Admin Impersonation (Audited)

- A `super_admin` can start an impersonation session on an active/pending merchant (`POST /api/v1/admin/tenants/{tenant}/impersonate`).
- Rather than issuing an untracked passwordless login, the backend stores an explicit signed impersonation context (`impersonated_tenant_id`, `impersonator_user_id`, `started_at`) in the session / token metadata and records `impersonation.started` in `audit_logs`.
- While impersonating:
  - `ResolveAuthenticatedTenant` resolves `currentTenant()` to the impersonated tenant.
  - Every mutating action performed during impersonation records `impersonated_by_user_id` in `audit_logs`.
  - The dashboard renders a persistent, high-contrast **Impersonation Banner** with a one-click "Exit Impersonation" action (`POST /api/v1/admin/impersonate/stop`), which logs `impersonation.ended`.
- `super_admin` users cannot impersonate other `super_admin` accounts.

---

## 4. Order Updates & Notifications (No Real-Time / No WebSockets)

- **Standard REST + TanStack Query:** Order lists, order tracking, and merchant notifications use standard REST endpoints (`/api/v1/merchant/orders`, `/api/v1/storefront/orders`, `/api/v1/merchant/notifications`) with TanStack Query cache invalidation on mutations, window-focus refetching, and manual refresh / mobile pull-to-refresh. No WebSockets, Laravel Reverb, or background real-time streaming are used.
- **Async Notifications:** Order creation and status transitions dispatch queued jobs (`ShouldQueue`) to record in-app `store_notifications`, send emails, and deliver Expo push notifications to registered customer devices.

---

## 5. Media Processing & Storage

- `spatie/laravel-medialibrary` attached to `Tenant` (`logo`), `Category` (`image`), and `Product` (`images`).
- Conversions queued (`ShouldQueue`) to generate optimized **WebP** and **thumbnail** variants without blocking upload requests (with `sync` fallback in local/test environments).
- Strict MIME (`image/jpeg`, `image/png`, `image/webp`), dimension, and size (`<= 5MB`) validation in Form Requests.

---

## 6. Mobile White-Label Native Branding vs Runtime Branding

A single binary distributed via the Apple App Store or Google Play Store **cannot dynamically change its OS-level home screen icon (`CFBundleIconName` / Android `mipmap`) or OS-level app display name (`CFBundleDisplayName` / `android:label`) at runtime** after installation.

### What We Implement Now
- **Full In-App Runtime Branding:** On startup, the mobile app resolves the merchant (`EXPO_PUBLIC_TENANT_SLUG`, deep link, or store selector), fetches `GET /api/v1/storefront/config` (cached in MMKV), and immediately applies:
  - Merchant `app_name` (in BrandSplash, headers, contact screens, and share copy).
  - Merchant `logo` URL (in BrandSplash and merchant badge).
  - Merchant brand colors (`primary_color`, `secondary_color`, `accent_color`) injected dynamically into NativeWind CSS variables and navigation headers.
  - Merchant contact channels (phone, WhatsApp, email, address, social links).

### Options for True Per-Merchant Native Icons & Names (Future Pipeline)
1. **EAS Build White-Label Pipeline (Recommended):**
   - Parameterize `app.config.ts` via `TENANT_SLUG` / build-time API fetch from `GET /api/v1/storefront/config`.
   - Set per-tenant `name`, `slug`, `ios.bundleIdentifier` (`com.platform.<slug>`), `android.package`, downloaded `icon` (1024x1024), and `adaptiveIcon` at build time.
   - Trigger automated cloud builds via `eas build --platform all --profile production` per tenant from CI/CD (GitHub Actions + Expo EAS API).
2. **Expo Config Plugins + App Clips / Instant Apps (Partial):** Suitable for preview links, not full store listings.
3. **Single Platform App + Dynamic Storefront (Current MVP):** One published shell app where customers enter/scan a merchant's store code or open a Universal Link (`https://app.domain.com/s/{slug}`) to load that merchant's branded storefront immediately.
