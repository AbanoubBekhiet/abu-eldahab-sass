<?php

namespace App\Services;

use App\Http\Resources\Storefront\TenantConfigResource;
use App\Models\Tenant;
use App\Support\MediaUrl;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Cache;

class TenantConfigCache
{
    private const TTL_SECONDS = 3600;

    /**
     * Return cached storefront branding/config payload for a tenant,
     * with media URLs rebased to the active request origin.
     *
     * @return array<string, mixed>
     */
    public function get(Tenant $tenant, ?Request $request = null): array
    {
        $cached = Cache::remember(
            $this->key($tenant->id),
            self::TTL_SECONDS,
            fn (): array => (new TenantConfigResource($tenant->loadMissing('media')))->resolve()
        );

        foreach (['logo_url', 'logo_thumb_url', 'app_icon_url'] as $field) {
            if (isset($cached[$field]) && is_string($cached[$field])) {
                $cached[$field] = MediaUrl::rebase($cached[$field], $request);
            }
        }

        return $cached;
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
