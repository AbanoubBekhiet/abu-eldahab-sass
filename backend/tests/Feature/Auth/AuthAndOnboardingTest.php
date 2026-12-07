<?php

use App\Enums\TenantStatus;
use App\Enums\UserRole;
use App\Models\Order;
use App\Models\OrderItem;
use App\Models\StoreNotification;
use App\Models\Tenant;
use App\Models\User;
use Database\Seeders\RolePermissionSeeder;
use Illuminate\Http\UploadedFile;
use Illuminate\Support\Facades\Storage;
use Laravel\Sanctum\Sanctum;

beforeEach(function (): void {
    $this->seed(RolePermissionSeeder::class);
});

it('does not expose public merchant self-registration', function (): void {
    $this->postJson('/api/v1/auth/register', [
        'name' => 'Random User',
        'email' => 'random@example.com',
        'password' => 'password123',
    ])->assertNotFound();
});

it('creates merchant via super admin, enforces onboarding, and activates storefront config', function (): void {
    Storage::fake('public');

    $superAdmin = User::factory()->create(['tenant_id' => null, 'email' => 'super@platform.test']);
    $superAdmin->assignRole(UserRole::SuperAdmin->value);

    Sanctum::actingAs($superAdmin);

    $createRes = $this->postJson('/api/v1/admin/tenants', [
        'app_name' => 'متجر النور',
        'slug' => 'alnoor-store',
        'admin_name' => 'أحمد التاجر',
        'admin_email' => 'owner@alnoor.eg',
        'admin_phone' => '+201001122334',
        'admin_password' => 'secret1234',
    ])->assertCreated();

    expect($createRes->json('data.status'))->toBe(TenantStatus::PendingOnboarding->value);

    // Clear in-memory Sanctum::actingAs guard before logging in as the merchant
    auth()->forgetGuards();

    // Merchant logs in via /auth/login
    $loginRes = $this->postJson('/api/v1/auth/login', [
        'email' => 'owner@alnoor.eg',
        'password' => 'secret1234',
        'device_name' => 'dashboard-test',
    ])->assertOk();

    $token = $loginRes->json('data.token');
    expect($token)->not->toBeEmpty();

    // Storefront is blocked before onboarding completes
    $this->getJson('/api/v1/storefront/config', ['X-Tenant-Slug' => 'alnoor-store'])
        ->assertForbidden();

    // Merchant cannot manage products before onboarding completes
    $this->withToken($token)
        ->getJson('/api/v1/merchant/products')
        ->assertStatus(409)
        ->assertJsonPath('code', 'ONBOARDING_REQUIRED');

    // Merchant completes onboarding (only logo, app name, colors, contact info)
    $logo = UploadedFile::fake()->image('logo.png', 256, 256);
    $onboardRes = $this->withToken($token)
        ->post('/api/v1/merchant/onboarding', [
            'app_name' => 'تطبيق النور الذهبي',
            'primary_color' => '#1B365D',
            'secondary_color' => '#005A9C',
            'accent_color' => '#60C1E5',
            'phone' => '+201001122334',
            'whatsapp' => '+201001122334',
            'email' => 'support@alnoor.eg',
            'address' => 'القاهرة، مدينة نصر',
            'social_links' => [
                'instagram' => 'https://instagram.com/alnoor',
            ],
            'logo' => $logo,
        ], ['Accept' => 'application/json'])
        ->assertOk();

    expect($onboardRes->json('data.status'))->toBe(TenantStatus::Active->value)
        ->and($onboardRes->json('data.app_name'))->toBe('تطبيق النور الذهبي');

    // Now Storefront config (guest) & Merchant store management endpoints succeed
    auth()->forgetGuards();
    $this->withoutToken()
        ->getJson('/api/v1/storefront/config', ['X-Tenant-Slug' => 'alnoor-store'])
        ->assertOk()
        ->assertJsonPath('data.colors.primary', '#1B365D')
        ->assertJsonPath('data.contact.whatsapp', '+201001122334');

    auth()->forgetGuards();
    $this->withToken($token)
        ->getJson('/api/v1/merchant/products')
        ->assertOk();
});

it('requires delivery address and map location on customer registration and isolates tenants', function (): void {
    Tenant::factory()->create(['slug' => 'store-one']);
    Tenant::factory()->create(['slug' => 'store-two']);

    $this->postJson('/api/v1/storefront/auth/register', [
        'name' => 'أحمد علي',
        'phone' => '+201099887766',
        'password' => 'secret123',
        'password_confirmation' => 'secret123',
    ], ['X-Tenant-Slug' => 'store-one'])
        ->assertUnprocessable()
        ->assertJsonValidationErrors(['area', 'street', 'latitude', 'longitude']);

    $payload = [
        'name' => 'أحمد علي',
        'phone' => '+201099887766',
        'password' => 'secret123',
        'password_confirmation' => 'secret123',
        'area' => 'سموحة',
        'street' => '14 شارع فوزي معاذ',
        'latitude' => 31.2156,
        'longitude' => 29.9553,
    ];

    $res1 = $this->postJson('/api/v1/storefront/auth/register', $payload, ['X-Tenant-Slug' => 'store-one'])
        ->assertCreated();

    $merchantNotification = StoreNotification::withoutGlobalScopes()
        ->where('tenant_id', $res1->json('data.user.tenant_id'))
        ->whereNull('user_id')
        ->where('type', 'customer_registered')
        ->first();

    expect($merchantNotification)->not->toBeNull()
        ->and($merchantNotification?->title)->toBe('تسجيل عميل جديد');

    $this->withToken($res1->json('data.token'))
        ->getJson('/api/v1/storefront/addresses', ['X-Tenant-Slug' => 'store-one'])
        ->assertOk()
        ->assertJsonCount(1, 'data')
        ->assertJsonPath('data.0.area', 'سموحة')
        ->assertJsonPath('data.0.is_default', true);

    // Enforces single address per customer when calling POST /addresses
    $this->withToken($res1->json('data.token'))
        ->postJson('/api/v1/storefront/addresses', [
            'label' => 'العمل',
            'area' => 'رشدي',
            'street' => 'شارع أبو قير',
        ], ['X-Tenant-Slug' => 'store-one'])
        ->assertOk();

    $this->withToken($res1->json('data.token'))
        ->getJson('/api/v1/storefront/addresses', ['X-Tenant-Slug' => 'store-one'])
        ->assertOk()
        ->assertJsonCount(1, 'data')
        ->assertJsonPath('data.0.area', 'رشدي');

    // Enforces unique phone across all users
    auth()->forgetGuards();
    $this->withHeaders(['Authorization' => '', 'X-Tenant-Slug' => 'store-two'])
        ->postJson('/api/v1/storefront/auth/register', $payload)
        ->assertUnprocessable()
        ->assertJsonValidationErrors(['phone']);

    // Different phone registers cleanly on second store
    $payload['phone'] = '+201088776655';
    $this->withHeaders(['Authorization' => '', 'X-Tenant-Slug' => 'store-two'])
        ->postJson('/api/v1/storefront/auth/register', $payload)
        ->assertCreated();

    // Direct returning customer login without X-Tenant-Slug header resolves tenant automatically
    auth()->forgetGuards();
    $this->withHeaders(['Authorization' => ''])
        ->postJson('/api/v1/auth/customer-login', [
            'identifier' => '+201088776655',
            'password' => 'secret123',
            'device_name' => 'mobile-test',
        ])
        ->assertOk()
        ->assertJsonPath('data.user.tenant.slug', 'store-two');
});

it('exposes merchant today sales kpis and paginated customer orders with items', function (): void {
    $tenant = Tenant::factory()->create(['slug' => 'orders-hist-store', 'status' => TenantStatus::Active, 'onboarded_at' => now()]);
    $merchant = User::factory()->create(['tenant_id' => $tenant->id, 'email' => 'hist-merchant@test.local']);
    $merchant->assignRole(UserRole::MerchantAdmin->value);

    $customer = User::factory()->create(['tenant_id' => $tenant->id, 'phone' => '+201077776666']);
    $customer->assignRole(UserRole::Customer->value);

    $order = Order::query()->create([
        'tenant_id' => $tenant->id,
        'user_id' => $customer->id,
        'order_number' => 'ORD-HIST-1',
        'subtotal' => 150,
        'delivery_fee' => 20,
        'discount_amount' => 0,
        'total' => 170,
        'shipping_address_snapshot' => ['area' => 'سموحة', 'street' => 'فوزي معاذ'],
        'customer_name_snapshot' => $customer->name,
        'customer_phone_snapshot' => $customer->phone,
        'placed_at' => now(),
    ]);

    OrderItem::query()->create([
        'tenant_id' => $tenant->id,
        'order_id' => $order->id,
        'product_name_snapshot' => 'أرز بلدي',
        'unit_price' => 50,
        'quantity' => 3,
        'line_total' => 150,
    ]);

    Sanctum::actingAs($merchant);

    $this->getJson('/api/v1/merchant/overview')
        ->assertOk()
        ->assertJsonPath('data.kpis.today_sales', 170)
        ->assertJsonPath('data.kpis.month_sales', 170)
        ->assertJsonPath('data.kpis.orders_today_count', 1);

    $this->getJson("/api/v1/merchant/customers/{$customer->id}/orders?per_page=10")
        ->assertOk()
        ->assertJsonCount(1, 'data')
        ->assertJsonPath('data.0.order_number', 'ORD-HIST-1')
        ->assertJsonCount(1, 'data.0.items')
        ->assertJsonPath('meta.total', 1);
});

it('persists dashboard cookie session with remember token and long session lifetime', function (): void {
    $superAdmin = User::factory()->create([
        'tenant_id' => null,
        'email' => 'persistent-super@platform.test',
        'password' => 'secret1234',
        'remember_token' => null,
    ]);
    $superAdmin->assignRole(UserRole::SuperAdmin->value);

    $response = $this->withHeaders([
        'Referer' => 'http://localhost:5173',
    ])->postJson('/api/v1/auth/login', [
        'email' => 'persistent-super@platform.test',
        'password' => 'secret1234',
    ])
        ->assertOk()
        ->assertJsonPath('data.user.email', 'persistent-super@platform.test');

    expect($superAdmin->fresh()->remember_token)->not->toBeNull();
    expect(config('session.lifetime'))->toBeGreaterThanOrEqual(525600);

    $cookieNames = array_map(fn ($cookie) => $cookie->getName(), $response->headers->getCookies());
    $hasRememberCookie = collect($cookieNames)->contains(fn (string $name): bool => str_starts_with($name, 'remember_web_'));
    expect($hasRememberCookie)->toBeTrue();
});

it('authenticates customer, staff, merchant admin, and super admin through unified-login', function (): void {
    $tenant = Tenant::factory()->create([
        'slug' => 'unified-store',
        'status' => TenantStatus::Active,
        'onboarded_at' => now(),
    ]);

    $superAdmin = User::factory()->create([
        'tenant_id' => null,
        'email' => 'unified-super@platform.test',
        'password' => 'secret1234',
    ]);
    $superAdmin->assignRole(UserRole::SuperAdmin->value);

    $merchant = User::factory()->create([
        'tenant_id' => $tenant->id,
        'email' => 'unified-merchant@store.test',
        'password' => 'secret1234',
    ]);
    $merchant->assignRole(UserRole::MerchantAdmin->value);

    $staff = User::factory()->create([
        'tenant_id' => $tenant->id,
        'email' => 'unified-staff@store.test',
        'phone' => '+201055511122',
        'password' => 'secret1234',
    ]);
    $staff->assignRole(UserRole::Staff->value);

    $customer = User::factory()->create([
        'tenant_id' => $tenant->id,
        'phone' => '+201099988877',
        'email' => null,
        'password' => 'secret1234',
    ]);
    $customer->assignRole(UserRole::Customer->value);

    // Super Admin via email
    $this->postJson('/api/v1/auth/unified-login', [
        'identifier' => 'unified-super@platform.test',
        'password' => 'secret1234',
        'device_name' => 'android-app',
    ])
        ->assertOk()
        ->assertJsonPath('data.user.role', UserRole::SuperAdmin->value)
        ->assertJsonStructure(['data' => ['user', 'token']]);

    // Merchant Admin via email
    $this->postJson('/api/v1/auth/unified-login', [
        'identifier' => 'unified-merchant@store.test',
        'password' => 'secret1234',
        'device_name' => 'android-app',
    ])
        ->assertOk()
        ->assertJsonPath('data.user.role', UserRole::MerchantAdmin->value)
        ->assertJsonPath('data.user.tenant.slug', 'unified-store');

    // Staff via phone
    $this->postJson('/api/v1/auth/unified-login', [
        'identifier' => '+201055511122',
        'password' => 'secret1234',
        'device_name' => 'android-app',
    ])
        ->assertOk()
        ->assertJsonPath('data.user.role', UserRole::Staff->value)
        ->assertJsonPath('data.user.tenant.slug', 'unified-store');

    // Customer via phone
    $this->postJson('/api/v1/auth/unified-login', [
        'identifier' => '+201099988877',
        'password' => 'secret1234',
        'device_name' => 'android-app',
    ])
        ->assertOk()
        ->assertJsonPath('data.user.role', UserRole::Customer->value)
        ->assertJsonPath('data.user.tenant.slug', 'unified-store');

    // Invalid password
    $this->postJson('/api/v1/auth/unified-login', [
        'identifier' => '+201099988877',
        'password' => 'wrong-pass',
    ])->assertUnauthorized();
});
