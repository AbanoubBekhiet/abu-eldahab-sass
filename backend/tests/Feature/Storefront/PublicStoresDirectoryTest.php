<?php

use App\Enums\TenantStatus;
use App\Models\Tenant;
use App\Support\MediaUrl;
use Illuminate\Http\Request;

it('rebases media urls to the incoming request host and encodes non-ascii filenames', function (): void {
    $request = Request::create('http://192.168.1.50:8000/api/v1/public/stores', 'GET');

    $rebased = MediaUrl::rebase('http://localhost:8000/storage/3/باهي-ب-15.webp', $request);

    expect($rebased)->toBe('http://192.168.1.50:8000/storage/3/%D8%A8%D8%A7%D9%87%D9%8A-%D8%A8-15.webp');
});

it('lists active onboarded stores publicly with branding details and hides pending/suspended stores', function (): void {
    Tenant::factory()->create([
        'slug' => 'active-fresh-store',
        'app_name' => 'متجر السعادة',
        'status' => TenantStatus::Active,
        'onboarded_at' => now(),
    ]);

    Tenant::factory()->create([
        'slug' => 'pending-store',
        'app_name' => 'متجر قيد التجهيز',
        'status' => TenantStatus::PendingOnboarding,
        'onboarded_at' => null,
    ]);

    Tenant::factory()->create([
        'slug' => 'suspended-store',
        'app_name' => 'متجر موقوف',
        'status' => TenantStatus::Suspended,
        'onboarded_at' => now(),
    ]);

    $response = $this->getJson('/api/v1/public/stores');

    $response->assertOk()
        ->assertJsonCount(1, 'data')
        ->assertJsonPath('data.0.slug', 'active-fresh-store')
        ->assertJsonPath('data.0.app_name', 'متجر السعادة')
        ->assertJsonStructure([
            'data' => [
                '*' => ['id', 'uuid', 'slug', 'app_name', 'logo_url', 'logo_thumb_url', 'colors'],
            ],
        ]);
});
