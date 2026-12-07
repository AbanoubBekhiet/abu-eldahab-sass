<?php

namespace App\Jobs;

use App\Models\Product;
use App\Models\Scopes\TenantScope;
use App\Services\PushNotificationService;
use App\Services\TenantContext;
use Illuminate\Contracts\Queue\ShouldQueue;
use Illuminate\Foundation\Queue\Queueable;
use Illuminate\Support\Facades\Log;

class SendProductOfferNotificationJob implements ShouldQueue
{
    use Queueable;

    /**
     * @param  list<int>  $recipientUserIds
     * @param  array<string, mixed>  $data
     */
    public function __construct(
        public readonly int $productId,
        public readonly int $tenantId,
        public readonly array $recipientUserIds,
        public readonly string $title,
        public readonly string $body,
        public readonly array $data = [],
    ) {}

    public function handle(PushNotificationService $pushService): void
    {
        TenantContext::current()->withoutTenantScope(function () use ($pushService): void {
            $product = Product::withoutGlobalScope(TenantScope::class)->find($this->productId);
            if ($product === null || $this->recipientUserIds === []) {
                return;
            }

            $pushService->sendToUsers($this->recipientUserIds, $this->title, $this->body, $this->data);

            Log::info('Product offer push notification processed', [
                'tenant_id' => $this->tenantId,
                'product_id' => $this->productId,
                'recipients' => count($this->recipientUserIds),
            ]);
        });
    }
}
