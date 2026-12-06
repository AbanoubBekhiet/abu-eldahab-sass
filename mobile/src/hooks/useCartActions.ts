import { useQueryClient } from '@tanstack/react-query';
import { useCallback, useState } from 'react';
import {
  addCartItem,
  clearServerCart,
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

export function useCartActions() {
  const queryClient = useQueryClient();
  const tenantSlug = useSessionStore((s) => s.tenantSlug) ?? '';
  const token = useSessionStore((s) => s.token);
  const addLocal = useCartStore((s) => s.addItem);
  const updateLocal = useCartStore((s) => s.updateQuantity);
  const removeLocal = useCartStore((s) => s.removeItem);
  const clearLocal = useCartStore((s) => s.clearCart);
  const replaceFromServer = useCartStore((s) => s.replaceFromServer);
  const showToast = useToastStore((s) => s.showToast);
  const [busyKey, setBusyKey] = useState<string | null>(null);

  const addItemToCart = useCallback(
    async (payload: AddPayload) => {
      if (!tenantSlug) {
        showToast('يرجى اختيار المتجر أولاً.', 'warning');
        return;
      }

      const quantity = payload.quantity ?? 1;
      const key = makeCartItemKey(payload.product_id, payload.product_variant_id ?? null);
      setBusyKey(key);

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
        !token,
      );

      if (!token) {
        showToast(`تمت إضافة ${payload.name} للسلة`, 'success');
        setBusyKey(null);
        return;
      }

      try {
        const cart = await addCartItem({
          product_id: payload.product_id,
          product_variant_id: payload.product_variant_id ?? null,
          quantity,
        });
        replaceFromServer(tenantSlug, cart);
        queryClient.setQueryData(queryKeys.cart(tenantSlug), cart);
        showToast(`تمت إضافة ${payload.name} للسلة`, 'success');
      } catch (err) {
        showToast(extractErrorMessage(err, 'تم الحفظ محلياً وسيتم المزامنة لاحقاً.'), 'warning');
      } finally {
        setBusyKey(null);
      }
    },
    [tenantSlug, token, addLocal, replaceFromServer, queryClient, showToast],
  );

  const setItemQuantity = useCallback(
    async (item: OfflineCartItem, nextQty: number) => {
      if (!tenantSlug) return;
      setBusyKey(item.key);

      if (nextQty <= 0) {
        removeLocal(tenantSlug, item.key, !token);
      } else {
        updateLocal(tenantSlug, item.key, nextQty, !token);
      }

      if (!token || !item.server_item_id) {
        setBusyKey(null);
        return;
      }

      try {
        const cart =
          nextQty <= 0
            ? await removeCartItem(item.server_item_id)
            : await updateCartItem(item.server_item_id, nextQty);
        replaceFromServer(tenantSlug, cart);
        queryClient.setQueryData(queryKeys.cart(tenantSlug), cart);
      } catch (err) {
        showToast(extractErrorMessage(err, 'تعذر تحديث الكمية على الخادم.'), 'error');
      } finally {
        setBusyKey(null);
      }
    },
    [tenantSlug, token, updateLocal, removeLocal, replaceFromServer, queryClient, showToast],
  );

  const clearAllItems = useCallback(async () => {
    if (!tenantSlug) return;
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
    busyKey,
    addItemToCart,
    setItemQuantity,
    clearAllItems,
  };
}
