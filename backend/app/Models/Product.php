<?php

namespace App\Models;

use App\Concerns\BelongsToTenant;
use App\Enums\ProductStatus;
use Database\Factories\ProductFactory;
use Illuminate\Database\Eloquent\Factories\HasFactory;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;
use Illuminate\Database\Eloquent\Relations\HasMany;
use Illuminate\Database\Eloquent\SoftDeletes;
use Spatie\MediaLibrary\HasMedia;
use Spatie\MediaLibrary\InteractsWithMedia;
use Spatie\MediaLibrary\MediaCollections\Models\Media;

class Product extends Model implements HasMedia
{
    use BelongsToTenant;

    /** @use HasFactory<ProductFactory> */
    use HasFactory;

    use InteractsWithMedia;
    use SoftDeletes;

    /** @var list<string> */
    protected $fillable = [
        'tenant_id',
        'category_id',
        'name',
        'name_en',
        'slug',
        'sku',
        'barcode',
        'description',
        'price',
        'offer_price',
        'offer_ends_at',
        'stock_quantity',
        'low_stock_threshold',
        'unit_label',
        'status',
        'is_featured',
    ];

    /**
     * @return array<string, string>
     */
    protected function casts(): array
    {
        return [
            'price' => 'decimal:2',
            'offer_price' => 'decimal:2',
            'offer_ends_at' => 'datetime',
            'stock_quantity' => 'integer',
            'low_stock_threshold' => 'integer',
            'status' => ProductStatus::class,
            'is_featured' => 'boolean',
        ];
    }

    public function hasActiveOffer(): bool
    {
        return $this->offer_price !== null
            && $this->offer_ends_at !== null
            && $this->offer_ends_at->isFuture()
            && (float) $this->offer_price < (float) $this->price;
    }

    public function effectivePrice(?ProductVariant $variant = null): float
    {
        if ($variant !== null) {
            if ($this->hasActiveOffer() && $variant->is_default) {
                return (float) $this->offer_price;
            }

            return (float) $variant->price;
        }

        return $this->hasActiveOffer()
            ? (float) $this->offer_price
            : (float) $this->price;
    }

    public function registerMediaCollections(): void
    {
        $this->addMediaCollection('images')
            ->singleFile()
            ->acceptsMimeTypes(['image/jpeg', 'image/png', 'image/webp']);
    }

    public function registerMediaConversions(?Media $media = null): void
    {
        $this->addMediaConversion('thumb')
            ->width(300)
            ->height(300)
            ->format('webp')
            ->optimize();

        $this->addMediaConversion('medium')
            ->width(800)
            ->height(800)
            ->format('webp')
            ->optimize();
    }

    /** @return BelongsTo<Category, $this> */
    public function category(): BelongsTo
    {
        return $this->belongsTo(Category::class);
    }

    /** @return HasMany<ProductVariant, $this> */
    public function variants(): HasMany
    {
        return $this->hasMany(ProductVariant::class)->orderBy('sort_order');
    }
}
