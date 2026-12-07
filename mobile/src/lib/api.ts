import Constants from 'expo-constants';
import { Platform } from 'react-native';
import { getSecureToken } from '@/lib/secureToken';
import { useSessionStore } from '@/stores/sessionStore';

function extractMetroHost(): string | null {
  const extraConstants = Constants as unknown as {
    expoConfig?: { hostUri?: string };
    manifest2?: { extra?: { expoGo?: { debuggerHost?: string } } };
    manifest?: { debuggerHost?: string };
  };
  const hostUri =
    Constants.expoConfig?.hostUri ??
    extraConstants.manifest2?.extra?.expoGo?.debuggerHost ??
    extraConstants.manifest?.debuggerHost;

  if (typeof hostUri !== 'string' || !hostUri.trim() || hostUri.includes('exp.direct')) {
    return null;
  }

  const host = hostUri.split(':')[0]?.trim();
  if (!host || host === 'localhost' || host === '127.0.0.1') {
    return null;
  }
  return host;
}

function isPlaceholderEnvUrl(url: string): boolean {
  const upper = url.toUpperCase();
  return (
    upper.includes('YOUR_LOCAL_IP') ||
    upper.includes('YOUR_HOST') ||
    upper.includes('X.X') ||
    url.includes('<')
  );
}

function resolveDefaultBaseUrl(): string {
  const fromEnv = process.env.EXPO_PUBLIC_API_URL?.trim();
  if (fromEnv && !isPlaceholderEnvUrl(fromEnv)) {
    return fromEnv.replace(/\/+$/, '');
  }

  const metroHost = extractMetroHost();
  if (metroHost) {
    return `http://${metroHost}:8000/api/v1`;
  }

  if (Platform.OS === 'web' && typeof window !== 'undefined' && window.location?.hostname) {
    return `http://${window.location.hostname}:8000/api/v1`;
  }

  if (Platform.OS === 'android') {
    return 'http://10.0.2.2:8000/api/v1';
  }
  return 'http://localhost:8000/api/v1';
}

export const API_BASE_URL = resolveDefaultBaseUrl();

export const API_ORIGIN = API_BASE_URL.replace(/\/api\/v1$/, '');

export function resolveMediaUrl(url: string | null | undefined): string | null {
  if (!url || !url.trim()) return null;
  const trimmed = url.trim();
  if (trimmed.startsWith('/')) {
    return `${API_ORIGIN}${encodeURI(trimmed)}`;
  }

  try {
    const parsed = new URL(trimmed);
    const originParsed = new URL(API_ORIGIN);
    if (
      (parsed.hostname === 'localhost' || parsed.hostname === '127.0.0.1') &&
      originParsed.hostname !== 'localhost' &&
      originParsed.hostname !== '127.0.0.1'
    ) {
      return `${API_ORIGIN}${encodeURI(decodeURI(parsed.pathname))}${parsed.search}`;
    }
    return `${parsed.origin}${encodeURI(decodeURI(parsed.pathname))}${parsed.search}`;
  } catch {
    return encodeURI(trimmed);
  }
}

export class ApiError extends Error {
  status: number;
  code?: string;
  errors?: Record<string, string[]>;

  constructor(
    status: number,
    message: string,
    errors?: Record<string, string[]>,
    code?: string,
  ) {
    super(message);
    this.name = 'ApiError';
    this.status = status;
    this.code = code;
    this.errors = errors;
  }
}

export function extractErrorMessage(
  err: unknown,
  fallback = 'حدث خطأ أثناء الاتصال بالخادم.',
): string {
  if (err instanceof ApiError) {
    if (err.errors) {
      const firstKey = Object.keys(err.errors)[0];
      const firstMsg = firstKey ? err.errors[firstKey]?.[0] : undefined;
      if (firstMsg) return firstMsg;
    }
    if (err.message && !err.message.startsWith('<') && err.message !== 'Server Error') {
      return err.message;
    }
    return fallback;
  }
  if (err instanceof Error && err.message) {
    if (err.message.includes('Network request failed') || err.message.includes('Failed to fetch')) {
      return 'تعذر الاتصال بالإنترنت. تحقق من الشبكة وحاول مجدداً.';
    }
    if (err.message.startsWith('<')) {
      return fallback;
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

  const normalizedPath = path.startsWith('/') ? path : `/${path}`;
  const isStorefrontPath = normalizedPath.startsWith('/storefront');
  const isFormData = typeof FormData !== 'undefined' && body instanceof FormData;

  const headers: Record<string, string> = {
    Accept: 'application/json',
    'Accept-Language': 'ar',
  };

  if (activeSlug && (isStorefrontPath || explicitSlug !== undefined)) {
    headers['X-Tenant-Slug'] = activeSlug;
  }

  if (activeToken) {
    headers.Authorization = `Bearer ${activeToken}`;
  }

  if (body !== undefined && !isFormData) {
    headers['Content-Type'] = 'application/json';
  }

  let response: Response;
  try {
    response = await fetch(`${API_BASE_URL}${normalizedPath}`, {
      method,
      headers,
      body: isFormData ? (body as BodyInit) : body !== undefined ? JSON.stringify(body) : undefined,
    });
  } catch {
    throw new ApiError(
      0,
      'تعذر الاتصال بالخادم. يرجى التحقق من اتصال الإنترنت والمحاولة مرة أخرى.',
      undefined,
      'NETWORK_ERROR',
    );
  }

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
    const code = parsed?.code as string | undefined;
    if (response.status === 401 && activeToken) {
      void useSessionStore.getState().clearAuth();
    }
    if (response.status === 403 && code === 'TENANT_SUSPENDED') {
      useSessionStore.getState().setTenantSuspended({
        reason: (parsed?.suspension_reason as string | null | undefined) ?? null,
        tenantName: (parsed?.tenant_name as string | null | undefined) ?? null,
      });
    }
    const rawMessage = parsed?.message as string | undefined;
    if (response.status === 503 && code === 'MAINTENANCE_MODE') {
      useSessionStore.getState().setMaintenanceMode(true, rawMessage ?? null);
    }
    const message =
      rawMessage && !rawMessage.startsWith('<') && rawMessage !== 'Server Error'
        ? rawMessage
        : `تعذر إتمام الطلب (${response.status}). يرجى المحاولة مرة أخرى.`;
    const errors = parsed?.errors as Record<string, string[]> | undefined;
    throw new ApiError(response.status, message, errors, code);
  }

  return (parsed ?? {}) as T;
}
