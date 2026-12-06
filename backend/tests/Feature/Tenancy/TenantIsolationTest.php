<?php

use App\Enums\ProductStatus;
use App\Enums\TenantStatus;
use App\Enums\UserRole;
use App\Models\Cart;
use App\Models\Category;
use App\Models\CustomerAddress;
use App\Models\Order;
use App\Models\Product;
use App\Models\Tenant;
use App\Models\User;
use App\Services\TenantContext;
use Database\Seeders\RolePermissionSeeder;
use Laravel\Sanctum\Sanctum;

beforeEach(function (): void {
    $this->seed(RolePermissionSeeder::class);
});

it('prevents creating a tenant-owned model without a tenant_id', function (): void {
    expect(fn () => Category::query()->create([
        'name' => 'Orphan Category',
        'slug' => 'orphan-category',
    ]))->toThrow(RuntimeException::class);
});

it('isolates merchant queries and blocks cross-tenant reads, updates, and deletes', function (): void {
    $tenantA = Tenant::factory()->create(['slug' => 'store-a']);
    $tenantB = Tenant::factory()->create(['slug' => 'store-b']);

    $merchantA = User::factory()->create(['tenant_id' => $tenantA->id]);
    $merchantA->assignRole(UserRole::MerchantAdmin->value);

    $merchantB = User::factory()->create(['tenant_id' => $tenantB->id]);
    $merchantB->assignRole(UserRole::MerchantAdmin->value);

    $customerB = User::factory()->create(['tenant_id' => $tenantB->id]);
    $customerB->assignRole(UserRole::Customer->value);

    TenantContext::current()->setTenant($tenantB);
    $categoryB = Category::factory()->create(['tenant_id' => $tenantB->id, 'name' => 'Secret B Cat']);
    $productB = Product::factory()->create([
        'tenant_id' => $tenantB->id,
        'category_id' => $categoryB->id,
        'name' => 'Secret B Product',
        'status' => ProductStatus::Active,
    ]);
    $orderB = Order::query()->create([
        'tenant_id' => $tenantB->id,
        'user_id' => $customerB->id,
        'order_number' => 'ORD-B-001',
        'subtotal' => 100,
        'delivery_fee' => 0,
        'discount_amount' => 0,
        'total' => 100,
        'shipping_address_snapshot' => ['area' => 'Maadi', 'street' => 'St 9'],
        'customer_name_snapshot' => $customerB->name,
        'placed_at' => now(),
    ]);
    $cartB = Cart::query()->create([
        'tenant_id' => $tenantB->id,
        'user_id' => $customerB->id,
        'subtotal' => 50,
        'items_count' => 1,
        'last_activity_at' => now(),
    ]);
    TenantContext::current()->reset();

    // Authenticate as Merchant A
    Sanctum::actingAs($merchantA);

    // Merchant A sees zero categories, products, orders, carts, or customers from Tenant B
    $this->getJson('/api/v1/merchant/categories')->assertOk()->assertJsonCount(0, 'data');
    $this->getJson('/api/v1/merchant/products')->assertOk()->assertJsonCount(0, 'data');
    $this->getJson('/api/v1/merchant/orders')->assertOk()->assertJsonCount(0, 'data');
    $this->getJson('/api/v1/merchant/active-carts')->assertOk()->assertJsonCount(0, 'data');
    $this->getJson('/api/v1/merchant/customers')->assertOk()->assertJsonCount(0, 'data');

    // Direct ID access to Tenant B resources fails closed (404 via TenantScope + Route Binding, or 403 via Policy)
    $this->getJson("/api/v1/merchant/products/{$productB->id}")->assertNotFound();
    $this->patchJson("/api/v1/merchant/products/{$productB->id}", ['name' => 'Hacked'])->assertNotFound();
    $this->deleteJson("/api/v1/merchant/products/{$productB->id}")->assertNotFound();
    $this->patchJson("/api/v1/merchant/categories/{$categoryB->id}", ['name' => 'Hacked'])->assertNotFound();
    $this->getJson("/api/v1/merchant/orders/{$orderB->id}")->assertNotFound();
    $this->patchJson("/api/v1/merchant/orders/{$orderB->id}/status", ['status' => 'cancelled'])->assertNotFound();
    $this->getJson("/api/v1/merchant/active-carts/{$cartB->id}")->assertNotFound();
    $this->getJson("/api/v1/merchant/customers/{$customerB->id}")->assertForbidden();
});

it('isolates mobile storefront catalog and blocks customer tokens across tenants', function (): void {
    $tenantA = Tenant::factory()->create(['slug' => 'tenant-alpha']);
    $tenantB = Tenant::factory()->create(['slug' => 'tenant-beta']);

    $customerA = User::factory()->create(['tenant_id' => $tenantA->id]);
    $customerA->assignRole(UserRole::Customer->value);

    $catA = Category::factory()->create(['tenant_id' => $tenantA->id, 'name' => 'Alpha Cat']);
    $prodA = Product::factory()->create(['tenant_id' => $tenantA->id, 'category_id' => $catA->id, 'name' => 'Alpha Item']);

    $catB = Category::factory()->create(['tenant_id' => $tenantB->id, 'name' => 'Beta Cat']);
    $prodB = Product::factory()->create(['tenant_id' => $tenantB->id, 'category_id' => $catB->id, 'name' => 'Beta Item']);

    $addressA = CustomerAddress::factory()->create(['tenant_id' => $tenantA->id, 'user_id' => $customerA->id]);

    // Public catalog under Tenant Alpha returns only Alpha items
    $this->getJson('/api/v1/storefront/products', ['X-Tenant-Slug' => 'tenant-alpha'])
        ->assertOk()
        ->assertJsonCount(1, 'data')
        ->assertJsonPath('data.0.id', $prodA->id);

    // Accessing Tenant Beta product ID using Tenant Alpha header returns 404
    $this->getJson("/api/v1/storefront/products/{$prodB->id}", ['X-Tenant-Slug' => 'tenant-alpha'])
        ->assertNotFound();

    // Customer A token used with Tenant Beta header is rejected with 403
    Sanctum::actingAs($customerA);
    $this->getJson('/api/v1/storefront/cart', ['X-Tenant-Slug' => 'tenant-beta'])
        ->assertForbidden();

    // Customer A cannot access their own Tenant A address when calling Tenant Beta
    $this->deleteJson("/api/v1/storefront/addresses/{$addressA->id}", [], ['X-Tenant-Slug' => 'tenant-beta'])
        ->assertForbidden();
});

it('blocks suspended tenants from merchant portal and mobile storefront', function (): void {
    $tenant = Tenant::factory()->create([
        'slug' => 'suspended-shop',
        'status' => TenantStatus::Suspended,
        'suspended_at' => now(),
    ]);

    $merchant = User::factory()->create(['tenant_id' => $tenant->id]);
    $merchant->assignRole(UserRole::MerchantAdmin->value);

    $this->getJson('/api/v1/storefront/config', ['X-Tenant-Slug' => 'suspended-shop'])
        ->assertForbidden()
        ->assertJsonPath('code', 'TENANT_SUSPENDED');

    $this->postJson('/api/v1/auth/login', [
        'email' => $merchant->email,
        'password' => 'password',
    ])
        ->assertForbidden()
        ->assertJsonPath('code', 'TENANT_SUSPENDED');

    Sanctum::actingAs($merchant);
    $this->getJson('/api/v1/merchant/settings')
        ->assertForbidden()
        ->assertJsonPath('code', 'TENANT_SUSPENDED');
});
