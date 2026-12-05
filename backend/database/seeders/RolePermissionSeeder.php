<?php

namespace Database\Seeders;

use App\Enums\UserRole;
use Illuminate\Database\Seeder;
use Spatie\Permission\Models\Permission;
use Spatie\Permission\Models\Role;
use Spatie\Permission\PermissionRegistrar;

class RolePermissionSeeder extends Seeder
{
    public function run(): void
    {
        app(PermissionRegistrar::class)->forgetCachedPermissions();

        $permissions = [
            'tenants.manage',
            'tenants.impersonate',
            'platform.settings',
            'platform.oversight',
            'store.onboarding',
            'store.settings',
            'categories.manage',
            'products.manage',
            'orders.manage',
            'carts.view',
            'customers.manage',
            'staff.manage',
            'storefront.shop',
        ];

        foreach ($permissions as $permission) {
            Permission::findOrCreate($permission, 'web');
        }

        $superAdmin = Role::findOrCreate(UserRole::SuperAdmin->value, 'web');
        $superAdmin->syncPermissions($permissions);

        $merchantAdmin = Role::findOrCreate(UserRole::MerchantAdmin->value, 'web');
        $merchantAdmin->syncPermissions([
            'store.onboarding',
            'store.settings',
            'categories.manage',
            'products.manage',
            'orders.manage',
            'carts.view',
            'customers.manage',
            'staff.manage',
        ]);

        $staff = Role::findOrCreate(UserRole::Staff->value, 'web');
        $staff->syncPermissions([
            'categories.manage',
            'products.manage',
            'orders.manage',
            'carts.view',
            'customers.manage',
        ]);

        $customer = Role::findOrCreate(UserRole::Customer->value, 'web');
        $customer->syncPermissions(['storefront.shop']);
    }
}
