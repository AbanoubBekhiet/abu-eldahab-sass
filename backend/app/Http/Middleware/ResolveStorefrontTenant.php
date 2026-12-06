<?php

namespace App\Http\Middleware;

use App\Models\Tenant;
use App\Models\User;
use App\Services\TenantContext;
use Closure;
use Illuminate\Http\Request;
use Symfony\Component\HttpFoundation\Response;

class ResolveStorefrontTenant
{
    public function handle(Request $request, Closure $next): Response
    {
        $tenantUuid = $request->header('X-Tenant-ID');
        $tenantSlug = $request->header('X-Tenant-Slug') ?? $request->query('tenant');

        if (empty($tenantUuid) && empty($tenantSlug)) {
            return response()->json([
                'message' => 'Tenant identifier header (X-Tenant-ID or X-Tenant-Slug) is required.',
            ], 400);
        }

        $tenant = Tenant::query()
            ->when(
                is_string($tenantUuid) && $tenantUuid !== '',
                fn ($query) => $query->where('uuid', $tenantUuid),
                fn ($query) => $query->where('slug', is_string($tenantSlug) ? $tenantSlug : '')
            )
            ->first();

        if ($tenant === null) {
            return response()->json(['message' => 'Store not found.'], 404);
        }

        if ($tenant->isSuspended()) {
            return response()->json([
                'message' => 'هذه المنصة متوقفة حالياً. يرجى التواصل مع الإدارة.',
                'code' => 'TENANT_SUSPENDED',
                'tenant_name' => $tenant->app_name,
                'suspension_reason' => $tenant->suspension_reason,
            ], 403);
        }

        if (! $tenant->isActive()) {
            return response()->json(['message' => 'This store is not active yet.'], 403);
        }

        $requiresAuth = in_array('auth:sanctum', $request->route()?->gatherMiddleware() ?? [], true);
        if ($requiresAuth || $request->bearerToken() !== null) {
            $user = $request->user('sanctum');
            if ($user instanceof User) {
                if (! $user->isActive() || ! $user->isCustomer() || $user->tenant_id !== $tenant->id) {
                    return response()->json([
                        'message' => 'Forbidden: account does not belong to this store.',
                    ], 403);
                }
            }
        }

        TenantContext::current()->setTenant($tenant);

        return $next($request);
    }
}
