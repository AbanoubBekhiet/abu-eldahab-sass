export type UserRole = 'super_admin' | 'merchant_admin' | 'staff' | 'customer';
export type TenantStatus = 'pending_onboarding' | 'active' | 'suspended';
export type UserStatus = 'active' | 'suspended';
export type ProductStatus = 'draft' | 'active' | 'out_of_stock' | 'archived';
export type OrderStatus =
  'pending' | 'confirmed' | 'preparing' | 'out_for_delivery' | 'delivered' | 'cancelled';
export type PaymentMethod = 'cod' | 'card' | 'wallet';
export type PaymentStatus = 'unpaid' | 'paid' | 'refunded';
export type DeliverySlot = 'instant' | 'scheduled';

export interface SocialLinks {
  facebook?: string | null;
  instagram?: string | null;
  tiktok?: string | null;
  x?: string | null;
  website?: string | null;
}

export interface TenantConfig {
  id: number;
  uuid: string;
  slug: string;
  app_name: string;
  app_name_en: string | null;
  status: TenantStatus;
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
  currency: string;
  delivery_fee: number;
  free_delivery_threshold: number | null;
  opening_time: string | null;
  closing_time: string | null;
  onboarded_at: string | null;
}

export interface AuthUser {
  id: number;
  tenant_id: number | null;
  name: string;
  email: string | null;
  phone: string | null;
  role: UserRole;
  roles: UserRole[];
  permissions: string[];
  status: UserStatus;
  locale: 'ar' | 'en';
  impersonating: boolean;
  impersonated_tenant_id: number | null;
  tenant: TenantConfig | null;
}

export interface StoreNotification {
  id: number;
  type: string;
  title: string;
  body: string;
  data: Record<string, unknown> | null;
  is_read: boolean;
  read_at: string | null;
  created_at: string;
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
