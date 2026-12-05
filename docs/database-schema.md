# Database Schema & Entity-Relationship Diagram (`docs/database-schema.md`)

Single-database multi-tenant schema targeting **MySQL 8.0** (portable migrations compatible with PostgreSQL/SQLite for automated tests). Every tenant-owned table includes a mandatory `tenant_id` foreign key indexed as the leading column in composite indexes and enforced via Laravel global scope (`TenantScope`) + `BelongsToTenant` trait + tenant resolution middleware.

---

## 1. Entity-Relationship Diagram (Mermaid)

```mermaid
erDiagram
    TENANTS ||--o{ USERS : "employs / serves"
    TENANTS ||--o{ CATEGORIES : owns
    TENANTS ||--o{ PRODUCTS : owns
    TENANTS ||--o{ PRODUCT_VARIANTS : owns
    TENANTS ||--o{ CARTS : owns
    TENANTS ||--o{ ORDERS : owns
    TENANTS ||--o{ CUSTOMER_ADDRESSES : owns
    TENANTS ||--o{ AUDIT_LOGS : "targeted by"
    TENANTS ||--o{ STORE_NOTIFICATIONS : owns

    USERS ||--o{ CUSTOMER_ADDRESSES : has
    USERS ||--o{ CARTS : owns
    USERS ||--o{ ORDERS : places
    USERS ||--o{ DEVICE_PUSH_TOKENS : registers
    USERS ||--o{ CUSTOMER_FAVORITES : saves
    USERS ||--o{ AUDIT_LOGS : performs

    CATEGORIES ||--o{ CATEGORIES : "parent of"
    CATEGORIES ||--o{ PRODUCTS : categorizes

    PRODUCTS ||--o{ PRODUCT_VARIANTS : has
    PRODUCTS ||--o{ CART_ITEMS : "added to"
    PRODUCTS ||--o{ ORDER_ITEMS : "ordered as"
    PRODUCTS ||--o{ CUSTOMER_FAVORITES : "favorited in"

    CARTS ||--o{ CART_ITEMS : contains
    ORDERS ||--o{ ORDER_ITEMS : contains
    ORDERS ||--o{ ORDER_STATUS_HISTORIES : tracks

    TENANTS {
        bigint id PK
        uuid uuid UK
        string slug UK
        string app_name
        string status "pending_onboarding|active|suspended"
        string primary_color
        string secondary_color
        string accent_color
        string phone
        string whatsapp
        string email
        string address
        json social_links
        text description
        decimal delivery_fee
        decimal free_delivery_threshold
        time opening_time
        time closing_time
        string currency
        timestamp onboarded_at
        timestamp suspended_at
    }

    USERS {
        bigint id PK
        bigint tenant_id FK "NULL for super_admin"
        string name
        string email
        string phone
        string password
        string status "active|suspended"
        string locale "ar|en"
        timestamp email_verified_at
    }

    CATEGORIES {
        bigint id PK
        bigint tenant_id FK
        bigint parent_id FK "nullable self-ref"
        string name
        string name_en
        string slug
        integer sort_order
        boolean is_active
    }

    PRODUCTS {
        bigint id PK
        bigint tenant_id FK
        bigint category_id FK
        string name
        string name_en
        string slug
        string sku
        text description
        decimal price
        decimal compare_at_price
        integer stock_quantity
        integer low_stock_threshold
        string unit_label
        string status "draft|active|out_of_stock|archived"
        boolean is_featured
    }

    PRODUCT_VARIANTS {
        bigint id PK
        bigint tenant_id FK
        bigint product_id FK
        string label
        string sku
        decimal price
        decimal compare_at_price
        integer stock_quantity
        boolean is_default
        integer sort_order
        boolean is_active
    }

    CARTS {
        bigint id PK
        bigint tenant_id FK
        bigint user_id FK "nullable"
        string guest_token "nullable"
        string status "active|converted|abandoned"
        decimal subtotal
        integer items_count
        timestamp last_activity_at
    }

    CART_ITEMS {
        bigint id PK
        bigint tenant_id FK
        bigint cart_id FK
        bigint product_id FK
        bigint product_variant_id FK "nullable"
        integer quantity
        decimal unit_price_snapshot
    }

    ORDERS {
        bigint id PK
        bigint tenant_id FK
        bigint user_id FK
        string order_number
        string status "pending|confirmed|preparing|out_for_delivery|delivered|cancelled"
        string payment_method "cod|card|wallet"
        string payment_status "unpaid|paid|refunded"
        string delivery_slot "instant|scheduled"
        timestamp scheduled_at
        decimal subtotal
        decimal delivery_fee
        decimal discount_amount
        decimal total
        json shipping_address_snapshot
        string customer_name_snapshot
        string customer_phone_snapshot
        text notes
        timestamp placed_at
        timestamp delivered_at
        timestamp cancelled_at
    }

    ORDER_ITEMS {
        bigint id PK
        bigint tenant_id FK
        bigint order_id FK
        bigint product_id FK "nullable on delete"
        bigint product_variant_id FK "nullable"
        string product_name_snapshot
        string variant_label_snapshot
        string sku_snapshot
        decimal unit_price
        integer quantity
        decimal line_total
    }

    ORDER_STATUS_HISTORIES {
        bigint id PK
        bigint tenant_id FK
        bigint order_id FK
        string from_status
        string to_status
        bigint changed_by_user_id FK
        text note
        timestamp created_at
    }

    CUSTOMER_ADDRESSES {
        bigint id PK
        bigint tenant_id FK
        bigint user_id FK
        string label
        string governorate
        string city
        string area
        string street
        string building
        string floor
        string apartment
        string landmark
        decimal latitude
        decimal longitude
        text delivery_notes
        boolean is_default
    }

    AUDIT_LOGS {
        bigint id PK
        bigint actor_user_id FK
        bigint impersonated_by_user_id FK "nullable"
        bigint tenant_id FK "nullable"
        string action
        string auditable_type
        bigint auditable_id
        string ip_address
        string user_agent
        json metadata
        timestamp created_at
    }

    PLATFORM_SETTINGS {
        bigint id PK
        string key UK
        json value
        string group
        string description
    }

    STORE_NOTIFICATIONS {
        bigint id PK
        bigint tenant_id FK
        bigint user_id FK "nullable for broadcast/merchant"
        string type
        string title
        text body
        json data
        timestamp read_at
        timestamp created_at
    }
```

---

## 2. Table Specifications & Indexing Strategy

### Central / Platform Tables

1. **`tenants`**
   - Primary identity & branding configuration for each merchant store.
   - Columns:
     - `id` (bigIncrements), `uuid` (uuid, unique — used as public mobile identifier `X-Tenant-ID`), `slug` (string 80, unique — used for URLs and `X-Tenant-Slug`).
     - `app_name` (string 120), `app_name_en` (string 120, nullable), `status` (enum/string: `pending_onboarding`, `active`, `suspended`; default `pending_onboarding`).
     - Brand colors (hex `#RRGGBB`): `primary_color` (default `#1B365D`), `secondary_color` (default `#005A9C`), `accent_color` (default `#60C1E5`).
     - Contact info: `phone` (string 30, nullable until onboarding), `whatsapp` (string 30, nullable), `email` (string 191, nullable), `address` (string 500, nullable), `delivery_area` (string 255, nullable), `social_links` (JSON: `{ facebook, instagram, tiktok, x, website }`).
     - Storefront ops (editable in Settings post-onboarding): `description` (text, nullable), `currency` (string 8, default `'EGP'`), `delivery_fee` (decimal 10,2 default `0`), `free_delivery_threshold` (decimal 10,2 nullable), `opening_time` (string 5 nullable), `closing_time` (string 5 nullable).
     - Lifecycle: `onboarded_at`, `suspended_at`, `suspension_reason` (nullable), `timestamps`, `softDeletes`.
   - Media (via `spatie/laravel-medialibrary`): `logo` collection (singleFile, WebP + `thumb` 128x128 + `app_icon` 512x512).
   - Indexes: `status`, `created_at`.

2. **`users`**
   - Shared user table across all 4 roles (`super_admin`, `merchant_admin`, `staff`, `customer`) via `spatie/laravel-permission`.
   - Columns: `id`, `tenant_id` (nullable FK -> `tenants.id`, cascadeOnDelete), `name`, `email` (nullable for phone-only mobile customers, or required for dashboard users), `phone` (nullable), `password`, `status` (`active` | `suspended`), `locale` (`ar` | `en`, default `'ar'`), `remember_token`, `email_verified_at`, `timestamps`, `softDeletes`.
   - Indexes & Uniqueness:
     - `INDEX (tenant_id, status)`
     - `UNIQUE (tenant_id, email)` (plus application-level enforcement that dashboard `super_admin`/`merchant_admin`/`staff` emails are globally unique so dashboard login resolves the user & tenant cleanly with just email + password!)
     - `UNIQUE (tenant_id, phone)` (allows the same customer phone number to shop in multiple independent merchant apps without collision).

3. **`platform_settings`**
   - Key-value JSON settings managed by Super Admin (`platform_name`, `support_email`, `support_phone`, `default_currency`, `maintenance_mode`, `subscription_plans_enabled`, etc.).

4. **`audit_logs`**
   - Immutable append-only audit trail for Super Admin actions, merchant status changes, and impersonation sessions.
   - Columns: `id`, `actor_user_id` (FK `users`), `impersonated_by_user_id` (nullable FK `users`), `tenant_id` (nullable FK `tenants`), `action` (indexed string), `auditable_type`, `auditable_id`, `ip_address`, `user_agent`, `metadata` (JSON), `created_at`.
   - Indexes: `(tenant_id, created_at)`, `(actor_user_id, created_at)`, `(action, created_at)`.

---

### Tenant-Owned Tables (Every table carries `tenant_id` + `BelongsToTenant`)

5. **`categories`**
   - Nested & reorderable categories.
   - Columns: `id`, `tenant_id`, `parent_id` (nullable self-FK `categories.id`, nullOnDelete), `name`, `name_en` (nullable), `slug`, `description` (nullable), `sort_order` (unsignedInteger default 0), `is_active` (boolean default true), `timestamps`, `softDeletes`.
   - Media: `image` collection (singleFile, WebP + `thumb` 200x200).
   - Indexes: `UNIQUE (tenant_id, slug)`, `INDEX (tenant_id, parent_id, sort_order)`, `INDEX (tenant_id, is_active, sort_order)`.

6. **`products`**
   - Columns: `id`, `tenant_id`, `category_id` (FK -> `categories.id`), `name`, `name_en` (nullable), `slug`, `sku` (nullable), `barcode` (nullable), `description` (text nullable), `price` (decimal 10,2), `compare_at_price` (decimal 10,2 nullable), `stock_quantity` (integer default 0), `low_stock_threshold` (integer default 5), `unit_label` (string 40 default `'قطعة'`), `status` (`draft` | `active` | `out_of_stock` | `archived`, default `'active'`), `is_featured` (boolean default false), `timestamps`, `softDeletes`.
   - Media: `images` collection (multiple files, WebP + `thumb` 300x300 + `medium` 800x800).
   - Indexes: `UNIQUE (tenant_id, slug)`, `UNIQUE (tenant_id, sku)` (nullable SKU allowed), `INDEX (tenant_id, status, category_id)`, `INDEX (tenant_id, is_featured, status)`.

7. **`product_variants`**
   - Supports weight/size/pack variants per product (`500 جم`, `1 كجم`, `2 كجم`, etc.).
   - Columns: `id`, `tenant_id`, `product_id` (FK `products.id` cascadeOnDelete), `label`, `label_en` (nullable), `sku` (nullable), `price` (decimal 10,2), `compare_at_price` (decimal 10,2 nullable), `stock_quantity` (integer default 0), `is_default` (boolean default false), `sort_order` (integer default 0), `is_active` (boolean default true), `timestamps`.
   - Indexes: `INDEX (tenant_id, product_id, sort_order)`.

8. **`customer_addresses`**
   - Columns: `id`, `tenant_id`, `user_id`, `label`, `governorate`, `city`, `area`, `street`, `building`, `floor`, `apartment`, `landmark`, `latitude`, `longitude`, `delivery_notes`, `is_default`, `timestamps`.
   - Indexes: `INDEX (tenant_id, user_id, is_default)`.

9. **`carts`** & **`cart_items`**
   - `carts`: `id`, `tenant_id`, `user_id` (nullable FK `users`), `guest_token` (nullable string 64), `status` (`active` | `converted` | `abandoned`), `subtotal` (decimal 10,2), `items_count` (unsignedInteger), `last_activity_at` (timestamp), `timestamps`.
   - `cart_items`: `id`, `tenant_id`, `cart_id` (FK `carts.id` cascadeOnDelete), `product_id`, `product_variant_id` (nullable), `quantity` (unsignedInteger), `unit_price_snapshot` (decimal 10,2), `timestamps`.
   - Indexes: `INDEX (tenant_id, status, last_activity_at)`, `INDEX (tenant_id, user_id, status)`, `UNIQUE (cart_id, product_id, product_variant_id)`.

10. **`orders`**, **`order_items`**, **`order_status_histories`**
    - `orders`: `id`, `tenant_id`, `user_id`, `order_number` (e.g. `ORD-0001`), `status` (`pending` | `confirmed` | `preparing` | `out_for_delivery` | `delivered` | `cancelled`), `payment_method` (`cod` | `card` | `wallet`), `payment_status` (`unpaid` | `paid` | `refunded`), `delivery_slot` (`instant` | `scheduled`), `scheduled_at`, `subtotal`, `delivery_fee`, `discount_amount`, `total`, `shipping_address_snapshot` (JSON), `customer_name_snapshot`, `customer_phone_snapshot`, `notes`, `placed_at`, `delivered_at`, `cancelled_at`, `cancellation_reason`, `timestamps`.
    - `order_items`: `id`, `tenant_id`, `order_id` (cascadeOnDelete), `product_id` (nullOnDelete), `product_variant_id` (nullOnDelete), `product_name_snapshot`, `variant_label_snapshot`, `sku_snapshot`, `unit_price`, `quantity`, `line_total`, `timestamps`.
    - `order_status_histories`: `id`, `tenant_id`, `order_id` (cascadeOnDelete), `from_status`, `to_status`, `changed_by_user_id` (nullOnDelete), `note`, `created_at`.
    - Indexes: `UNIQUE (tenant_id, order_number)`, `INDEX (tenant_id, status, placed_at)`, `INDEX (tenant_id, user_id, placed_at)`, `INDEX (tenant_id, order_id)`.

11. **`customer_favorites`**, **`device_push_tokens`**, **`store_notifications`**
    - `customer_favorites`: `id`, `tenant_id`, `user_id`, `product_id`, `created_at`. Unique `(tenant_id, user_id, product_id)`.
    - `device_push_tokens`: `id`, `tenant_id`, `user_id`, `expo_push_token`, `platform` (`ios` | `android`), `last_used_at`, `timestamps`. Index `(tenant_id, user_id)`.
    - `store_notifications`: `id`, `tenant_id`, `user_id` (nullable = merchant-wide notification), `type` (`order_created` | `order_status` | `low_stock` | `system`), `title`, `body`, `data` (JSON), `read_at`, `created_at`. Index `(tenant_id, user_id, read_at, created_at)`.

12. **Future Extension (Post-MVP, documented only)**: `subscription_plans` & `tenant_subscriptions` (referenced by Super Admin when billing plans are introduced).
