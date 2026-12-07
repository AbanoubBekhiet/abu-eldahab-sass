import { apiRequest } from '@/lib/api';
import type {
  ApiResponse,
  CartData,
  CategoryItem,
  CursorMeta,
  CustomerAddress,
  CustomerUser,
  DeliverySlot,
  OrderSummary,
  PaginationMeta,
  PaymentMethod,
  ProductItem,
  StoreNotification,
  TenantConfig,
} from '@/types/storefront';

export async function fetchPublicStores(): Promise<TenantConfig[]> {
  const res = await apiRequest<ApiResponse<TenantConfig[]>>('/public/stores', {
    skipAuth: true,
  });
  return res.data;
}

export async function fetchStorefrontConfig(tenantSlug?: string): Promise<TenantConfig> {
  const res = await apiRequest<ApiResponse<TenantConfig>>('/storefront/config', {
    tenantSlug,
    skipAuth: true,
  });
  return res.data;
}

export async function fetchCategories(): Promise<CategoryItem[]> {
  const res = await apiRequest<ApiResponse<CategoryItem[]>>('/storefront/categories', {
    skipAuth: true,
  });
  return res.data;
}

export interface ProductListParams {
  category_id?: number;
  search?: string;
  featured?: boolean;
  sort?: 'newest' | 'price_asc' | 'price_desc';
  cursor?: string | null;
}

export async function fetchProducts(
  params: ProductListParams = {},
): Promise<{ data: ProductItem[]; meta: CursorMeta }> {
  const sp = new URLSearchParams();
  if (params.category_id) sp.set('category_id', String(params.category_id));
  if (params.search?.trim()) sp.set('search', params.search.trim());
  if (params.featured) sp.set('featured', '1');
  if (params.sort) sp.set('sort', params.sort);
  if (params.cursor) sp.set('cursor', params.cursor);

  const query = sp.toString();
  const res = await apiRequest<ApiResponse<ProductItem[], CursorMeta>>(
    `/storefront/products${query ? `?${query}` : ''}`,
    { skipAuth: true },
  );
  return {
    data: res.data,
    meta: res.meta ?? { per_page: 20, next_cursor: null, prev_cursor: null },
  };
}

export async function fetchProduct(id: number | string): Promise<ProductItem> {
  const res = await apiRequest<ApiResponse<ProductItem>>(`/storefront/products/${id}`, {
    skipAuth: true,
  });
  return res.data;
}

export async function loginCustomer(payload: {
  identifier: string;
  password: string;
  device_name?: string;
}): Promise<{ user: CustomerUser; token: string }> {
  const res = await apiRequest<ApiResponse<{ user: CustomerUser; token: string }>>(
    '/storefront/auth/login',
    { method: 'POST', body: payload, skipAuth: true },
  );
  return res.data;
}

export async function loginCustomerDirect(payload: {
  identifier: string;
  password: string;
  device_name?: string;
}): Promise<{ user: CustomerUser; token: string }> {
  const res = await apiRequest<ApiResponse<{ user: CustomerUser; token: string }>>(
    '/auth/customer-login',
    { method: 'POST', body: payload, skipAuth: true },
  );
  return res.data;
}

export async function registerCustomer(payload: {
  name: string;
  phone: string;
  email?: string | null;
  password: string;
  password_confirmation: string;
  area: string;
  street: string;
  landmark?: string | null;
  latitude: number;
  longitude: number;
  locale?: 'ar';
}): Promise<{ user: CustomerUser; token: string }> {
  const res = await apiRequest<ApiResponse<{ user: CustomerUser; token: string }>>(
    '/storefront/auth/register',
    { method: 'POST', body: { ...payload, locale: 'ar' }, skipAuth: true },
  );
  return res.data;
}

export async function logoutCustomer(): Promise<void> {
  await apiRequest<void>('/storefront/auth/logout', { method: 'POST' });
}

export async function fetchProfile(): Promise<CustomerUser> {
  const res = await apiRequest<ApiResponse<CustomerUser>>('/storefront/profile');
  return res.data;
}

export async function updateProfile(payload: {
  name?: string;
  phone?: string;
  email?: string | null;
}): Promise<CustomerUser> {
  const res = await apiRequest<ApiResponse<CustomerUser>>('/storefront/profile', {
    method: 'PATCH',
    body: payload,
  });
  return res.data;
}

export async function fetchCart(): Promise<CartData> {
  const res = await apiRequest<ApiResponse<CartData>>('/storefront/cart');
  return res.data;
}

export async function addCartItem(payload: {
  product_id: number;
  product_variant_id?: number | null;
  quantity: number;
}): Promise<CartData> {
  const res = await apiRequest<ApiResponse<CartData>>('/storefront/cart/items', {
    method: 'POST',
    body: payload,
  });
  return res.data;
}

export async function updateCartItem(itemId: number, quantity: number): Promise<CartData> {
  const res = await apiRequest<ApiResponse<CartData>>(`/storefront/cart/items/${itemId}`, {
    method: 'PATCH',
    body: { quantity },
  });
  return res.data;
}

export async function removeCartItem(itemId: number): Promise<CartData> {
  const res = await apiRequest<ApiResponse<CartData>>(`/storefront/cart/items/${itemId}`, {
    method: 'DELETE',
  });
  return res.data;
}

export async function clearServerCart(): Promise<void> {
  await apiRequest<void>('/storefront/cart', { method: 'DELETE' });
}

export async function syncCart(
  items: { product_id: number; product_variant_id?: number | null; quantity: number }[],
): Promise<CartData> {
  const res = await apiRequest<ApiResponse<CartData>>('/storefront/cart/sync', {
    method: 'POST',
    body: { items },
  });
  return res.data;
}

export async function checkoutOrder(payload: {
  address_id?: number | null;
  shipping_address?: {
    label: string;
    city?: string;
    area: string;
    street: string;
  };
  delivery_slot: DeliverySlot;
  scheduled_at?: string | null;
  payment_method: PaymentMethod;
  notes?: string;
}): Promise<OrderSummary> {
  const res = await apiRequest<ApiResponse<OrderSummary>>('/storefront/checkout', {
    method: 'POST',
    body: payload,
  });
  return res.data;
}

export async function fetchOrders(
  group: 'active' | 'past' | 'all' = 'all',
  page = 1,
): Promise<{ data: OrderSummary[]; meta: PaginationMeta }> {
  const res = await apiRequest<ApiResponse<OrderSummary[], PaginationMeta>>(
    `/storefront/orders?group=${group}&page=${page}`,
  );
  return {
    data: res.data,
    meta: res.meta ?? { current_page: 1, last_page: 1, per_page: 15, total: res.data.length },
  };
}

export async function fetchOrder(id: number | string): Promise<OrderSummary> {
  const res = await apiRequest<ApiResponse<OrderSummary>>(`/storefront/orders/${id}`);
  return res.data;
}

export async function reorderOrder(id: number | string): Promise<CartData> {
  const res = await apiRequest<ApiResponse<CartData>>(`/storefront/orders/${id}/reorder`, {
    method: 'POST',
  });
  return res.data;
}

export async function fetchAddresses(): Promise<CustomerAddress[]> {
  const res = await apiRequest<ApiResponse<CustomerAddress[]>>('/storefront/addresses');
  return res.data;
}

export async function createAddress(payload: {
  label?: string;
  city?: string;
  area: string;
  street: string;
  landmark?: string;
  latitude?: number | null;
  longitude?: number | null;
  delivery_notes?: string;
}): Promise<CustomerAddress> {
  const res = await apiRequest<ApiResponse<CustomerAddress>>('/storefront/addresses', {
    method: 'POST',
    body: payload,
  });
  return res.data;
}

export async function updateAddress(
  id: number,
  payload: Partial<{
    label?: string;
    city?: string;
    area: string;
    street: string;
    landmark?: string;
    latitude?: number | null;
    longitude?: number | null;
    delivery_notes?: string;
  }>,
): Promise<CustomerAddress> {
  const res = await apiRequest<ApiResponse<CustomerAddress>>(`/storefront/addresses/${id}`, {
    method: 'PATCH',
    body: payload,
  });
  return res.data;
}

export async function deleteAddress(id: number): Promise<void> {
  await apiRequest<void>(`/storefront/addresses/${id}`, { method: 'DELETE' });
}

export async function fetchFavorites(): Promise<ProductItem[]> {
  const res = await apiRequest<ApiResponse<ProductItem[]>>('/storefront/favorites');
  return res.data;
}

export async function addFavorite(productId: number): Promise<void> {
  await apiRequest<void>(`/storefront/favorites/${productId}`, { method: 'POST' });
}

export async function removeFavorite(productId: number): Promise<void> {
  await apiRequest<void>(`/storefront/favorites/${productId}`, { method: 'DELETE' });
}

export async function fetchNotifications(): Promise<{
  data: StoreNotification[];
  unread_count: number;
}> {
  const res = await apiRequest<ApiResponse<StoreNotification[], { unread_count: number }>>(
    '/storefront/notifications',
  );
  return {
    data: res.data,
    unread_count: res.meta?.unread_count ?? 0,
  };
}

export async function markAllNotificationsRead(): Promise<void> {
  await apiRequest<void>('/storefront/notifications/read-all', { method: 'POST' });
}

export async function registerPushToken(
  expoPushToken: string,
  platform: 'ios' | 'android',
): Promise<void> {
  await apiRequest<void>('/storefront/push-tokens', {
    method: 'POST',
    body: { expo_push_token: expoPushToken, platform },
  });
}
