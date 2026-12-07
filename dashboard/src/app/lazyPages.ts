import { lazy } from 'react';

export const LoginPage = lazy(() =>
  import('@/features/auth/pages/LoginPage').then((m) => ({ default: m.LoginPage })),
);

export const MerchantOnboardingPage = lazy(() =>
  import('@/features/merchant/pages/MerchantOnboardingPage').then((m) => ({
    default: m.MerchantOnboardingPage,
  })),
);

export const MerchantOverviewPage = lazy(() =>
  import('@/features/merchant/pages/MerchantOverviewPage').then((m) => ({
    default: m.MerchantOverviewPage,
  })),
);

export const MerchantCategoriesPage = lazy(() =>
  import('@/features/merchant/pages/MerchantCategoriesPage').then((m) => ({
    default: m.MerchantCategoriesPage,
  })),
);

export const MerchantProductsPage = lazy(() =>
  import('@/features/merchant/pages/MerchantProductsPage').then((m) => ({
    default: m.MerchantProductsPage,
  })),
);

export const MerchantOrdersPage = lazy(() =>
  import('@/features/merchant/pages/MerchantOrdersPage').then((m) => ({
    default: m.MerchantOrdersPage,
  })),
);

export const MerchantActiveCartsPage = lazy(() =>
  import('@/features/merchant/pages/MerchantActiveCartsPage').then((m) => ({
    default: m.MerchantActiveCartsPage,
  })),
);

export const MerchantCustomersPage = lazy(() =>
  import('@/features/merchant/pages/MerchantCustomersPage').then((m) => ({
    default: m.MerchantCustomersPage,
  })),
);

export const MerchantStaffPage = lazy(() =>
  import('@/features/merchant/pages/MerchantStaffPage').then((m) => ({
    default: m.MerchantStaffPage,
  })),
);

export const MerchantSettingsPage = lazy(() =>
  import('@/features/merchant/pages/MerchantSettingsPage').then((m) => ({
    default: m.MerchantSettingsPage,
  })),
);

export const AdminOverviewPage = lazy(() =>
  import('@/features/admin/pages/AdminOverviewPage').then((m) => ({
    default: m.AdminOverviewPage,
  })),
);

export const AdminTenantsPage = lazy(() =>
  import('@/features/admin/pages/AdminTenantsPage').then((m) => ({
    default: m.AdminTenantsPage,
  })),
);

export const AdminTenantProfilePage = lazy(() =>
  import('@/features/admin/pages/AdminTenantProfilePage').then((m) => ({
    default: m.AdminTenantProfilePage,
  })),
);

export const AdminRentPaymentsPage = lazy(() =>
  import('@/features/admin/pages/AdminRentPaymentsPage').then((m) => ({
    default: m.AdminRentPaymentsPage,
  })),
);

export const AdminOrdersPage = lazy(() =>
  import('@/features/admin/pages/AdminOrdersPage').then((m) => ({
    default: m.AdminOrdersPage,
  })),
);

export const AdminActiveCartsPage = lazy(() =>
  import('@/features/admin/pages/AdminActiveCartsPage').then((m) => ({
    default: m.AdminActiveCartsPage,
  })),
);

export const AdminAuditLogsPage = lazy(() =>
  import('@/features/admin/pages/AdminAuditLogsPage').then((m) => ({
    default: m.AdminAuditLogsPage,
  })),
);

export const AdminSettingsPage = lazy(() =>
  import('@/features/admin/pages/AdminSettingsPage').then((m) => ({
    default: m.AdminSettingsPage,
  })),
);
