<?php

namespace App\Http\Controllers\Api\V1\Merchant;

use App\Http\Controllers\Controller;
use App\Http\Requests\Merchant\UpdateSettingsRequest;
use App\Http\Resources\Storefront\TenantConfigResource;
use App\Models\Tenant;
use App\Services\AuditLogger;
use App\Services\TenantConfigCache;
use App\Services\TenantContext;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;

class MerchantSettingsController extends Controller
{
    public function __construct(
        private readonly TenantConfigCache $configCache,
        private readonly AuditLogger $auditLogger,
    ) {}

    public function show(): JsonResponse
    {
        /** @var Tenant $tenant */
        $tenant = TenantContext::current()->tenant();

        return response()->json([
            'data' => new TenantConfigResource($tenant->load('media')),
        ]);
    }

    public function update(UpdateSettingsRequest $request): JsonResponse
    {
        /** @var Tenant $tenant */
        $tenant = TenantContext::current()->tenant();
        $validated = $request->validated();

        if (array_key_exists('delivery_areas', $validated)) {
            $areas = Tenant::normalizeDeliveryAreas($validated['delivery_areas']);
            $validated['delivery_areas'] = $areas;
            if (! array_key_exists('delivery_area', $validated) && $areas !== []) {
                $validated['delivery_area'] = implode('، ', $areas);
            }
        }

        $tenant->update($validated);

        $fresh = $tenant->fresh('media') ?? $tenant;
        $this->configCache->forget($fresh);

        if (TenantContext::current()->isImpersonating()) {
            $this->auditLogger->log('merchant.settings_updated', $request->user(), $fresh, $fresh->id, [], $request);
        }

        return response()->json([
            'data' => new TenantConfigResource($fresh),
        ]);
    }

    public function uploadLogo(Request $request): JsonResponse
    {
        $user = $request->user();
        if ($user === null || (! $user->isMerchantAdmin() && ! $user->isSuperAdmin())) {
            abort(403, 'Merchant Admin access required.');
        }

        $request->validate([
            'logo' => ['required', 'image', 'mimes:jpeg,png,webp', 'max:5120'],
        ]);

        /** @var Tenant $tenant */
        $tenant = TenantContext::current()->tenant();
        $tenant->addMediaFromRequest('logo')->toMediaCollection('logo');

        $fresh = $tenant->fresh('media') ?? $tenant;
        $this->configCache->forget($fresh);

        return response()->json([
            'data' => new TenantConfigResource($fresh),
        ]);
    }
}
