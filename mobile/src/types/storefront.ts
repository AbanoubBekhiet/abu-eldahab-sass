export type OrderStatus =
  | 'pending'
  | 'confirmed'
  | 'preparing'
  | 'out_for_delivery'
  | 'delivered'
  | 'cancelled';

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
  status: 'pending_onboarding' | 'active' | 'suspended';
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

export interface CustomerUser {
  id: number;
  tenant_id: number | null;
  name: string;
  email: string | null;
  phone: string | null;
  role: 'customer';
  status: 'active' | 'suspended';
  locale: 'ar' | 'en';
  tenant: TenantConfig | null;
}

export interface CategoryItem {
  id: number;
  parent_id: number | null;
  name: string;
  name_en: string | null;
  slug: string;
  description: string | null;
  image_url: string | null;
  image_thumb_url: string | null;
  sort_order: number;
  is_active: boolean;
  products_count?: number;
  children?: CategoryItem[];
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
  label_en: string | null;
  sku: string | null;
  price: number;
  compare_at_price: number | null;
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
  name_en: string | null;
  slug: string;
  sku: string | null;
  barcode: string | null;
  description: string | null;
  price: number;
  compare_at_price: number | null;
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
  building: string | null;
  floor?: string | null;
  apartment?: string | null;
  landmark?: string | null;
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
  order_number: string;
  status: OrderStatus;
  payment_method: PaymentMethod;
  payment_status: PaymentStatus;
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
    building?: string;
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
