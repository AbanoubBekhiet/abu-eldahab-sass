import { useQueryClient } from '@tanstack/react-query';
import { useRouter } from 'expo-router';
import { useCallback, useRef } from 'react';
import {
  addCartItem,
  clearServerCart,
  fetchCart,
  removeCartItem,
  updateCartItem,
} from '@/api/storefrontApi';
import { extractErrorMessage } from '@/lib/api';
import { queryKeys } from '@/lib/queryKeys';
import { makeCartItemKey, useCartStore, type OfflineCartItem } from '@/stores/cartStore';
import { useSessionStore } from '@/stores/sessionStore';
import { useToastStore } from '@/stores/toastStore';

interface AddPayload {
  product_id: number;
  product_variant_id?: number | null;
  name: string;
  variant_label?: string | null;
  image_url?: string | null;
  unit_price: number;
  quantity?: number;
}

interface PendingMeta {
  product_id: number;
  product_variant_id: number | null;
  desiredQty: number;
  syncedQty: number;
  server_item_id: number | null;
}

export function useCartActions() {
  const router = useRouter();
  const queryClient = useQueryClient();
  const tenantSlug = useSessionStore((s) => s.tenantSlug) ?? '';
  const token = useSessionStore((s) => s.token);
  const addLocal = useCartStore((s) => s.addItem);
  const updateLocal = useCartStore((s) => s.updateQuantity);
  const removeLocal = useCartStore((s) => s.removeItem);
  const clearLocal = useCartStore((s) => s.clearCart);
  const replaceFromServer = useCartStore((s) => s.replaceFromServer);
  const showToast = useToastStore((s) => s.showToast);

  const pendingByKeyRef = useRef<Record<string, PendingMeta>>({});
  const inFlightKeysRef = useRef<Set<string>>(new Set());

  const runBackgroundSync = useCallback(
    async (key: string) => {
      if (!tenantSlug || !token || inFlightKeysRef.current.has(key)) {
        return;
      }

      inFlightKeysRef.current.add(key);

      try {
        while (pendingByKeyRef.current[key]) {
          const meta = pendingByKeyRef.current[key];
          const targetQty = meta.desiredQty;

          if (targetQty === meta.syncedQty && (targetQty <= 0 || meta.server_item_id !== null)) {
            delete pendingByKeyRef.current[key];
            break;
          }

          let cart;
          if (targetQty <= 0) {
            if (meta.server_item_id) {
              cart = await removeCartItem(meta.server_item_id);
              meta.server_item_id = null;
            }
            meta.syncedQty = 0;
          } else if (meta.server_item_id) {
            cart = await updateCartItem(meta.server_item_id, targetQty);
            meta.syncedQty = targetQty;
          } else {
            cart = await addCartItem({
              product_id: meta.product_id,
              product_variant_id: meta.product_variant_id,
              quantity: targetQty,
            });
            const matched = cart.items.find(
              (entry) =>
                makeCartItemKey(entry.product_id, entry.product_variant_id ?? null) === key,
            );
            meta.server_item_id = matched?.id ?? null;
            meta.syncedQty = targetQty;
          }

          // Only apply full server snapshot when user stopped tapping this item
          const latestMeta = pendingByKeyRef.current[key];
          if (cart && latestMeta && latestMeta.desiredQty === targetQty) {
            replaceFromServer(tenantSlug, cart);
            queryClient.setQueryData(queryKeys.cart(tenantSlug), cart);
            delete pendingByKeyRef.current[key];
            break;
          }
        }
      } catch (err) {
        delete pendingByKeyRef.current[key];
        try {
          const serverCart = await fetchCart();
          replaceFromServer(tenantSlug, serverCart);
          queryClient.setQueryData(queryKeys.cart(tenantSlug), serverCart);
        } catch {
          // Ignore secondary fetch error
        }
        showToast(extractErrorMessage(err, 'الكمية المطلوبة غير متوفرة حالياً.'), 'error');
      } finally {
        inFlightKeysRef.current.delete(key);
      }
    },
    [tenantSlug, token, replaceFromServer, queryClient, showToast],
  );

  const addItemToCart = useCallback(
    async (payload: AddPayload) => {
      if (!tenantSlug) {
        showToast('يرجى اختيار المتجر أولاً.', 'warning');
        return;
      }

      const quantity = payload.quantity ?? 1;
      if (!token) {
        showToast('سجّل دخولك أولاً لإضافة المنتجات إلى السلة.', 'warning');
        router.push('/(auth)/login');
        return;
      }

      const key = makeCartItemKey(payload.product_id, payload.product_variant_id ?? null);
      const currentItems = useCartStore.getState().itemsByTenant[tenantSlug] ?? [];
      const existing = currentItems.find((entry) => entry.key === key);
      const nextDesiredQty = (existing?.quantity ?? 0) + quantity;

      addLocal(
        tenantSlug,
        {
          product_id: payload.product_id,
          product_variant_id: payload.product_variant_id ?? null,
          name: payload.name,
          variant_label: payload.variant_label ?? null,
          image_url: payload.image_url ?? null,
          unit_price: payload.unit_price,
          quantity,
        },
        false,
      );

      const prevMeta = pendingByKeyRef.current[key];
      pendingByKeyRef.current[key] = {
        product_id: payload.product_id,
        product_variant_id: payload.product_variant_id ?? null,
        desiredQty: nextDesiredQty,
        syncedQty: prevMeta?.syncedQty ?? existing?.quantity ?? 0,
        server_item_id: prevMeta?.server_item_id ?? existing?.server_item_id ?? null,
      };

      void runBackgroundSync(key);
    },
    [tenantSlug, token, router, addLocal, showToast, runBackgroundSync],
  );

  const setItemQuantity = useCallback(
    async (item: OfflineCartItem, nextQty: number) => {
      if (!tenantSlug || !token) return;

      const prevMeta = pendingByKeyRef.current[item.key];
      const previousSyncedQty = prevMeta?.syncedQty ?? item.quantity;

      if (nextQty <= 0) {
        removeLocal(tenantSlug, item.key, false);
      } else {
        updateLocal(tenantSlug, item.key, nextQty, false);
      }

      pendingByKeyRef.current[item.key] = {
        product_id: item.product_id,
        product_variant_id: item.product_variant_id ?? null,
        desiredQty: Math.max(0, nextQty),
        syncedQty: previousSyncedQty,
        server_item_id: prevMeta?.server_item_id ?? item.server_item_id ?? null,
      };

      void runBackgroundSync(item.key);
    },
    [tenantSlug, token, updateLocal, removeLocal, runBackgroundSync],
  );

  const clearAllItems = useCallback(async () => {
    if (!tenantSlug) return;
    pendingByKeyRef.current = {};
    clearLocal(tenantSlug);
    if (!token) {
      showToast('تم تفريغ السلة', 'info');
      return;
    }
    try {
      await clearServerCart();
      await queryClient.invalidateQueries({ queryKey: queryKeys.cart(tenantSlug) });
      showToast('تم تفريغ السلة', 'info');
    } catch (err) {
      showToast(extractErrorMessage(err, 'تعذر تفريغ السلة على الخادم.'), 'error');
    }
  }, [tenantSlug, token, clearLocal, queryClient, showToast]);

  return {
    busyKey: null as string | null,
    addItemToCart,
    setItemQuantity,
    clearAllItems,
  };
}
