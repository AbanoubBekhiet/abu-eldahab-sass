import { useEffect, useRef } from 'react';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { useAuthMe } from '@/features/auth/hooks/useAuth';
import { apiRequest } from '@/lib/api';
import {
  getBrowserNotificationPermission,
  registerWebPushTokenIfConfigured,
  showBrowserNotification,
  subscribeForegroundFirebaseMessages,
} from '@/lib/firebaseMessaging';
import { installNotificationSoundUnlock, playNotificationChime } from '@/lib/notificationSound';
import { queryKeys } from '@/lib/queryKeys';
import { useUiStore } from '@/stores/uiStore';
import type { ApiResponse, AuthUser, StoreNotification } from '@/types/api';

export interface NotificationScope {
  enabled: boolean;
  isSuperAdminPortal: boolean;
  scopeKey: string;
  queryKey: readonly unknown[];
  endpoint: string;
  readAllEndpoint: string;
}

export function resolveNotificationScope(user: AuthUser | null | undefined): NotificationScope {
  const isSuperAdminPortal = user?.role === 'super_admin' && !user.impersonating;
  const isMerchantOnboarded = Boolean(user?.tenant?.onboarded_at);
  const enabled = Boolean(user) && (isSuperAdminPortal || isMerchantOnboarded);

  return {
    enabled,
    isSuperAdminPortal,
    scopeKey: user
      ? `${user.id}:${isSuperAdminPortal ? 'admin' : `tenant:${user.tenant_id ?? 0}`}`
      : 'guest',
    queryKey: isSuperAdminPortal ? queryKeys.admin.notifications : queryKeys.merchant.notifications,
    endpoint: isSuperAdminPortal ? '/admin/notifications' : '/merchant/notifications',
    readAllEndpoint: isSuperAdminPortal
      ? '/admin/notifications/read-all'
      : '/merchant/notifications/read-all',
  };
}

export function useDashboardNotificationsQuery(user: AuthUser | null | undefined) {
  const scope = resolveNotificationScope(user);

  const query = useQuery({
    queryKey: scope.queryKey,
    queryFn: () =>
      apiRequest<ApiResponse<StoreNotification[], { unread_count: number }>>(scope.endpoint),
    enabled: scope.enabled,
    refetchInterval: 4_000,
    refetchIntervalInBackground: true,
    refetchOnWindowFocus: true,
  });

  return { scope, query };
}

export function DashboardNotificationsWatcher() {
  const queryClient = useQueryClient();
  const { data: user } = useAuthMe();
  const pushToast = useUiStore((s) => s.pushToast);
  const { scope, query } = useDashboardNotificationsQuery(user);

  const initializedScopeRef = useRef<string | null>(null);
  const lastSeenIdRef = useRef<number>(0);

  useEffect(() => {
    installNotificationSoundUnlock();
  }, []);

  useEffect(() => {
    if (!scope.enabled) {
      initializedScopeRef.current = null;
      lastSeenIdRef.current = 0;
      return;
    }

    if (getBrowserNotificationPermission() === 'granted') {
      void registerWebPushTokenIfConfigured(false);
    }

    let unsubscribe: (() => void) | undefined;
    void subscribeForegroundFirebaseMessages((payload) => {
      const title = payload.notification?.title ?? 'إشعار جديد';
      const body = payload.notification?.body ?? '';
      playNotificationChime();
      pushToast({ tone: 'info', title, description: body });
      showBrowserNotification(title, body);
      void queryClient.invalidateQueries({ queryKey: scope.queryKey });
    }).then((fn) => {
      unsubscribe = fn;
    });

    return () => {
      unsubscribe?.();
    };
  }, [scope.enabled, scope.scopeKey, scope.queryKey, queryClient, pushToast]);

  useEffect(() => {
    if (!scope.enabled || !query.isSuccess) return;

    const notifications = query.data?.data ?? [];
    const maxId = notifications.reduce((acc, item) => Math.max(acc, item.id), 0);

    if (initializedScopeRef.current !== scope.scopeKey) {
      initializedScopeRef.current = scope.scopeKey;
      lastSeenIdRef.current = maxId;
      return;
    }

    const newlyArrived = notifications
      .filter((item) => item.id > lastSeenIdRef.current && !item.is_read)
      .sort((a, b) => a.id - b.id);

    if (maxId > lastSeenIdRef.current) {
      lastSeenIdRef.current = maxId;
    }

    if (newlyArrived.length === 0) return;

    playNotificationChime();
    for (const item of newlyArrived) {
      pushToast({ tone: 'info', title: item.title, description: item.body });
      showBrowserNotification(item.title, item.body);
    }
  }, [scope.enabled, scope.scopeKey, query.isSuccess, query.data, pushToast]);

  return null;
}
