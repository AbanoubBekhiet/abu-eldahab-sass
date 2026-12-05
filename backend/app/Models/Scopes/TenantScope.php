<?php

namespace App\Models\Scopes;

use App\Models\User;
use App\Services\TenantContext;
use Illuminate\Database\Eloquent\Builder;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Scope;

/** @implements Scope<Model> */
class TenantScope implements Scope
{
    /**
     * Apply tenant isolation to every query on tenant-owned models.
     *
     * @param  Builder<covariant Model>  $builder
     */
    public function apply(Builder $builder, Model $model): void
    {
        $context = TenantContext::current();

        if ($context->isBypassed()) {
            return;
        }

        $tenantId = $context->id();

        if ($tenantId === null && auth()->hasUser()) {
            $user = auth()->user();
            if ($user instanceof User && $user->tenant_id !== null) {
                $tenantId = $user->tenant_id;
            }
        }

        if ($tenantId !== null) {
            $builder->where($model->qualifyColumn('tenant_id'), '=', $tenantId);

            return;
        }

        // Fail closed during HTTP requests if no tenant context or explicit bypass is active.
        if (app()->bound('request') && request()->route() !== null) {
            $builder->whereRaw('1 = 0');
        }
    }
}
