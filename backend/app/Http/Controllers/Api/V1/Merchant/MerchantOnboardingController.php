<?php

namespace App\Http\Controllers\Api\V1\Merchant;

use App\Enums\TenantStatus;
use App\Http\Controllers\Controller;
use App\Http\Requests\Merchant\OnboardingRequest;
use App\Http\Resources\Storefront\TenantConfigResource;
use App\Models\Tenant;
use App\Services\AuditLogger;
use App\Services\TenantConfigCache;
use App\Services\TenantContext;
use Illuminate\Http\JsonResponse;
use Illuminate\Support\Facades\DB;

class MerchantOnboardingController extends Controller
{
    public function __construct(
        private readonly TenantConfigCache $configCache,
        private readonly AuditLogger $auditLogger,
    ) {}

    public function store(OnboardingRequest $request): JsonResponse
    {
        /** @var Tenant $tenant */
        $tenant = TenantContext::current()->tenant();
        $validated = $request->validated();

        DB::transaction(function () use ($tenant, $validated, $request): void {
            $tenant->update([
                'app_name' => $validated['app_name'],
                'app_name_en' => $validated['app_name_en'] ?? $tenant->app_name_en,
                'primary_color' => $validated['primary_color'],
                'secondary_color' => $validated['secondary_color'],
                'accent_color' => $validated['accent_color'],
                'phone' => $validated['phone'],
                'whatsapp' => $validated['whatsapp'] ?? null,
                'email' => $validated['email'],
                'address' => $validated['address'],
                'social_links' => $validated['social_links'] ?? null,
                'onboarded_at' => $tenant->onboarded_at ?? now(),
                'status' => $tenant->isSuspended() ? TenantStatus::Suspended : TenantStatus::Active,
            ]);

            if ($request->hasFile('logo')) {
                $tenant->addMediaFromRequest('logo')->toMediaCollection('logo');
            }
        });

        $fresh = $tenant->fresh('media') ?? $tenant;
        $this->configCache->forget($fresh);

        if (TenantContext::current()->isImpersonating()) {
            $this->auditLogger->log('merchant.onboarding_completed', $request->user(), $fresh, $fresh->id, [], $request);
        }

        return response()->json([
            'data' => new TenantConfigResource($fresh),
        ]);
    }
}
