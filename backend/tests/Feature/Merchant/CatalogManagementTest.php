<?php

use App\Enums\CartStatus;
use App\Enums\TenantStatus;
use App\Enums\UserRole;
use App\Jobs\SendProductOfferNotificationJob;
use App\Models\Cart;
use App\Models\CartItem;
use App\Models\Category;
use App\Models\CustomerAddress;
use App\Models\Product;
use App\Models\StoreNotification;
use App\Models\Tenant;
use App\Models\User;
use Carbon\Carbon;
use Database\Seeders\DatabaseSeeder;
use Database\Seeders\RolePermissionSeeder;
use Database\Seeders\TenantCatalogReportSeeder;
use Illuminate\Http\UploadedFile;
use Illuminate\Support\Facades\Bus;
use Illuminate\Support\Facades\Storage;
use Laravel\Sanctum\Sanctum;

it('seeds demo platform, merchants, categories, products, orders, and active carts cleanly', function (): void {
    $this->seed(DatabaseSeeder::class);

    expect(Tenant::query()->count())->toBe(3)
        ->and(User::query()->where('email', 'admin@tatbeky.app')->exists())->toBeTrue();
});

it('manages nested categories, reordering, and products with variants and media', function (): void {
    Storage::fake('public');
    $this->seed(RolePermissionSeeder::class);

    $tenant = Tenant::factory()->create(['slug' => 'catalog-shop']);
    $merchant = User::factory()->create(['tenant_id' => $tenant->id]);
    $merchant->assignRole(UserRole::MerchantAdmin->value);

    Sanctum::actingAs($merchant);

    // Create two flat categories and reorder them
    $drinksRes = $this->post('/api/v1/merchant/categories', [
        'name' => 'مشروبات',
        'sort_order' => 1,
        'image' => UploadedFile::fake()->image('drinks.png', 300, 300),
    ], ['Accept' => 'application/json'])->assertCreated();

    $drinksId = $drinksRes->json('data.id');

    $juicesRes = $this->postJson('/api/v1/merchant/categories', [
        'name' => 'عصائر طبيعية',
        'sort_order' => 2,
    ])->assertCreated();

    $juicesId = $juicesRes->json('data.id');

    // Reorder categories
    $this->patchJson('/api/v1/merchant/categories/reorder', [
        'items' => [
            ['id' => $juicesId, 'sort_order' => 0],
            ['id' => $drinksId, 'sort_order' => 1],
        ],
    ])->assertOk();

    // Create product with variants and single image
    $productRes = $this->post('/api/v1/merchant/products', [
        'category_id' => $drinksId,
        'name' => 'عصير برتقال طازج',
        'price' => 35,
        'stock_quantity' => 50,
        'low_stock_threshold' => 10,
        'variants' => [
            ['label' => '500 مل', 'price' => 20, 'stock_quantity' => 25, 'is_default' => false],
            ['label' => '1 لتر', 'price' => 35, 'stock_quantity' => 25, 'is_default' => true],
        ],
        'image' => UploadedFile::fake()->image('juice.jpg', 600, 600),
    ], ['Accept' => 'application/json'])->assertCreated();

    expect($productRes->json('data.variants'))->toHaveCount(2)
        ->and($productRes->json('data.images'))->toHaveCount(1);

    // Out-of-stock product remains visible in storefront catalog with out_of_stock status
    $this->post('/api/v1/merchant/products', [
        'category_id' => $drinksId,
        'name' => 'عصير مانجو نفد',
        'price' => 40,
        'stock_quantity' => 0,
    ], ['Accept' => 'application/json'])->assertCreated();

    $this->getJson('/api/v1/storefront/products', ['X-Tenant-Slug' => $tenant->slug])
        ->assertOk()
        ->assertJsonCount(2, 'data');

    // Verify products summary
    $this->getJson('/api/v1/merchant/products')
        ->assertOk()
        ->assertJsonPath('meta.summary.total', 2)
        ->assertJsonPath('meta.summary.in_stock', 1)
        ->assertJsonPath('meta.summary.out_of_stock', 1);
});

it('seeds report categories and products for every tenant idempotently', function (): void {
    $tenantA = Tenant::factory()->create(['slug' => 'report-store-a']);
    $tenantB = Tenant::factory()->create(['slug' => 'report-store-b']);

    $this->seed(TenantCatalogReportSeeder::class);
    $this->seed(TenantCatalogReportSeeder::class);

    expect(Category::withoutGlobalScopes()->where('tenant_id', $tenantA->id)->count())->toBe(14)
        ->and(Category::withoutGlobalScopes()->where('tenant_id', $tenantB->id)->count())->toBe(14)
        ->and(Product::withoutGlobalScopes()->where('tenant_id', $tenantA->id)->count())->toBe(50)
        ->and(Product::withoutGlobalScopes()->where('tenant_id', $tenantB->id)->count())->toBe(50);
});

it('includes tenant_logo_url and product image_url in active carts when impersonating', function (): void {
    Storage::fake('public');
    $this->seed(RolePermissionSeeder::class);

    $tenant = Tenant::factory()->create([
        'slug' => 'cart-logo-store',
        'status' => TenantStatus::Active,
        'onboarded_at' => now(),
    ]);
    $tenant->addMedia(UploadedFile::fake()->image('store-logo.png', 200, 200))
        ->toMediaCollection('logo');

    $category = Category::query()->create([
        'tenant_id' => $tenant->id,
        'name' => 'ألبان',
        'slug' => 'dairy',
    ]);
    $withImage = Product::query()->create([
        'tenant_id' => $tenant->id,
        'category_id' => $category->id,
        'name' => 'منتج بصورة',
        'slug' => 'prod-with-img',
        'price' => 45,
        'stock_quantity' => 10,
    ]);
    $withImage->addMedia(UploadedFile::fake()->image('product.png', 300, 300))
        ->toMediaCollection('images');

    $withoutImage = Product::query()->create([
        'tenant_id' => $tenant->id,
        'category_id' => $category->id,
        'name' => 'منتج بدون صورة',
        'slug' => 'prod-no-img',
        'price' => 25,
        'stock_quantity' => 10,
    ]);

    $customer = User::factory()->create(['tenant_id' => $tenant->id]);
    $customer->assignRole(UserRole::Customer->value);

    $cart = Cart::query()->create([
        'tenant_id' => $tenant->id,
        'user_id' => $customer->id,
        'status' => CartStatus::Active,
        'items_count' => 2,
        'subtotal' => 70,
        'last_activity_at' => now(),
    ]);

    CartItem::query()->create([
        'tenant_id' => $tenant->id,
        'cart_id' => $cart->id,
        'product_id' => $withImage->id,
        'quantity' => 1,
        'unit_price_snapshot' => 45,
    ]);
    CartItem::query()->create([
        'tenant_id' => $tenant->id,
        'cart_id' => $cart->id,
        'product_id' => $withoutImage->id,
        'quantity' => 1,
        'unit_price_snapshot' => 25,
    ]);

    $superAdmin = User::factory()->create(['tenant_id' => null]);
    $superAdmin->assignRole(UserRole::SuperAdmin->value);
    Sanctum::actingAs($superAdmin);

    $impRes = $this->postJson("/api/v1/admin/tenants/{$tenant->id}/impersonate")->assertOk();
    $impToken = $impRes->json('data.token');

    auth()->forgetGuards();
    $res = $this->withToken($impToken)
        ->getJson('/api/v1/merchant/active-carts')
        ->assertOk();

    expect($res->json('data.0.tenant_logo_url'))->not->toBeNull()
        ->and($res->json('data.0.items.0.image_url'))->not->toBeNull()
        ->and($res->json('data.0.items.1.image_url'))->toBeNull();
});

it('lets merchant or staff create timed offers, charges offer price until expiry, and notifies all tenant customers', function (): void {
    Bus::fake([SendProductOfferNotificationJob::class]);
    $this->seed(RolePermissionSeeder::class);

    $tenant = Tenant::factory()->create([
        'slug' => 'offer-store',
        'status' => TenantStatus::Active,
        'onboarded_at' => now(),
    ]);
    $otherTenant = Tenant::factory()->create([
        'slug' => 'other-store',
        'status' => TenantStatus::Active,
        'onboarded_at' => now(),
    ]);

    $staff = User::factory()->create(['tenant_id' => $tenant->id]);
    $staff->assignRole(UserRole::Staff->value);

    $customer1 = User::factory()->create(['tenant_id' => $tenant->id, 'phone' => '+201011111111']);
    $customer1->assignRole(UserRole::Customer->value);
    $customer2 = User::factory()->create(['tenant_id' => $tenant->id, 'phone' => '+201022222222']);
    $customer2->assignRole(UserRole::Customer->value);
    $otherCustomer = User::factory()->create(['tenant_id' => $otherTenant->id, 'phone' => '+201033333333']);
    $otherCustomer->assignRole(UserRole::Customer->value);

    $address = CustomerAddress::query()->create([
        'tenant_id' => $tenant->id,
        'user_id' => $customer1->id,
        'label' => 'المنزل',
        'area' => 'سموحة',
        'street' => 'فوزي معاذ',
        'latitude' => 31.2156,
        'longitude' => 29.9553,
        'is_default' => true,
    ]);

    $category = Category::query()->create([
        'tenant_id' => $tenant->id,
        'name' => 'خضار',
        'slug' => 'veg',
    ]);

    Sanctum::actingAs($staff);

    // Reject offer price >= regular price
    $this->postJson('/api/v1/merchant/products', [
        'category_id' => $category->id,
        'name' => 'خيار طازج',
        'price' => 30,
        'offer_price' => 35,
        'offer_ends_at' => now()->addHours(2)->toIso8601String(),
        'stock_quantity' => 50,
    ])->assertUnprocessable();

    $offerEnds = now()->addHours(2);
    $createRes = $this->postJson('/api/v1/merchant/products', [
        'category_id' => $category->id,
        'name' => 'تفاح أحمر',
        'price' => 80,
        'offer_price' => 55,
        'offer_ends_at' => $offerEnds->toIso8601String(),
        'stock_quantity' => 30,
    ])->assertCreated();

    expect($createRes->json('data.offer_price'))->toBe(55)
        ->and($createRes->json('data.has_active_offer'))->toBeTrue()
        ->and($createRes->json('data.effective_price'))->toBe(55)
        ->and(array_key_exists('compare_at_price', $createRes->json('data')))->toBeFalse();

    $productId = (int) $createRes->json('data.id');

    // Notifications created ONLY for customers of this tenant
    expect(StoreNotification::withoutGlobalScopes()->where('user_id', $customer1->id)->where('type', 'product_offer')->count())->toBe(1)
        ->and(StoreNotification::withoutGlobalScopes()->where('user_id', $customer2->id)->where('type', 'product_offer')->count())->toBe(1)
        ->and(StoreNotification::withoutGlobalScopes()->where('user_id', $otherCustomer->id)->count())->toBe(0);

    Bus::assertDispatched(SendProductOfferNotificationJob::class, function (SendProductOfferNotificationJob $job) use ($customer1, $customer2, $otherCustomer): bool {
        return in_array($customer1->id, $job->recipientUserIds, true)
            && in_array($customer2->id, $job->recipientUserIds, true)
            && ! in_array($otherCustomer->id, $job->recipientUserIds, true);
    });

    // Customer adds product during active offer -> cart charges 55
    auth()->forgetGuards();
    Sanctum::actingAs($customer1);
    $cartRes = $this->postJson('/api/v1/storefront/cart/items', [
        'product_id' => $productId,
        'quantity' => 2,
    ], ['X-Tenant-Slug' => 'offer-store'])->assertOk();

    expect($cartRes->json('data.subtotal'))->toBe(110);

    // Advance clock past offer_ends_at -> cart & checkout revert automatically to regular price (80)
    Carbon::setTestNow($offerEnds->copy()->addMinutes(5));
    try {
        $expiredCartRes = $this->getJson('/api/v1/storefront/cart', ['X-Tenant-Slug' => 'offer-store'])->assertOk();
        expect($expiredCartRes->json('data.subtotal'))->toBe(160);

        $orderRes = $this->postJson('/api/v1/storefront/checkout', [
            'address_id' => $address->id,
            'payment_method' => 'cod',
            'delivery_slot' => 'instant',
        ], ['X-Tenant-Slug' => 'offer-store'])->assertCreated();

        expect($orderRes->json('data.subtotal'))->toBe(160);
    } finally {
        Carbon::setTestNow();
    }
});
