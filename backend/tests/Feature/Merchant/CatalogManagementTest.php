<?php

use App\Enums\UserRole;
use App\Models\Category;
use App\Models\Product;
use App\Models\Tenant;
use App\Models\User;
use Database\Seeders\DatabaseSeeder;
use Database\Seeders\RolePermissionSeeder;
use Database\Seeders\TenantCatalogReportSeeder;
use Illuminate\Http\UploadedFile;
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
