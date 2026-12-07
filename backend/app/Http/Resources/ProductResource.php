<?php

namespace App\Http\Resources;

use App\Models\Product;
use App\Support\MediaUrl;
use Illuminate\Http\Request;
use Illuminate\Http\Resources\Json\JsonResource;
use Spatie\MediaLibrary\MediaCollections\Models\Media;

/** @mixin Product */
class ProductResource extends JsonResource
{
    /**
     * @return array<string, mixed>
     */
    public function toArray(Request $request): array
    {
        $mediaItems = $this->getMedia('images');

        return [
            'id' => $this->id,
            'category_id' => $this->category_id,
            'category_name' => $this->whenLoaded('category', fn (): ?string => $this->category?->name),
            'name' => $this->name,
            'slug' => $this->slug,
            'description' => $this->description,
            'price' => (float) $this->price,
            'offer_price' => $this->offer_price !== null ? (float) $this->offer_price : null,
            'offer_ends_at' => $this->offer_ends_at?->toIso8601String(),
            'has_active_offer' => $this->hasActiveOffer(),
            'effective_price' => $this->effectivePrice(),
            'stock_quantity' => $this->stock_quantity,
            'low_stock_threshold' => $this->low_stock_threshold,
            'unit_label' => $this->unit_label,
            'status' => $this->status->value,
            'is_featured' => $this->is_featured,
            'images' => $mediaItems->map(fn (Media $media): array => [
                'id' => $media->id,
                'url' => MediaUrl::fromMedia($media, $request),
                'thumb_url' => MediaUrl::fromMedia($media, $request, 'thumb'),
                'medium_url' => MediaUrl::fromMedia($media, $request, 'medium'),
            ])->values(),
            'variants' => ProductVariantResource::collection($this->whenLoaded('variants')),
            'created_at' => $this->created_at?->toIso8601String(),
        ];
    }
}
