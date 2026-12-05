<?php

namespace App\Jobs;

use App\Models\Order;
use App\Models\Scopes\TenantScope;
use App\Models\StoreNotification;
use App\Services\TenantContext;
use Illuminate\Contracts\Queue\ShouldQueue;
use Illuminate\Foundation\Queue\Queueable;
use Illuminate\Support\Facades\Log;

class SendOrderNotificationJob implements ShouldQueue
{
    use Queueable;

    public function __construct(
        public readonly int $orderId,
        public readonly int $tenantId,
        public readonly string $eventType,
        public readonly string $title,
        public readonly string $body,
        public readonly ?int $recipientUserId = null,
    ) {}

    public function handle(): void
    {
        TenantContext::current()->withoutTenantScope(function (): void {
            $order = Order::withoutGlobalScope(TenantScope::class)->find($this->orderId);
            if ($order === null) {
                return;
            }

            StoreNotification::query()->create([
                'tenant_id' => $this->tenantId,
                'user_id' => $this->recipientUserId,
                'type' => $this->eventType,
                'title' => $this->title,
                'body' => $this->body,
                'data' => [
                    'order_id' => $order->id,
                    'order_number' => $order->order_number,
                    'status' => $order->status->value,
                ],
            ]);

            Log::info('Queued order notification processed', [
                'tenant_id' => $this->tenantId,
                'order_id' => $this->orderId,
                'event_type' => $this->eventType,
            ]);
        });
    }
}
