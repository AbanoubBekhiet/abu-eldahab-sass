export const queryKeys = {
  auth: {
    me: ['auth', 'me'] as const,
  },
  merchant: {
    all: ['merchant'] as const,
    overview: ['merchant', 'overview'] as const,
    settings: ['merchant', 'settings'] as const,
    notifications: ['merchant', 'notifications'] as const,
    categories: (params?: Record<string, unknown>) => ['merchant', 'categories', params] as const,
    products: (params?: Record<string, unknown>) => ['merchant', 'products', params] as const,
    product: (id: number | string) => ['merchant', 'products', id] as const,
    orders: (params?: Record<string, unknown>) => ['merchant', 'orders', params] as const,
    order: (id: number | string) => ['merchant', 'orders', id] as const,
    activeCarts: (params?: Record<string, unknown>) =>
      ['merchant', 'active-carts', params] as const,
    customers: (params?: Record<string, unknown>) => ['merchant', 'customers', params] as const,
    customer: (id: number | string) => ['merchant', 'customers', id] as const,
    customerOrders: (id: number | string) => ['merchant', 'customers', id, 'orders'] as const,
    staff: ['merchant', 'staff'] as const,
  },
  admin: {
    all: ['admin'] as const,
    overview: ['admin', 'overview'] as const,
    notifications: ['admin', 'notifications'] as const,
    tenants: (params?: Record<string, unknown>) => ['admin', 'tenants', params] as const,
    tenant: (id: number | string) => ['admin', 'tenants', id] as const,
    rentPayments: (params?: Record<string, unknown>) => ['admin', 'rent-payments', params] as const,
    orders: (params?: Record<string, unknown>) => ['admin', 'orders', params] as const,
    activeCarts: (params?: Record<string, unknown>) => ['admin', 'active-carts', params] as const,
    settings: ['admin', 'settings'] as const,
    auditLogs: (params?: Record<string, unknown>) => ['admin', 'audit-logs', params] as const,
  },
};
