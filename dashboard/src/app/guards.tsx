import { Suspense, type ReactNode } from 'react';
import { LogOut, ShieldAlert } from 'lucide-react';
import { Navigate } from 'react-router-dom';
import { Button, Card, PageSkeleton } from '@/components/ui';
import { resolveHomeRoute, useAuthMe, useLogoutMutation } from '@/features/auth/hooks/useAuth';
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

function TenantSuspendedNotice({ appName, reason }: { appName?: string; reason?: string | null }) {
  const logoutMutation = useLogoutMutation();

  return (
    <div className="min-h-screen bg-surface flex items-center justify-center p-6">
      <Card className="w-full max-w-md p-6 flex flex-col items-center text-center gap-4 border-error/40">
        <span className="w-14 h-14 rounded-2xl bg-error-container text-on-error-container flex items-center justify-center">
          <ShieldAlert className="w-7 h-7" aria-hidden="true" />
        </span>
        <div className="flex flex-col gap-1.5">
          <h1 className="font-headline text-headline-md text-on-surface">
            هذه المنصة موقوفة حالياً
          </h1>
          <p className="font-body text-body-md text-on-surface-muted leading-6">
            تم إيقاف متجر {appName ? `«${appName}»` : ''} مؤقتاً من قِبل إدارة المنصة ولا يمكن الوصول
            إلى لوحة التحكم حالياً.
          </p>
        </div>
        {reason ? (
          <div className="w-full rounded-md bg-error-container px-4 py-3 text-right font-body text-body-sm text-on-error-container">
            السبب: {reason}
          </div>
        ) : null}
        <Button
          type="button"
          variant="outline"
          className="w-full"
          isLoading={logoutMutation.isPending}
          onClick={() => logoutMutation.mutate()}
        >
          <LogOut className="w-4 h-4" aria-hidden="true" />
          <span>تسجيل الخروج</span>
        </Button>
      </Card>
    </div>
  );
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

  if (!user.impersonating && user.tenant?.status === 'suspended') {
    return (
      <TenantSuspendedNotice
        appName={user.tenant.app_name}
        reason={user.tenant.suspension_reason}
      />
    );
  }

  if (requireOnboarded && !user.tenant?.onboarded_at) {
    return <Navigate to="/merchant/onboarding" replace />;
  }

  return <>{children}</>;
}
