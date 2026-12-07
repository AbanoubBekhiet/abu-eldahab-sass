<?php

namespace App\Actions\Merchant;

use App\Enums\OrderStatus;
use App\Enums\PaymentStatus;
use App\Events\OrderStatusUpdated;
use App\Models\Order;
use App\Models\OrderStatusHistory;
use App\Models\User;
use App\Services\OrderNotificationService;
use Illuminate\Support\Facades\DB;
use Illuminate\Validation\ValidationException;

class UpdateOrderStatusAction
{
    public function __construct(
        private readonly OrderNotificationService $notificationService,
    ) {}

    public function execute(
        Order $order,
        OrderStatus $nextStatus,
        User $actor,
        ?PaymentStatus $paymentStatus = null,
        ?string $note = null,
        ?string $cancellationReason = null,
    ): Order {
        $result = DB::transaction(function () use ($order, $nextStatus, $actor, $paymentStatus, $note, $cancellationReason): array {
            $current = $order->status;

            if ($current !== $nextStatus && ! $current->canTransitionTo($nextStatus)) {
                throw ValidationException::withMessages([
                    'status' => ["Cannot transition order from [{$current->value}] to [{$nextStatus->value}]."],
                ]);
            }

            $updates = [
                'status' => $nextStatus,
            ];

            if ($paymentStatus !== null) {
                $updates['payment_status'] = $paymentStatus;
            }

            if ($nextStatus === OrderStatus::Delivered) {
                $updates['delivered_at'] = now();
                if ($order->payment_status === PaymentStatus::Unpaid && $paymentStatus === null) {
                    $updates['payment_status'] = PaymentStatus::Paid;
                }
            }

            if ($nextStatus === OrderStatus::Cancelled) {
                $updates['cancelled_at'] = now();
                $updates['cancellation_reason'] = $cancellationReason ?? $note;
            }

            $order->update($updates);

            if ($current !== $nextStatus) {
                OrderStatusHistory::query()->create([
                    'order_id' => $order->id,
                    'from_status' => $current,
                    'to_status' => $nextStatus,
                    'changed_by_user_id' => $actor->id,
                    'note' => $note ?? $cancellationReason,
                ]);

                OrderStatusUpdated::dispatch($order, $current, $nextStatus);
            }

            return [
                'order' => $order->fresh(['items', 'statusHistories.changedBy']) ?? $order,
                'changed' => $current !== $nextStatus,
            ];
        });

        /** @var Order $freshOrder */
        $freshOrder = $result['order'];
        if ($result['changed']) {
            $this->notificationService->notifyOrderStatusUpdated($freshOrder, $nextStatus);
        }

        return $freshOrder;
    }
}
