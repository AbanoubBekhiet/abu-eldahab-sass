<?php

namespace App\Http\Controllers\Api\V1\Merchant;

use App\Enums\OrderStatus;
use App\Enums\ProductStatus;
use App\Enums\UserRole;
use App\Http\Controllers\Controller;
use App\Http\Resources\OrderResource;
use App\Models\Cart;
use App\Models\Category;
use App\Models\Order;
use App\Models\OrderItem;
use App\Models\Product;
use App\Models\User;
use App\Services\TenantContext;
use Carbon\Carbon;
use Illuminate\Http\JsonResponse;
use Illuminate\Support\Facades\DB;

class MerchantOverviewController extends Controller
{
    public function index(): JsonResponse
    {
        $tenantId = TenantContext::current()->id();

        $totalRevenue = (float) Order::query()
            ->where('status', '!=', OrderStatus::Cancelled)
            ->sum('total');

        $today = Carbon::today();

        $todaySales = (float) Order::query()
            ->whereDate('placed_at', $today)
            ->where('status', '!=', OrderStatus::Cancelled)
            ->sum('total');

        $monthSales = (float) Order::query()
            ->whereYear('placed_at', $today->year)
            ->whereMonth('placed_at', $today->month)
            ->where('status', '!=', OrderStatus::Cancelled)
            ->sum('total');

        $ordersTodayCount = Order::query()
            ->whereDate('placed_at', $today)
            ->count();

        $activeOrdersCount = Order::query()
            ->whereIn('status', [
                OrderStatus::Pending,
                OrderStatus::Confirmed,
                OrderStatus::Preparing,
                OrderStatus::OutForDelivery,
            ])
            ->count();

        $pendingOrdersCount = Order::query()->where('status', OrderStatus::Pending)->count();
        $totalProductsCount = Product::query()->count();
        $lowStockCount = Product::query()
            ->whereColumn('stock_quantity', '<=', 'low_stock_threshold')
            ->where('status', '!=', ProductStatus::Archived)
            ->count();
        $totalCategoriesCount = Category::query()->count();
        $totalCustomersCount = User::query()
            ->where('tenant_id', $tenantId)
            ->whereHas('roles', fn ($q) => $q->where('name', UserRole::Customer->value))
            ->count();
        $activeCartsCount = Cart::query()
            ->where('status', 'active')
            ->where('items_count', '>', 0)
            ->count();

        $weeklyRevenue = [];
        for ($i = 6; $i >= 0; $i--) {
            $date = Carbon::today()->subDays($i);
            $dayQuery = Order::query()
                ->whereDate('placed_at', $date)
                ->where('status', '!=', OrderStatus::Cancelled);

            $weeklyRevenue[] = [
                'date' => $date->toDateString(),
                'label' => $date->translatedFormat('D'),
                'revenue' => (float) (clone $dayQuery)->sum('total'),
                'orders_count' => (clone $dayQuery)->count(),
            ];
        }

        $categorySales = DB::table('order_items')
            ->join('orders', 'order_items.order_id', '=', 'orders.id')
            ->leftJoin('products', 'order_items.product_id', '=', 'products.id')
            ->leftJoin('categories', 'products.category_id', '=', 'categories.id')
            ->where('order_items.tenant_id', $tenantId)
            ->where('orders.status', '!=', OrderStatus::Cancelled->value)
            ->select([
                DB::raw('COALESCE(categories.id, 0) as category_id'),
                DB::raw("COALESCE(categories.name, 'أخرى') as name"),
                DB::raw('SUM(order_items.line_total) as total_sales'),
            ])
            ->groupBy('categories.id', 'categories.name')
            ->orderByDesc('total_sales')
            ->limit(5)
            ->get();

        $salesSum = max((float) $categorySales->sum('total_sales'), 1.0);
        $categoryBreakdown = $categorySales->map(fn ($row): array => [
            'category_id' => (int) $row->category_id,
            'name' => (string) $row->name,
            'total_sales' => (float) $row->total_sales,
            'percentage' => (int) round(((float) $row->total_sales / $salesSum) * 100),
        ]);

        $recentOrders = Order::query()
            ->withCount('items')
            ->latest('placed_at')
            ->limit(5)
            ->get();

        $topProducts = OrderItem::query()
            ->join('orders', 'order_items.order_id', '=', 'orders.id')
            ->where('order_items.tenant_id', $tenantId)
            ->where('orders.status', '!=', OrderStatus::Cancelled->value)
            ->whereNotNull('order_items.product_id')
            ->select([
                'order_items.product_id',
                DB::raw('MAX(order_items.product_name_snapshot) as name'),
                DB::raw('SUM(order_items.quantity) as total_qty'),
                DB::raw('SUM(order_items.line_total) as total_revenue'),
            ])
            ->groupBy('order_items.product_id')
            ->orderByDesc('total_qty')
            ->limit(5)
            ->get();

        return response()->json([
            'data' => [
                'kpis' => [
                    'total_revenue' => $totalRevenue,
                    'today_sales' => $todaySales,
                    'month_sales' => $monthSales,
                    'orders_today_count' => $ordersTodayCount,
                    'active_orders_count' => $activeOrdersCount,
                    'pending_orders_count' => $pendingOrdersCount,
                    'total_products_count' => $totalProductsCount,
                    'low_stock_count' => $lowStockCount,
                    'total_categories_count' => $totalCategoriesCount,
                    'total_customers_count' => $totalCustomersCount,
                    'active_carts_count' => $activeCartsCount,
                ],
                'weekly_revenue' => $weeklyRevenue,
                'category_breakdown' => $categoryBreakdown,
                'recent_orders' => OrderResource::collection($recentOrders),
                'top_products' => $topProducts,
            ],
        ]);
    }
}
