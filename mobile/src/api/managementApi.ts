import { apiRequest } from '@/lib/api';
import type {
  ActiveCart,
  AdminActiveCartsMeta,
  AdminOrdersMeta,
  AdminOverviewData,
  ApiResponse,
  AuditLogItem,
  AuthUser,
  CategoryItem,
  CustomerDetail,
  CustomerListItem,
  MerchantOverviewData,
  OrderStatus,
  OrderSummary,
  PaginationMeta,
  PlatformSettingsMap,
  ProductItem,
  ProductStatus,
  RentPaymentsOverviewMeta,
  StaffMember,
  StoreNotification,
  TenantConfig,
  TenantDetail,
  TenantRentOverviewRow,
  TenantRentPayment,
  TenantSummary,
  UserStatus,
} from '@/types/storefront';

function buildQuery(params: Record<string, string | number | boolean | undefined | null>) {
  const sp = new URLSearchParams();
  for (const [key, value] of Object.entries(params)) {
    if (value !== undefined && value !== null && value !== '' && value !== 'all') {
      sp.set(key, String(value));
    }
  }
  const qs = sp.toString();
  return qs ? `?${qs}` : '';
}

export async function fetchMaintenanceStatusApi(): Promise<boolean> {
  const res = await apiRequest<ApiResponse<{ maintenance_mode: boolean }>>(
    '/public/maintenance-status',
    { skipAuth: true },
  );
  return Boolean(res.data?.maintenance_mode);
}

export async function loginManagementApi(payload: {
  email: string;
  password: string;
  device_name: string;
}): Promise<{ user: AuthUser; token: string }> {
  const res = await apiRequest<ApiResponse<{ user: AuthUser; token: string }>>('/auth/login', {
    method: 'POST',
    body: payload,
    skipAuth: true,
  });
  return res.data;
}

export async function unifiedLoginApi(payload: {
  identifier: string;
  password: string;
  device_name: string;
}): Promise<{ user: AuthUser; token: string }> {
  const res = await apiRequest<ApiResponse<{ user: AuthUser; token: string }>>(
    '/auth/unified-login',
    {
      method: 'POST',
      body: payload,
      skipAuth: true,
    },
  );
  return res.data;
}

export async function fetchAuthMeApi(): Promise<AuthUser> {
  const res = await apiRequest<ApiResponse<AuthUser>>('/auth/me');
  return res.data;
}

export async function logoutManagementApi(): Promise<void> {
  await apiRequest<void>('/auth/logout', { method: 'POST' });
}

// ---------- Super Admin APIs ----------

export interface TenantsListMeta extends PaginationMeta {
  counts: {
    all: number;
    active: number;
    pending_onboarding: number;
    suspended: number;
  };
}

export async function registerManagementPushTokenApi(payload: {
  token: string;
  platform: 'ios' | 'android' | 'web';
  token_type?: 'expo' | 'fcm';
}): Promise<void> {
  await apiRequest<void>('/auth/push-tokens', {
    method: 'POST',
    body: payload,
  });
}

export async function unregisterManagementPushTokenApi(token: string): Promise<void> {
  await apiRequest<void>('/auth/push-tokens', {
    method: 'DELETE',
    body: { token },
  });
}

export async function fetchAdminNotificationsApi(): Promise<{
  data: StoreNotification[];
  unread_count: number;
}> {
  const res = await apiRequest<ApiResponse<StoreNotification[], { unread_count: number }>>(
    '/admin/notifications',
  );
  return {
    data: res.data,
    unread_count: res.meta?.unread_count ?? res.data.filter((n) => !n.is_read).length,
  };
}

export async function markAdminNotificationsReadApi(): Promise<void> {
  await apiRequest<void>('/admin/notifications/read-all', { method: 'POST' });
}

export async function fetchAdminOverviewApi(): Promise<AdminOverviewData> {
  const res = await apiRequest<ApiResponse<AdminOverviewData>>('/admin/overview');
  return res.data;
}

export async function fetchAdminTenantsApi(params?: {
  page?: number;
  per_page?: number;
  status?: string;
  search?: string;
  sort?: string;
}): Promise<ApiResponse<TenantSummary[], TenantsListMeta>> {
  const qs = buildQuery({
    page: params?.page,
    per_page: params?.per_page ?? 15,
    status: params?.status,
    search: params?.search,
    sort: params?.sort,
  });
  return apiRequest<ApiResponse<TenantSummary[], TenantsListMeta>>(`/admin/tenants${qs}`);
}

export async function createAdminTenantApi(payload: {
  app_name: string;
  admin_name: string;
  admin_email: string;
  admin_phone?: string | null;
  admin_password: string;
  primary_color?: string;
  secondary_color?: string;
  accent_color?: string;
}): Promise<TenantSummary> {
  const res = await apiRequest<ApiResponse<TenantSummary>>('/admin/tenants', {
    method: 'POST',
    body: payload,
  });
  return res.data;
}

export async function fetchAdminTenantDetailApi(tenantId: number): Promise<TenantDetail> {
  const res = await apiRequest<ApiResponse<TenantDetail>>(`/admin/tenants/${tenantId}`);
  return res.data;
}

export async function recordAdminTenantRentPaymentApi(
  tenantId: number,
  payload: {
    billing_month?: string;
    is_paid: boolean;
    amount?: number | null;
    note?: string | null;
  },
): Promise<{ rent_payment: TenantRentPayment; tenant: TenantSummary }> {
  const res = await apiRequest<
    ApiResponse<{ rent_payment: TenantRentPayment; tenant: TenantSummary }>
  >(`/admin/tenants/${tenantId}/rent-payments`, {
    method: 'POST',
    body: payload,
  });
  return res.data;
}

export async function suspendAdminTenantApi(
  tenantId: number,
  reason?: string | null,
): Promise<TenantSummary> {
  const res = await apiRequest<ApiResponse<TenantSummary>>(`/admin/tenants/${tenantId}/suspend`, {
    method: 'PATCH',
    body: { reason: reason || null },
  });
  return res.data;
}

export async function activateAdminTenantApi(tenantId: number): Promise<TenantSummary> {
  const res = await apiRequest<ApiResponse<TenantSummary>>(`/admin/tenants/${tenantId}/activate`, {
    method: 'PATCH',
  });
  return res.data;
}

export async function impersonateAdminTenantApi(tenantId: number): Promise<{
  user: AuthUser;
  impersonated_tenant: TenantConfig;
  token: string;
}> {
  const res = await apiRequest<
    ApiResponse<{
      user: AuthUser;
      impersonated_tenant: TenantConfig;
      token: string;
    }>
  >(`/admin/tenants/${tenantId}/impersonate`, { method: 'POST' });
  return res.data;
}

export async function stopAdminImpersonationApi(): Promise<{ user: AuthUser }> {
  const res = await apiRequest<ApiResponse<{ user: AuthUser }>>('/admin/impersonate/stop', {
    method: 'POST',
  });
  return res.data;
}

export async function fetchAdminOrdersApi(params?: {
  page?: number;
  per_page?: number;
  tenant_id?: number;
  status?: string;
  search?: string;
}): Promise<ApiResponse<OrderSummary[], AdminOrdersMeta>> {
  const qs = buildQuery({
    page: params?.page,
    per_page: params?.per_page ?? 15,
    tenant_id: params?.tenant_id,
    status: params?.status,
    search: params?.search,
  });
  return apiRequest<ApiResponse<OrderSummary[], AdminOrdersMeta>>(`/admin/orders${qs}`);
}

export async function fetchAdminOrderDetailApi(orderId: number): Promise<OrderSummary> {
  const res = await apiRequest<ApiResponse<OrderSummary>>(`/admin/orders/${orderId}`);
  return res.data;
}

export async function fetchAdminActiveCartsApi(params?: {
  page?: number;
  per_page?: number;
  tenant_id?: number;
}): Promise<ApiResponse<ActiveCart[], AdminActiveCartsMeta>> {
  const qs = buildQuery({
    page: params?.page,
    per_page: params?.per_page ?? 15,
    tenant_id: params?.tenant_id,
  });
  return apiRequest<ApiResponse<ActiveCart[], AdminActiveCartsMeta>>(`/admin/active-carts${qs}`);
}

export async function fetchAdminRentPaymentsApi(params?: {
  page?: number;
  per_page?: number;
  billing_month?: string;
  status?: string;
  search?: string;
}): Promise<ApiResponse<TenantRentOverviewRow[], RentPaymentsOverviewMeta>> {
  const qs = buildQuery({
    page: params?.page,
    per_page: params?.per_page ?? 20,
    billing_month: params?.billing_month,
    status: params?.status,
    search: params?.search,
  });
  return apiRequest<ApiResponse<TenantRentOverviewRow[], RentPaymentsOverviewMeta>>(
    `/admin/rent-payments${qs}`,
  );
}

export async function fetchAdminAuditLogsApi(params?: {
  page?: number;
  per_page?: number;
  tenant_id?: number;
  action?: string;
}): Promise<ApiResponse<AuditLogItem[], PaginationMeta>> {
  const qs = buildQuery({
    page: params?.page,
    per_page: params?.per_page ?? 20,
    tenant_id: params?.tenant_id,
    action: params?.action,
  });
  return apiRequest<ApiResponse<AuditLogItem[], PaginationMeta>>(`/admin/audit-logs${qs}`);
}

export async function fetchAdminSettingsApi(): Promise<PlatformSettingsMap> {
  const res = await apiRequest<ApiResponse<PlatformSettingsMap>>('/admin/settings');
  return res.data;
}

export async function updateAdminSettingsApi(payload: {
  support_email: string;
  support_phone?: string | null;
  maintenance_mode: boolean;
}): Promise<PlatformSettingsMap> {
  const res = await apiRequest<ApiResponse<PlatformSettingsMap>>('/admin/settings', {
    method: 'PATCH',
    body: {
      support_email: payload.support_email,
      support_phone: payload.support_phone || null,
      maintenance_mode: payload.maintenance_mode,
    },
  });
  return res.data;
}

// ---------- Merchant & Staff APIs ----------

export async function fetchMerchantOverviewApi(): Promise<MerchantOverviewData> {
  const res = await apiRequest<ApiResponse<MerchantOverviewData>>('/merchant/overview');
  return res.data;
}

export async function fetchMerchantNotificationsApi(): Promise<StoreNotification[]> {
  const res = await apiRequest<ApiResponse<StoreNotification[]>>('/merchant/notifications');
  return res.data;
}

export async function fetchMerchantNotificationsWithCountApi(): Promise<{
  data: StoreNotification[];
  unread_count: number;
}> {
  const res = await apiRequest<ApiResponse<StoreNotification[], { unread_count: number }>>(
    '/merchant/notifications',
  );
  return {
    data: res.data,
    unread_count: res.meta?.unread_count ?? res.data.filter((n) => !n.is_read).length,
  };
}

export async function markMerchantNotificationsReadApi(): Promise<void> {
  await apiRequest<void>('/merchant/notifications/read-all', { method: 'POST' });
}

export interface OrdersListMeta extends PaginationMeta {
  counts: {
    all: number;
    pending: number;
    confirmed: number;
    preparing: number;
    out_for_delivery: number;
    delivered: number;
    cancelled: number;
  };
}

export async function fetchMerchantOrdersApi(params?: {
  page?: number;
  per_page?: number;
  status?: string;
  search?: string;
}): Promise<ApiResponse<OrderSummary[], OrdersListMeta>> {
  const qs = buildQuery({
    page: params?.page,
    per_page: params?.per_page ?? 15,
    status: params?.status,
    search: params?.search,
  });
  return apiRequest<ApiResponse<OrderSummary[], OrdersListMeta>>(`/merchant/orders${qs}`);
}

export async function fetchMerchantOrderDetailApi(orderId: number): Promise<OrderSummary> {
  const res = await apiRequest<ApiResponse<OrderSummary>>(`/merchant/orders/${orderId}`);
  return res.data;
}

export async function updateMerchantOrderStatusApi(
  orderId: number,
  payload: { status: OrderStatus; note?: string | null; cancellation_reason?: string | null },
): Promise<OrderSummary> {
  const res = await apiRequest<ApiResponse<OrderSummary>>(`/merchant/orders/${orderId}/status`, {
    method: 'PATCH',
    body: payload,
  });
  return res.data;
}

export async function fetchMerchantCategoriesApi(search?: string): Promise<CategoryItem[]> {
  const qs = buildQuery({ search });
  const res = await apiRequest<ApiResponse<CategoryItem[]>>(`/merchant/categories${qs}`);
  return res.data;
}

export async function createMerchantCategoryApi(payload: {
  name: string;
  description?: string | null;
  sort_order?: number;
  is_active: boolean;
}): Promise<CategoryItem> {
  const res = await apiRequest<ApiResponse<CategoryItem>>('/merchant/categories', {
    method: 'POST',
    body: payload,
  });
  return res.data;
}

export async function updateMerchantCategoryApi(
  categoryId: number,
  payload: {
    name: string;
    description?: string | null;
    sort_order?: number;
    is_active: boolean;
  },
): Promise<CategoryItem> {
  const res = await apiRequest<ApiResponse<CategoryItem>>(`/merchant/categories/${categoryId}`, {
    method: 'PATCH',
    body: payload,
  });
  return res.data;
}

export async function deleteMerchantCategoryApi(categoryId: number): Promise<void> {
  await apiRequest<void>(`/merchant/categories/${categoryId}`, { method: 'DELETE' });
}

export async function fetchMerchantProductsApi(params?: {
  page?: number;
  per_page?: number;
  search?: string;
  category_id?: number | string;
  status?: string;
}): Promise<ApiResponse<ProductItem[], PaginationMeta>> {
  const qs = buildQuery({
    page: params?.page,
    per_page: params?.per_page ?? 15,
    search: params?.search,
    category_id: params?.category_id,
    status: params?.status,
  });
  return apiRequest<ApiResponse<ProductItem[], PaginationMeta>>(`/merchant/products${qs}`);
}

export async function createMerchantProductApi(payload: {
  category_id: number;
  name: string;
  description?: string | null;
  price: number;
  offer_price?: number | null;
  offer_ends_at?: string | null;
  stock_quantity: number;
  low_stock_threshold: number;
  unit_label: string;
  status: ProductStatus;
  is_featured: boolean;
}): Promise<ProductItem> {
  const res = await apiRequest<ApiResponse<ProductItem>>('/merchant/products', {
    method: 'POST',
    body: { ...payload, variants: [] },
  });
  return res.data;
}

export async function updateMerchantProductApi(
  productId: number,
  payload: {
    category_id: number;
    name: string;
    description?: string | null;
    price: number;
    offer_price?: number | null;
    offer_ends_at?: string | null;
    stock_quantity: number;
    low_stock_threshold: number;
    unit_label: string;
    status: ProductStatus;
    is_featured: boolean;
  },
): Promise<ProductItem> {
  const res = await apiRequest<ApiResponse<ProductItem>>(`/merchant/products/${productId}`, {
    method: 'PATCH',
    body: { ...payload, variants: [] },
  });
  return res.data;
}

export async function deleteMerchantProductApi(productId: number): Promise<void> {
  await apiRequest<void>(`/merchant/products/${productId}`, { method: 'DELETE' });
}

export async function fetchMerchantActiveCartsApi(params?: {
  page?: number;
  per_page?: number;
}): Promise<ApiResponse<ActiveCart[], PaginationMeta>> {
  const qs = buildQuery({ page: params?.page, per_page: params?.per_page ?? 15 });
  return apiRequest<ApiResponse<ActiveCart[], PaginationMeta>>(`/merchant/active-carts${qs}`);
}

export async function fetchMerchantCustomersApi(params?: {
  page?: number;
  per_page?: number;
  search?: string;
  status?: string;
}): Promise<ApiResponse<CustomerListItem[], PaginationMeta>> {
  const qs = buildQuery({
    page: params?.page,
    per_page: params?.per_page ?? 15,
    search: params?.search,
    status: params?.status,
  });
  return apiRequest<ApiResponse<CustomerListItem[], PaginationMeta>>(`/merchant/customers${qs}`);
}

export async function fetchMerchantCustomerDetailApi(customerId: number): Promise<CustomerDetail> {
  const res = await apiRequest<ApiResponse<CustomerDetail>>(`/merchant/customers/${customerId}`);
  return res.data;
}

export async function fetchMerchantCustomerOrdersApi(
  customerId: number,
  params?: { page?: number; per_page?: number },
): Promise<ApiResponse<OrderSummary[], PaginationMeta>> {
  const qs = buildQuery({
    page: params?.page,
    per_page: params?.per_page ?? 10,
  });
  return apiRequest<ApiResponse<OrderSummary[], PaginationMeta>>(
    `/merchant/customers/${customerId}/orders${qs}`,
  );
}

export async function updateMerchantCustomerStatusApi(
  customerId: number,
  status: UserStatus,
): Promise<CustomerListItem> {
  const res = await apiRequest<ApiResponse<CustomerListItem>>(
    `/merchant/customers/${customerId}/status`,
    {
      method: 'PATCH',
      body: { status },
    },
  );
  return res.data;
}

export async function fetchMerchantStaffApi(): Promise<StaffMember[]> {
  const res = await apiRequest<ApiResponse<StaffMember[]>>('/merchant/staff');
  return res.data;
}

export async function createMerchantStaffApi(payload: {
  name: string;
  email: string;
  phone?: string | null;
  password: string;
}): Promise<StaffMember> {
  const res = await apiRequest<ApiResponse<StaffMember>>('/merchant/staff', {
    method: 'POST',
    body: payload,
  });
  return res.data;
}

export async function updateMerchantStaffApi(
  staffId: number,
  payload: { name: string; phone?: string | null; status: UserStatus },
): Promise<StaffMember> {
  const res = await apiRequest<ApiResponse<StaffMember>>(`/merchant/staff/${staffId}`, {
    method: 'PATCH',
    body: payload,
  });
  return res.data;
}

export async function deleteMerchantStaffApi(staffId: number): Promise<void> {
  await apiRequest<void>(`/merchant/staff/${staffId}`, { method: 'DELETE' });
}

export async function fetchMerchantSettingsApi(): Promise<TenantConfig> {
  const res = await apiRequest<ApiResponse<TenantConfig>>('/merchant/settings');
  return res.data;
}

export async function updateMerchantSettingsApi(payload: {
  app_name: string;
  primary_color: string;
  secondary_color: string;
  accent_color: string;
  phone: string;
  whatsapp?: string | null;
  email: string;
  address: string;
  delivery_area?: string | null;
  delivery_areas?: string[];
  description?: string | null;
  delivery_fee: number;
  free_delivery_threshold?: number | null;
  opening_time?: string | null;
  closing_time?: string | null;
  social_links?: { facebook?: string | null; instagram?: string | null; tiktok?: string | null };
}): Promise<TenantConfig> {
  const res = await apiRequest<ApiResponse<TenantConfig>>('/merchant/settings', {
    method: 'PATCH',
    body: payload,
  });
  return res.data;
}

export async function submitMerchantOnboardingApi(payload: {
  app_name: string;
  primary_color: string;
  secondary_color: string;
  accent_color: string;
  phone: string;
  whatsapp?: string | null;
  email: string;
  address: string;
  delivery_areas?: string[];
  social_links?: { facebook?: string | null; instagram?: string | null; tiktok?: string | null };
}): Promise<TenantConfig> {
  const res = await apiRequest<ApiResponse<TenantConfig>>('/merchant/onboarding', {
    method: 'POST',
    body: payload,
  });
  return res.data;
}
