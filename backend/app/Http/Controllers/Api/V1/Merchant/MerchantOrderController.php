<?php

namespace App\Http\Controllers\Api\V1\Merchant;

use App\Actions\Merchant\UpdateOrderStatusAction;
use App\Enums\OrderStatus;
use App\Enums\PaymentStatus;
use App\Http\Controllers\Controller;
use App\Http\Requests\Merchant\UpdateOrderStatusRequest;
use App\Http\Resources\OrderResource;
use App\Models\Order;
use App\Models\User;
use App\Services\AuditLogger;
use App\Services\TenantContext;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Gate;

class MerchantOrderController extends Controller
{
    public function __construct(
        private readonly UpdateOrderStatusAction $updateStatusAction,
        private readonly AuditLogger $auditLogger,
    ) {}

    public function index(Request $request): JsonResponse
    {
        Gate::authorize('viewAny', Order::class);

        $status = $request->string('status')->toString();
        $paymentStatus = $request->string('payment_status')->toString();
        $search = $request->string('search')->toString();

        $orders = Order::query()
            ->withCount('items')
            ->when($status !== '' && $status !== 'all', fn ($q) => $q->where('status', $status))
            ->when($paymentStatus !== '' && $paymentStatus !== 'all', fn ($q) => $q->where('payment_status', $paymentStatus))
            ->when($search !== '', function ($q) use ($search): void {
                $q->where(function ($sub) use ($search): void {
                    $sub->where('order_number', 'like', "%{$search}%")
                        ->orWhere('customer_name_snapshot', 'like', "%{$search}%")
                        ->orWhere('customer_phone_snapshot', 'like', "%{$search}%");
                });
            })
            ->latest('placed_at')
            ->paginate($request->integer('per_page', 15));

        $counts = [
            'all' => Order::query()->count(),
            'pending' => Order::query()->where('status', OrderStatus::Pending)->count(),
            'confirmed' => Order::query()->where('status', OrderStatus::Confirmed)->count(),
            'preparing' => Order::query()->where('status', OrderStatus::Preparing)->count(),
            'out_for_delivery' => Order::query()->where('status', OrderStatus::OutForDelivery)->count(),
            'delivered' => Order::query()->where('status', OrderStatus::Delivered)->count(),
            'cancelled' => Order::query()->where('status', OrderStatus::Cancelled)->count(),
        ];

        return response()->json([
            'data' => OrderResource::collection($orders),
            'meta' => [
                'current_page' => $orders->currentPage(),
                'last_page' => $orders->lastPage(),
                'per_page' => $orders->perPage(),
                'total' => $orders->total(),
                'counts' => $counts,
            ],
        ]);
    }

    public function show(Order $order): JsonResponse
    {
        Gate::authorize('view', $order);

        return response()->json([
            'data' => new OrderResource($order->load(['items.product.media', 'statusHistories.changedBy'])),
        ]);
    }

    public function updateStatus(UpdateOrderStatusRequest $request, Order $order): JsonResponse
    {
        Gate::authorize('updateStatus', $order);

        $validated = $request->validated();
        /** @var User $actor */
        $actor = $request->user();

        $updated = $this->updateStatusAction->execute(
            order: $order,
            nextStatus: OrderStatus::from((string) $validated['status']),
            actor: $actor,
            paymentStatus: ! empty($validated['payment_status']) ? PaymentStatus::from((string) $validated['payment_status']) : null,
            note: $validated['note'] ?? null,
            cancellationReason: $validated['cancellation_reason'] ?? null,
        );

        if (TenantContext::current()->isImpersonating()) {
            $this->auditLogger->log(
                action: 'merchant.order_status_updated',
                actor: $actor,
                auditable: $updated,
                tenantId: $updated->tenant_id,
                metadata: ['status' => $updated->status->value],
                request: $request,
            );
        }

        return response()->json([
            'data' => new OrderResource($updated),
        ]);
    }
}
