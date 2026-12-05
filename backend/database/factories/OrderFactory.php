<?php

namespace Database\Factories;

use App\Enums\DeliverySlot;
use App\Enums\OrderStatus;
use App\Enums\PaymentMethod;
use App\Enums\PaymentStatus;
use App\Models\Order;
use App\Models\Tenant;
use App\Models\User;
use Illuminate\Database\Eloquent\Factories\Factory;
use Illuminate\Support\Str;

/** @extends Factory<Order> */
class OrderFactory extends Factory
{
    protected $model = Order::class;

    /**
     * @return array<string, mixed>
     */
    public function definition(): array
    {
        return [
            'tenant_id' => Tenant::factory(),
            'user_id' => User::factory(),
            'order_number' => 'ORD-'.strtoupper(Str::random(6)),
            'status' => OrderStatus::Pending,
            'payment_method' => PaymentMethod::Cod,
            'payment_status' => PaymentStatus::Unpaid,
            'delivery_slot' => DeliverySlot::Instant,
            'subtotal' => 100,
            'delivery_fee' => 20,
            'discount_amount' => 0,
            'total' => 120,
            'shipping_address_snapshot' => ['area' => 'سموحة', 'street' => 'شارع فوزي معاذ'],
            'customer_name_snapshot' => fake()->name(),
            'customer_phone_snapshot' => '+201000000000',
            'placed_at' => now(),
        ];
    }
}
