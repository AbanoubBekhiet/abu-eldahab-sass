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
  admin: {
    overview: ['admin', 'overview'] as const,
    notifications: ['admin', 'notifications'] as const,
    tenants: (params?: Record<string, unknown>) => ['admin', 'tenants', params] as const,
    tenant: (id: number | string) => ['admin', 'tenant', id] as const,
    rentPayments: (params?: Record<string, unknown>) =>
      ['admin', 'rent-payments', params] as const,
    orders: (params?: Record<string, unknown>) => ['admin', 'orders', params] as const,
    order: (id: number | string) => ['admin', 'order', id] as const,
    activeCarts: (params?: Record<string, unknown>) => ['admin', 'active-carts', params] as const,
    auditLogs: (params?: Record<string, unknown>) => ['admin', 'audit-logs', params] as const,
    settings: ['admin', 'settings'] as const,
  },
  merchant: {
    overview: (tenantId: number | null) => ['merchant', 'overview', tenantId] as const,
    notifications: (tenantId: number | null) => ['merchant', 'notifications', tenantId] as const,
    categories: (tenantId: number | null, search?: string) =>
      ['merchant', 'categories', tenantId, search] as const,
    products: (tenantId: number | null, params?: Record<string, unknown>) =>
      ['merchant', 'products', tenantId, params] as const,
    orders: (tenantId: number | null, params?: Record<string, unknown>) =>
      ['merchant', 'orders', tenantId, params] as const,
    order: (tenantId: number | null, id: number | string) =>
      ['merchant', 'order', tenantId, id] as const,
    activeCarts: (tenantId: number | null) => ['merchant', 'active-carts', tenantId] as const,
    customers: (tenantId: number | null, params?: Record<string, unknown>) =>
      ['merchant', 'customers', tenantId, params] as const,
    customer: (tenantId: number | null, id: number | string) =>
      ['merchant', 'customer', tenantId, id] as const,
    customerOrders: (tenantId: number | null, id: number | string) =>
      ['merchant', 'customer-orders', tenantId, id] as const,
    staff: (tenantId: number | null) => ['merchant', 'staff', tenantId] as const,
    settings: (tenantId: number | null) => ['merchant', 'settings', tenantId] as const,
  },
};
