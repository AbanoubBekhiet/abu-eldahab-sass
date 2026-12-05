<?php

namespace App\Http\Controllers\Api\V1\Merchant;

use App\Http\Controllers\Controller;
use App\Http\Requests\Merchant\ReorderCategoriesRequest;
use App\Http\Requests\Merchant\StoreCategoryRequest;
use App\Http\Requests\Merchant\UpdateCategoryRequest;
use App\Http\Resources\CategoryResource;
use App\Models\Category;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Http\Response;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Gate;
use Illuminate\Support\Str;

class MerchantCategoryController extends Controller
{
    public function index(Request $request): JsonResponse
    {
        Gate::authorize('viewAny', Category::class);

        $search = $request->string('search')->toString();
        $flat = $request->boolean('flat', false);

        $query = Category::query()
            ->with(['media'])
            ->withCount('products')
            ->when($search !== '', function ($q) use ($search): void {
                $q->where(function ($sub) use ($search): void {
                    $sub->where('name', 'like', "%{$search}%")
                        ->orWhere('name_en', 'like', "%{$search}%");
                });
            })
            ->orderBy('sort_order')
            ->orderBy('id');

        if (! $flat && $search === '') {
            $query->whereNull('parent_id')
                ->with(['children' => fn ($q) => $q->with(['media'])->withCount('products')]);
        }

        return response()->json([
            'data' => CategoryResource::collection($query->get()),
        ]);
    }

    public function store(StoreCategoryRequest $request): JsonResponse
    {
        Gate::authorize('create', Category::class);

        $validated = $request->validated();
        $slug = $validated['slug'] ?? $this->uniqueSlug($validated['name']);

        $category = DB::transaction(function () use ($validated, $slug, $request): Category {
            $cat = Category::query()->create([
                'parent_id' => $validated['parent_id'] ?? null,
                'name' => $validated['name'],
                'name_en' => $validated['name_en'] ?? null,
                'slug' => $slug,
                'description' => $validated['description'] ?? null,
                'sort_order' => $validated['sort_order'] ?? ((int) Category::query()->max('sort_order') + 1),
                'is_active' => $validated['is_active'] ?? true,
            ]);

            if ($request->hasFile('image')) {
                $cat->addMediaFromRequest('image')->toMediaCollection('image');
            }

            return $cat;
        });

        return response()->json([
            'data' => new CategoryResource($category->load(['media', 'children'])->loadCount('products')),
        ], 201);
    }

    public function update(UpdateCategoryRequest $request, Category $category): JsonResponse
    {
        Gate::authorize('update', $category);

        $validated = $request->validated();

        DB::transaction(function () use ($category, $validated, $request): void {
            $category->update([
                'parent_id' => array_key_exists('parent_id', $validated) ? $validated['parent_id'] : $category->parent_id,
                'name' => $validated['name'] ?? $category->name,
                'name_en' => array_key_exists('name_en', $validated) ? $validated['name_en'] : $category->name_en,
                'description' => array_key_exists('description', $validated) ? $validated['description'] : $category->description,
                'sort_order' => $validated['sort_order'] ?? $category->sort_order,
                'is_active' => $validated['is_active'] ?? $category->is_active,
            ]);

            if ($request->hasFile('image')) {
                $category->addMediaFromRequest('image')->toMediaCollection('image');
            }
        });

        return response()->json([
            'data' => new CategoryResource($category->fresh(['media', 'children'])?->loadCount('products') ?? $category),
        ]);
    }

    public function destroy(Category $category): Response
    {
        Gate::authorize('delete', $category);
        $category->delete();

        return response()->noContent();
    }

    public function reorder(ReorderCategoriesRequest $request): JsonResponse
    {
        Gate::authorize('viewAny', Category::class);

        $items = $request->validated('items');

        DB::transaction(function () use ($items): void {
            foreach ($items as $item) {
                $category = Category::query()->findOrFail($item['id']);
                Gate::authorize('update', $category);

                $updates = ['sort_order' => $item['sort_order']];
                if (array_key_exists('parent_id', $item) && $item['parent_id'] !== $category->id) {
                    $updates['parent_id'] = $item['parent_id'];
                }

                $category->update($updates);
            }
        });

        return response()->json(['message' => 'Categories reordered.']);
    }

    private function uniqueSlug(string $name): string
    {
        $base = Str::slug($name, '-', 'en');
        if ($base === '') {
            $base = 'cat-'.Str::lower(Str::random(6));
        }

        $slug = $base;
        $i = 1;
        while (Category::withTrashed()->where('slug', $slug)->exists()) {
            $slug = "{$base}-{$i}";
            $i++;
        }

        return $slug;
    }
}
