<?php

namespace App\Http\Controllers\Api\V1\Storefront;

use App\Enums\CartStatus;
use App\Enums\OrderStatus;
use App\Enums\ProductStatus;
use App\Http\Controllers\Controller;
use App\Http\Resources\CartResource;
use App\Http\Resources\OrderResource;
use App\Models\Cart;
use App\Models\CartItem;
use App\Models\Order;
use App\Models\Product;
use App\Models\ProductVariant;
use App\Models\User;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Gate;

class StorefrontOrderController extends Controller
{
    public function index(Request $request): JsonResponse
    {
        /** @var User $customer */
        $customer = $request->user();
        $group = $request->string('group', 'all')->toString();

        $orders = Order::query()
            ->withCount('items')
            ->where('user_id', $customer->id)
            ->when($group === 'active', fn ($q) => $q->whereIn('status', [
                OrderStatus::Pending,
                OrderStatus::Confirmed,
                OrderStatus::Preparing,
                OrderStatus::OutForDelivery,
            ]))
            ->when($group === 'past', fn ($q) => $q->whereIn('status', [
                OrderStatus::Delivered,
                OrderStatus::Cancelled,
            ]))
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
    }

    public function show(Order $order): JsonResponse
    {
        Gate::authorize('view', $order);

        return response()->json([
            'data' => new OrderResource($order->load(['items', 'statusHistories.changedBy'])),
        ]);
    }

    public function reorder(Request $request, Order $order): JsonResponse
    {
        Gate::authorize('view', $order);

        /** @var User $customer */
        $customer = $request->user();
        $order->load('items');

        $cart = DB::transaction(function () use ($customer, $order): Cart {
            $cart = Cart::query()->firstOrCreate(
                ['user_id' => $customer->id, 'status' => CartStatus::Active],
                ['subtotal' => 0, 'items_count' => 0, 'last_activity_at' => now()],
            );

            foreach ($order->items as $orderItem) {
                if ($orderItem->product_id === null) {
                    continue;
                }

                $product = Product::query()->find($orderItem->product_id);
                if ($product === null || $product->status !== ProductStatus::Active) {
                    continue;
                }

                $unitPrice = (float) $product->price;
                $stock = $product->stock_quantity;
                $variantId = null;

                if ($orderItem->product_variant_id !== null) {
                    $variant = ProductVariant::query()
                        ->where('id', $orderItem->product_variant_id)
                        ->where('product_id', $product->id)
                        ->where('is_active', true)
                        ->first();
                    if ($variant !== null) {
                        $variantId = $variant->id;
                        $unitPrice = (float) $variant->price;
                        $stock = $variant->stock_quantity;
                    }
                }

                if ($stock <= 0) {
                    continue;
                }

                $qty = min($orderItem->quantity, $stock);
                $existing = CartItem::query()
                    ->where('cart_id', $cart->id)
                    ->where('product_id', $product->id)
                    ->when(
                        $variantId !== null,
                        fn ($q) => $q->where('product_variant_id', $variantId),
                        fn ($q) => $q->whereNull('product_variant_id')
                    )
                    ->first();

                if ($existing !== null) {
                    $existing->update([
                        'quantity' => min($existing->quantity + $qty, $stock),
                        'unit_price_snapshot' => $unitPrice,
                    ]);
                } else {
                    CartItem::query()->create([
                        'cart_id' => $cart->id,
                        'product_id' => $product->id,
                        'product_variant_id' => $variantId,
                        'quantity' => $qty,
                        'unit_price_snapshot' => $unitPrice,
                    ]);
                }
            }

            $items = $cart->items()->get();
            $cart->update([
                'subtotal' => round($items->sum(fn (CartItem $i): float => (float) $i->unit_price_snapshot * $i->quantity), 2),
                'items_count' => $items->sum('quantity'),
                'last_activity_at' => now(),
            ]);

            return $cart->fresh(['items.product.media', 'items.variant']) ?? $cart;
        });

        return response()->json([
            'data' => new CartResource($cart),
        ]);
    }
}
