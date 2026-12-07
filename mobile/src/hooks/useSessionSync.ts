import { useQuery, useQueryClient } from '@tanstack/react-query';
import { useEffect, useRef } from 'react';
import { AppState } from 'react-native';
import { fetchAuthMeApi, fetchMaintenanceStatusApi } from '@/api/managementApi';
import {
  fetchCart,
  fetchProfile,
  fetchStorefrontConfig,
  registerPushToken,
} from '@/api/storefrontApi';
import { registerForPushNotificationsAsync } from '@/lib/notifications';
import { queryKeys } from '@/lib/queryKeys';
import { useCartStore } from '@/stores/cartStore';
import { useSessionStore } from '@/stores/sessionStore';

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
    if (!hydrated || !isCustomer || !tenantSlug || !token) return;
    const key = `${tenantSlug}:${token.slice(0, 12)}`;
    if (pushRegisteredRef.current === key) return;
    pushRegisteredRef.current = key;

    void registerForPushNotificationsAsync().then((res) => {
      if (res) {
        return registerPushToken(res.token, res.platform).catch(() => undefined);
      }
      return undefined;
    });
  }, [hydrated, isCustomer, tenantSlug, token]);

  return { configQuery };
}
