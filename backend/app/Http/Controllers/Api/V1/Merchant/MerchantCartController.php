<?php

namespace App\Http\Controllers\Api\V1\Merchant;

use App\Enums\CartStatus;
use App\Http\Controllers\Controller;
use App\Http\Resources\CartResource;
use App\Models\Cart;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Gate;

class MerchantCartController extends Controller
{
    public function index(Request $request): JsonResponse
    {
        $carts = Cart::query()
            ->with([
                'tenant.media',
                'user.addresses' => fn ($q) => $q->where('is_default', true),
                'items.product.media',
                'items.variant',
            ])
            ->where('status', CartStatus::Active)
            ->where('items_count', '>', 0)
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
    }

    public function show(Cart $cart): JsonResponse
    {
        Gate::authorize('view', $cart);

        return response()->json([
            'data' => new CartResource($cart->load(['tenant.media', 'user.addresses', 'items.product.media', 'items.variant'])),
        ]);
    }
}
