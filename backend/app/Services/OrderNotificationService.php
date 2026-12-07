<?php

namespace App\Services;

use App\Enums\OrderStatus;
use App\Enums\UserRole;
use App\Enums\UserStatus;
use App\Jobs\SendOrderNotificationJob;
use App\Models\Order;
use App\Models\StoreNotification;
use App\Models\Tenant;
use App\Models\User;

class OrderNotificationService
{
    public function notifyOrderCreated(Order $order, Tenant $tenant, User $customer): void
    {
        $title = "طلب جديد #{$order->order_number}";
        $body = "تم استلام طلب جديد بقيمة {$order->total} {$tenant->currency} من {$customer->name} — {$tenant->app_name}";
        $data = [
            'order_id' => $order->id,
            'order_number' => $order->order_number,
            'tenant_id' => $tenant->id,
            'tenant_name' => $tenant->app_name,
            'status' => $order->status->value,
        ];

        $recipientIds = $this->resolveManagementRecipientIds($tenant->id);
        $this->persistNotifications($recipientIds, $tenant->id, 'order_created', $title, $body, $data);

        SendOrderNotificationJob::dispatch(
            orderId: $order->id,
            tenantId: $tenant->id,
            eventType: 'order_created',
            title: $title,
            body: $body,
            recipientUserId: null,
            recipientUserIds: $recipientIds,
            alreadyPersisted: true,
        );
    }

    public function notifyOrderStatusUpdated(Order $order, OrderStatus $nextStatus): void
    {
        $tenantName = Tenant::query()->where('id', $order->tenant_id)->value('app_name');
        $statusLabel = $nextStatus->labelAr();
        $title = "تحديث حالة الطلب #{$order->order_number}";
        $body = "تغيرت حالة طلبك إلى: {$statusLabel}";
        $data = [
            'order_id' => $order->id,
            'order_number' => $order->order_number,
            'tenant_id' => $order->tenant_id,
            'tenant_name' => $tenantName,
            'status' => $nextStatus->value,
            'status_label' => $statusLabel,
        ];

        $recipientIds = [$order->user_id];
        $this->persistNotifications($recipientIds, $order->tenant_id, 'order_status', $title, $body, $data);

        SendOrderNotificationJob::dispatch(
            orderId: $order->id,
            tenantId: $order->tenant_id,
            eventType: 'order_status',
            title: $title,
            body: $body,
            recipientUserId: $order->user_id,
            recipientUserIds: $recipientIds,
            alreadyPersisted: true,
        );
    }

    /**
     * Collect active Super Admins platform-wide plus Merchant Admins and Staff of the target store.
     *
     * @return list<int>
     */
    private function resolveManagementRecipientIds(int $tenantId): array
    {
        $superAdminIds = User::query()
            ->withoutGlobalScopes()
            ->whereNull('tenant_id')
            ->where('status', UserStatus::Active)
            ->whereHas('roles', fn ($q) => $q->where('name', UserRole::SuperAdmin->value))
            ->pluck('id')
            ->map(fn (mixed $id): int => (int) $id)
            ->all();

        $storeTeamIds = User::query()
            ->withoutGlobalScopes()
            ->where('tenant_id', $tenantId)
            ->where('status', UserStatus::Active)
            ->whereHas('roles', fn ($q) => $q->whereIn('name', [
                UserRole::MerchantAdmin->value,
                UserRole::Staff->value,
            ]))
            ->pluck('id')
            ->map(fn (mixed $id): int => (int) $id)
            ->all();

        return array_values(array_unique(array_merge($superAdminIds, $storeTeamIds)));
    }

    /**
     * @param  list<int>  $recipientIds
     * @param  array<string, mixed>  $data
     */
    private function persistNotifications(
        array $recipientIds,
        int $tenantId,
        string $eventType,
        string $title,
        string $body,
        array $data,
    ): void {
        foreach ($recipientIds as $userId) {
            StoreNotification::query()->create([
                'tenant_id' => $tenantId,
                'user_id' => $userId,
                'type' => $eventType,
                'title' => $title,
                'body' => $body,
                'data' => $data,
            ]);
        }
    }
}
