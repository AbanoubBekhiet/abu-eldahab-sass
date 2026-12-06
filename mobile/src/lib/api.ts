import { Platform } from 'react-native';
import { getSecureToken } from '@/lib/secureToken';
import { useSessionStore } from '@/stores/sessionStore';

function resolveDefaultBaseUrl(): string {
  const fromEnv = process.env.EXPO_PUBLIC_API_URL?.trim();
  if (fromEnv) return fromEnv.replace(/\/+$/, '');
  if (Platform.OS === 'android') {
    return 'http://10.0.2.2:8000/api/v1';
  }
  return 'http://localhost:8000/api/v1';
}

export const API_BASE_URL = resolveDefaultBaseUrl();

export class ApiError extends Error {
  status: number;
  errors?: Record<string, string[]>;

  constructor(status: number, message: string, errors?: Record<string, string[]>) {
    super(message);
    this.name = 'ApiError';
    this.status = status;
    this.errors = errors;
  }
}

export function extractErrorMessage(err: unknown, fallback = 'حدث خطأ أثناء الاتصال بالخادم.'): string {
  if (err instanceof ApiError) {
    if (err.errors) {
      const firstKey = Object.keys(err.errors)[0];
      const firstMsg = firstKey ? err.errors[firstKey]?.[0] : undefined;
      if (firstMsg) return firstMsg;
    }
    return err.message || fallback;
  }
  if (err instanceof Error && err.message) {
    if (err.message.includes('Network request failed') || err.message.includes('Failed to fetch')) {
      return 'تعذر الاتصال بالإنترنت. تحقق من الشبكة وحاول مجدداً.';
    }
    return err.message;
  }
  return fallback;
}

interface RequestOptions {
  method?: 'GET' | 'POST' | 'PATCH' | 'PUT' | 'DELETE';
  body?: unknown;
  tenantSlug?: string | null;
  skipAuth?: boolean;
}

export async function apiRequest<T>(path: string, options: RequestOptions = {}): Promise<T> {
  const { method = 'GET', body, tenantSlug: explicitSlug, skipAuth = false } = options;
  const session = useSessionStore.getState();
  const activeSlug = explicitSlug ?? session.tenantSlug;
  const activeToken = skipAuth ? null : session.token ?? (await getSecureToken());

  const headers: Record<string, string> = {
    Accept: 'application/json',
    'Accept-Language': 'ar',
  };

  if (activeSlug) {
    headers['X-Tenant-Slug'] = activeSlug;
  }

  if (activeToken) {
    headers.Authorization = `Bearer ${activeToken}`;
  }

  if (body !== undefined) {
    headers['Content-Type'] = 'application/json';
  }

  const normalizedPath = path.startsWith('/') ? path : `/${path}`;
  const response = await fetch(`${API_BASE_URL}${normalizedPath}`, {
    method,
    headers,
    body: body !== undefined ? JSON.stringify(body) : undefined,
  });

  if (response.status === 204) {
    return undefined as T;
  }

  const rawText = await response.text();
  let parsed: Record<string, unknown> | null = null;
  if (rawText) {
    try {
      parsed = JSON.parse(rawText) as Record<string, unknown>;
    } catch {
      parsed = null;
    }
  }

  if (!response.ok) {
    if (response.status === 401 && activeToken) {
      void useSessionStore.getState().clearAuth();
    }
    const message =
      (parsed?.message as string | undefined) || `فشل الطلب (${response.status})`;
    const errors = parsed?.errors as Record<string, string[]> | undefined;
    throw new ApiError(response.status, message, errors);
  }

  return (parsed ?? {}) as T;
}
