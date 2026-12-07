import type { AuthUser } from '@/types/storefront';

export type PostLoginRoute =
  | '/admin'
  | '/merchant/onboarding'
  | '/merchant'
  | '/(tabs)';

export function resolvePostLoginRoute(user: Pick<AuthUser, 'role' | 'impersonating' | 'tenant'>): PostLoginRoute {
  if (user.role === 'super_admin' && !user.impersonating) {
    return '/admin';
  }

  if (user.role === 'merchant_admin' || user.role === 'staff' || user.impersonating) {
    if (user.tenant && !user.tenant.onboarded_at) {
      return '/merchant/onboarding';
    }
    return '/merchant';
  }

  return '/(tabs)';
}
