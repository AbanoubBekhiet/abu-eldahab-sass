import { create } from 'zustand';
import { createJSONStorage, persist } from 'zustand/middleware';
import { getSecureToken, setSecureToken } from '@/lib/secureToken';
import { zustandStorage } from '@/lib/storage';
import { useCartStore } from '@/stores/cartStore';
import type { CustomerUser, TenantConfig } from '@/types/storefront';

export interface TenantSuspensionInfo {
  reason: string | null;
  tenantName: string | null;
}

interface SessionState {
  tenantSlug: string | null;
  tenantConfig: TenantConfig | null;
  tenantSuspended: TenantSuspensionInfo | null;
  user: CustomerUser | null;
  token: string | null;
  hydrated: boolean;
  hydrateSession: () => Promise<void>;
  setTenantSlug: (slug: string | null) => void;
  setTenantConfig: (config: TenantConfig | null) => void;
  setTenantSuspended: (info: TenantSuspensionInfo | null) => void;
  clearTenantSuspended: () => void;
  setAuth: (user: CustomerUser, token: string) => Promise<void>;
  setUser: (user: CustomerUser | null) => void;
  clearAuth: () => Promise<void>;
  resetStore: () => Promise<void>;
}

const initialEnvSlug = process.env.EXPO_PUBLIC_TENANT_SLUG?.trim() || null;

export const useSessionStore = create<SessionState>()(
  persist(
    (set, get) => ({
      tenantSlug: initialEnvSlug,
      tenantConfig: null,
      tenantSuspended: null,
      user: null,
      token: null,
      hydrated: false,

      hydrateSession: async () => {
        const storedToken = await getSecureToken();
        const currentSlug = get().tenantSlug || initialEnvSlug;
        set({
          token: storedToken,
          tenantSlug: currentSlug,
          hydrated: true,
        });
      },

      setTenantSlug: (slug) => {
        const normalized = slug ? slug.trim().toLowerCase() : null;
        const previous = get().tenantSlug;
        if (normalized !== previous) {
          useCartStore.getState().clearAll();
          set({
            tenantSlug: normalized,
            tenantConfig: null,
            tenantSuspended: null,
          });
        }
      },

      setTenantConfig: (config) => {
        set({
          tenantConfig: config,
          tenantSuspended:
            config?.status === 'suspended'
              ? {
                  reason: config.suspension_reason ?? null,
                  tenantName: config.app_name ?? null,
                }
              : null,
        });
      },

      setTenantSuspended: (info) => {
        set({ tenantSuspended: info });
      },

      clearTenantSuspended: () => {
        set({ tenantSuspended: null });
      },

      setAuth: async (user, token) => {
        useCartStore.getState().clearAll();
        await setSecureToken(token);
        set({ user, token });
      },

      setUser: (user) => {
        set({ user });
      },

      clearAuth: async () => {
        useCartStore.getState().clearAll();
        await setSecureToken(null);
        set({ user: null, token: null });
      },

      resetStore: async () => {
        useCartStore.getState().clearAll();
        await setSecureToken(null);
        set({
          tenantSlug: null,
          tenantConfig: null,
          tenantSuspended: null,
          user: null,
          token: null,
        });
      },
    }),
    {
      name: 'tatbeky-session-store',
      storage: createJSONStorage(() => zustandStorage),
      partialize: (state) => ({
        tenantSlug: state.tenantSlug,
        tenantConfig: state.tenantConfig,
        user: state.user,
      }),
    },
  ),
);
