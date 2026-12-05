<?php

namespace Database\Factories;

use App\Enums\TenantStatus;
use App\Models\Tenant;
use Illuminate\Database\Eloquent\Factories\Factory;
use Illuminate\Support\Str;

/** @extends Factory<Tenant> */
class TenantFactory extends Factory
{
    protected $model = Tenant::class;

    /**
     * @return array<string, mixed>
     */
    public function definition(): array
    {
        $name = fake()->company();

        return [
            'uuid' => (string) Str::uuid(),
            'slug' => Str::slug($name).'-'.Str::lower(Str::random(4)),
            'app_name' => $name,
            'app_name_en' => $name,
            'status' => TenantStatus::Active,
            'primary_color' => '#1B365D',
            'secondary_color' => '#005A9C',
            'accent_color' => '#60C1E5',
            'phone' => '+20100'.fake()->numerify('#######'),
            'whatsapp' => '+20100'.fake()->numerify('#######'),
            'email' => fake()->safeEmail(),
            'address' => fake()->address(),
            'delivery_area' => 'سموحة، الإسكندرية',
            'currency' => 'EGP',
            'delivery_fee' => 20,
            'onboarded_at' => now(),
        ];
    }

    public function pendingOnboarding(): static
    {
        return $this->state(fn (): array => [
            'status' => TenantStatus::PendingOnboarding,
            'onboarded_at' => null,
        ]);
    }
}
