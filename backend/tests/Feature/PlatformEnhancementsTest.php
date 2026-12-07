<?php

use App\Enums\CartStatus;
use App\Enums\OrderStatus;
use App\Enums\TenantStatus;
use App\Enums\UserRole;
use App\Models\Cart;
use App\Models\Category;
use App\Models\CustomerAddress;
use App\Models\DevicePushToken;
use App\Models\Order;
use App\Models\PlatformSetting;
use App\Models\Product;
use App\Models\Tenant;
use App\Models\TenantRentPayment;
use App\Models\User;
use App\Services\PushNotificationService;
use Database\Seeders\RolePermissionSeeder;
use Illuminate\Support\Facades\Http;
use Laravel\Sanctum\Sanctum;

beforeEach(function (): void {
    $this->seed(RolePermissionSeeder::class);
});

it('enforces maintenance mode for storefront, customers, and merchant staff while keeping super admin active', function (): void {
    $superAdmin = User::factory()->create(['tenant_id' => null, 'email' => 'maint-super@saas.test']);
    $superAdmin->assignRole(UserRole::SuperAdmin->value);

    $tenant = Tenant::factory()->create(['slug' => 'maint-store', 'status' => TenantStatus::Active, 'onboarded_at' => now()]);
    $merchant = User::factory()->create(['tenant_id' => $tenant->id, 'email' => 'maint-merchant@saas.test']);
    $merchant->assignRole(UserRole::MerchantAdmin->value);
    $staff = User::factory()->create(['tenant_id' => $tenant->id, 'email' => 'maint-staff@saas.test']);
    $staff->assignRole(UserRole::Staff->value);
    $customer = User::factory()->create(['tenant_id' => $tenant->id, 'phone' => '+201099887766']);
    $customer->assignRole(UserRole::Customer->value);

    PlatformSetting::setValue('maintenance_mode', true);

    $this->getJson('/api/v1/public/maintenance-status')
        ->assertOk()
        ->assertJsonPath('data.maintenance_mode', true);

    $this->getJson('/api/v1/public/stores')
        ->assertStatus(503)
        ->assertJsonPath('code', 'MAINTENANCE_MODE');

    $this->getJson('/api/v1/storefront/config', ['X-Tenant-Slug' => 'maint-store'])
        ->assertStatus(503)
        ->assertJsonPath('code', 'MAINTENANCE_MODE');

    $this->postJson('/api/v1/auth/customer-login', [
        'identifier' => '+201099887766',
        'password' => 'password',
    ])
        ->assertStatus(503)
        ->assertJsonPath('code', 'MAINTENANCE_MODE');

    $this->postJson('/api/v1/auth/login', [
        'email' => 'maint-merchant@saas.test',
        'password' => 'password',
    ])
        ->assertStatus(503)
        ->assertJsonPath('code', 'MAINTENANCE_MODE');

    $this->postJson('/api/v1/auth/login', [
        'email' => 'maint-staff@saas.test',
        'password' => 'password',
    ])
        ->assertStatus(503)
        ->assertJsonPath('code', 'MAINTENANCE_MODE');

    Sanctum::actingAs($merchant);
    $this->getJson('/api/v1/merchant/overview')
        ->assertStatus(503)
        ->assertJsonPath('code', 'MAINTENANCE_MODE');

    $this->getJson('/api/v1/auth/me')
        ->assertStatus(503)
        ->assertJsonPath('code', 'MAINTENANCE_MODE');

    auth()->forgetGuards();
    Sanctum::actingAs($superAdmin);
    $this->getJson('/api/v1/auth/me')->assertOk();
    $this->getJson('/api/v1/admin/overview')->assertOk();
    $this->patchJson('/api/v1/admin/settings', ['maintenance_mode' => false])
        ->assertOk()
        ->assertJsonPath('data.maintenance_mode', false);

    $this->getJson('/api/v1/public/stores')->assertOk();
});

it('manages per-store delivery areas and enforces valid customer area selection without requiring label', function (): void {
    $tenant = Tenant::factory()->create(['slug' => 'areas-store', 'status' => TenantStatus::Active, 'onboarded_at' => now()]);
    $merchant = User::factory()->create(['tenant_id' => $tenant->id]);
    $merchant->assignRole(UserRole::MerchantAdmin->value);

    Sanctum::actingAs($merchant);
    $this->patchJson('/api/v1/merchant/settings', [
        'delivery_areas' => [' سموحة ', 'رشدي', 'سموحة', ''],
    ])
        ->assertOk()
        ->assertJsonPath('data.delivery_areas', ['سموحة', 'رشدي']);

    auth()->forgetGuards();

    // Invalid area rejected on customer signup
    $this->postJson('/api/v1/storefront/auth/register', [
        'name' => 'عميل تجريبي',
        'phone' => '+201055443322',
        'password' => 'password123',
        'password_confirmation' => 'password123',
        'area' => 'منطقة غير مدعومة',
        'street' => 'شارع النصر',
        'latitude' => 31.2156,
        'longitude' => 29.9553,
    ], ['X-Tenant-Slug' => 'areas-store'])
        ->assertUnprocessable()
        ->assertJsonValidationErrors(['area']);

    // Valid area accepted on signup
    $registerRes = $this->postJson('/api/v1/storefront/auth/register', [
        'name' => 'عميل تجريبي',
        'phone' => '+201055443322',
        'password' => 'password123',
        'password_confirmation' => 'password123',
        'area' => 'سموحة',
        'street' => '14 شارع فوزي معاذ',
        'latitude' => 31.2156,
        'longitude' => 29.9553,
    ], ['X-Tenant-Slug' => 'areas-store'])
        ->assertCreated();

    $token = $registerRes->json('data.token');

    // Update address without label/city using another valid area
    $this->withToken($token)
        ->postJson('/api/v1/storefront/addresses', [
            'area' => 'رشدي',
            'street' => 'شارع سوريا عمارة 10',
            'latitude' => 31.229,
            'longitude' => 29.961,
        ], ['X-Tenant-Slug' => 'areas-store'])
        ->assertOk()
        ->assertJsonPath('data.area', 'رشدي')
        ->assertJsonPath('data.street', 'شارع سوريا عمارة 10')
        ->assertJsonPath('data.label', 'عنوان التوصيل');
});

it('returns monthly rent overview and per-store oversight stats for orders and active carts', function (): void {
    $superAdmin = User::factory()->create(['tenant_id' => null, 'email' => 'stats-super@saas.test']);
    $superAdmin->assignRole(UserRole::SuperAdmin->value);

    $storeA = Tenant::factory()->create(['slug' => 'store-a', 'app_name' => 'متجر أ']);
    $storeB = Tenant::factory()->create(['slug' => 'store-b', 'app_name' => 'متجر ب']);

    $custA = User::factory()->create(['tenant_id' => $storeA->id]);
    $custA->assignRole(UserRole::Customer->value);
    $custB = User::factory()->create(['tenant_id' => $storeB->id]);
    $custB->assignRole(UserRole::Customer->value);

    $month = '2026-12';
    TenantRentPayment::query()->create([
        'tenant_id' => $storeA->id,
        'billing_month' => $month,
        'is_paid' => true,
        'amount' => 2000,
        'paid_at' => now(),
    ]);

    Order::query()->create([
        'tenant_id' => $storeA->id,
        'user_id' => $custA->id,
        'order_number' => 'ORD-A-TODAY',
        'subtotal' => 100,
        'delivery_fee' => 10,
        'discount_amount' => 0,
        'total' => 110,
        'status' => OrderStatus::Pending,
        'shipping_address_snapshot' => ['area' => 'سموحة', 'street' => 'شارع 1'],
        'customer_name_snapshot' => $custA->name,
        'placed_at' => now(),
    ]);

    Cart::query()->create([
        'tenant_id' => $storeB->id,
        'user_id' => $custB->id,
        'status' => CartStatus::Active,
        'items_count' => 3,
        'subtotal' => 150,
        'last_activity_at' => now(),
    ]);

    Sanctum::actingAs($superAdmin);

    $this->getJson("/api/v1/admin/rent-payments?billing_month={$month}&status=paid")
        ->assertOk()
        ->assertJsonCount(1, 'data')
        ->assertJsonPath('data.0.tenant_id', $storeA->id)
        ->assertJsonPath('meta.summary.paid_count', 1)
        ->assertJsonPath('meta.summary.unpaid_count', 1)
        ->assertJsonPath('meta.summary.total_collected', 2000);

    $this->getJson("/api/v1/admin/rent-payments?billing_month={$month}&status=unpaid")
        ->assertOk()
        ->assertJsonCount(1, 'data')
        ->assertJsonPath('data.0.tenant_id', $storeB->id);

    $ordersRes = $this->getJson('/api/v1/admin/orders')->assertOk();
    $orderStats = collect($ordersRes->json('meta.store_stats'))->keyBy('tenant_id');
    expect($orderStats[$storeA->id]['today_orders_count'])->toBe(1)
        ->and($orderStats[$storeA->id]['month_orders_count'])->toBe(1)
        ->and($orderStats[$storeB->id]['today_orders_count'])->toBe(0);

    $cartsRes = $this->getJson('/api/v1/admin/active-carts')->assertOk();
    $cartStats = collect($cartsRes->json('meta.store_stats'))->keyBy('tenant_id');
    expect($cartStats[$storeB->id]['active_carts_count'])->toBe(1)
        ->and($cartStats[$storeA->id]['active_carts_count'])->toBe(0);
});

it('notifies super admin, merchant admin, staff on new order and notifies customer on status update with push tokens', function (): void {
    Http::fake([
        'https://exp.host/*' => Http::response(['data' => ['status' => 'ok']], 200),
    ]);

    $superAdmin = User::factory()->create(['tenant_id' => null, 'email' => 'notif-super@saas.test']);
    $superAdmin->assignRole(UserRole::SuperAdmin->value);

    $tenant = Tenant::factory()->create([
        'slug' => 'notif-store',
        'app_name' => 'متجر التنبيهات',
        'status' => TenantStatus::Active,
        'onboarded_at' => now(),
    ]);
    $merchant = User::factory()->create(['tenant_id' => $tenant->id, 'email' => 'notif-merchant@saas.test']);
    $merchant->assignRole(UserRole::MerchantAdmin->value);
    $staff = User::factory()->create(['tenant_id' => $tenant->id, 'email' => 'notif-staff@saas.test']);
    $staff->assignRole(UserRole::Staff->value);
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
        'price' => 45,
        'stock_quantity' => 10,
    ]);

    Sanctum::actingAs($superAdmin);
    $this->postJson('/api/v1/auth/push-tokens', [
        'token' => 'fcm-web-token-super-admin-123',
        'platform' => 'web',
    ])->assertOk();

    auth()->forgetGuards();
    Sanctum::actingAs($staff);
    $this->postJson('/api/v1/auth/push-tokens', [
        'token' => 'ExponentPushToken[staff-device-1]',
        'platform' => 'android',
    ])->assertOk();

    expect(DevicePushToken::query()->where('user_id', $superAdmin->id)->value('tenant_id'))->toBeNull()
        ->and(DevicePushToken::query()->where('user_id', $staff->id)->value('token_type'))->toBe('expo');

    auth()->forgetGuards();
    Sanctum::actingAs($customer);
    $this->postJson('/api/v1/auth/push-tokens', [
        'token' => 'ExponentPushToken[customer-device-1]',
        'platform' => 'ios',
    ])->assertOk();

    $this->postJson('/api/v1/storefront/cart/items', [
        'product_id' => $product->id,
        'quantity' => 2,
    ], ['X-Tenant-Slug' => 'notif-store'])->assertOk();

    $checkoutRes = $this->postJson('/api/v1/storefront/checkout', [
        'address_id' => $address->id,
        'delivery_slot' => 'instant',
        'payment_method' => 'cod',
    ], ['X-Tenant-Slug' => 'notif-store'])->assertCreated();

    $orderId = $checkoutRes->json('data.id');

    // Super admin sees order notification
    auth()->forgetGuards();
    Sanctum::actingAs($superAdmin);
    $this->getJson('/api/v1/admin/notifications')
        ->assertOk()
        ->assertJsonCount(1, 'data')
        ->assertJsonPath('data.0.type', 'order_created')
        ->assertJsonPath('data.0.tenant_name', 'متجر التنبيهات')
        ->assertJsonPath('meta.unread_count', 1);

    // Merchant admin sees notification
    auth()->forgetGuards();
    Sanctum::actingAs($merchant);
    $this->getJson('/api/v1/merchant/notifications')
        ->assertOk()
        ->assertJsonCount(1, 'data')
        ->assertJsonPath('meta.unread_count', 1);

    // Staff employee sees independent notification and marks their own read without affecting merchant admin
    auth()->forgetGuards();
    Sanctum::actingAs($staff);
    $this->getJson('/api/v1/merchant/notifications')
        ->assertOk()
        ->assertJsonCount(1, 'data')
        ->assertJsonPath('meta.unread_count', 1);

    $this->postJson('/api/v1/merchant/notifications/read-all')->assertNoContent();
    $this->getJson('/api/v1/merchant/notifications')->assertJsonPath('meta.unread_count', 0);

    // Staff updates status -> customer receives Arabic status notification
    $this->patchJson("/api/v1/merchant/orders/{$orderId}/status", [
        'status' => OrderStatus::Preparing->value,
    ])->assertOk();

    auth()->forgetGuards();
    Sanctum::actingAs($merchant);
    $this->getJson('/api/v1/merchant/notifications')->assertJsonPath('meta.unread_count', 1);

    auth()->forgetGuards();
    Sanctum::actingAs($customer);
    $this->getJson('/api/v1/storefront/notifications', ['X-Tenant-Slug' => 'notif-store'])
        ->assertOk()
        ->assertJsonCount(1, 'data')
        ->assertJsonPath('data.0.type', 'order_status')
        ->assertJsonPath('data.0.data.status_label', 'جاري التجهيز');

    Http::assertSent(fn ($req) => str_contains($req->url(), 'exp.host'));
});

it('reassigns a shared device push token cleanly across users and deduplicates push dispatch', function (): void {
    Http::fake([
        'https://exp.host/*' => Http::response(['data' => ['status' => 'ok']], 200),
    ]);

    $tenant = Tenant::factory()->create([
        'slug' => 'dedupe-store',
        'status' => TenantStatus::Active,
        'onboarded_at' => now(),
    ]);

    $merchant = User::factory()->create(['tenant_id' => $tenant->id, 'email' => 'dedupe-merchant@saas.test']);
    $merchant->assignRole(UserRole::MerchantAdmin->value);
    $customer = User::factory()->create(['tenant_id' => $tenant->id, 'email' => 'dedupe-customer@saas.test']);
    $customer->assignRole(UserRole::Customer->value);

    $sharedToken = 'ExponentPushToken[shared-android-device]';

    Sanctum::actingAs($merchant);
    $this->postJson('/api/v1/auth/push-tokens', [
        'token' => $sharedToken,
        'platform' => 'android',
    ])->assertOk();

    auth()->forgetGuards();
    Sanctum::actingAs($customer);
    $this->postJson('/api/v1/auth/push-tokens', [
        'token' => $sharedToken,
        'platform' => 'android',
    ])->assertOk();

    expect(DevicePushToken::query()->where('expo_push_token', $sharedToken)->count())->toBe(1)
        ->and(DevicePushToken::query()->where('expo_push_token', $sharedToken)->value('user_id'))->toBe($customer->id);

    app(PushNotificationService::class)->sendToUsers(
        [$merchant->id, $customer->id],
        'اختبار إشعار واحد',
        'تفاصيل الإشعار',
    );

    Http::assertSentCount(1);
});
