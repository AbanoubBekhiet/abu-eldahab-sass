<?php

namespace App\Http\Controllers\Api\V1\Merchant;

use App\Enums\ProductStatus;
use App\Http\Controllers\Controller;
use App\Http\Requests\Merchant\StoreProductRequest;
use App\Http\Requests\Merchant\UpdateProductRequest;
use App\Http\Resources\ProductResource;
use App\Models\Product;
use App\Models\ProductVariant;
use App\Services\ProductOfferNotificationService;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Http\Response;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Gate;
use Illuminate\Support\Str;

class MerchantProductController extends Controller
{
    public function __construct(
        private readonly ProductOfferNotificationService $offerNotificationService,
    ) {}

    public function index(Request $request): JsonResponse
    {
        Gate::authorize('viewAny', Product::class);

        $search = $request->string('search')->toString();
        $categoryId = $request->integer('category_id');
        $status = $request->string('status')->toString();
        $stockFilter = $request->string('stock')->toString();

        $products = Product::query()
            ->with(['category', 'variants', 'media'])
            ->when($categoryId > 0, fn ($q) => $q->where('category_id', $categoryId))
            ->when($status !== '' && $status !== 'all', fn ($q) => $q->where('status', $status))
            ->when($stockFilter === 'low', fn ($q) => $q->where('stock_quantity', '>', 0)->whereColumn('stock_quantity', '<=', 'low_stock_threshold'))
            ->when($stockFilter === 'out', fn ($q) => $q->where('stock_quantity', '<=', 0))
            ->when($search !== '', function ($q) use ($search): void {
                $q->where('name', 'like', "%{$search}%");
            })
            ->latest()
            ->paginate($request->integer('per_page', 15));

        $summary = [
            'total' => Product::query()->count(),
            'in_stock' => Product::query()->whereColumn('stock_quantity', '>', 'low_stock_threshold')->count(),
            'low_stock' => Product::query()->where('stock_quantity', '>', 0)->whereColumn('stock_quantity', '<=', 'low_stock_threshold')->count(),
            'out_of_stock' => Product::query()->where('stock_quantity', '<=', 0)->count(),
        ];

        return response()->json([
            'data' => ProductResource::collection($products),
            'meta' => [
                'current_page' => $products->currentPage(),
                'last_page' => $products->lastPage(),
                'per_page' => $products->perPage(),
                'total' => $products->total(),
                'summary' => $summary,
            ],
        ]);
    }

    public function store(StoreProductRequest $request): JsonResponse
    {
        Gate::authorize('create', Product::class);

        $validated = $request->validated();
        $slug = $validated['slug'] ?? $this->uniqueSlug($validated['name']);

        $product = DB::transaction(function () use ($validated, $slug, $request): Product {
            $status = $validated['status'] ?? ($validated['stock_quantity'] > 0 ? ProductStatus::Active->value : ProductStatus::OutOfStock->value);

            $product = Product::query()->create([
                'category_id' => $validated['category_id'],
                'name' => $validated['name'],
                'name_en' => null,
                'slug' => $slug,
                'description' => $validated['description'] ?? null,
                'price' => $validated['price'],
                'offer_price' => $validated['offer_price'] ?? null,
                'offer_ends_at' => $validated['offer_ends_at'] ?? null,
                'stock_quantity' => $validated['stock_quantity'],
                'low_stock_threshold' => $validated['low_stock_threshold'] ?? 5,
                'unit_label' => $validated['unit_label'] ?? 'قطعة',
                'status' => $status,
                'is_featured' => $validated['is_featured'] ?? false,
            ]);

            $this->syncVariants($product, $validated['variants'] ?? []);

            if ($request->hasFile('image')) {
                $product->addMediaFromRequest('image')->toMediaCollection('images');
            } elseif ($request->hasFile('images')) {
                $files = $request->file('images');
                $firstImage = is_array($files) ? ($files[0] ?? null) : $files;
                if ($firstImage !== null) {
                    $product->addMedia($firstImage)->toMediaCollection('images');
                }
            }

            return $product;
        });

        if ($product->hasActiveOffer()) {
            $this->offerNotificationService->notifyOfferCreated($product);
        }

        return response()->json([
            'data' => new ProductResource($product->load(['category', 'variants', 'media'])),
        ], 201);
    }

    public function show(Product $product): JsonResponse
    {
        Gate::authorize('view', $product);

        return response()->json([
            'data' => new ProductResource($product->load(['category', 'variants', 'media'])),
        ]);
    }

    public function update(UpdateProductRequest $request, Product $product): JsonResponse
    {
        Gate::authorize('update', $product);

        $validated = $request->validated();
        $wasOfferActive = $product->hasActiveOffer();
        $prevOfferPrice = $product->offer_price !== null ? (float) $product->offer_price : null;
        $prevOfferEndsAt = $product->offer_ends_at?->getTimestamp();

        DB::transaction(function () use ($product, $validated): void {
            $fields = collect($validated)->except(['variants'])->toArray();
            if ($fields !== []) {
                $product->update($fields);
            }

            if (array_key_exists('variants', $validated)) {
                $this->syncVariants($product, $validated['variants'] ?? []);
            }
        });

        $freshProduct = $product->fresh(['category', 'variants', 'media']) ?? $product;

        $offerChanged = ! $wasOfferActive
            || (float) $freshProduct->offer_price !== $prevOfferPrice
            || $freshProduct->offer_ends_at?->getTimestamp() !== $prevOfferEndsAt;

        if ($freshProduct->hasActiveOffer() && $offerChanged) {
            $this->offerNotificationService->notifyOfferCreated($freshProduct);
        }

        return response()->json([
            'data' => new ProductResource($freshProduct),
        ]);
    }

    public function destroy(Product $product): Response
    {
        Gate::authorize('delete', $product);
        $product->delete();

        return response()->noContent();
    }

    public function uploadMedia(Request $request, Product $product): JsonResponse
    {
        Gate::authorize('update', $product);

        $request->validate([
            'image' => ['required_without:images', 'nullable', 'image', 'mimes:jpeg,png,webp', 'max:5120'],
            'images' => ['required_without:image', 'nullable', 'array', 'min:1', 'max:1'],
            'images.*' => ['image', 'mimes:jpeg,png,webp', 'max:5120'],
        ]);

        if ($request->hasFile('image')) {
            $product->addMediaFromRequest('image')->toMediaCollection('images');
        } elseif ($request->hasFile('images')) {
            $files = $request->file('images');
            $firstImage = is_array($files) ? ($files[0] ?? null) : $files;
            if ($firstImage !== null) {
                $product->addMedia($firstImage)->toMediaCollection('images');
            }
        }

        return response()->json([
            'data' => new ProductResource($product->fresh(['category', 'variants', 'media']) ?? $product),
        ], 201);
    }

    public function deleteMedia(Product $product, int $mediaId): Response
    {
        Gate::authorize('update', $product);

        $media = $product->media()->where('id', $mediaId)->firstOrFail();
        $media->delete();

        return response()->noContent();
    }

    /**
     * @param  array<int, array<string, mixed>>  $variants
     */
    private function syncVariants(Product $product, array $variants): void
    {
        $keptIds = [];

        foreach ($variants as $index => $variantData) {
            $payload = [
                'product_id' => $product->id,
                'label' => $variantData['label'],
                'label_en' => null,
                'price' => $variantData['price'],
                'stock_quantity' => $variantData['stock_quantity'],
                'is_default' => (bool) ($variantData['is_default'] ?? ($index === 0)),
                'sort_order' => $index,
                'is_active' => (bool) ($variantData['is_active'] ?? true),
            ];

            if (! empty($variantData['id'])) {
                $existing = ProductVariant::query()
                    ->where('product_id', $product->id)
                    ->where('id', $variantData['id'])
                    ->first();
                if ($existing !== null) {
                    $existing->update($payload);
                    $keptIds[] = $existing->id;

                    continue;
                }
            }

            $created = ProductVariant::query()->create($payload);
            $keptIds[] = $created->id;
        }

        ProductVariant::query()
            ->where('product_id', $product->id)
            ->when($keptIds !== [], fn ($q) => $q->whereNotIn('id', $keptIds))
            ->delete();
    }

    private function uniqueSlug(string $name): string
    {
        $base = Str::slug($name, '-', 'en');
        if ($base === '') {
            $base = 'prod-'.Str::lower(Str::random(6));
        }

        $slug = $base;
        $i = 1;
        while (Product::withTrashed()->where('slug', $slug)->exists()) {
            $slug = "{$base}-{$i}";
            $i++;
        }

        return $slug;
    }
}
