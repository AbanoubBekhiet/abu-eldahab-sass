import { Suspense, type ReactNode } from 'react';
import { Navigate } from 'react-router-dom';
import { PageSkeleton } from '@/components/ui';
import { resolveHomeRoute, useAuthMe } from '@/features/auth/hooks/useAuth';
import type { UserRole } from '@/types/api';

export function RouteSuspense({ children }: { children: ReactNode }) {
  return (
    <Suspense
      fallback={
        <div className="min-h-screen bg-surface p-6">
          <PageSkeleton />
        </div>
      }
    >
      {children}
    </Suspense>
  );
}

export function GuestOnlyRoute({ children }: { children: ReactNode }) {
  const { data: user, isLoading } = useAuthMe();

  if (isLoading) {
    return (
      <div className="min-h-screen bg-surface p-6">
        <PageSkeleton />
      </div>
    );
  }

  if (user) {
    return <Navigate to={resolveHomeRoute(user)} replace />;
  }

  return <>{children}</>;
}

export function HomeRedirect() {
  const { data: user, isLoading } = useAuthMe();

  if (isLoading) {
    return (
      <div className="min-h-screen bg-surface p-6">
        <PageSkeleton />
      </div>
    );
  }

  if (!user) {
    return <Navigate to="/login" replace />;
  }

  return <Navigate to={resolveHomeRoute(user)} replace />;
}

export function ProtectedRoute({
  children,
  portal,
  allowedRoles,
  requireOnboarded = false,
}: {
  children: ReactNode;
  portal: 'admin' | 'merchant';
  allowedRoles: UserRole[];
  requireOnboarded?: boolean;
}) {
  const { data: user, isLoading } = useAuthMe();

  if (isLoading) {
    return (
      <div className="min-h-screen bg-surface p-6">
        <PageSkeleton />
      </div>
    );
  }

  if (!user) {
    return <Navigate to="/login" replace />;
  }

  if (portal === 'admin') {
    if (user.role !== 'super_admin' || user.impersonating) {
      return <Navigate to={resolveHomeRoute(user)} replace />;
    }
    return <>{children}</>;
  }

  // Merchant portal
  const isMerchantActor =
    (user.role === 'super_admin' && user.impersonating) || allowedRoles.includes(user.role);

  if (!isMerchantActor) {
    return <Navigate to={resolveHomeRoute(user)} replace />;
  }

  if (requireOnboarded && !user.tenant?.onboarded_at) {
    return <Navigate to="/merchant/onboarding" replace />;
  }

  return <>{children}</>;
}
