import { apiRequest } from '@/lib/api';
import type { ApiResponse, AuthUser, TenantConfig } from '@/types/api';

export interface LoginPayload {
  email: string;
  password: string;
}

export interface CustomerRegisterPayload {
  name: string;
  phone: string;
  email?: string | null;
  password: string;
  password_confirmation: string;
  locale?: 'ar';
}

export interface CustomerLoginPayload {
  identifier: string;
  password: string;
  device_name?: string;
}

export async function loginRequest(payload: LoginPayload): Promise<AuthUser> {
  const res = await apiRequest<ApiResponse<{ user: AuthUser }>>('/auth/login', {
    method: 'POST',
    body: payload,
  });
  return res.data.user;
}

export async function fetchMeRequest(): Promise<AuthUser> {
  const res = await apiRequest<ApiResponse<AuthUser>>('/auth/me');
  return res.data;
}

export async function logoutRequest(): Promise<void> {
  await apiRequest<void>('/auth/logout', { method: 'POST' });
}

export async function stopImpersonationRequest(): Promise<AuthUser> {
  const res = await apiRequest<ApiResponse<{ user: AuthUser }>>('/admin/impersonate/stop', {
    method: 'POST',
  });
  return res.data.user;
}

export async function fetchPublicStoresRequest(): Promise<TenantConfig[]> {
  const res = await apiRequest<ApiResponse<TenantConfig[]>>('/public/stores', {
    skipCsrf: true,
  });
  return res.data;
}

export async function customerRegisterRequest(
  tenantSlug: string,
  payload: CustomerRegisterPayload,
): Promise<{ user: AuthUser; token: string }> {
  const res = await apiRequest<ApiResponse<{ user: AuthUser; token: string }>>(
    '/storefront/auth/register',
    {
      method: 'POST',
      headers: { 'X-Tenant-Slug': tenantSlug },
      body: { ...payload, locale: 'ar' },
      skipCsrf: true,
    },
  );
  return res.data;
}

export async function customerLoginRequest(
  tenantSlug: string,
  payload: CustomerLoginPayload,
): Promise<{ user: AuthUser; token: string }> {
  const res = await apiRequest<ApiResponse<{ user: AuthUser; token: string }>>(
    '/storefront/auth/login',
    {
      method: 'POST',
      headers: { 'X-Tenant-Slug': tenantSlug },
      body: { ...payload, device_name: payload.device_name ?? 'web-portal' },
      skipCsrf: true,
    },
  );
  return res.data;
}
