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
use App\Models\Tenant;
use App\Services\TenantContext;
use App\Support\MediaUrl;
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

            $todayStart = now()->startOfDay();
            $monthStart = now()->startOfMonth();
            $orderCounts = Order::withoutGlobalScope(TenantScope::class)
                ->selectRaw(
                    'tenant_id, SUM(CASE WHEN COALESCE(placed_at, created_at) >= ? THEN 1 ELSE 0 END) as today_count, SUM(CASE WHEN COALESCE(placed_at, created_at) >= ? THEN 1 ELSE 0 END) as month_count',
                    [$todayStart, $monthStart]
                )
                ->groupBy('tenant_id')
                ->get()
                ->keyBy('tenant_id');

            $storeStats = Tenant::query()
                ->with('media')
                ->orderBy('app_name')
                ->get()
                ->map(function (Tenant $tenant) use ($orderCounts, $request): array {
                    $row = $orderCounts->get($tenant->id);
                    $logo = $tenant->getFirstMedia('logo');

                    return [
                        'tenant_id' => $tenant->id,
                        'app_name' => $tenant->app_name,
                        'logo_thumb_url' => MediaUrl::fromMedia($logo, $request, 'thumb'),
                        'today_orders_count' => (int) ($row->today_count ?? 0),
                        'month_orders_count' => (int) ($row->month_count ?? 0),
                    ];
                })
                ->sortByDesc('month_orders_count')
                ->values()
                ->all();

            return response()->json([
                'data' => OrderResource::collection($orders),
                'meta' => [
                    'current_page' => $orders->currentPage(),
                    'last_page' => $orders->lastPage(),
                    'per_page' => $orders->perPage(),
                    'total' => $orders->total(),
                    'store_stats' => $storeStats,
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
                ->with(['tenant.media', 'user', 'items.product.media', 'items.variant'])
                ->where('status', 'active')
                ->where('items_count', '>', 0)
                ->when($tenantId > 0, fn ($q) => $q->where('tenant_id', $tenantId))
                ->latest('last_activity_at')
                ->paginate($request->integer('per_page', 15));

            $cartCounts = Cart::withoutGlobalScope(TenantScope::class)
                ->where('status', 'active')
                ->where('items_count', '>', 0)
                ->selectRaw('tenant_id, COUNT(*) as active_carts_count')
                ->groupBy('tenant_id')
                ->pluck('active_carts_count', 'tenant_id');

            $storeStats = Tenant::query()
                ->with('media')
                ->orderBy('app_name')
                ->get()
                ->map(function (Tenant $tenant) use ($cartCounts, $request): array {
                    $logo = $tenant->getFirstMedia('logo');

                    return [
                        'tenant_id' => $tenant->id,
                        'app_name' => $tenant->app_name,
                        'logo_thumb_url' => MediaUrl::fromMedia($logo, $request, 'thumb'),
                        'active_carts_count' => (int) ($cartCounts->get($tenant->id) ?? 0),
                    ];
                })
                ->sortByDesc('active_carts_count')
                ->values()
                ->all();

            return response()->json([
                'data' => CartResource::collection($carts),
                'meta' => [
                    'current_page' => $carts->currentPage(),
                    'last_page' => $carts->lastPage(),
                    'per_page' => $carts->perPage(),
                    'total' => $carts->total(),
                    'store_stats' => $storeStats,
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
