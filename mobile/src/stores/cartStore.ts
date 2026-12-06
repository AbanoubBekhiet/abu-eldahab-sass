import { create } from 'zustand';
import { createJSONStorage, persist } from 'zustand/middleware';
import { zustandStorage } from '@/lib/storage';
import type { CartData } from '@/types/storefront';

export interface OfflineCartItem {
  key: string;
  server_item_id: number | null;
  product_id: number;
  product_variant_id: number | null;
  name: string;
  variant_label: string | null;
  image_url: string | null;
  unit_price: number;
  quantity: number;
}

export interface CartTotals {
  itemsCount: number;
  subtotal: number;
  deliveryFee: number;
  total: number;
  remainingForFreeDelivery: number | null;
}

export function makeCartItemKey(productId: number, variantId: number | null): string {
  return `${productId}:${variantId ?? 'base'}`;
}

export function calculateDeliveryFee(
  subtotal: number,
  deliveryFee: number,
  freeThreshold: number | null,
): number {
  if (subtotal <= 0) return 0;
  if (freeThreshold !== null && freeThreshold > 0 && subtotal >= freeThreshold) {
    return 0;
  }
  return Math.max(0, deliveryFee);
}

export function computeCartTotals(
  items: OfflineCartItem[],
  deliveryFee: number,
  freeThreshold: number | null,
): CartTotals {
  let itemsCount = 0;
  let subtotal = 0;
  for (const item of items) {
    itemsCount += item.quantity;
    subtotal += item.unit_price * item.quantity;
  }
  const roundedSubtotal = Math.round(subtotal * 100) / 100;
  const resolvedFee = calculateDeliveryFee(roundedSubtotal, deliveryFee, freeThreshold);
  const remaining =
    freeThreshold !== null && freeThreshold > 0 && roundedSubtotal > 0 && roundedSubtotal < freeThreshold
      ? Math.round((freeThreshold - roundedSubtotal) * 100) / 100
      : null;

  return {
    itemsCount,
    subtotal: roundedSubtotal,
    deliveryFee: resolvedFee,
    total: Math.round((roundedSubtotal + resolvedFee) * 100) / 100,
    remainingForFreeDelivery: remaining,
  };
}

interface CartStoreState {
  itemsByTenant: Record<string, OfflineCartItem[]>;
  pendingSyncByTenant: Record<string, boolean>;
  addItem: (
    tenantSlug: string,
    payload: Omit<OfflineCartItem, 'key' | 'server_item_id'> & { server_item_id?: number | null },
    markPendingSync?: boolean,
  ) => void;
  updateQuantity: (
    tenantSlug: string,
    key: string,
    quantity: number,
    markPendingSync?: boolean,
  ) => void;
  removeItem: (tenantSlug: string, key: string, markPendingSync?: boolean) => void;
  clearCart: (tenantSlug: string) => void;
  replaceFromServer: (tenantSlug: string, cart: CartData) => void;
  markSynced: (tenantSlug: string) => void;
}

export const useCartStore = create<CartStoreState>()(
  persist(
    (set) => ({
      itemsByTenant: {},
      pendingSyncByTenant: {},

      addItem: (tenantSlug, payload, markPendingSync = true) => {
        if (!tenantSlug) return;
        const key = makeCartItemKey(payload.product_id, payload.product_variant_id);
        set((state) => {
          const current = state.itemsByTenant[tenantSlug] ?? [];
          const existingIndex = current.findIndex((item) => item.key === key);
          let nextItems: OfflineCartItem[];
          if (existingIndex >= 0) {
            nextItems = current.map((item, idx) =>
              idx === existingIndex
                ? {
                    ...item,
                    quantity: Math.min(99, item.quantity + payload.quantity),
                    unit_price: payload.unit_price,
                    name: payload.name,
                    variant_label: payload.variant_label,
                    image_url: payload.image_url ?? item.image_url,
                  }
                : item,
            );
          } else {
            nextItems = [
              ...current,
              {
                ...payload,
                key,
                server_item_id: payload.server_item_id ?? null,
                quantity: Math.max(1, Math.min(99, payload.quantity)),
              },
            ];
          }
          return {
            itemsByTenant: { ...state.itemsByTenant, [tenantSlug]: nextItems },
            pendingSyncByTenant: {
              ...state.pendingSyncByTenant,
              [tenantSlug]: markPendingSync ? true : state.pendingSyncByTenant[tenantSlug] ?? false,
            },
          };
        });
      },

      updateQuantity: (tenantSlug, key, quantity, markPendingSync = true) => {
        if (!tenantSlug) return;
        set((state) => {
          const current = state.itemsByTenant[tenantSlug] ?? [];
          const nextItems =
            quantity <= 0
              ? current.filter((item) => item.key !== key)
              : current.map((item) =>
                  item.key === key ? { ...item, quantity: Math.min(99, quantity) } : item,
                );
          return {
            itemsByTenant: { ...state.itemsByTenant, [tenantSlug]: nextItems },
            pendingSyncByTenant: {
              ...state.pendingSyncByTenant,
              [tenantSlug]: markPendingSync ? true : state.pendingSyncByTenant[tenantSlug] ?? false,
            },
          };
        });
      },

      removeItem: (tenantSlug, key, markPendingSync = true) => {
        if (!tenantSlug) return;
        set((state) => {
          const current = state.itemsByTenant[tenantSlug] ?? [];
          return {
            itemsByTenant: {
              ...state.itemsByTenant,
              [tenantSlug]: current.filter((item) => item.key !== key),
            },
            pendingSyncByTenant: {
              ...state.pendingSyncByTenant,
              [tenantSlug]: markPendingSync ? true : state.pendingSyncByTenant[tenantSlug] ?? false,
            },
          };
        });
      },

      clearCart: (tenantSlug) => {
        if (!tenantSlug) return;
        set((state) => ({
          itemsByTenant: { ...state.itemsByTenant, [tenantSlug]: [] },
          pendingSyncByTenant: { ...state.pendingSyncByTenant, [tenantSlug]: false },
        }));
      },

      replaceFromServer: (tenantSlug, cart) => {
        if (!tenantSlug) return;
        const mapped: OfflineCartItem[] = cart.items.map((item) => ({
          key: makeCartItemKey(item.product_id, item.product_variant_id),
          server_item_id: item.id,
          product_id: item.product_id,
          product_variant_id: item.product_variant_id,
          name: item.name,
          variant_label: item.variant_label,
          image_url: item.image_url,
          unit_price: Number(item.unit_price),
          quantity: item.quantity,
        }));
        set((state) => ({
          itemsByTenant: { ...state.itemsByTenant, [tenantSlug]: mapped },
          pendingSyncByTenant: { ...state.pendingSyncByTenant, [tenantSlug]: false },
        }));
      },

      markSynced: (tenantSlug) => {
        if (!tenantSlug) return;
        set((state) => ({
          pendingSyncByTenant: { ...state.pendingSyncByTenant, [tenantSlug]: false },
        }));
      },
    }),
    {
      name: 'tatbeky-offline-cart',
      storage: createJSONStorage(() => zustandStorage),
    },
  ),
);
