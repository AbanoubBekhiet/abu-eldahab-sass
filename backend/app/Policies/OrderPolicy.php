<?php

namespace App\Policies;

use App\Models\Order;
use App\Models\User;
use App\Services\TenantContext;

class OrderPolicy
{
    public function viewAny(User $user): bool
    {
        return $user->isSuperAdmin() || $this->isMerchantStaffForTenant($user) || $user->isCustomer();
    }

    public function view(User $user, Order $order): bool
    {
        if ($user->isSuperAdmin()) {
            if (TenantContext::current()->isImpersonating()) {
                return $order->tenant_id === TenantContext::current()->id();
            }

            return true;
        }

        if ($this->isMerchantStaffForTenant($user)) {
            return $order->tenant_id === TenantContext::current()->id();
        }

        return $user->isCustomer()
            && $order->tenant_id === TenantContext::current()->id()
            && $order->user_id === $user->id;
    }

    public function updateStatus(User $user, Order $order): bool
    {
        $tenantId = TenantContext::current()->id();

        if ($tenantId === null || $order->tenant_id !== $tenantId) {
            return false;
        }

        if ($user->isSuperAdmin() && TenantContext::current()->isImpersonating()) {
            return true;
        }

        return $user->isMerchantStaff() && $user->tenant_id === $tenantId;
    }

    private function isMerchantStaffForTenant(User $user): bool
    {
        $tenantId = TenantContext::current()->id();

        return $tenantId !== null
            && $user->isMerchantStaff()
            && $user->tenant_id === $tenantId;
    }
}
