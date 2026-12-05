<?php

namespace App\Policies;

use App\Models\Category;
use App\Models\User;
use App\Services\TenantContext;

class CategoryPolicy
{
    public function viewAny(User $user): bool
    {
        return $this->belongsToActiveMerchantTenant($user);
    }

    public function view(User $user, Category $category): bool
    {
        return $this->belongsToActiveMerchantTenant($user)
            && $category->tenant_id === TenantContext::current()->id();
    }

    public function create(User $user): bool
    {
        return $this->belongsToActiveMerchantTenant($user);
    }

    public function update(User $user, Category $category): bool
    {
        return $this->view($user, $category);
    }

    public function delete(User $user, Category $category): bool
    {
        return $this->view($user, $category);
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
