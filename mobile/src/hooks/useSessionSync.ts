import { useQuery, useQueryClient } from '@tanstack/react-query';
import { useEffect, useRef } from 'react';
import { AppState } from 'react-native';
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
  const token = useSessionStore((s) => s.token);
  const setTenantConfig = useSessionStore((s) => s.setTenantConfig);
  const setUser = useSessionStore((s) => s.setUser);
  const clearCart = useCartStore((s) => s.clearCart);
  const replaceFromServer = useCartStore((s) => s.replaceFromServer);
  const pushRegisteredRef = useRef<string | null>(null);

  const configQuery = useQuery({
    queryKey: queryKeys.config(tenantSlug),
    queryFn: () => fetchStorefrontConfig(tenantSlug ?? undefined),
    enabled: hydrated && Boolean(tenantSlug),
    staleTime: 15_000,
    refetchOnMount: 'always',
  });

  useEffect(() => {
    if (configQuery.data) {
      setTenantConfig(configQuery.data);
    }
  }, [configQuery.data, setTenantConfig]);

  useEffect(() => {
    const subscription = AppState.addEventListener('change', (nextState) => {
      if (nextState === 'active' && tenantSlug) {
        void queryClient.invalidateQueries({ queryKey: queryKeys.config(tenantSlug) });
      }
    });
    return () => subscription.remove();
  }, [queryClient, tenantSlug]);

  useEffect(() => {
    if (!hydrated || !tenantSlug) return;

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
  }, [hydrated, tenantSlug, token, setUser, clearCart, replaceFromServer, queryClient]);

  useEffect(() => {
    if (!hydrated || !tenantSlug || !token) return;
    const key = `${tenantSlug}:${token.slice(0, 12)}`;
    if (pushRegisteredRef.current === key) return;
    pushRegisteredRef.current = key;

    void registerForPushNotificationsAsync().then((res) => {
      if (res) {
        return registerPushToken(res.token, res.platform).catch(() => undefined);
      }
      return undefined;
    });
  }, [hydrated, tenantSlug, token]);

  return { configQuery };
}
