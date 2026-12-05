<?php

namespace App\Http\Controllers\Api\V1\Storefront;

use App\Http\Controllers\Controller;
use App\Http\Resources\ProductResource;
use App\Models\CustomerFavorite;
use App\Models\Product;
use App\Models\User;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Http\Response;

class StorefrontFavoriteController extends Controller
{
    public function index(Request $request): JsonResponse
    {
        /** @var User $customer */
        $customer = $request->user();
        $productIds = CustomerFavorite::query()
            ->where('user_id', $customer->id)
            ->pluck('product_id');

        $products = Product::query()
            ->with(['category', 'variants', 'media'])
            ->whereIn('id', $productIds)
            ->get();

        return response()->json([
            'data' => ProductResource::collection($products),
        ]);
    }

    public function store(Request $request, Product $product): JsonResponse
    {
        /** @var User $customer */
        $customer = $request->user();

        CustomerFavorite::query()->firstOrCreate([
            'user_id' => $customer->id,
            'product_id' => $product->id,
        ]);

        return response()->json(['message' => 'Added to favorites.'], 201);
    }

    public function destroy(Request $request, Product $product): Response
    {
        /** @var User $customer */
        $customer = $request->user();

        CustomerFavorite::query()
            ->where('user_id', $customer->id)
            ->where('product_id', $product->id)
            ->delete();

        return response()->noContent();
    }
}
