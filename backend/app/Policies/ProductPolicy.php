<?php

namespace App\Policies;

use App\Models\Product;
use App\Models\User;
use App\Services\TenantContext;

class ProductPolicy
{
    public function viewAny(User $user): bool
    {
        return $this->belongsToActiveMerchantTenant($user);
    }

    public function view(User $user, Product $product): bool
    {
        return $this->belongsToActiveMerchantTenant($user)
            && $product->tenant_id === TenantContext::current()->id();
    }

    public function create(User $user): bool
    {
        return $this->belongsToActiveMerchantTenant($user);
    }

    public function update(User $user, Product $product): bool
    {
        return $this->view($user, $product);
    }

    public function delete(User $user, Product $product): bool
    {
        return $this->view($user, $product);
    }

    private function belongsToActiveMerchantTenant(User $user): bool
    {
        $tenantId = TenantContext::current()->id();

        if ($tenantId === null) {
            return false;
        }

        if ($user->isSuperAdmin() && TenantContext::current()->isImpersonating()) {
            return true;
        }

        return $user->isMerchantStaff() && $user->tenant_id === $tenantId;
    }
}
