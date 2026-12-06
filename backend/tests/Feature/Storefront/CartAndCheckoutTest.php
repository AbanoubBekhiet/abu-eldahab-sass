<?php

use App\Enums\OrderStatus;
use App\Enums\ProductStatus;
use App\Enums\UserRole;
use App\Jobs\SendOrderNotificationJob;
use App\Models\Category;
use App\Models\CustomerAddress;
use App\Models\Product;
use App\Models\ProductVariant;
use App\Models\Tenant;
use App\Models\User;
use App\Services\TenantConfigCache;
use Database\Seeders\RolePermissionSeeder;
use Illuminate\Support\Facades\Queue;
use Laravel\Sanctum\Sanctum;

beforeEach(function (): void {
    $this->seed(RolePermissionSeeder::class);
});

it('caches tenant config and invalidates cache when merchant updates settings', function (): void {
    $tenant = Tenant::factory()->create([
        'slug' => 'cached-store',
        'app_name' => 'متجر قديم',
    ]);
    $merchant = User::factory()->create(['tenant_id' => $tenant->id]);
    $merchant->assignRole(UserRole::MerchantAdmin->value);

    // Warm cache via storefront config endpoint
    $this->getJson('/api/v1/storefront/config', ['X-Tenant-Slug' => 'cached-store'])
        ->assertOk()
        ->assertJsonPath('data.app_name', 'متجر قديم');

    // Update settings via merchant endpoint -> invalidates cache
    Sanctum::actingAs($merchant);
    $this->patchJson('/api/v1/merchant/settings', [
        'app_name' => 'متجر محدث',
        'primary_color' => '#2563EB',
    ])->assertOk();

    // Storefront returns updated config
    $this->getJson('/api/v1/storefront/config', ['X-Tenant-Slug' => 'cached-store'])
        ->assertOk()
        ->assertJsonPath('data.app_name', 'متجر محدث')
        ->assertJsonPath('data.colors.primary', '#2563EB');

    expect(app(TenantConfigCache::class)->get($tenant)['app_name'])->toBe('متجر محدث');
});

it('creates an order atomically from cart, decrements stock, dispatches notification job, and validates status transitions', function (): void {
    Queue::fake();

    $tenant = Tenant::factory()->create(['slug' => 'fresh-mart', 'delivery_fee' => 20]);
    $merchant = User::factory()->create(['tenant_id' => $tenant->id]);
    $merchant->assignRole(UserRole::MerchantAdmin->value);

    $customer = User::factory()->create(['tenant_id' => $tenant->id]);
    $customer->assignRole(UserRole::Customer->value);

    $address = CustomerAddress::factory()->create([
        'tenant_id' => $tenant->id,
        'user_id' => $customer->id,
    ]);

    $category = Category::factory()->create(['tenant_id' => $tenant->id]);
    $product = Product::factory()->create([
        'tenant_id' => $tenant->id,
        'category_id' => $category->id,
        'price' => 50,
        'stock_quantity' => 10,
        'status' => ProductStatus::Active,
    ]);
    $variant = ProductVariant::factory()->create([
        'tenant_id' => $tenant->id,
        'product_id' => $product->id,
        'label' => '1 كجم',
        'price' => 50,
        'stock_quantity' => 5,
    ]);

    Sanctum::actingAs($customer);

    // Add 3 units of variant to cart
    $this->postJson('/api/v1/storefront/cart/items', [
        'product_id' => $product->id,
        'product_variant_id' => $variant->id,
        'quantity' => 3,
    ], ['X-Tenant-Slug' => 'fresh-mart'])
        ->assertOk()
        ->assertJsonPath('data.items_count', 3)
        ->assertJsonPath('data.subtotal', 150);

    // Checkout
    $checkoutRes = $this->postJson('/api/v1/storefront/checkout', [
        'address_id' => $address->id,
        'delivery_slot' => 'instant',
        'payment_method' => 'cod',
    ], ['X-Tenant-Slug' => 'fresh-mart'])
        ->assertCreated();

    $orderId = $checkoutRes->json('data.id');
    expect($checkoutRes->json('data.total'))->toBe(170)
        ->and($checkoutRes->json('data.status'))->toBe(OrderStatus::Pending->value);

    // Variant stock decremented from 5 -> 2
    expect($variant->fresh()->stock_quantity)->toBe(2);

    // Queued notification job dispatched
    Queue::assertPushed(SendOrderNotificationJob::class);

    // Merchant advances order workflow
    Sanctum::actingAs($merchant);
    $this->patchJson("/api/v1/merchant/orders/{$orderId}/status", [
        'status' => OrderStatus::Preparing->value,
        'note' => 'Packing order',
    ])->assertOk()->assertJsonPath('data.status', OrderStatus::Preparing->value);

    $this->patchJson("/api/v1/merchant/orders/{$orderId}/status", [
        'status' => OrderStatus::Delivered->value,
    ])->assertOk()->assertJsonPath('data.status', OrderStatus::Delivered->value);

    // Invalid backward transition is rejected
    $this->patchJson("/api/v1/merchant/orders/{$orderId}/status", [
        'status' => OrderStatus::Pending->value,
    ])->assertStatus(422);
});

it('enforces stock limits during cart updates and prevents two buyers purchasing the last unit', function (): void {
    Queue::fake();

    $tenant = Tenant::factory()->create(['slug' => 'last-unit-mart']);
    $buyerA = User::factory()->create(['tenant_id' => $tenant->id]);
    $buyerA->assignRole(UserRole::Customer->value);
    $buyerB = User::factory()->create(['tenant_id' => $tenant->id]);
    $buyerB->assignRole(UserRole::Customer->value);

    $addressA = CustomerAddress::factory()->create(['tenant_id' => $tenant->id, 'user_id' => $buyerA->id]);
    $addressB = CustomerAddress::factory()->create(['tenant_id' => $tenant->id, 'user_id' => $buyerB->id]);

    $category = Category::factory()->create(['tenant_id' => $tenant->id]);
    $product = Product::factory()->create([
        'tenant_id' => $tenant->id,
        'category_id' => $category->id,
        'price' => 100,
        'stock_quantity' => 1,
        'status' => ProductStatus::Active,
    ]);

    Sanctum::actingAs($buyerA);
    $cartARes = $this->postJson('/api/v1/storefront/cart/items', [
        'product_id' => $product->id,
        'quantity' => 1,
    ], ['X-Tenant-Slug' => 'last-unit-mart'])->assertOk();
    $cartItemAId = $cartARes->json('data.items.0.id');

    // Updating cart quantity past available stock fails with 422
    $this->patchJson("/api/v1/storefront/cart/items/{$cartItemAId}", [
        'quantity' => 2,
    ], ['X-Tenant-Slug' => 'last-unit-mart'])
        ->assertStatus(422)
        ->assertJsonValidationErrors(['quantity']);

    // Buyer B also puts the last unit in cart before checkout
    Sanctum::actingAs($buyerB);
    $this->postJson('/api/v1/storefront/cart/items', [
        'product_id' => $product->id,
        'quantity' => 1,
    ], ['X-Tenant-Slug' => 'last-unit-mart'])->assertOk();

    // Buyer A checks out first -> succeeds and marks product out of stock
    Sanctum::actingAs($buyerA);
    $this->postJson('/api/v1/storefront/checkout', [
        'address_id' => $addressA->id,
        'delivery_slot' => 'instant',
        'payment_method' => 'cod',
    ], ['X-Tenant-Slug' => 'last-unit-mart'])->assertCreated();

    expect($product->fresh()->stock_quantity)->toBe(0)
        ->and($product->fresh()->status)->toBe(ProductStatus::OutOfStock);

    // Buyer B checkout must fail because no stock remains
    Sanctum::actingAs($buyerB);
    $this->postJson('/api/v1/storefront/checkout', [
        'address_id' => $addressB->id,
        'delivery_slot' => 'instant',
        'payment_method' => 'cod',
    ], ['X-Tenant-Slug' => 'last-unit-mart'])->assertStatus(422);
});
