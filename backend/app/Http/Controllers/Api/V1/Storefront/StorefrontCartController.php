<?php

namespace App\Http\Controllers\Api\V1\Storefront;

use App\Enums\CartStatus;
use App\Enums\ProductStatus;
use App\Http\Controllers\Controller;
use App\Http\Requests\Storefront\AddToCartRequest;
use App\Http\Resources\CartResource;
use App\Models\Cart;
use App\Models\CartItem;
use App\Models\Product;
use App\Models\ProductVariant;
use App\Models\User;
use App\Services\TenantContext;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Http\Response;
use Illuminate\Support\Facades\DB;
use Illuminate\Validation\Rule;
use Illuminate\Validation\ValidationException;

class StorefrontCartController extends Controller
{
    public function show(Request $request): JsonResponse
    {
        /** @var User $user */
        $user = $request->user();
        $cart = $this->getOrCreateActiveCart($user);
        $cart = $this->syncLiveOfferPrices($cart);

        return response()->json([
            'data' => new CartResource($cart->load(['items.product.media', 'items.variant'])),
        ]);
    }

    public function addItem(AddToCartRequest $request): JsonResponse
    {
        /** @var User $user */
        $user = $request->user();
        $validated = $request->validated();

        $cart = DB::transaction(function () use ($user, $validated): Cart {
            $cart = $this->getOrCreateActiveCart($user);
            $this->upsertCartItem(
                cart: $cart,
                productId: (int) $validated['product_id'],
                variantId: isset($validated['product_variant_id']) ? (int) $validated['product_variant_id'] : null,
                quantityDelta: (int) $validated['quantity'],
            );

            return $this->recalculateCart($cart);
        });

        return response()->json([
            'data' => new CartResource($cart->load(['items.product.media', 'items.variant'])),
        ]);
    }

    public function updateItem(Request $request, CartItem $item): JsonResponse
    {
        /** @var User $user */
        $user = $request->user();
        $cart = $this->getOrCreateActiveCart($user);

        if ($item->cart_id !== $cart->id) {
            abort(403, 'Cart item does not belong to you.');
        }

        $validated = $request->validate([
            'quantity' => ['required', 'integer', 'min:0', 'max:100'],
        ]);

        $updatedCart = DB::transaction(function () use ($cart, $item, $validated): Cart {
            $requestedQty = (int) $validated['quantity'];
            if ($requestedQty === 0) {
                $item->delete();
            } else {
                ['unitPrice' => $unitPrice, 'availableStock' => $availableStock] = $this->resolveLockedStockAndPrice(
                    productId: $item->product_id,
                    variantId: $item->product_variant_id,
                );

                if ($requestedQty > $availableStock) {
                    throw ValidationException::withMessages([
                        'quantity' => ["الكمية المطلوبة غير متوفرة حالياً (المتاح: {$availableStock})."],
                    ]);
                }

                $item->update([
                    'quantity' => $requestedQty,
                    'unit_price_snapshot' => $unitPrice,
                ]);
            }

            return $this->recalculateCart($cart);
        });

        return response()->json([
            'data' => new CartResource($updatedCart->load(['items.product.media', 'items.variant'])),
        ]);
    }

    public function removeItem(Request $request, CartItem $item): JsonResponse
    {
        /** @var User $user */
        $user = $request->user();
        $cart = $this->getOrCreateActiveCart($user);

        if ($item->cart_id !== $cart->id) {
            abort(403, 'Cart item does not belong to you.');
        }

        $updatedCart = DB::transaction(function () use ($cart, $item): Cart {
            $item->delete();

            return $this->recalculateCart($cart);
        });

        return response()->json([
            'data' => new CartResource($updatedCart->load(['items.product.media', 'items.variant'])),
        ]);
    }

    public function clear(Request $request): Response
    {
        /** @var User $user */
        $user = $request->user();
        $cart = $this->getOrCreateActiveCart($user);

        DB::transaction(function () use ($cart): void {
            $cart->items()->delete();
            $cart->update([
                'subtotal' => 0,
                'items_count' => 0,
                'last_activity_at' => now(),
            ]);
        });

        return response()->noContent();
    }

    public function sync(Request $request): JsonResponse
    {
        /** @var User $user */
        $user = $request->user();
        $tenantId = TenantContext::current()->id();

        $validated = $request->validate([
            'items' => ['required', 'array'],
            'items.*.product_id' => [
                'required',
                'integer',
                Rule::exists('products', 'id')->where('tenant_id', $tenantId)->whereNull('deleted_at'),
            ],
            'items.*.product_variant_id' => [
                'nullable',
                'integer',
                Rule::exists('product_variants', 'id')->where('tenant_id', $tenantId),
            ],
            'items.*.quantity' => ['required', 'integer', 'min:1', 'max:100'],
        ]);

        $cart = DB::transaction(function () use ($user, $validated): Cart {
            $cart = $this->getOrCreateActiveCart($user);
            foreach ($validated['items'] as $item) {
                $this->upsertCartItem(
                    cart: $cart,
                    productId: (int) $item['product_id'],
                    variantId: isset($item['product_variant_id']) ? (int) $item['product_variant_id'] : null,
                    quantityDelta: (int) $item['quantity'],
                );
            }

            return $this->recalculateCart($cart);
        });

        return response()->json([
            'data' => new CartResource($cart->load(['items.product.media', 'items.variant'])),
        ]);
    }

    private function getOrCreateActiveCart(User $user): Cart
    {
        return Cart::query()->firstOrCreate(
            ['user_id' => $user->id, 'status' => CartStatus::Active],
            ['subtotal' => 0, 'items_count' => 0, 'last_activity_at' => now()],
        );
    }

    private function upsertCartItem(Cart $cart, int $productId, ?int $variantId, int $quantityDelta): void
    {
        ['unitPrice' => $unitPrice, 'availableStock' => $availableStock] = $this->resolveLockedStockAndPrice(
            productId: $productId,
            variantId: $variantId,
        );

        $existing = CartItem::query()
            ->where('cart_id', $cart->id)
            ->where('product_id', $productId)
            ->when(
                $variantId !== null,
                fn ($q) => $q->where('product_variant_id', $variantId),
                fn ($q) => $q->whereNull('product_variant_id')
            )
            ->lockForUpdate()
            ->first();

        $newQty = ($existing !== null ? $existing->quantity : 0) + $quantityDelta;
        if ($newQty > $availableStock) {
            throw ValidationException::withMessages([
                'quantity' => ["الكمية المطلوبة غير متوفرة حالياً (المتاح: {$availableStock})."],
            ]);
        }

        if ($existing !== null) {
            $existing->update([
                'quantity' => $newQty,
                'unit_price_snapshot' => $unitPrice,
            ]);

            return;
        }

        CartItem::query()->create([
            'cart_id' => $cart->id,
            'product_id' => $productId,
            'product_variant_id' => $variantId,
            'quantity' => $newQty,
            'unit_price_snapshot' => $unitPrice,
        ]);
    }

    /**
     * Lock the product (and optional variant) rows before validating stock.
     *
     * @return array{unitPrice: float, availableStock: int}
     */
    private function resolveLockedStockAndPrice(int $productId, ?int $variantId): array
    {
        $product = Product::query()
            ->where('id', $productId)
            ->lockForUpdate()
            ->firstOrFail();

        if ($product->status !== ProductStatus::Active) {
            throw ValidationException::withMessages([
                'product_id' => ['عذراً، هذا المنتج غير متوفر حالياً.'],
            ]);
        }

        if ($variantId !== null) {
            $variant = ProductVariant::query()
                ->where('id', $variantId)
                ->where('product_id', $product->id)
                ->where('is_active', true)
                ->lockForUpdate()
                ->firstOrFail();

            return [
                'unitPrice' => $product->effectivePrice($variant),
                'availableStock' => $variant->stock_quantity,
            ];
        }

        return [
            'unitPrice' => $product->effectivePrice(),
            'availableStock' => $product->stock_quantity,
        ];
    }

    private function syncLiveOfferPrices(Cart $cart): Cart
    {
        $cart->load(['items.product', 'items.variant']);
        $dirty = false;

        foreach ($cart->items as $item) {
            if ($item->product === null) {
                continue;
            }
            $livePrice = $item->product->effectivePrice($item->variant);
            if (abs((float) $item->unit_price_snapshot - $livePrice) >= 0.001) {
                $item->update(['unit_price_snapshot' => $livePrice]);
                $dirty = true;
            }
        }

        return $dirty ? $this->recalculateCart($cart) : $cart;
    }

    private function recalculateCart(Cart $cart): Cart
    {
        $items = $cart->items()->get();
        $subtotal = 0.0;
        $count = 0;

        foreach ($items as $item) {
            $subtotal += (float) $item->unit_price_snapshot * $item->quantity;
            $count += $item->quantity;
        }

        $cart->update([
            'subtotal' => round($subtotal, 2),
            'items_count' => $count,
            'last_activity_at' => now(),
        ]);

        return $cart->fresh() ?? $cart;
    }
}
