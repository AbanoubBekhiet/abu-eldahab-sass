<?php

namespace App\Http\Controllers\Api\V1\Admin;

use App\Http\Controllers\Controller;
use App\Http\Resources\Admin\AuditLogResource;
use App\Http\Resources\CartResource;
use App\Http\Resources\OrderResource;
use App\Models\AuditLog;
use App\Models\Cart;
use App\Models\Order;
use App\Models\Scopes\TenantScope;
use App\Services\TenantContext;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;

class AdminOversightController extends Controller
{
    public function orders(Request $request): JsonResponse
    {
        return TenantContext::current()->withoutTenantScope(function () use ($request): JsonResponse {
            $tenantId = $request->integer('tenant_id');
            $status = $request->string('status')->toString();
            $search = $request->string('search')->toString();

            $orders = Order::withoutGlobalScope(TenantScope::class)
                ->with(['tenant'])
                ->withCount('items')
                ->when($tenantId > 0, fn ($q) => $q->where('tenant_id', $tenantId))
                ->when($status !== '' && $status !== 'all', fn ($q) => $q->where('status', $status))
                ->when($search !== '', function ($q) use ($search): void {
                    $q->where(function ($sub) use ($search): void {
                        $sub->where('order_number', 'like', "%{$search}%")
                            ->orWhere('customer_name_snapshot', 'like', "%{$search}%")
                            ->orWhere('customer_phone_snapshot', 'like', "%{$search}%");
                    });
                })
                ->latest('placed_at')
                ->paginate($request->integer('per_page', 15));

            return response()->json([
                'data' => OrderResource::collection($orders),
                'meta' => [
                    'current_page' => $orders->currentPage(),
                    'last_page' => $orders->lastPage(),
                    'per_page' => $orders->perPage(),
                    'total' => $orders->total(),
                ],
            ]);
        });
    }

    public function showOrder(int $orderId): JsonResponse
    {
        return TenantContext::current()->withoutTenantScope(function () use ($orderId): JsonResponse {
            $order = Order::withoutGlobalScope(TenantScope::class)
                ->with(['tenant', 'items', 'statusHistories.changedBy'])
                ->findOrFail($orderId);

            return response()->json(['data' => new OrderResource($order)]);
        });
    }

    public function activeCarts(Request $request): JsonResponse
    {
        return TenantContext::current()->withoutTenantScope(function () use ($request): JsonResponse {
            $tenantId = $request->integer('tenant_id');

            $carts = Cart::withoutGlobalScope(TenantScope::class)
                ->with(['tenant', 'user', 'items.product.media', 'items.variant'])
                ->where('status', 'active')
                ->where('items_count', '>', 0)
                ->when($tenantId > 0, fn ($q) => $q->where('tenant_id', $tenantId))
                ->latest('last_activity_at')
                ->paginate($request->integer('per_page', 15));

            return response()->json([
                'data' => CartResource::collection($carts),
                'meta' => [
                    'current_page' => $carts->currentPage(),
                    'last_page' => $carts->lastPage(),
                    'per_page' => $carts->perPage(),
                    'total' => $carts->total(),
                ],
            ]);
        });
    }

    public function auditLogs(Request $request): JsonResponse
    {
        $tenantId = $request->integer('tenant_id');
        $action = $request->string('action')->toString();

        $logs = AuditLog::query()
            ->with(['actor', 'impersonator', 'tenant'])
            ->when($tenantId > 0, fn ($q) => $q->where('tenant_id', $tenantId))
            ->when($action !== '', fn ($q) => $q->where('action', $action))
            ->latest('created_at')
            ->paginate($request->integer('per_page', 20));

        return response()->json([
            'data' => AuditLogResource::collection($logs),
            'meta' => [
                'current_page' => $logs->currentPage(),
                'last_page' => $logs->lastPage(),
                'per_page' => $logs->perPage(),
                'total' => $logs->total(),
            ],
        ]);
    }
}
