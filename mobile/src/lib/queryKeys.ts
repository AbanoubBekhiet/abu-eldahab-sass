export const queryKeys = {
  publicStores: ['public', 'stores'] as const,
  config: (tenantSlug: string | null) => ['storefront', 'config', tenantSlug] as const,
  categories: (tenantSlug: string | null) => ['storefront', 'categories', tenantSlug] as const,
  products: (tenantSlug: string | null, params?: Record<string, unknown>) =>
    ['storefront', 'products', tenantSlug, params] as const,
  product: (tenantSlug: string | null, productId: number | string) =>
    ['storefront', 'product', tenantSlug, productId] as const,
  profile: (tenantSlug: string | null) => ['storefront', 'profile', tenantSlug] as const,
  cart: (tenantSlug: string | null) => ['storefront', 'cart', tenantSlug] as const,
  orders: (tenantSlug: string | null, group: 'active' | 'past' | 'all' = 'all') =>
    ['storefront', 'orders', tenantSlug, group] as const,
  order: (tenantSlug: string | null, orderId: number | string) =>
    ['storefront', 'order', tenantSlug, orderId] as const,
  addresses: (tenantSlug: string | null) => ['storefront', 'addresses', tenantSlug] as const,
  favorites: (tenantSlug: string | null) => ['storefront', 'favorites', tenantSlug] as const,
  notifications: (tenantSlug: string | null) =>
    ['storefront', 'notifications', tenantSlug] as const,
};
