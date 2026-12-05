<?php

namespace App\Policies;

use App\Models\Tenant;
use App\Models\User;
use App\Services\TenantContext;

class UserPolicy
{
    public function viewCustomer(User $actor, User $target): bool
    {
        $tenantId = TenantContext::current()->id();

        return $tenantId !== null
            && $this->canManageTenantUsers($actor, $tenantId)
            && $target->tenant_id === $tenantId
            && $target->isCustomer();
    }

    public function updateCustomerStatus(User $actor, User $target): bool
    {
        return $this->viewCustomer($actor, $target);
    }

    public function manageStaff(User $actor, ?User $target = null): bool
    {
        $tenantId = TenantContext::current()->id();

        if ($tenantId === null) {
            return false;
        }

        if (! ($actor->isMerchantAdmin() && $actor->tenant_id === $tenantId)
            && ! ($actor->isSuperAdmin() && TenantContext::current()->isImpersonating())) {
            return false;
        }

        if ($target !== null) {
            return $target->tenant_id === $tenantId && $target->hasRole('staff');
        }

        return true;
    }

    public function manageTenant(User $actor, Tenant $tenant): bool
    {
        return $actor->isSuperAdmin()
            || ($actor->isMerchantAdmin() && $actor->tenant_id === $tenant->id);
    }

    private function canManageTenantUsers(User $actor, int $tenantId): bool
    {
        if ($actor->isSuperAdmin() && TenantContext::current()->isImpersonating()) {
            return true;
        }

        return $actor->isMerchantStaff() && $actor->tenant_id === $tenantId;
    }
}
