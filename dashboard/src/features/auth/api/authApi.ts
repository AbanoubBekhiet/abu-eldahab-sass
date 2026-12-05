import { apiRequest } from '@/lib/api';
import type { ApiResponse, AuthUser } from '@/types/api';

export interface LoginPayload {
  email: string;
  password: string;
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
