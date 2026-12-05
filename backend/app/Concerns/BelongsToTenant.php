<?php

namespace App\Concerns;

use App\Models\Scopes\TenantScope;
use App\Models\Tenant;
use App\Models\User;
use App\Services\TenantContext;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;
use RuntimeException;

/**
 * Enforces single-database tenant isolation via global scope and automatic tenant_id assignment.
 *
 * @property int $tenant_id
 */
trait BelongsToTenant
{
    public static function bootBelongsToTenant(): void
    {
        static::addGlobalScope(new TenantScope);

        static::creating(function (Model $model): void {
            /** @var int|null $existingTenantId */
            $existingTenantId = $model->getAttribute('tenant_id');

            if ($existingTenantId === null) {
                $resolvedTenantId = TenantContext::current()->id();

                if ($resolvedTenantId === null && auth()->hasUser()) {
                    $user = auth()->user();
                    if ($user instanceof User && $user->tenant_id !== null) {
                        $resolvedTenantId = $user->tenant_id;
                    }
                }

                if ($resolvedTenantId === null) {
                    throw new RuntimeException(sprintf(
                        'Cannot create tenant-owned model [%s] without an active tenant_id.',
                        $model::class
                    ));
                }

                $model->setAttribute('tenant_id', $resolvedTenantId);
            }
        });
    }

    /**
     * @return BelongsTo<Tenant, $this>
     */
    public function tenant(): BelongsTo
    {
        return $this->belongsTo(Tenant::class);
    }
}
