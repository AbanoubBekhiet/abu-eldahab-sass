<?php

namespace App\Http\Middleware;

use App\Enums\UserRole;
use App\Models\Tenant;
use App\Models\User;
use App\Services\TenantContext;
use Closure;
use Illuminate\Http\Request;
use Laravel\Sanctum\PersonalAccessToken;
use Symfony\Component\HttpFoundation\Response;

class ResolveAuthenticatedTenant
{
    public function handle(Request $request, Closure $next): Response
    {
        $user = $request->user();

        if (! $user instanceof User || ! $user->isActive()) {
            return response()->json(['message' => 'Unauthenticated or account suspended.'], 401);
        }

        $context = TenantContext::current();

        // Check audited Super Admin impersonation (session or scoped impersonation token).
        if ($user->isSuperAdmin()) {
            $impersonatedTenantId = $this->resolveImpersonatedTenantId($request, $user);

            if ($impersonatedTenantId === null) {
                return response()->json([
                    'message' => 'Merchant tenant context required. Start impersonating a merchant first.',
                ], 403);
            }

            $tenant = Tenant::query()->find($impersonatedTenantId);
            if ($tenant === null) {
                return response()->json(['message' => 'Impersonated tenant no longer exists.'], 404);
            }

            $context->setTenant($tenant, $user->id);

            return $next($request);
        }

        if (! $user->hasAnyRole([UserRole::MerchantAdmin->value, UserRole::Staff->value])) {
            return response()->json(['message' => 'Forbidden: merchant portal access required.'], 403);
        }

        if ($user->tenant_id === null) {
            return response()->json(['message' => 'User is not assigned to any merchant tenant.'], 403);
        }

        $tenant = Tenant::query()->find($user->tenant_id);
        if ($tenant === null) {
            return response()->json(['message' => 'Tenant not found.'], 404);
        }

        if ($tenant->isSuspended()) {
            return response()->json([
                'message' => 'هذه المنصة متوقفة حالياً. يرجى التواصل مع إدارة المنصة.',
                'code' => 'TENANT_SUSPENDED',
                'suspension_reason' => $tenant->suspension_reason,
            ], 403);
        }

        $context->setTenant($tenant);

        return $next($request);
    }

    private function resolveImpersonatedTenantId(Request $request, User $user): ?int
    {
        $bearer = $request->bearerToken();
        if (is_string($bearer) && $bearer !== '') {
            $token = PersonalAccessToken::findToken($bearer);
            if ($token !== null && $token->tokenable_id === $user->id && is_array($token->abilities)) {
                foreach ($token->abilities as $ability) {
                    if (is_string($ability) && str_starts_with($ability, 'impersonate:tenant:')) {
                        $id = (int) substr($ability, strlen('impersonate:tenant:'));

                        return $id > 0 ? $id : null;
                    }
                }
            }
        }

        if ($request->hasSession()) {
            $sessionTenantId = $request->session()->get('impersonated_tenant_id');
            if (is_numeric($sessionTenantId) && (int) $sessionTenantId > 0) {
                return (int) $sessionTenantId;
            }
        }

        return null;
    }
}
