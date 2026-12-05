<?php

namespace App\Services;

use App\Http\Resources\Storefront\TenantConfigResource;
use App\Models\Tenant;
use Illuminate\Support\Facades\Cache;

class TenantConfigCache
{
    private const TTL_SECONDS = 3600;

    /**
     * Return cached storefront branding/config payload for a tenant.
     *
     * @return array<string, mixed>
     */
    public function get(Tenant $tenant): array
    {
        return Cache::remember(
            $this->key($tenant->id),
            self::TTL_SECONDS,
            fn (): array => (new TenantConfigResource($tenant->loadMissing('media')))->resolve()
        );
    }

    public function forget(Tenant $tenant): void
    {
        Cache::forget($this->key($tenant->id));
    }

    private function key(int $tenantId): string
    {
        return "tenant_config:{$tenantId}";
    }
}
