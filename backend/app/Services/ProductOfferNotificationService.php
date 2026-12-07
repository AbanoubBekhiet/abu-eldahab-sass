<?php

namespace App\Services;

use App\Enums\UserRole;
use App\Enums\UserStatus;
use App\Jobs\SendProductOfferNotificationJob;
use App\Models\Product;
use App\Models\StoreNotification;
use App\Models\Tenant;
use App\Models\User;

class ProductOfferNotificationService
{
    public function notifyOfferCreated(Product $product): void
    {
        if (! $product->hasActiveOffer()) {
            return;
        }

        $tenant = $product->relationLoaded('tenant')
            ? $product->tenant
            : Tenant::query()->find($product->tenant_id);

        if ($tenant === null) {
            return;
        }

        $customerIds = User::query()
            ->withoutGlobalScopes()
            ->where('tenant_id', $tenant->id)
            ->where('status', UserStatus::Active)
            ->whereHas('roles', fn ($q) => $q->where('name', UserRole::Customer->value))
            ->pluck('id')
            ->map(fn (mixed $id): int => (int) $id)
            ->all();

        if ($customerIds === []) {
            return;
        }

        $offerPriceFormatted = $this->formatPrice((float) $product->offer_price);
        $regularPriceFormatted = $this->formatPrice((float) $product->price);
        $endsAtFormatted = $product->offer_ends_at?->copy()->timezone('Africa/Cairo')->format('Y-m-d H:i') ?? '';

        $title = "عرض جديد على {$product->name}";
        $body = "احصل على {$product->name} بسعر {$offerPriceFormatted} {$tenant->currency} بدلاً من {$regularPriceFormatted} {$tenant->currency}"
            .($endsAtFormatted !== '' ? " حتى {$endsAtFormatted}" : '');

        $data = [
            'type' => 'product_offer',
            'product_id' => $product->id,
            'tenant_id' => $tenant->id,
            'tenant_name' => $tenant->app_name,
            'offer_price' => (float) $product->offer_price,
            'regular_price' => (float) $product->price,
            'offer_ends_at' => $product->offer_ends_at?->toIso8601String(),
        ];

        $now = now();
        $rows = array_map(fn (int $userId): array => [
            'tenant_id' => $tenant->id,
            'user_id' => $userId,
            'type' => 'product_offer',
            'title' => $title,
            'body' => $body,
            'data' => json_encode($data, JSON_UNESCAPED_UNICODE),
            'created_at' => $now,
        ], $customerIds);

        foreach (array_chunk($rows, 200) as $chunk) {
            StoreNotification::query()->insert($chunk);
        }

        SendProductOfferNotificationJob::dispatch(
            productId: $product->id,
            tenantId: $tenant->id,
            recipientUserIds: $customerIds,
            title: $title,
            body: $body,
            data: $data,
        );
    }

    private function formatPrice(float $amount): string
    {
        return rtrim(rtrim(number_format($amount, 2, '.', ''), '0'), '.');
    }
}
