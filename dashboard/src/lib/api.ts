export class ApiError extends Error {
  status: number;
  code?: string;
  errors?: Record<string, string[]>;

  constructor(message: string, status: number, code?: string, errors?: Record<string, string[]>) {
    super(message);
    this.name = 'ApiError';
    this.status = status;
    this.code = code;
    this.errors = errors;
  }
}

const API_BASE = (import.meta.env.VITE_API_BASE_URL as string | undefined) ?? '/api/v1';

function getCookie(name: string): string | null {
  if (typeof document === 'undefined') return null;
  const match = document.cookie.match(new RegExp(`(^|;\\s*)(${name})=([^;]*)`));
  return match?.[3] ? decodeURIComponent(match[3]) : null;
}

export async function ensureCsrfCookie(): Promise<void> {
  const existing = getCookie('XSRF-TOKEN');
  if (existing) return;
  await fetch('/sanctum/csrf-cookie', {
    method: 'GET',
    credentials: 'include',
  });
}

interface RequestOptions extends Omit<RequestInit, 'body'> {
  body?: unknown;
  skipCsrf?: boolean;
}

export async function apiRequest<T>(path: string, options: RequestOptions = {}): Promise<T> {
  const { body, headers: customHeaders, method = 'GET', skipCsrf = false, ...rest } = options;

  const isMutating = !['GET', 'HEAD', 'OPTIONS'].includes(method.toUpperCase());
  if (isMutating && !skipCsrf) {
    await ensureCsrfCookie();
  }

  const headers = new Headers(customHeaders);
  headers.set('Accept', 'application/json');

  const xsrf = getCookie('XSRF-TOKEN');
  if (xsrf) {
    headers.set('X-XSRF-TOKEN', xsrf);
  }

  let preparedBody: BodyInit | undefined;
  if (body instanceof FormData) {
    preparedBody = body;
  } else if (body !== undefined) {
    headers.set('Content-Type', 'application/json');
    preparedBody = JSON.stringify(body);
  }

  const url = path.startsWith('http') ? path : `${API_BASE}${path}`;
  let response: Response;
  try {
    response = await fetch(url, {
      method,
      credentials: 'include',
      headers,
      body: preparedBody,
      ...rest,
    });
  } catch {
    throw new ApiError(
      'تعذر الاتصال بالخادم. يرجى التحقق من اتصال الإنترنت والمحاولة مرة أخرى.',
      0,
      'NETWORK_ERROR',
    );
  }

  if (response.status === 204) {
    return undefined as T;
  }

  const payload = (await response.json().catch(() => null)) as {
    message?: string;
    code?: string;
    errors?: Record<string, string[]>;
  } | null;

  if (!response.ok) {
    if (
      response.status === 403 &&
      payload?.code === 'TENANT_SUSPENDED' &&
      typeof window !== 'undefined'
    ) {
      window.dispatchEvent(
        new CustomEvent('tatbeky:tenant-suspended', {
          detail: { message: payload.message },
        }),
      );
    }
    if (
      response.status === 503 &&
      payload?.code === 'MAINTENANCE_MODE' &&
      typeof window !== 'undefined'
    ) {
      window.dispatchEvent(
        new CustomEvent('tatbeky:maintenance-mode', {
          detail: { message: payload.message },
        }),
      );
    }
    const rawMessage = payload?.message?.trim() ?? '';
    const friendlyMessage =
      rawMessage && !rawMessage.startsWith('<') && rawMessage !== 'Server Error'
        ? rawMessage
        : 'حدث خطأ أثناء تنفيذ العملية. يرجى المحاولة مرة أخرى.';
    throw new ApiError(friendlyMessage, response.status, payload?.code, payload?.errors);
  }

  return payload as T;
}

export function getFriendlyErrorMessage(
  error: unknown,
  fallback = 'حدث خطأ غير متوقع. يرجى المحاولة مرة أخرى.',
): string {
  if (error instanceof ApiError) {
    return error.message;
  }
  if (error instanceof Error && error.message && !error.message.includes('Failed to fetch')) {
    return error.message;
  }
  return fallback;
}
