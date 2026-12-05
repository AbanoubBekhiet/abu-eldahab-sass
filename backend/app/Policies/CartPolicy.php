<?php

namespace App\Policies;

use App\Models\Cart;
use App\Models\User;
use App\Services\TenantContext;

class CartPolicy
{
    public function view(User $user, Cart $cart): bool
    {
        if ($user->isSuperAdmin()) {
            if (TenantContext::current()->isImpersonating()) {
                return $cart->tenant_id === TenantContext::current()->id();
            }

            return true;
        }

        $tenantId = TenantContext::current()->id();
        if ($tenantId === null || $cart->tenant_id !== $tenantId) {
            return false;
        }

        if ($user->isMerchantStaff() && $user->tenant_id === $tenantId) {
            return true;
        }

        return $user->isCustomer() && $cart->user_id === $user->id;
    }
}
