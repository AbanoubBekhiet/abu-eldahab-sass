<?php

namespace App\Http\Controllers\Api\V1\Admin;

use App\Enums\OrderStatus;
use App\Enums\TenantStatus;
use App\Http\Controllers\Controller;
use App\Http\Resources\Admin\AuditLogResource;
use App\Http\Resources\Admin\TenantResource;
use App\Models\AuditLog;
use App\Models\Cart;
use App\Models\Order;
use App\Models\Scopes\TenantScope;
use App\Models\Tenant;
use App\Models\User;
use App\Services\TenantContext;
use Carbon\Carbon;
use Illuminate\Http\JsonResponse;

class AdminOverviewController extends Controller
{
    public function index(): JsonResponse
    {
        return TenantContext::current()->withoutTenantScope(function (): JsonResponse {
            $totalRevenue = (float) Order::withoutGlobalScope(TenantScope::class)
                ->where('status', '!=', OrderStatus::Cancelled)
                ->sum('total');

            $activeOrdersCount = Order::withoutGlobalScope(TenantScope::class)
                ->whereIn('status', [
                    OrderStatus::Pending,
                    OrderStatus::Confirmed,
                    OrderStatus::Preparing,
                    OrderStatus::OutForDelivery,
                ])
                ->count();

            $activeCartsCount = Cart::withoutGlobalScope(TenantScope::class)
                ->where('status', 'active')
                ->where('items_count', '>', 0)
                ->count();

            $totalCustomers = User::query()
                ->whereHas('roles', fn ($q) => $q->where('name', 'customer'))
                ->count();

            $tenantsTotal = Tenant::query()->count();
            $tenantsActive = Tenant::query()->where('status', TenantStatus::Active)->count();
            $tenantsPending = Tenant::query()->where('status', TenantStatus::PendingOnboarding)->count();
            $tenantsSuspended = Tenant::query()->where('status', TenantStatus::Suspended)->count();

            $weeklyRevenue = [];
            for ($i = 6; $i >= 0; $i--) {
                $date = Carbon::today()->subDays($i);
                $dayQuery = Order::withoutGlobalScope(TenantScope::class)
                    ->whereDate('placed_at', $date)
                    ->where('status', '!=', OrderStatus::Cancelled);

                $weeklyRevenue[] = [
                    'date' => $date->toDateString(),
                    'label' => $date->translatedFormat('D'),
                    'revenue' => (float) (clone $dayQuery)->sum('total'),
                    'orders_count' => (clone $dayQuery)->count(),
                ];
            }

            $topTenants = Tenant::query()
                ->with(['media'])
                ->withCount(['orders', 'products'])
                ->withSum(['orders' => fn ($q) => $q->where('status', '!=', OrderStatus::Cancelled)], 'total')
                ->orderByDesc('orders_sum_total')
                ->limit(5)
                ->get();

            $recentActivity = AuditLog::query()
                ->with(['actor', 'impersonator', 'tenant'])
                ->latest('created_at')
                ->limit(8)
                ->get();

            return response()->json([
                'data' => [
                    'kpis' => [
                        'total_revenue' => $totalRevenue,
                        'active_orders_count' => $activeOrdersCount,
                        'active_carts_count' => $activeCartsCount,
                        'total_customers_count' => $totalCustomers,
                        'tenants_total' => $tenantsTotal,
                        'tenants_active' => $tenantsActive,
                        'tenants_pending' => $tenantsPending,
                        'tenants_suspended' => $tenantsSuspended,
                    ],
                    'weekly_series' => $weeklyRevenue,
                    'top_tenants' => TenantResource::collection($topTenants),
                    'recent_activity' => AuditLogResource::collection($recentActivity),
                ],
            ]);
        });
    }
}
