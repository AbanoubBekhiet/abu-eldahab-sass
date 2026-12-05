<?php

namespace App\Http\Resources;

use App\Http\Resources\Storefront\TenantConfigResource;
use App\Models\User;
use App\Services\TenantContext;
use Illuminate\Http\Request;
use Illuminate\Http\Resources\Json\JsonResource;

/** @mixin User */
class AuthUserResource extends JsonResource
{
    /**
     * @return array<string, mixed>
     */
    public function toArray(Request $request): array
    {
        $context = TenantContext::current();
        $activeTenant = $context->tenant() ?? $this->tenant;

        return [
            'id' => $this->id,
            'tenant_id' => $this->tenant_id,
            'name' => $this->name,
            'email' => $this->email,
            'phone' => $this->phone,
            'role' => $this->getRoleNames()->first(),
            'roles' => $this->getRoleNames()->values(),
            'permissions' => $this->getAllPermissions()->pluck('name')->values(),
            'status' => $this->status->value,
            'locale' => $this->locale,
            'impersonating' => $context->isImpersonating(),
            'impersonated_tenant_id' => $context->isImpersonating() ? $context->id() : null,
            'tenant' => $activeTenant !== null ? new TenantConfigResource($activeTenant->loadMissing('media')) : null,
        ];
    }
}
