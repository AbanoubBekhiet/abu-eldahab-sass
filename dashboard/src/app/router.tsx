import { createBrowserRouter } from 'react-router-dom';
import { GuestOnlyRoute, HomeRedirect, ProtectedRoute, RouteSuspense } from './guards';
import {
  AdminActiveCartsPage,
  AdminAuditLogsPage,
  AdminOrdersPage,
  AdminOverviewPage,
  AdminRentPaymentsPage,
  AdminSettingsPage,
  AdminTenantProfilePage,
  AdminTenantsPage,
  LoginPage,
  MerchantActiveCartsPage,
  MerchantCategoriesPage,
  MerchantCustomersPage,
  MerchantOnboardingPage,
  MerchantOrdersPage,
  MerchantOverviewPage,
  MerchantProductsPage,
  MerchantSettingsPage,
  MerchantStaffPage,
} from './lazyPages';

export const router = createBrowserRouter([
  {
    path: '/',
    element: <HomeRedirect />,
  },
  {
    path: '/login',
    element: (
      <RouteSuspense>
        <GuestOnlyRoute>
          <LoginPage />
        </GuestOnlyRoute>
      </RouteSuspense>
    ),
  },
  // Merchant Portal Routes
  {
    path: '/merchant/onboarding',
    element: (
      <RouteSuspense>
        <ProtectedRoute portal="merchant" allowedRoles={['merchant_admin']}>
          <MerchantOnboardingPage />
        </ProtectedRoute>
      </RouteSuspense>
    ),
  },
  {
    path: '/merchant',
    element: (
      <RouteSuspense>
        <ProtectedRoute
          portal="merchant"
          allowedRoles={['merchant_admin', 'staff']}
          requireOnboarded
        >
          <MerchantOverviewPage />
        </ProtectedRoute>
      </RouteSuspense>
    ),
  },
  {
    path: '/merchant/categories',
    element: (
      <RouteSuspense>
        <ProtectedRoute
          portal="merchant"
          allowedRoles={['merchant_admin', 'staff']}
          requireOnboarded
        >
          <MerchantCategoriesPage />
        </ProtectedRoute>
      </RouteSuspense>
    ),
  },
  {
    path: '/merchant/products',
    element: (
      <RouteSuspense>
        <ProtectedRoute
          portal="merchant"
          allowedRoles={['merchant_admin', 'staff']}
          requireOnboarded
        >
          <MerchantProductsPage />
        </ProtectedRoute>
      </RouteSuspense>
    ),
  },
  {
    path: '/merchant/orders',
    element: (
      <RouteSuspense>
        <ProtectedRoute
          portal="merchant"
          allowedRoles={['merchant_admin', 'staff']}
          requireOnboarded
        >
          <MerchantOrdersPage />
        </ProtectedRoute>
      </RouteSuspense>
    ),
  },
  {
    path: '/merchant/active-carts',
    element: (
      <RouteSuspense>
        <ProtectedRoute
          portal="merchant"
          allowedRoles={['merchant_admin', 'staff']}
          requireOnboarded
        >
          <MerchantActiveCartsPage />
        </ProtectedRoute>
      </RouteSuspense>
    ),
  },
  {
    path: '/merchant/customers',
    element: (
      <RouteSuspense>
        <ProtectedRoute
          portal="merchant"
          allowedRoles={['merchant_admin', 'staff']}
          requireOnboarded
        >
          <MerchantCustomersPage />
        </ProtectedRoute>
      </RouteSuspense>
    ),
  },
  {
    path: '/merchant/staff',
    element: (
      <RouteSuspense>
        <ProtectedRoute portal="merchant" allowedRoles={['merchant_admin']} requireOnboarded>
          <MerchantStaffPage />
        </ProtectedRoute>
      </RouteSuspense>
    ),
  },
  {
    path: '/merchant/settings',
    element: (
      <RouteSuspense>
        <ProtectedRoute portal="merchant" allowedRoles={['merchant_admin']}>
          <MerchantSettingsPage />
        </ProtectedRoute>
      </RouteSuspense>
    ),
  },
  // Super Admin Portal Routes
  {
    path: '/admin',
    element: (
      <RouteSuspense>
        <ProtectedRoute portal="admin" allowedRoles={['super_admin']}>
          <AdminOverviewPage />
        </ProtectedRoute>
      </RouteSuspense>
    ),
  },
  {
    path: '/admin/tenants',
    element: (
      <RouteSuspense>
        <ProtectedRoute portal="admin" allowedRoles={['super_admin']}>
          <AdminTenantsPage />
        </ProtectedRoute>
      </RouteSuspense>
    ),
  },
  {
    path: '/admin/tenants/:id',
    element: (
      <RouteSuspense>
        <ProtectedRoute portal="admin" allowedRoles={['super_admin']}>
          <AdminTenantProfilePage />
        </ProtectedRoute>
      </RouteSuspense>
    ),
  },
  {
    path: '/admin/rent-payments',
    element: (
      <RouteSuspense>
        <ProtectedRoute portal="admin" allowedRoles={['super_admin']}>
          <AdminRentPaymentsPage />
        </ProtectedRoute>
      </RouteSuspense>
    ),
  },
  {
    path: '/admin/orders',
    element: (
      <RouteSuspense>
        <ProtectedRoute portal="admin" allowedRoles={['super_admin']}>
          <AdminOrdersPage />
        </ProtectedRoute>
      </RouteSuspense>
    ),
  },
  {
    path: '/admin/active-carts',
    element: (
      <RouteSuspense>
        <ProtectedRoute portal="admin" allowedRoles={['super_admin']}>
          <AdminActiveCartsPage />
        </ProtectedRoute>
      </RouteSuspense>
    ),
  },
  {
    path: '/admin/audit-logs',
    element: (
      <RouteSuspense>
        <ProtectedRoute portal="admin" allowedRoles={['super_admin']}>
          <AdminAuditLogsPage />
        </ProtectedRoute>
      </RouteSuspense>
    ),
  },
  {
    path: '/admin/settings',
    element: (
      <RouteSuspense>
        <ProtectedRoute portal="admin" allowedRoles={['super_admin']}>
          <AdminSettingsPage />
        </ProtectedRoute>
      </RouteSuspense>
    ),
  },
  {
    path: '*',
    element: <HomeRedirect />,
  },
]);
