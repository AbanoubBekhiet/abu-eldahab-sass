<?php

namespace App\Policies;

use App\Models\Tenant;
use App\Models\User;

class TenantPolicy
{
    public function viewAny(User $user): bool
    {
        return $user->isSuperAdmin();
    }

    public function view(User $user, Tenant $tenant): bool
    {
        return $user->isSuperAdmin()
            || ($user->isMerchantStaff() && $user->tenant_id === $tenant->id);
    }

    public function create(User $user): bool
    {
        return $user->isSuperAdmin();
    }

    public function suspend(User $user, Tenant $tenant): bool
    {
        return $user->isSuperAdmin();
    }

    public function activate(User $user, Tenant $tenant): bool
    {
        return $user->isSuperAdmin();
    }

    public function impersonate(User $user, Tenant $tenant): bool
    {
        return $user->isSuperAdmin();
    }

    public function updateBranding(User $user, Tenant $tenant): bool
    {
        return $user->isSuperAdmin()
            || ($user->isMerchantAdmin() && $user->tenant_id === $tenant->id);
    }
}
