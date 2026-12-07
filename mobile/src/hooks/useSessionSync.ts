import { useQuery, useQueryClient } from '@tanstack/react-query';
import * as Notifications from 'expo-notifications';
import { useCallback, useEffect, useRef } from 'react';
import { AppState, Platform } from 'react-native';
import {
  fetchAuthMeApi,
  fetchMaintenanceStatusApi,
  fetchAdminNotificationsApi,
  fetchMerchantNotificationsWithCountApi,
  registerManagementPushTokenApi,
} from '@/api/managementApi';
import {
  fetchCart,
  fetchNotifications,
  fetchProfile,
  fetchStorefrontConfig,
} from '@/api/storefrontApi';
import { registerForPushNotificationsAsync } from '@/lib/notifications';
import { queryKeys } from '@/lib/queryKeys';
import { useCartStore } from '@/stores/cartStore';
import { useSessionStore } from '@/stores/sessionStore';
import type { StoreNotification } from '@/types/storefront';

export function useSessionSync() {
  const queryClient = useQueryClient();
  const hydrated = useSessionStore((s) => s.hydrated);
  const tenantSlug = useSessionStore((s) => s.tenantSlug);
  const user = useSessionStore((s) => s.user);
  const token = useSessionStore((s) => s.token);
  const setTenantConfig = useSessionStore((s) => s.setTenantConfig);
  const setUser = useSessionStore((s) => s.setUser);
  const setMaintenanceMode = useSessionStore((s) => s.setMaintenanceMode);
  const clearCart = useCartStore((s) => s.clearCart);
  const replaceFromServer = useCartStore((s) => s.replaceFromServer);
  const pushRegisteredRef = useRef<string | null>(null);
  const initializedNotifScopeRef = useRef<string | null>(null);
  const lastSeenNotifIdRef = useRef<number>(0);

  const userId = user?.id ?? null;
  const userRole = user?.role ?? null;
  const isCustomer = !user || user.role === 'customer';

  const configQuery = useQuery({
    queryKey: queryKeys.config(tenantSlug),
    queryFn: () => fetchStorefrontConfig(tenantSlug ?? undefined),
    enabled: hydrated && isCustomer && Boolean(tenantSlug),
    staleTime: 15_000,
    refetchOnMount: 'always',
  });

  useEffect(() => {
    if (isCustomer && configQuery.data) {
      setTenantConfig(configQuery.data);
    }
  }, [isCustomer, configQuery.data, setTenantConfig]);

  useEffect(() => {
    if (!hydrated || userRole === 'super_admin') return;
    let cancelled = false;
    void fetchMaintenanceStatusApi()
      .then((active) => {
        if (!cancelled) {
          setMaintenanceMode(active, null);
        }
      })
      .catch(() => undefined);
    return () => {
      cancelled = true;
    };
  }, [hydrated, userRole, setMaintenanceMode]);

  useEffect(() => {
    const subscription = AppState.addEventListener('change', (nextState) => {
      if (nextState !== 'active') return;
      if (userRole !== 'super_admin') {
        void fetchMaintenanceStatusApi()
          .then((active) => setMaintenanceMode(active, null))
          .catch(() => undefined);
      }
      if (isCustomer && tenantSlug) {
        void queryClient.invalidateQueries({ queryKey: queryKeys.config(tenantSlug) });
      } else if (token && user && user.role !== 'customer') {
        void fetchAuthMeApi()
          .then((freshUser) => setUser(freshUser))
          .catch(() => undefined);
      }
    });
    return () => subscription.remove();
  }, [queryClient, isCustomer, tenantSlug, token, user, userRole, setUser, setMaintenanceMode]);

  useEffect(() => {
    if (!hydrated || !token || !userId || userRole === 'customer') return;
    let cancelled = false;
    void fetchAuthMeApi()
      .then((freshUser) => {
        if (!cancelled) {
          setUser(freshUser);
        }
      })
      .catch(() => undefined);
    return () => {
      cancelled = true;
    };
  }, [hydrated, token, userId, userRole, setUser]);

  useEffect(() => {
    if (!hydrated || !isCustomer || !tenantSlug) return;

    if (!token) {
      clearCart(tenantSlug);
      queryClient.removeQueries({ queryKey: queryKeys.cart(tenantSlug) });
      return;
    }

    let cancelled = false;
    const syncSessionState = async () => {
      try {
        const [profile, serverCart] = await Promise.all([fetchProfile(), fetchCart()]);
        if (!cancelled) {
          setUser(profile);
          queryClient.setQueryData(queryKeys.profile(tenantSlug), profile);
          replaceFromServer(tenantSlug, serverCart);
          queryClient.setQueryData(queryKeys.cart(tenantSlug), serverCart);
        }
      } catch {
        // Offline or expired token handled gracefully via ApiError
      }
    };

    void syncSessionState();
    return () => {
      cancelled = true;
    };
  }, [hydrated, isCustomer, tenantSlug, token, setUser, clearCart, replaceFromServer, queryClient]);

  useEffect(() => {
    if (!hydrated || !token || !userId) {
      initializedNotifScopeRef.current = null;
      lastSeenNotifIdRef.current = 0;
      return;
    }
    const key = `${userId}:${token.slice(0, 12)}`;
    if (pushRegisteredRef.current === key) return;

    let cancelled = false;
    void registerForPushNotificationsAsync().then(async (tokens) => {
      if (cancelled || tokens.length === 0) return;
      let registeredAny = false;
      for (const item of tokens) {
        try {
          await registerManagementPushTokenApi({
            token: item.token,
            platform: item.platform,
            token_type: item.tokenType,
          });
          registeredAny = true;
        } catch {
          // Ignore individual token registration failure
        }
      }
      if (registeredAny) {
        pushRegisteredRef.current = key;
      }
    });

    return () => {
      cancelled = true;
    };
  }, [hydrated, token, userId]);

  const isSuperAdminActor = userRole === 'super_admin' && !user?.impersonating;
  const isMerchantActor =
    (userRole === 'merchant_admin' || userRole === 'staff' || Boolean(user?.impersonating)) &&
    Boolean(user?.tenant?.onboarded_at);

  const notifScopeKey = `${userId ?? 0}:${userRole ?? 'guest'}:${user?.tenant?.id ?? 0}`;

  const liveNotifQuery = useQuery<{ data: StoreNotification[]; unread_count: number }>({
    queryKey: ['live-notifications', userId, userRole, user?.tenant?.id ?? null],
    enabled: Boolean(hydrated && token && userId && (isSuperAdminActor || isMerchantActor || (isCustomer && tenantSlug))),
    refetchInterval: 15_000,
    queryFn: async () => {
      if (isSuperAdminActor) {
        return fetchAdminNotificationsApi();
      }
      if (isMerchantActor) {
        return fetchMerchantNotificationsWithCountApi();
      }
      const res = await fetchNotifications();
      return { data: res.data, unread_count: res.unread_count };
    },
  });

  const invalidateNotificationScopeQueries = useCallback(() => {
    if (isSuperAdminActor) {
      void queryClient.invalidateQueries({ queryKey: queryKeys.admin.notifications });
    } else if (isMerchantActor) {
      void queryClient.invalidateQueries({
        queryKey: queryKeys.merchant.notifications(user?.tenant?.id ?? null),
      });
      void queryClient.invalidateQueries({ queryKey: ['merchant', 'orders'] });
    } else if (tenantSlug) {
      void queryClient.invalidateQueries({ queryKey: queryKeys.notifications(tenantSlug) });
      void queryClient.invalidateQueries({ queryKey: queryKeys.orders(tenantSlug) });
      void queryClient.invalidateQueries({ queryKey: ['storefront', 'products', tenantSlug] });
    }
  }, [isSuperAdminActor, isMerchantActor, tenantSlug, user?.tenant?.id, queryClient]);

  useEffect(() => {
    if (!liveNotifQuery.isSuccess) return;

    const items = liveNotifQuery.data?.data ?? [];
    const maxId = items.reduce((acc, item) => Math.max(acc, item.id), 0);

    if (initializedNotifScopeRef.current !== notifScopeKey) {
      initializedNotifScopeRef.current = notifScopeKey;
      lastSeenNotifIdRef.current = maxId;
      return;
    }

    const newlyArrived = items
      .filter((item) => item.id > lastSeenNotifIdRef.current && !item.is_read)
      .sort((a, b) => a.id - b.id);

    if (maxId > lastSeenNotifIdRef.current) {
      lastSeenNotifIdRef.current = maxId;
    }

    if (newlyArrived.length > 0) {
      invalidateNotificationScopeQueries();
    }
  }, [
    liveNotifQuery.isSuccess,
    liveNotifQuery.data,
    notifScopeKey,
    invalidateNotificationScopeQueries,
  ]);

  useEffect(() => {
    if (Platform.OS === 'web' || !hydrated || !token || !userId) {
      return;
    }

    const subscription = Notifications.addNotificationReceivedListener(() => {
      void queryClient.invalidateQueries({ queryKey: ['live-notifications'] });
      invalidateNotificationScopeQueries();
    });

    return () => {
      subscription.remove();
    };
  }, [hydrated, token, userId, queryClient, invalidateNotificationScopeQueries]);

  return { configQuery };
}
