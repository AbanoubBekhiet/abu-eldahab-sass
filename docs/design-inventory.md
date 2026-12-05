# Design Inventory & Token Extraction (`docs/design-inventory.md`)

Source archive: `stitch_arabic_grocery_delivery_app.zip` extracted to `design/stitch_arabic_grocery_delivery_app/`.
Reference specification: `design/stitch_arabic_grocery_delivery_app/tazaj_design_system.md`
Color palette asset: `design/stitch_arabic_grocery_delivery_app/color_hunt_palette_1b365d005a9c60c1e5a0e_4c63b1.png/screen.png`

---

## 1. Screen Inventory & Route/Feature Mapping

The Stitch archive contains **21 HTML screens** grouped across 4 surfaces. Layouts, spacing, grid proportions, typography hierarchy, and interactive affordances are reused; **only colors are replaced with semantic theme tokens** (with light/dark support on the web dashboard and runtime merchant brand colors on mobile).

### A. Customer Mobile App (`mobile/` — Expo React Native, Customer-Facing)

| # | Stitch Folder | Original Screen Title | Target Expo Router Route | Target Feature / Role | Reusable Layout & Components |
|---|---|---|---|---|---|
| 1 | `home/` | الرئيسية — طازج | `app/(tabs)/index.tsx` | Customer Home & Storefront | Sticky delivery-area & notification header, search bar (+ QR/filter action), horizontal category icon strip, 2-column product grids (`منتجات مميزة`, `الأكثر مبيعاً`) with quick-add `+` button, 5-tab RTL bottom bar with cart badge (no promo banners in MVP). |
| 2 | `categories/` | الأقسام — طازج | `app/(tabs)/categories.tsx` | Customer Category Browser | 3-column category tile grid, active category header with sort/filter buttons, horizontal subcategory filter chips, 2-column filtered product grid (`ProductCard`). |
| 3 | `product_details/` | تفاصيل المنتج — طازج | `app/product/[id].tsx` | Customer Product Detail | Contextual back/share/favorite header, square image gallery with pagination dots, brand/merchant badge + stock pill, price + compare-at price + savings badge, 3-column variant/weight selector chips, description card, sticky footer with `QuantityStepper` + full-width Add to Cart CTA. |
| 4 | `cart_checkout/` | السلة وإتمام الطلب — طازج | `app/(tabs)/cart.tsx` | Customer Cart & Checkout | Header with item count badge + Clear Cart action, cart line items with thumbnail, remove icon, price, and inline `QuantityStepper`, delivery address selector, delivery slot toggle (`instant` vs `scheduled`), payment method selector (`cod` / `card` / `wallet`), price breakdown summary card + Confirm Order CTA (no promo codes in MVP). |
| 5 | `orders/` | طلباتي — طازج | `app/(tabs)/orders.tsx` | Customer Orders & Tracking | Segmented tabs (`الطلبات الحالية` / `الطلبات السابقة`), active order card with 4-step RTL progress tracker (`confirmed` → `preparing` → `out_for_delivery` → `delivered`), courier/contact footer, past order cards with status badge + one-tap Reorder action. |
| 6 | `profile/` | حسابي — طازج | `app/(tabs)/profile.tsx` | Customer Profile & Merchant Contact | Customer identity card (avatar, name, phone, Edit action), grouped account menu card (Personal Info, Saved Addresses, Favorites, Notifications, Contact Merchant / WhatsApp support), isolated destructive Logout button. |

#### Customer Mobile Gap Screens (not in Stitch, required by SaaS product spec)
- `app/(auth)/store-entry.tsx`: Tenant selection / deep-link / store code / QR entry screen (when app isn't launched with a pre-pinned merchant slug).
- `app/(auth)/login.tsx` & `app/(auth)/register.tsx`: Customer sign-in / sign-up scoped to the active merchant.
- `app/addresses.tsx`: Saved delivery addresses CRUD (`AddressPickerModal` / list).
- `app/favorites.tsx`: Saved favorite products list.
- `app/notifications.tsx`: In-app notification center.
- `app/contact.tsx`: Merchant contact sheet (phone call, WhatsApp deep link, email, social links, address, working hours).

---

### B. Web Dashboard — Merchant Portal (`dashboard/` — React Web)

Stitch includes two complementary web merchant sets (`web_*` and `vendor_*`). We combine the richer SaaS-specific merchant fields from `vendor_*` with the full store operations from `web_*` into one unified Merchant Dashboard shell:

| # | Stitch Folder | Original Screen Title | Target React Router Route | Target Feature / Role | Reusable Layout & Components |
|---|---|---|---|---|---|
| 7 | `vendor_profile/` | بوابة التاجر: ملف المتجر — طازج | `/merchant/onboarding` & `/merchant/settings` | Merchant Onboarding & App Settings | 12-col split layout: 8-col basic info & contact form (store name, phone, WhatsApp, email, social links, address/delivery area, description, working hours, brand color pickers) + 4-col live Mobile App Preview card (app icon + store name + brand color preview) & drag/drop logo uploader. |
| 8 | `web_admin_overview/` | لوحة التحكم — طازج للإدارة | `/merchant` | Merchant Overview | Persistent RTL sidebar + sticky search/notifications topbar, 3 KPI summary cards (Revenue, Active Orders, Products/Low Stock), 12-col charts row (8-col 7-day revenue bar chart + 4-col category sales breakdown), bottom 12-col feed (7-col recent activity feed + 5-col top-selling products). |
| 9 | `web_order_management/` | إدارة الطلبات — طازج للإدارة | `/merchant/orders` | Merchant Orders Workflow | Status filter pill bar with counts (`الكل`, `قيد الانتظار`, `جاري التجهيز`, `تم التوصيل`, `ملغي`), payment status dropdown, full orders `DataTable` with `tabular-nums`, status badges, and View Details drawer/modal with status transition controls. |
| 10 | `web_product_management/` | إدارة المنتجات — طازج للإدارة | `/merchant/products` | Merchant Products CRUD (List + Drawer/Panel) | 8-col searchable/filterable products table (thumbnail, name, SKU, category, price, stock badge, edit/delete actions) + 4-col quick add/edit form panel (expanded to support multi-image upload, variants/weights, stock, low-stock threshold, status). |
| 11 | `vendor_products_inventory/` | بوابة التاجر: المنتجات والمخزون | `/merchant/products` (merged) | Merchant Inventory Strip & Stock Panel | Adds the 4-card Inventory Summary Strip (`Total`, `In Stock`, `Low Stock`, `Out of Stock`) above the products table + inline stock threshold fields. |
| 12 | `vendor_categories/` | بوابة التاجر: الأقسام — طازج | `/merchant/categories` (merged) | Merchant Categories Grid | 3-column category card grid with thumbnail, active product count, visibility badge (`مفعل`/`مخفي`), `sort_order` indicator, reorder handle, edit/delete actions. |
| 13 | `web_category_management/` | إدارة الأقسام — طازج للإدارة | `/merchant/categories` (merged) | Merchant Categories Management | Search bar in header + subtitle + Create Category CTA + 3-column grid; extended for nested parent/child categories and drag/button reordering. |
| 14 | `web_customer_management/` | إدارة العملاء — طازج للإدارة | `/merchant/customers` | Merchant Customers List & History | Customers count header, account status filter (`نشط`/`موقوف`), searchable customer table (avatar/initial, phone, area, orders count + last order code, total spent, status badge, Order History drawer trigger). |

#### Merchant Dashboard Gap Screens (not in Stitch, required by spec)
- `/login`: Unified login (Super Admin, Merchant Admin created by Super Admin, and Staff). Public merchant self-signup is disabled in MVP; Super Admin provisions merchants.
- `/merchant/onboarding`: Dedicated guided onboarding view (reusing `vendor_profile` form + live mobile preview + brand colors + WhatsApp/social links; enforces completion before store activation if not yet onboarded).
- `/merchant/active-carts`: Live view of active/abandoned customer carts (`ActiveCartsPage` pattern: customer contact info, items count, subtotal, last updated, item breakdown drawer).
- `/merchant/staff`: Staff member management (`staff` role creation/deactivation under the merchant).

---

### C. Web Dashboard — Super Admin (`dashboard/` — React Web)

| # | Stitch Folder | Original Screen Title | Target React Router Route | Target Feature / Role | Reusable Layout & Components |
|---|---|---|---|---|---|
| 15 | `super_admin_overview/` | المشرف العام: نظرة عامة — طازج | `/admin` | Super Admin Platform Overview | Super Admin RTL sidebar, global search + notifications badge, 4-col KPI strip (Platform GMV/Revenue, Active Orders, Customer Activity, Active/Pending Merchants), 12-col analytics row (7-col grouped bar chart Revenue vs Orders + 5-col engagement progress bars & conversion card), bottom 12-col row (7-col Top Performing Merchants table + 5-col Platform Activity Feed). |
| 16 | `super_admin_vendors/` | المشرف العام: إدارة التجار — طازج | `/admin/tenants` | Super Admin Tenants Management | Search + "Add Merchant" CTA, status filter chips with counts (`الكل`, `نشط`, `قيد المراجعة`, `موقوف`), sort selector, Merchants table (brand initial/logo, area & product count, contact phone, orders, sales, status badge, View / Suspend / Activate / Impersonate actions). |

#### Super Admin Gap Screens (not in Stitch, required by spec)
- `/admin/tenants/:id`: Merchant detail view (branding config, contact info, metrics, recent orders, staff, suspend/activate/impersonate controls).
- `/admin/orders`: Cross-tenant orders view (read-only by default, filterable by merchant + status + date).
- `/admin/active-carts`: Cross-tenant active carts view (read-only by default, filterable by merchant).
- `/admin/settings`: Platform-level settings (platform name, support contact, default commission/currency, future plan hooks).
- `/admin/audit-logs`: Audited log of super admin actions & impersonation sessions.

---

### D. Mobile Merchant Companion Screens (Reference Only — Not Customer App)

| # | Stitch Folder | Original Screen Title | Purpose in Archive | Reuse Decision |
|---|---|---|---|---|
| 17 | `mobile_admin_dashboard/` | لوحة التحكم — طازج للإدارة | Compact mobile merchant overview | Used as responsive `< 768px` layout reference for `dashboard/` mobile viewports. |
| 18 | `mobile_order_management/` | إدارة الطلبات — طازج للإدارة | Compact mobile order cards + filter chips | Used as responsive `< 768px` card fallback for `dashboard/` Orders table. |
| 19 | `mobile_product_management/` | إدارة المنتجات — طازج للإدارة | Compact mobile product cards + quick form | Used as responsive `< 768px` card fallback for `dashboard/` Products page. |
| 20 | `mobile_category_management/` | إدارة الأقسام — طازج للإدارة | 2-column mobile category tiles | Used as responsive `< 768px` grid reference for `dashboard/` Categories page. |
| 21 | `mobile_customer_management/` | إدارة العملاء — طازج للإدارة | Compact mobile customer cards | Used as responsive `< 768px` card fallback for `dashboard/` Customers page. |

---

## 2. Extracted Structural Design Tokens (Preserved)

Extracted directly from `tazaj_design_system.md` and the `tailwind.config` blocks inside the Stitch HTML files:

### Typography
- **Display / Headline / Title / Label / Price font:** `Cairo` (weights `600`, `700`)
- **Body / Description / Metadata font:** `Tajawal` (weights `400`, `500`, `700`)
- **Numeric rule:** `tabular-nums` (`font-variant-numeric: tabular-nums`) on all prices, quantities, phone numbers, SKUs, and order IDs.
- **Scale:**
  - `display-lg`: `36px / 44px` (`700`) — mobile variant `display-lg-mobile`: `28px / 36px` (`700`)
  - `headline-lg`: `24px / 32px` (`700`)
  - `headline-md`: `20px / 28px` (`700`)
  - `title-lg`: `18px / 26px` (`700`)
  - `title-md`: `16px / 24px` (`700`)
  - `title-sm`: `14px / 20px` (`600`)
  - `body-lg`: `16px / 24px` (`400`)
  - `body-md`: `14px / 20px` (`400`)
  - `body-sm`: `12px / 18px` (`400`)
  - `label-lg`: `15px / 20px` (`700`)
  - `label-md`: `13px / 18px` (`600`)
  - `label-sm`: `11px / 16px` (`600`)

### Spacing (`4px` base grid)
`xs: 4px`, `sm: 8px`, `md: 12px`, `base: 16px`, `lg: 20px`, `xl: 24px`, `2xl: 32px`, `section: 24px`, `page-x: 16px`.

### Radii
`sm: 8px`, `md (DEFAULT): 12px`, `lg: 16px`, `xl: 20px`, `full: 9999px`.

### Elevation & Motion
- **Card shadow:** `0 2px 10px rgba(15, 23, 42, 0.05)` (token `--shadow-card`)
- **Elevated / Bottom bar shadow:** `0 -4px 16px rgba(15, 23, 42, 0.06)` (token `--shadow-bar`)
- **Motion durations:** `state-change: 120ms ease-out`, `surface-enter: 220ms cubic-bezier(0.2, 0, 0, 1)`, `surface-exit: 150ms cubic-bezier(0.3, 0, 1, 1)`.

---

## 3. Semantic Color System (Stitch Navy/Ocean/Cyan Palette, Arabic RTL Only, Runtime Merchant Override)

Components must **never hardcode hex values**. All Tailwind v4 `@theme` utilities and React Native styles consume semantic tokens derived directly from the Google Stitch palette (`#1B365D`, `#005A9C`, `#60C1E5`, `#A0E0EF`, `#DFF4FF`, `#FAFDFF`), using a single clean Light theme (Arabic `dir="rtl"` only, no dark mode toggle):

| Semantic Token | Light Mode Value (Stitch) | Role / Usage |
|---|---|---|
| `--color-primary` | `#1B365D` (Deep Navy) | Primary CTAs, active indicators, prices, brand anchor (overridden by merchant `primary_color`) |
| `--color-on-primary` | `#FFFFFF` | Text/icons on primary background (auto-computed contrast when merchant overrides `primary`) |
| `--color-primary-hover` | `#143057` | Hover/pressed state for primary actions |
| `--color-primary-deep` | `#001B3D` | Deep accent text on soft/ice containers |
| `--color-primary-soft` | `#A0E0EF` (Soft Ice Aqua) | Active sidebar pill, KPI icon container, chip selection surface |
| `--color-on-primary-soft` | `#001F29` | Text/icons inside `primary-soft` |
| `--color-ice-surface` | `#DFF4FF` | Secondary soft container & active nav pill surface |
| `--color-on-ice-surface` | `#003545` | Text/icons inside `ice-surface` |
| `--color-secondary` | `#005A9C` (Rich Ocean Blue) | Secondary actions, chart series 2, links (overridden by merchant `secondary_color`) |
| `--color-on-secondary` | `#FFFFFF` | Text/icons on secondary background |
| `--color-soft-accent` | `#60C1E5` (Sky Cyan) | Accent borders, focus accents, secondary series |
| `--color-surface` | `#FAFDFF` | App canvas background |
| `--color-surface-card` | `#FFFFFF` | Elevated card, table, sidebar, bottom nav surface |
| `--color-surface-muted` | `#EEF0FA` | Subtle input/tab track background |
| `--color-foreground` | `#181C22` | Primary text (`on-surface`) |
| `--color-muted` | `#44474E` | Secondary / body muted text |
| `--color-subtle` | `#5B5E66` | Captions, placeholders, timestamps |
| `--color-border` | `#E0E2EC` | Card and input hairline borders |
| `--color-border-strong` | `#60C1E5` | Focused / active borders |
| `--color-success` | `#092010` | Positive trends, active statuses |
| `--color-success-soft` | `#D1EDD3` | Success badge container |
| `--color-on-success-soft` | `#092010` | Text inside success badge |
| `--color-warning` | `#451A03` | Low stock, pending status |
| `--color-warning-soft` | `#FEF3C7` | Warning badge container |
| `--color-on-warning-soft` | `#451A03` | Text inside warning badge |
| `--color-danger` | `#BA1A1A` | Destructive actions, errors, out of stock |
| `--color-danger-soft` | `#FFDAD6` | Danger badge container |
| `--color-on-danger-soft` | `#410002` | Text inside danger badge |

### Runtime Theming Mechanics
- **Web (`dashboard/`):** CSS custom properties on `:root` and `[data-theme="dark"]`, mapped via Tailwind v4 `@theme inline`. When a merchant is logged in (or being impersonated), their configured `primary_color` and `secondary_color` can optionally theme the merchant portal preview/header while respecting light/dark mode and auto-calculating accessible `on-primary` contrast (YIQ/WCAG luminance check).
- **Mobile (`mobile/`):** Fetches `GET /api/v1/storefront/config` on launch (cached in MMKV for instant startup), injects merchant `primary_color`, `secondary_color`, `accent_color`, and computed `primary-soft` / `on-primary` tokens into the NativeWind CSS variable context (`vars()`), updating brand name, logo, and colors seamlessly at runtime.

---

## 4. Reusable Component Extraction Plan

### Web UI Primitives (`dashboard/src/components/ui/`)
Built with **Radix UI** headless primitives + Tailwind v4 tokens (no prebuilt kit / no shadcn):
- `Button` (variants: `primary`, `secondary`, `soft`, `outline`, `ghost`, `danger`; sizes: `sm`, `md`, `lg`, `icon`)
- `Badge` (variants: `neutral`, `primary`, `success`, `warning`, `danger`, `numeric`)
- `Card` (`Card`, `CardHeader`, `CardTitle`, `CardContent`, `CardFooter`)
- `Input` & `Textarea` (with start/end icon slots, error state, RTL logical padding `ps-*` / `pe-*`)
- `Select` (Radix Select, keyboard accessible, RTL-aware)
- `Dialog` & `ConfirmDialog` (Radix Dialog, focus-trapped, accessible destructive confirmations)
- `Drawer` / `Sheet` (Radix Dialog slide-over from inline-end `end-0` for Order Details, Product Edit, Active Cart items)
- `Tabs` (Radix Tabs, styled after Stitch segmented control)
- `Switch` (Radix Switch for toggles like `is_active`, dark mode)
- `DropdownMenu` (Radix DropdownMenu for profile/locale/row actions)
- `Toast` (Radix Toast / custom accessible live region)
- `DataTable` (TanStack Table wrapper with sorting, pagination, empty/loading/error states)
- `VirtualList` (TanStack Virtual wrapper for large lists)
- `StateView` (`LoadingSkeleton`, `EmptyState`, `ErrorState`)

### Mobile UI Primitives (`mobile/src/components/ui/`)
Built with **React Native + NativeWind v4** sharing identical token names:
- `BrandSplash` (dynamic merchant logo, name, and primary color)
- `ScreenHeader` (sticky RTL header, >= 44px touch targets)
- `Button` (`primary`, `secondary`, `soft`, `outline`, `danger`, `min-h-[44px]`)
- `Badge` (status & numeric cart badge)
- `Card` (surface-card + border + subtle shadow)
- `Chip` (horizontal filter pills & variant selectors, `min-h-[44px]`)
- `Input` (RTL-safe `textAlign`, label, validation message)
- `QuantityStepper` (`min-w-[44px] min-h-[44px]` hit areas)
- `ProductCard` (2-column grid card matching `home` & `categories` Stitch layouts)
- `OrderProgressTracker` (4-step RTL progress indicator matching `orders` Stitch layout)
- `Skeleton` / `EmptyState` / `ErrorState`
- `ToastBanner`
