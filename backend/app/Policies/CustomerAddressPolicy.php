<?php

namespace App\Policies;

use App\Models\CustomerAddress;
use App\Models\User;
use App\Services\TenantContext;

class CustomerAddressPolicy
{
    public function view(User $user, CustomerAddress $address): bool
    {
        return $this->owns($user, $address);
    }

    public function update(User $user, CustomerAddress $address): bool
    {
        return $this->owns($user, $address);
    }

    public function delete(User $user, CustomerAddress $address): bool
    {
        return $this->owns($user, $address);
    }

    private function owns(User $user, CustomerAddress $address): bool
    {
        $tenantId = TenantContext::current()->id();

        return $tenantId !== null
            && $user->isCustomer()
            && $user->tenant_id === $tenantId
            && $address->tenant_id === $tenantId
            && $address->user_id === $user->id;
    }
}
