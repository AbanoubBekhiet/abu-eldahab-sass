import { apiRequest } from '@/lib/api';
import type {
  ActiveCart,
  AdminActiveCartsMeta,
  AdminOrdersMeta,
  AdminOverviewData,
  ApiResponse,
  AuditLogItem,
  AuthUser,
  OrderSummary,
  PaginationMeta,
  PlatformSettingsMap,
  RentPaymentsOverviewMeta,
  TenantConfig,
  TenantDetail,
  TenantRentOverviewRow,
  TenantRentPayment,
  TenantSummary,
} from '@/types/api';
import type { CreateTenantFormValues, PlatformSettingsFormValues } from '../schemas/adminSchemas';

function buildQuery(params: Record<string, string | number | undefined>) {
  const sp = new URLSearchParams();
  for (const [key, value] of Object.entries(params)) {
    if (value !== undefined && value !== '' && value !== 'all') {
      sp.set(key, String(value));
    }
  }
  const qs = sp.toString();
  return qs ? `?${qs}` : '';
}

export interface TenantsListMeta extends PaginationMeta {
  counts: {
    all: number;
    active: number;
    pending_onboarding: number;
    suspended: number;
  };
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

export async function createAdminTenantApi(values: CreateTenantFormValues): Promise<TenantSummary> {
  const res = await apiRequest<ApiResponse<TenantSummary>>('/admin/tenants', {
    method: 'POST',
    body: {
      app_name: values.app_name,
      admin_name: values.admin_name,
      admin_email: values.admin_email,
      admin_phone: values.admin_phone || null,
      admin_password: values.admin_password,
      primary_color: values.primary_color,
      secondary_color: values.secondary_color,
      accent_color: values.accent_color,
    },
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
  reason?: string,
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
}> {
  const res = await apiRequest<
    ApiResponse<{
      user: AuthUser;
      impersonated_tenant: TenantConfig;
    }>
  >(`/admin/tenants/${tenantId}/impersonate`, { method: 'POST' });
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

export async function updateAdminSettingsApi(
  values: PlatformSettingsFormValues,
): Promise<PlatformSettingsMap> {
  const res = await apiRequest<ApiResponse<PlatformSettingsMap>>('/admin/settings', {
    method: 'PATCH',
    body: {
      support_email: values.support_email,
      support_phone: values.support_phone || null,
      maintenance_mode: values.maintenance_mode,
    },
  });
  return res.data;
}
