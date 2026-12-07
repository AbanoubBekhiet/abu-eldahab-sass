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

function resolveCandidateBaseUrls(): string[] {
  const fromEnv = process.env.EXPO_PUBLIC_API_URL?.trim();
  if (fromEnv && !isPlaceholderEnvUrl(fromEnv)) {
    return [fromEnv.replace(/\/+$/, '')];
  }

  const candidates: string[] = [];
  const metroHost = extractMetroHost();
  if (metroHost) {
    candidates.push(`http://${metroHost}:8000/api/v1`);
  }

  if (Platform.OS === 'web' && typeof window !== 'undefined' && window.location?.hostname) {
    candidates.push(`http://${window.location.hostname}:8000/api/v1`);
    return candidates;
  }

  if (Platform.OS === 'android') {
    // Prefer 127.0.0.1 first (instant fail in ~5ms if closed; works on USB via `adb reverse tcp:8000 tcp:8000`),
    // then fall back to 10.0.2.2 for Android Emulator without manual config.
    for (const url of ['http://127.0.0.1:8000/api/v1', 'http://10.0.2.2:8000/api/v1']) {
      if (!candidates.includes(url)) candidates.push(url);
    }
    return candidates;
  }

  if (!candidates.includes('http://localhost:8000/api/v1')) {
    candidates.push('http://localhost:8000/api/v1');
  }
  return candidates;
}

const CANDIDATE_BASE_URLS = resolveCandidateBaseUrls();
let activeBaseUrl = CANDIDATE_BASE_URLS[0] ?? 'http://127.0.0.1:8000/api/v1';

export const API_BASE_URL = activeBaseUrl;

export const API_ORIGIN = activeBaseUrl.replace(/\/api\/v1$/, '');

function getActiveOrigin(): string {
  return activeBaseUrl.replace(/\/api\/v1$/, '');
}

export function resolveMediaUrl(url: string | null | undefined): string | null {
  if (!url || !url.trim()) return null;
  const trimmed = url.trim();
  const origin = getActiveOrigin();
  if (trimmed.startsWith('/')) {
    return `${origin}${encodeURI(trimmed)}`;
  }

  try {
    const parsed = new URL(trimmed);
    const originParsed = new URL(origin);
    if (
      (parsed.hostname === 'localhost' || parsed.hostname === '127.0.0.1') &&
      originParsed.hostname !== 'localhost' &&
      originParsed.hostname !== '127.0.0.1'
    ) {
      return `${origin}${encodeURI(decodeURI(parsed.pathname))}${parsed.search}`;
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

  const orderedUrls = [
    activeBaseUrl,
    ...CANDIDATE_BASE_URLS.filter((candidate) => candidate !== activeBaseUrl),
  ];

  let response: Response | null = null;
  for (const baseUrl of orderedUrls) {
    const controller =
      orderedUrls.length > 1 && typeof AbortController !== 'undefined'
        ? new AbortController()
        : null;
    const timeoutId = controller ? setTimeout(() => controller.abort(), 6000) : null;

    try {
      response = await fetch(`${baseUrl}${normalizedPath}`, {
        method,
        headers,
        body: isFormData ? (body as BodyInit) : body !== undefined ? JSON.stringify(body) : undefined,
        ...(controller ? { signal: controller.signal } : {}),
      });
      activeBaseUrl = baseUrl;
      break;
    } catch {
      response = null;
    } finally {
      if (timeoutId !== null) {
        clearTimeout(timeoutId);
      }
    }
  }

  if (!response) {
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
