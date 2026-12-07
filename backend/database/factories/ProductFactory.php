<?php

namespace Database\Factories;

use App\Enums\ProductStatus;
use App\Models\Category;
use App\Models\Product;
use App\Models\Tenant;
use Illuminate\Database\Eloquent\Factories\Factory;
use Illuminate\Support\Str;

/** @extends Factory<Product> */
class ProductFactory extends Factory
{
    protected $model = Product::class;

    /**
     * @return array<string, mixed>
     */
    public function definition(): array
    {
        $name = fake()->words(3, true);

        return [
            'tenant_id' => Tenant::factory(),
            'category_id' => Category::factory(),
            'name' => $name,
            'name_en' => $name,
            'slug' => Str::slug($name).'-'.Str::lower(Str::random(5)),
            'sku' => 'SKU-'.strtoupper(Str::random(6)),
            'description' => fake()->sentence(),
            'price' => fake()->randomFloat(2, 15, 450),
            'offer_price' => null,
            'offer_ends_at' => null,
            'stock_quantity' => 25,
            'low_stock_threshold' => 5,
            'unit_label' => 'قطعة',
            'status' => ProductStatus::Active,
            'is_featured' => false,
        ];
    }
}
