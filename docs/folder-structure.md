# Proposed Monorepo Folder Structure (`docs/folder-structure.md`)

```text
/
├─ backend/                         # Laravel 13+ REST API (/api/v1)
│  ├─ app/
│  │  ├─ Actions/                   # Single-purpose domain actions (Checkout, Impersonate, Onboarding)
│  │  ├─ Concerns/
│  │  │  └─ BelongsToTenant.php     # Auto-sets tenant_id & registers TenantScope
│  │  ├─ Enums/                     # TenantStatus, OrderStatus, ProductStatus, UserRole, PaymentMethod
│  │  ├─ Events/                    # Domain events (OrderCreated, OrderStatusUpdated -> queued notification listeners)
│  │  ├─ Http/
│  │  │  ├─ Controllers/Api/V1/
│  │  │  │  ├─ Auth/                # Dashboard & Merchant signup auth
│  │  │  │  ├─ Storefront/          # Mobile customer config, catalog, cart, checkout, orders, profile
│  │  │  │  ├─ Merchant/            # Onboarding, overview, categories, products, orders, carts, customers, settings
│  │  │  │  └─ Admin/               # Super Admin overview, tenants, impersonation, cross-tenant read-only views, audit logs
│  │  │  ├─ Middleware/
│  │  │  │  ├─ ResolveAuthenticatedTenant.php
│  │  │  │  ├─ ResolveStorefrontTenant.php
│  │  │  │  └─ EnsureMerchantOnboarded.php
│  │  │  ├─ Requests/               # Typed FormRequests per action
│  │  │  └─ Resources/              # API Resources per domain model
│  │  ├─ Jobs/                      # Queued push/email notifications & media processing
│  │  ├─ Models/
│  │  │  ├─ Scopes/TenantScope.php
│  │  │  ├─ Tenant.php
│  │  │  ├─ User.php
│  │  │  ├─ Category.php
│  │  │  ├─ Product.php
│  │  │  ├─ ProductVariant.php
│  │  │  ├─ Cart.php / CartItem.php
│  │  │  ├─ Order.php / OrderItem.php / OrderStatusHistory.php
│  │  │  ├─ CustomerAddress.php / CustomerFavorite.php / DevicePushToken.php
│  │  │  ├─ StoreNotification.php / PlatformSetting.php / AuditLog.php
│  │  ├─ Policies/                  # Strict authorization policies on every model/endpoint
│  │  └─ Services/
│  │     ├─ TenantContext.php       # Request-scoped active tenant & impersonation state
│  │     ├─ TenantConfigCache.php   # Cache invalidation & retrieval for mobile config
│  │     └─ AuditLogger.php         # Immutable Super Admin & impersonation audit writer
│  ├─ database/
│  │  ├─ factories/
│  │  ├─ migrations/
│  │  └─ seeders/
│  ├─ routes/api.php                # Versioned /api/v1 routes
│  └─ tests/
│     ├─ Feature/Tenancy/           # Cross-tenant isolation test suite
│     ├─ Feature/Auth/
│     ├─ Feature/Merchant/
│     ├─ Feature/Storefront/
│     └─ Feature/Admin/
│
├─ dashboard/                       # Vite + React 19 + TypeScript (strict) + Tailwind v4
│  ├─ src/
│  │  ├─ app/                       # Router (createBrowserRouter + lazy routes), QueryClient, I18nProvider, ThemeProvider
│  │  ├─ components/
│  │  │  ├─ ui/                     # Custom Radix-backed design system (Button, Card, Input, Select, Dialog, Drawer, Tabs, DataTable, VirtualList, Toast, StateView)
│  │  │  └─ layout/                 # AppShell (RTL/LTR logical sidebar, topbar, impersonation banner, notifications drawer)
│  │  ├─ features/
│  │  │  ├─ auth/                   # Login, Merchant Signup
│  │  │  ├─ onboarding/             # Merchant Onboarding Wizard (app icon, name, colors, contact info + live phone preview)
│  │  │  ├─ overview/               # Merchant KPIs, Recharts weekly revenue, category sales, activity feed
│  │  │  ├─ categories/             # Nested reorderable categories CRUD
│  │  │  ├─ products/               # Products CRUD, multi-image upload, variants, stock, status
│  │  │  ├─ orders/                 # Order workflow, filters, detail drawer, status updates
│  │  │  ├─ carts/                  # Merchant active carts list + item drawer
│  │  │  ├─ customers/              # Merchant customers + order history drawer
│  │  │  ├─ staff/                  # Merchant staff accounts
│  │  │  ├─ settings/               # App branding, contact info, working hours, delivery settings
│  │  │  └─ admin/                  # Super Admin overview, tenants management, impersonation, cross-tenant orders/carts, platform settings, audit log
│  │  ├─ i18n/                      # ar & en translation dictionaries + RTL toggle
│  │  ├─ lib/                       # API client (Axios/fetch + CSRF), query-keys factory, formatters, color contrast helpers
│  │  ├─ stores/                    # Zustand UI-only state (sidebar, theme mode, locale)
│  │  ├─ styles/tokens.css          # Tailwind v4 @theme semantic tokens (light/dark + dynamic CSS variables)
│  │  └─ types/                     # Shared API DTOs & Zod schemas
│
├─ mobile/                          # Expo SDK 58 + React Native + TypeScript (strict) + NativeWind
│  ├─ src/
│  │  ├─ app/                       # Expo Router file-based routes
│  │  │  ├─ _layout.tsx             # Root providers: QueryClient + MMKV persister, TenantThemeProvider, I18n/RTL, Push listener
│  │  │  ├─ (auth)/                 # store-entry, login, register
│  │  │  ├─ (tabs)/                 # index (Home), categories, cart, orders, profile
│  │  │  ├─ product/[id].tsx        # Product detail + variant selector + stepper
│  │  │  ├─ addresses.tsx           # Saved addresses CRUD
│  │  │  ├─ favorites.tsx           # Saved favorites
│  │  │  ├─ notifications.tsx       # Notifications feed
│  │  │  └─ contact.tsx             # Merchant contact info (phone, WhatsApp, email, socials, address)
│  │  ├─ components/ui/             # NativeWind semantic-tokenized primitives (>= 44px touch targets)
│  │  ├─ features/                  # Feature modules matching API domains (tenant, catalog, cart, checkout, orders, profile)
│  │  ├─ i18n/                      # ar & en translations + RTL helper
│  │  ├─ lib/                       # API client (with X-Tenant-Slug + SecureStore token), MMKV storage, formatters
│  │  ├─ stores/                    # Zustand UI + offline cart store (MMKV-persisted)
│  │  └─ theme/                     # Semantic tokens & runtime merchant color variable generator
│
├─ design/                          # Extracted Stitch HTML screens & design system specs (read-only reference)
├─ docs/                            # Design inventory, ERD, OpenAPI contract, ADRs, setup & white-label docs
└─ (legacy reference folders: src-dashboard-to-reuse/, src-mobile-to-reuse/)
```
