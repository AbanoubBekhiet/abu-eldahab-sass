import { useQuery, useQueryClient } from '@tanstack/react-query';
import { useEffect, useRef } from 'react';
import {
  fetchCart,
  fetchProfile,
  fetchStorefrontConfig,
  registerPushToken,
  syncCart,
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
  const replaceFromServer = useCartStore((s) => s.replaceFromServer);
  const pushRegisteredRef = useRef<string | null>(null);

  const configQuery = useQuery({
    queryKey: queryKeys.config(tenantSlug),
    queryFn: () => fetchStorefrontConfig(tenantSlug ?? undefined),
    enabled: hydrated && Boolean(tenantSlug),
    staleTime: 1000 * 60 * 5,
  });

  useEffect(() => {
    if (configQuery.data) {
      setTenantConfig(configQuery.data);
    }
  }, [configQuery.data, setTenantConfig]);

  useEffect(() => {
    if (!hydrated || !tenantSlug || !token) return;

    let cancelled = false;
    const syncSessionState = async () => {
      try {
        const [profile] = await Promise.all([fetchProfile()]);
        if (!cancelled) {
          setUser(profile);
          queryClient.setQueryData(queryKeys.profile(tenantSlug), profile);
        }

        const cartState = useCartStore.getState();
        const localItems = cartState.itemsByTenant[tenantSlug] ?? [];
        const hasPending = cartState.pendingSyncByTenant[tenantSlug] ?? false;

        const serverCart =
          hasPending && localItems.length > 0
            ? await syncCart(
                localItems.map((item) => ({
                  product_id: item.product_id,
                  product_variant_id: item.product_variant_id,
                  quantity: item.quantity,
                })),
              )
            : await fetchCart();

        if (!cancelled) {
          replaceFromServer(tenantSlug, serverCart);
          queryClient.setQueryData(queryKeys.cart(tenantSlug), serverCart);
        }
      } catch {
        // Offline or expired token handled gracefully via cached state or ApiError
      }
    };

    void syncSessionState();
    return () => {
      cancelled = true;
    };
  }, [hydrated, tenantSlug, token, setUser, replaceFromServer, queryClient]);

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
