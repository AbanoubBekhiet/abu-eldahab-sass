<?php

namespace App\Http\Controllers\Api\V1\Storefront;

use App\Enums\ProductStatus;
use App\Http\Controllers\Controller;
use App\Http\Resources\CategoryResource;
use App\Http\Resources\ProductResource;
use App\Models\Category;
use App\Models\Product;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;

class StorefrontCatalogController extends Controller
{
    public function categories(): JsonResponse
    {
        $categories = Category::query()
            ->with(['media', 'children' => fn ($q) => $q->where('is_active', true)->with('media')])
            ->withCount(['products' => fn ($q) => $q->where('status', ProductStatus::Active)])
            ->whereNull('parent_id')
            ->where('is_active', true)
            ->orderBy('sort_order')
            ->get();

        return response()->json([
            'data' => CategoryResource::collection($categories),
        ]);
    }

    public function products(Request $request): JsonResponse
    {
        $categoryId = $request->integer('category_id');
        $search = $request->string('search')->toString();
        $featured = $request->boolean('featured', false);
        $sort = $request->string('sort', 'newest')->toString();

        $query = Product::query()
            ->with(['category', 'variants' => fn ($q) => $q->where('is_active', true), 'media'])
            ->where('status', ProductStatus::Active)
            ->when($categoryId > 0, function ($q) use ($categoryId): void {
                $childIds = Category::query()->where('parent_id', $categoryId)->pluck('id');
                $q->whereIn('category_id', $childIds->push($categoryId)->all());
            })
            ->when($featured, fn ($q) => $q->where('is_featured', true))
            ->when($search !== '', function ($q) use ($search): void {
                $q->where(function ($sub) use ($search): void {
                    $sub->where('name', 'like', "%{$search}%")
                        ->orWhere('name_en', 'like', "%{$search}%")
                        ->orWhere('description', 'like', "%{$search}%");
                });
            });

        match ($sort) {
            'price_asc' => $query->orderBy('price')->orderBy('id'),
            'price_desc' => $query->orderByDesc('price')->orderBy('id'),
            default => $query->orderByDesc('id'),
        };

        $products = $query->cursorPaginate($request->integer('per_page', 16));

        return response()->json([
            'data' => ProductResource::collection($products),
            'meta' => [
                'per_page' => $products->perPage(),
                'next_cursor' => $products->nextCursor()?->encode(),
                'prev_cursor' => $products->previousCursor()?->encode(),
            ],
        ]);
    }

    public function show(Product $product): JsonResponse
    {
        if ($product->status === ProductStatus::Draft || $product->status === ProductStatus::Archived) {
            abort(404);
        }

        return response()->json([
            'data' => new ProductResource(
                $product->load(['category', 'variants' => fn ($q) => $q->where('is_active', true), 'media'])
            ),
        ]);
    }
}
