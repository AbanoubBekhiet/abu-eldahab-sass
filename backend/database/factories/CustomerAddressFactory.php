<?php

namespace Database\Factories;

use App\Models\CustomerAddress;
use App\Models\Tenant;
use App\Models\User;
use Illuminate\Database\Eloquent\Factories\Factory;

/** @extends Factory<CustomerAddress> */
class CustomerAddressFactory extends Factory
{
    protected $model = CustomerAddress::class;

    /**
     * @return array<string, mixed>
     */
    public function definition(): array
    {
        return [
            'tenant_id' => Tenant::factory(),
            'user_id' => User::factory(),
            'label' => 'المنزل',
            'governorate' => 'الإسكندرية',
            'city' => 'الإسكندرية',
            'area' => 'سموحة',
            'street' => '14 شارع فوزي معاذ',
            'building' => '12',
            'floor' => '3',
            'apartment' => '6',
            'is_default' => true,
        ];
    }
}
