<?php

use App\Enums\TenantStatus;
use App\Enums\UserRole;
use App\Models\AuditLog;
use App\Models\Order;
use App\Models\Tenant;
use App\Models\User;
use Database\Seeders\RolePermissionSeeder;
use Laravel\Sanctum\Sanctum;

beforeEach(function (): void {
    $this->seed(RolePermissionSeeder::class);
});

it('forbids non-super-admins from accessing admin endpoints', function (): void {
    $tenant = Tenant::factory()->create();
    $merchant = User::factory()->create(['tenant_id' => $tenant->id]);
    $merchant->assignRole(UserRole::MerchantAdmin->value);

    Sanctum::actingAs($merchant);

    $this->getJson('/api/v1/admin/overview')->assertForbidden();
    $this->getJson('/api/v1/admin/tenants')->assertForbidden();
    $this->getJson('/api/v1/admin/orders')->assertForbidden();
    $this->getJson('/api/v1/admin/audit-logs')->assertForbidden();
});

it('allows super admin to suspend, activate, view cross-tenant orders, and impersonate with full audit logs', function (): void {
    $superAdmin = User::factory()->create(['tenant_id' => null, 'email' => 'owner@saas.test']);
    $superAdmin->assignRole(UserRole::SuperAdmin->value);

    $tenant = Tenant::factory()->create(['slug' => 'target-merchant']);
    $customer = User::factory()->create(['tenant_id' => $tenant->id]);
    $customer->assignRole(UserRole::Customer->value);

    Order::query()->create([
        'tenant_id' => $tenant->id,
        'user_id' => $customer->id,
        'order_number' => 'ORD-ADMIN-1',
        'subtotal' => 200,
        'delivery_fee' => 20,
        'discount_amount' => 0,
        'total' => 220,
        'shipping_address_snapshot' => ['area' => 'Smouha', 'street' => 'Fawzy Moaz'],
        'customer_name_snapshot' => $customer->name,
        'placed_at' => now(),
    ]);

    Sanctum::actingAs($superAdmin);

    // Cross-tenant read-only orders
    $this->getJson('/api/v1/admin/orders')
        ->assertOk()
        ->assertJsonCount(1, 'data')
        ->assertJsonPath('data.0.order_number', 'ORD-ADMIN-1');

    // Suspend & activate
    $this->patchJson("/api/v1/admin/tenants/{$tenant->id}/suspend", ['reason' => 'Policy review'])
        ->assertOk()
        ->assertJsonPath('data.status', TenantStatus::Suspended->value);

    $this->patchJson("/api/v1/admin/tenants/{$tenant->id}/activate")
        ->assertOk()
        ->assertJsonPath('data.status', TenantStatus::Active->value);

    // Impersonate tenant
    $impRes = $this->postJson("/api/v1/admin/tenants/{$tenant->id}/impersonate")
        ->assertOk();

    $impToken = $impRes->json('data.token');
    expect($impToken)->not->toBeEmpty();

    // Clear in-memory actingAs mock so the real impersonation Bearer token is evaluated
    auth()->forgetGuards();

    // Super admin acts inside merchant portal with impersonation token
    $this->withToken($impToken)
        ->patchJson('/api/v1/merchant/settings', ['delivery_fee' => 30])
        ->assertOk();

    // Stop impersonation
    $this->withToken($impToken)
        ->postJson('/api/v1/admin/impersonate/stop')
        ->assertOk();

    // Verify audit logs recorded all critical events
    $actions = AuditLog::query()->pluck('action')->all();
    expect($actions)->toContain('tenant.suspended', 'tenant.activated', 'impersonation.started', 'merchant.settings_updated', 'impersonation.ended');

    $settingsAudit = AuditLog::query()->where('action', 'merchant.settings_updated')->first();
    expect($settingsAudit?->impersonated_by_user_id)->toBe($superAdmin->id)
        ->and($settingsAudit?->tenant_id)->toBe($tenant->id);
});
