<?php

namespace Database\Factories;

use App\Models\Product;
use App\Models\ProductVariant;
use App\Models\Tenant;
use Illuminate\Database\Eloquent\Factories\Factory;

/** @extends Factory<ProductVariant> */
class ProductVariantFactory extends Factory
{
    protected $model = ProductVariant::class;

    /**
     * @return array<string, mixed>
     */
    public function definition(): array
    {
        return [
            'tenant_id' => Tenant::factory(),
            'product_id' => Product::factory(),
            'label' => '1 كجم',
            'label_en' => '1 kg',
            'price' => 50,
            'stock_quantity' => 20,
            'is_default' => true,
            'sort_order' => 0,
            'is_active' => true,
        ];
    }
}
