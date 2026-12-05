<?php

namespace App\Http\Controllers\Api\V1\Storefront;

use App\Http\Controllers\Controller;
use App\Models\Tenant;
use App\Services\TenantConfigCache;
use App\Services\TenantContext;
use Illuminate\Http\JsonResponse;

class StorefrontConfigController extends Controller
{
    public function __construct(private readonly TenantConfigCache $configCache) {}

    public function show(): JsonResponse
    {
        /** @var Tenant $tenant */
        $tenant = TenantContext::current()->tenant();

        return response()->json([
            'data' => $this->configCache->get($tenant),
        ]);
    }
}
