<?php

use App\Enums\UserRole;
use App\Models\Tenant;
use App\Models\User;
use Database\Seeders\DatabaseSeeder;
use Database\Seeders\RolePermissionSeeder;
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

    // Create parent and child category
    $parentRes = $this->post('/api/v1/merchant/categories', [
        'name' => 'مشروبات',
        'sort_order' => 1,
        'image' => UploadedFile::fake()->image('drinks.png', 300, 300),
    ], ['Accept' => 'application/json'])->assertCreated();

    $parentId = $parentRes->json('data.id');

    $childRes = $this->postJson('/api/v1/merchant/categories', [
        'parent_id' => $parentId,
        'name' => 'عصائر طبيعية',
        'sort_order' => 2,
    ])->assertCreated();

    $childId = $childRes->json('data.id');

    // Reorder categories
    $this->patchJson('/api/v1/merchant/categories/reorder', [
        'items' => [
            ['id' => $childId, 'sort_order' => 0, 'parent_id' => $parentId],
            ['id' => $parentId, 'sort_order' => 1, 'parent_id' => null],
        ],
    ])->assertOk();

    // Create product with variants and image
    $productRes = $this->post('/api/v1/merchant/products', [
        'category_id' => $parentId,
        'name' => 'عصير برتقال طازج',
        'sku' => 'DRK-001',
        'price' => 35,
        'stock_quantity' => 50,
        'low_stock_threshold' => 10,
        'variants' => [
            ['label' => '500 مل', 'price' => 20, 'stock_quantity' => 25, 'is_default' => false],
            ['label' => '1 لتر', 'price' => 35, 'stock_quantity' => 25, 'is_default' => true],
        ],
        'images' => [UploadedFile::fake()->image('juice.jpg', 600, 600)],
    ], ['Accept' => 'application/json'])->assertCreated();

    expect($productRes->json('data.variants'))->toHaveCount(2)
        ->and($productRes->json('data.images'))->toHaveCount(1);

    // Verify products summary
    $this->getJson('/api/v1/merchant/products')
        ->assertOk()
        ->assertJsonPath('meta.summary.total', 1)
        ->assertJsonPath('meta.summary.in_stock', 1);
});
