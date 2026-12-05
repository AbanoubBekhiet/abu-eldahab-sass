<?php

namespace App\Http\Middleware;

use App\Services\TenantContext;
use Closure;
use Illuminate\Http\Request;
use Symfony\Component\HttpFoundation\Response;

class EnsureMerchantOnboarded
{
    public function handle(Request $request, Closure $next): Response
    {
        $tenant = TenantContext::current()->tenant();

        if ($tenant === null || ! $tenant->isOnboarded()) {
            return response()->json([
                'message' => 'Store onboarding must be completed before managing store resources.',
                'code' => 'ONBOARDING_REQUIRED',
            ], 409);
        }

        return $next($request);
    }
}
