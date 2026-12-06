import { create } from 'zustand';
import { createJSONStorage, persist } from 'zustand/middleware';
import { getSecureToken, setSecureToken } from '@/lib/secureToken';
import { zustandStorage } from '@/lib/storage';
import type { CustomerUser, TenantConfig } from '@/types/storefront';

interface SessionState {
  tenantSlug: string | null;
  tenantConfig: TenantConfig | null;
  user: CustomerUser | null;
  token: string | null;
  hydrated: boolean;
  hydrateSession: () => Promise<void>;
  setTenantSlug: (slug: string | null) => void;
  setTenantConfig: (config: TenantConfig | null) => void;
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
          set({
            tenantSlug: normalized,
            tenantConfig: null,
          });
        }
      },

      setTenantConfig: (config) => {
        set({ tenantConfig: config });
      },

      setAuth: async (user, token) => {
        await setSecureToken(token);
        set({ user, token });
      },

      setUser: (user) => {
        set({ user });
      },

      clearAuth: async () => {
        await setSecureToken(null);
        set({ user: null, token: null });
      },

      resetStore: async () => {
        await setSecureToken(null);
        set({
          tenantSlug: null,
          tenantConfig: null,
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
