export type UserRole = 'super_admin' | 'merchant_admin' | 'staff' | 'customer';
export type UserStatus = 'active' | 'suspended';
export type TenantStatus = 'pending_onboarding' | 'active' | 'suspended';
export type ProductStatus = 'draft' | 'active' | 'out_of_stock' | 'archived';

export type OrderStatus =
  | 'pending'
  | 'confirmed'
  | 'preparing'
  | 'out_for_delivery'
  | 'delivered'
  | 'cancelled';

export type PaymentMethod = 'cod';
export type DeliverySlot = 'instant' | 'scheduled';

export interface SocialLinks {
  facebook?: string | null;
  instagram?: string | null;
  tiktok?: string | null;
}

export interface TenantConfig {
  id: number;
  uuid: string;
  slug: string;
  app_name: string;
  status: 'pending_onboarding' | 'active' | 'suspended';
  suspension_reason?: string | null;
  logo_url: string | null;
  logo_thumb_url: string | null;
  app_icon_url: string | null;
  colors: {
    primary: string;
    secondary: string;
    accent: string;
  };
  contact: {
    phone: string | null;
    whatsapp: string | null;
    email: string | null;
    address: string | null;
    delivery_area: string | null;
    social_links: SocialLinks;
  };
  description: string | null;
  delivery_areas?: string[];
  currency: string;
  delivery_fee: number;
  free_delivery_threshold: number | null;
  opening_time: string | null;
  closing_time: string | null;
  onboarded_at: string | null;
}

export interface CustomerUser {
  id: number;
  tenant_id: number | null;
  name: string;
  email: string | null;
  phone: string | null;
  role: UserRole;
  roles?: UserRole[];
  permissions?: string[];
  status: UserStatus;
  locale: 'ar' | 'en';
  impersonating?: boolean;
  impersonated_tenant_id?: number | null;
  tenant: TenantConfig | null;
}

export type AuthUser = CustomerUser;

export interface CategoryItem {
  id: number;
  name: string;
  slug: string;
  description: string | null;
  image_url: string | null;
  image_thumb_url: string | null;
  sort_order: number;
  is_active: boolean;
  products_count?: number;
}

export interface ProductImage {
  id: number;
  url: string;
  thumb_url: string;
  medium_url: string;
}

export interface ProductVariantItem {
  id: number;
  label: string;
  price: number;
  stock_quantity: number;
  is_default: boolean;
  sort_order: number;
  is_active: boolean;
}

export interface ProductItem {
  id: number;
  category_id: number;
  category_name?: string | null;
  name: string;
  slug: string;
  description: string | null;
  price: number;
  offer_price: number | null;
  offer_ends_at: string | null;
  has_active_offer?: boolean;
  effective_price?: number;
  stock_quantity: number;
  low_stock_threshold: number;
  unit_label: string;
  status: 'active' | 'out_of_stock' | 'draft' | 'archived';
  is_featured: boolean;
  images: ProductImage[];
  variants?: ProductVariantItem[];
}

export interface CartItemEntry {
  id: number;
  product_id: number;
  product_variant_id: number | null;
  name: string;
  variant_label: string | null;
  image_url: string | null;
  unit_price: number;
  quantity: number;
  line_total: number;
}

export interface CartData {
  id: number;
  tenant_id: number;
  status: string;
  items_count: number;
  subtotal: number;
  last_activity_at: string | null;
  items: CartItemEntry[];
}

export interface CustomerAddress {
  id: number;
  label: string;
  governorate?: string | null;
  city: string;
  area: string;
  street: string;
  landmark?: string | null;
  latitude?: number | null;
  longitude?: number | null;
  notes: string | null;
  is_default: boolean;
}

export interface OrderItemSummary {
  id: number;
  product_id: number | null;
  product_variant_id: number | null;
  name: string;
  variant_label: string | null;
  sku: string | null;
  image_url?: string | null;
  unit_price: number;
  quantity: number;
  line_total: number;
}

export interface OrderStatusHistoryEntry {
  id: number;
  from_status: OrderStatus | null;
  to_status: OrderStatus;
  note: string | null;
  changed_by_name: string | null;
  created_at: string;
}

export interface OrderSummary {
  id: number;
  tenant_id: number;
  tenant_name?: string | null;
  customer_id?: number;
  order_number: string;
  status: OrderStatus;
  payment_method: PaymentMethod;
  delivery_slot: DeliverySlot;
  scheduled_at: string | null;
  subtotal: number;
  delivery_fee: number;
  discount_amount: number;
  total: number;
  customer_name: string;
  customer_phone: string;
  shipping_address: {
    label?: string;
    city?: string;
    area?: string;
    street?: string;
  } | null;
  notes: string | null;
  cancellation_reason: string | null;
  placed_at: string;
  delivered_at: string | null;
  cancelled_at: string | null;
  items_count?: number;
  items?: OrderItemSummary[];
  status_history?: OrderStatusHistoryEntry[];
}

export interface StoreNotification {
  id: number;
  tenant_id?: number;
  tenant_name?: string | null;
  type: string;
  title: string;
  body: string;
  data: Record<string, unknown> | null;
  is_read: boolean;
  read_at: string | null;
  created_at: string;
}

export interface CursorMeta {
  per_page: number;
  next_cursor: string | null;
  prev_cursor: string | null;
}

export interface PaginationMeta {
  current_page: number;
  last_page: number;
  per_page: number;
  total: number;
}

export interface ApiResponse<T, M = PaginationMeta> {
  data: T;
  meta?: M;
}

export interface StaffMember {
  id: number;
  name: string;
  email: string | null;
  phone: string | null;
  role?: UserRole;
  status: UserStatus;
  created_at: string | null;
}

export interface CustomerListItem {
  id: number;
  name: string;
  phone: string | null;
  email: string | null;
  status: UserStatus;
  default_area?: string | null;
  default_address?: {
    id?: number;
    label?: string | null;
    area?: string | null;
    street?: string | null;
    landmark?: string | null;
    latitude?: number | null;
    longitude?: number | null;
  } | null;
  orders_count: number;
  total_spent: number;
  created_at: string | null;
}

export interface CustomerDetail {
  customer: CustomerListItem;
  addresses: CustomerAddress[];
  orders: OrderSummary[];
}

export interface ActiveCartItemEntry {
  id: number;
  product_id: number;
  product_variant_id: number | null;
  name: string;
  variant_label: string | null;
  image_url: string | null;
  unit_price: number;
  quantity: number;
  line_total: number;
}

export interface ActiveCart {
  id: number;
  tenant_id: number;
  tenant_name?: string | null;
  tenant_logo_url?: string | null;
  status: string;
  items_count: number;
  subtotal: number;
  last_activity_at: string | null;
  customer: {
    id: number;
    name: string;
    phone: string | null;
    email: string | null;
    default_address?: {
      area?: string | null;
      street?: string | null;
      landmark?: string | null;
      latitude?: number | null;
      longitude?: number | null;
    } | null;
  } | null;
  items?: ActiveCartItemEntry[];
}

export interface TenantRentPayment {
  id: number;
  billing_month: string;
  amount: number | null;
  is_paid: boolean;
  paid_at: string | null;
  note: string | null;
  recorded_by_name: string | null;
  updated_at: string | null;
}

export interface TenantSummary {
  id: number;
  uuid: string;
  slug: string;
  app_name: string;
  status: TenantStatus;
  logo_url: string | null;
  logo_thumb_url: string | null;
  colors: {
    primary: string;
    secondary: string;
    accent: string;
  };
  phone: string | null;
  whatsapp: string | null;
  email: string | null;
  address: string | null;
  delivery_area: string | null;
  delivery_areas?: string[];
  social_links: SocialLinks;
  products_count: number;
  orders_count: number;
  total_sales: number;
  current_month?: string;
  current_month_rent_paid?: boolean;
  current_month_rent_amount?: number | null;
  current_month_rent_paid_at?: string | null;
  onboarded_at: string | null;
  suspended_at: string | null;
  suspension_reason: string | null;
  created_at: string | null;
}

export interface TenantDetail {
  tenant: TenantSummary;
  staff: StaffMember[];
  stats?: {
    products_count: number;
    categories_count: number;
    orders_count: number;
    carts_count: number;
    customers_count: number;
    total_sales: number;
  };
  current_month?: string;
  rent_payments?: TenantRentPayment[];
}

export interface AuditLogItem {
  id: number;
  action: string;
  actor: { id: number; name: string; email: string | null } | null;
  impersonator: { id: number; name: string; email: string | null } | null;
  tenant: { id: number; app_name: string; slug: string } | null;
  auditable_type: string | null;
  auditable_id: number | null;
  ip_address: string | null;
  metadata: Record<string, unknown>;
  created_at: string;
}

export interface MerchantOverviewData {
  kpis: {
    total_revenue: number;
    today_sales: number;
    month_sales: number;
    orders_today_count: number;
    active_orders_count: number;
    pending_orders_count: number;
    total_products_count: number;
    low_stock_count: number;
    total_categories_count: number;
    total_customers_count: number;
    active_carts_count: number;
  };
  weekly_revenue?: {
    date: string;
    label: string;
    revenue: number;
    orders_count: number;
  }[];
  recent_orders: OrderSummary[];
  top_products: {
    product_id: number;
    name: string;
    total_qty: number | string;
    total_revenue: number | string;
  }[];
}

export interface AdminOverviewData {
  kpis: {
    total_revenue: number;
    active_orders_count: number;
    active_carts_count: number;
    total_customers_count: number;
    tenants_total: number;
    tenants_active: number;
    tenants_pending: number;
    tenants_suspended: number;
  };
  weekly_series: {
    date: string;
    label: string;
    revenue: number;
    orders_count: number;
  }[];
  top_tenants: TenantSummary[];
  recent_activity: AuditLogItem[];
}

export interface PlatformSettingsMap {
  support_email: string;
  support_phone: string | null;
  maintenance_mode: boolean;
  [key: string]: string | number | boolean | null | undefined;
}

export interface TenantRentOverviewRow {
  tenant_id: number;
  slug: string;
  app_name: string;
  status: TenantStatus;
  logo_url: string | null;
  logo_thumb_url: string | null;
  phone: string | null;
  email: string | null;
  billing_month: string;
  is_paid: boolean;
  amount: number | null;
  paid_at: string | null;
  note: string | null;
  updated_at: string | null;
}

export interface RentPaymentsOverviewMeta extends PaginationMeta {
  billing_month: string;
  summary: {
    total_tenants: number;
    paid_count: number;
    unpaid_count: number;
    total_collected: number;
  };
}

export interface OrdersStoreStat {
  tenant_id: number;
  app_name: string;
  logo_thumb_url: string | null;
  today_orders_count: number;
  month_orders_count: number;
}

export interface ActiveCartsStoreStat {
  tenant_id: number;
  app_name: string;
  logo_thumb_url: string | null;
  active_carts_count: number;
}

export interface AdminOrdersMeta extends PaginationMeta {
  store_stats?: OrdersStoreStat[];
}

export interface AdminActiveCartsMeta extends PaginationMeta {
  store_stats?: ActiveCartsStoreStat[];
}
