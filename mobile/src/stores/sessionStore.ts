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

export interface MaintenanceModeState {
  active: boolean;
  message: string | null;
}

interface SessionState {
  tenantSlug: string | null;
  tenantConfig: TenantConfig | null;
  tenantSuspended: TenantSuspensionInfo | null;
  maintenanceMode: MaintenanceModeState;
  user: CustomerUser | null;
  token: string | null;
  originalAdminToken: string | null;
  hydrated: boolean;
  hydrateSession: () => Promise<void>;
  setTenantSlug: (slug: string | null) => void;
  setTenantConfig: (config: TenantConfig | null) => void;
  setTenantSuspended: (info: TenantSuspensionInfo | null) => void;
  clearTenantSuspended: () => void;
  setMaintenanceMode: (active: boolean, message?: string | null) => void;
  clearMaintenanceMode: () => void;
  setAuth: (user: CustomerUser, token: string) => Promise<void>;
  startImpersonation: (user: CustomerUser, impersonationToken: string) => Promise<void>;
  finishImpersonation: (adminUser: CustomerUser) => Promise<void>;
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
      maintenanceMode: { active: false, message: null },
      user: null,
      token: null,
      originalAdminToken: null,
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

      setMaintenanceMode: (active, message = null) => {
        set({ maintenanceMode: { active, message } });
      },

      clearMaintenanceMode: () => {
        set({ maintenanceMode: { active: false, message: null } });
      },

      setAuth: async (user, token) => {
        useCartStore.getState().clearAll();
        await setSecureToken(token);
        if (user.role === 'customer') {
          set({
            user,
            token,
            originalAdminToken: null,
            tenantConfig: user.tenant ?? get().tenantConfig,
            tenantSlug: user.tenant?.slug ?? get().tenantSlug,
          });
        } else {
          set({
            user,
            token,
            originalAdminToken: null,
            tenantSuspended:
              user.tenant?.status === 'suspended'
                ? {
                    reason: user.tenant.suspension_reason ?? null,
                    tenantName: user.tenant.app_name ?? null,
                  }
                : null,
          });
        }
      },

      startImpersonation: async (user, impersonationToken) => {
        const currentToken = get().originalAdminToken ?? get().token;
        await setSecureToken(impersonationToken);
        set({
          user,
          token: impersonationToken,
          originalAdminToken: currentToken,
          tenantSuspended: null,
        });
      },

      finishImpersonation: async (adminUser) => {
        const restoreToken = get().originalAdminToken;
        if (restoreToken) {
          await setSecureToken(restoreToken);
          set({
            user: adminUser,
            token: restoreToken,
            originalAdminToken: null,
            tenantSuspended: null,
          });
        } else {
          await setSecureToken(null);
          set({
            user: null,
            token: null,
            originalAdminToken: null,
            tenantSuspended: null,
          });
        }
      },

      setUser: (user) => {
        set({
          user,
          tenantSuspended:
            user && user.role !== 'customer' && user.tenant?.status === 'suspended'
              ? {
                  reason: user.tenant.suspension_reason ?? null,
                  tenantName: user.tenant.app_name ?? null,
                }
              : get().tenantSuspended,
        });
      },

      clearAuth: async () => {
        useCartStore.getState().clearAll();
        await setSecureToken(null);
        set({
          tenantSlug: null,
          tenantConfig: null,
          tenantSuspended: null,
          user: null,
          token: null,
          originalAdminToken: null,
        });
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
          originalAdminToken: null,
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
        originalAdminToken: state.originalAdminToken,
      }),
    },
  ),
);
