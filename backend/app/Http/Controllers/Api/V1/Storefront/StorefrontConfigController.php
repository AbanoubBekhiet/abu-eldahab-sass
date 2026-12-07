<?php

namespace App\Http\Controllers\Api\V1\Storefront;

use App\Enums\TenantStatus;
use App\Http\Controllers\Controller;
use App\Http\Resources\Storefront\TenantConfigResource;
use App\Models\PlatformSetting;
use App\Models\Tenant;
use App\Services\TenantConfigCache;
use App\Services\TenantContext;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Resources\Json\AnonymousResourceCollection;

class StorefrontConfigController extends Controller
{
    public function __construct(private readonly TenantConfigCache $configCache) {}

    public function maintenanceStatus(): JsonResponse
    {
        return response()->json([
            'data' => [
                'maintenance_mode' => (bool) PlatformSetting::getValue('maintenance_mode', false),
            ],
        ]);
    }

    public function stores(): AnonymousResourceCollection
    {
        $tenants = Tenant::query()
            ->where('status', TenantStatus::Active)
            ->whereNotNull('onboarded_at')
            ->with('media')
            ->orderBy('app_name')
            ->get();

        return TenantConfigResource::collection($tenants);
    }

    public function show(): JsonResponse
    {
        /** @var Tenant $tenant */
        $tenant = TenantContext::current()->tenant();

        return response()->json([
            'data' => $this->configCache->get($tenant, request()),
        ]);
    }
}
