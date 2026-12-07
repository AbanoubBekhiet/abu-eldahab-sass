<?php

namespace App\Jobs;

use App\Models\Order;
use App\Models\Scopes\TenantScope;
use App\Models\StoreNotification;
use App\Services\PushNotificationService;
use App\Services\TenantContext;
use Illuminate\Contracts\Queue\ShouldQueue;
use Illuminate\Foundation\Queue\Queueable;
use Illuminate\Support\Facades\Log;

class SendOrderNotificationJob implements ShouldQueue
{
    use Queueable;

    /**
     * @param  list<int>  $recipientUserIds
     */
    public function __construct(
        public readonly int $orderId,
        public readonly int $tenantId,
        public readonly string $eventType,
        public readonly string $title,
        public readonly string $body,
        public readonly ?int $recipientUserId = null,
        public readonly array $recipientUserIds = [],
        public readonly bool $alreadyPersisted = false,
    ) {}

    public function handle(PushNotificationService $pushService): void
    {
        TenantContext::current()->withoutTenantScope(function () use ($pushService): void {
            $order = Order::withoutGlobalScope(TenantScope::class)->find($this->orderId);
            if ($order === null) {
                return;
            }

            $data = [
                'order_id' => $order->id,
                'order_number' => $order->order_number,
                'tenant_id' => $this->tenantId,
                'status' => $order->status->value,
                'type' => $this->eventType,
            ];

            if (! $this->alreadyPersisted) {
                $targets = $this->recipientUserIds !== []
                    ? $this->recipientUserIds
                    : ($this->recipientUserId !== null ? [$this->recipientUserId] : [null]);

                foreach ($targets as $userId) {
                    StoreNotification::query()->create([
                        'tenant_id' => $this->tenantId,
                        'user_id' => $userId,
                        'type' => $this->eventType,
                        'title' => $this->title,
                        'body' => $this->body,
                        'data' => $data,
                    ]);
                }
            }

            $pushUserIds = $this->recipientUserIds !== []
                ? $this->recipientUserIds
                : ($this->recipientUserId !== null ? [$this->recipientUserId] : []);

            $pushService->sendToUsers($pushUserIds, $this->title, $this->body, $data);

            Log::info('Queued order notification processed', [
                'tenant_id' => $this->tenantId,
                'order_id' => $this->orderId,
                'event_type' => $this->eventType,
                'recipients' => count($pushUserIds),
            ]);
        });
    }
}
