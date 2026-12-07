<?php

namespace App\Models;

use App\Enums\TenantStatus;
use App\Services\TenantContext;
use Database\Factories\TenantFactory;
use Illuminate\Database\Eloquent\Factories\HasFactory;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\HasMany;
use Illuminate\Database\Eloquent\SoftDeletes;
use Illuminate\Support\Str;
use Spatie\MediaLibrary\HasMedia;
use Spatie\MediaLibrary\InteractsWithMedia;
use Spatie\MediaLibrary\MediaCollections\Models\Media;

class Tenant extends Model implements HasMedia
{
    /** @use HasFactory<TenantFactory> */
    use HasFactory;

    use InteractsWithMedia;
    use SoftDeletes;

    /** @var list<string> */
    protected $fillable = [
        'uuid',
        'slug',
        'app_name',
        'app_name_en',
        'status',
        'primary_color',
        'secondary_color',
        'accent_color',
        'phone',
        'whatsapp',
        'email',
        'address',
        'delivery_area',
        'delivery_areas',
        'social_links',
        'description',
        'currency',
        'delivery_fee',
        'free_delivery_threshold',
        'opening_time',
        'closing_time',
        'onboarded_at',
        'suspended_at',
        'suspension_reason',
    ];

    protected static function booted(): void
    {
        static::creating(function (Tenant $tenant): void {
            if (empty($tenant->uuid)) {
                $tenant->uuid = (string) Str::uuid();
            }
        });
    }

    /**
     * @return array<string, string>
     */
    protected function casts(): array
    {
        return [
            'status' => TenantStatus::class,
            'delivery_areas' => 'array',
            'social_links' => 'array',
            'delivery_fee' => 'decimal:2',
            'free_delivery_threshold' => 'decimal:2',
            'onboarded_at' => 'datetime',
            'suspended_at' => 'datetime',
        ];
    }

    public function registerMediaCollections(): void
    {
        $this->addMediaCollection('logo')
            ->singleFile()
            ->acceptsMimeTypes(['image/jpeg', 'image/png', 'image/webp']);
    }

    public function registerMediaConversions(?Media $media = null): void
    {
        $this->addMediaConversion('thumb')
            ->width(128)
            ->height(128)
            ->format('webp')
            ->optimize();

        $this->addMediaConversion('app_icon')
            ->width(512)
            ->height(512)
            ->format('webp')
            ->optimize();
    }

    public function isOnboarded(): bool
    {
        return $this->onboarded_at !== null;
    }

    public function isActive(): bool
    {
        return $this->status === TenantStatus::Active;
    }

    public function isSuspended(): bool
    {
        return $this->status === TenantStatus::Suspended;
    }

    /** @return HasMany<User, $this> */
    public function users(): HasMany
    {
        return $this->hasMany(User::class);
    }

    /** @return HasMany<Category, $this> */
    public function categories(): HasMany
    {
        return $this->hasMany(Category::class);
    }

    /** @return HasMany<Product, $this> */
    public function products(): HasMany
    {
        return $this->hasMany(Product::class);
    }

    /** @return HasMany<Order, $this> */
    public function orders(): HasMany
    {
        return $this->hasMany(Order::class);
    }

    /** @return HasMany<Cart, $this> */
    public function carts(): HasMany
    {
        return $this->hasMany(Cart::class);
    }

    /** @return HasMany<TenantRentPayment, $this> */
    public function rentPayments(): HasMany
    {
        return $this->hasMany(TenantRentPayment::class);
    }

    /**
     * Normalize a list of customer delivery areas into unique, trimmed strings.
     *
     * @param  array<int, mixed>|null  $areas
     * @return list<string>
     */
    public static function normalizeDeliveryAreas(?array $areas): array
    {
        if (! is_array($areas)) {
            return [];
        }

        $normalized = [];
        foreach ($areas as $item) {
            if (! is_string($item)) {
                continue;
            }
            $trimmed = trim($item);
            if ($trimmed !== '' && ! in_array($trimmed, $normalized, true)) {
                $normalized[] = $trimmed;
            }
        }

        return $normalized;
    }

    /**
     * Validation closure enforcing that the selected delivery area matches the active store's list when configured.
     */
    public static function deliveryAreaClosure(): \Closure
    {
        return function (string $attribute, mixed $value, \Closure $fail): void {
            $tenant = TenantContext::current()->tenant();
            if ($tenant === null) {
                return;
            }

            $areas = self::normalizeDeliveryAreas($tenant->delivery_areas);
            if ($areas === []) {
                return;
            }

            if (! is_string($value) || ! in_array(trim($value), $areas, true)) {
                $fail('يرجى اختيار منطقة توصيل متاحة لهذا المتجر.');
            }
        };
    }
}
