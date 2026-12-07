<?php

namespace App\Http\Resources;

use App\Models\Cart;
use App\Models\CartItem;
use App\Support\MediaUrl;
use Illuminate\Http\Request;
use Illuminate\Http\Resources\Json\JsonResource;

/** @mixin Cart */
class CartResource extends JsonResource
{
    /**
     * @return array<string, mixed>
     */
    public function toArray(Request $request): array
    {
        return [
            'id' => $this->id,
            'tenant_id' => $this->tenant_id,
            'tenant_name' => $this->whenLoaded('tenant', fn (): ?string => $this->tenant?->app_name),
            'tenant_logo_url' => $this->whenLoaded('tenant', fn (): ?string => MediaUrl::fromMedia($this->tenant?->getFirstMedia('logo'), $request, 'thumb')),
            'status' => $this->status->value,
            'items_count' => $this->items_count,
            'subtotal' => (float) $this->subtotal,
            'last_activity_at' => $this->last_activity_at?->toIso8601String(),
            'customer' => $this->whenLoaded('user', function (): ?array {
                if ($this->user === null) {
                    return null;
                }
                $defaultAddr = $this->user->relationLoaded('addresses')
                    ? ($this->user->addresses->firstWhere('is_default', true) ?? $this->user->addresses->first())
                    : null;

                return [
                    'id' => $this->user->id,
                    'name' => $this->user->name,
                    'phone' => $this->user->phone,
                    'email' => $this->user->email,
                    'default_address' => $defaultAddr !== null ? [
                        'area' => $defaultAddr->area,
                        'street' => $defaultAddr->street,
                        'landmark' => $defaultAddr->landmark,
                        'latitude' => $defaultAddr->latitude !== null ? (float) $defaultAddr->latitude : null,
                        'longitude' => $defaultAddr->longitude !== null ? (float) $defaultAddr->longitude : null,
                    ] : null,
                ];
            }),
            'items' => $this->whenLoaded('items', fn () => $this->items->map(function (CartItem $item) use ($request): array {
                $media = $item->product?->getFirstMedia('images');

                return [
                    'id' => $item->id,
                    'product_id' => $item->product_id,
                    'product_variant_id' => $item->product_variant_id,
                    'name' => $item->product->name ?? '',
                    'variant_label' => $item->variant?->label,
                    'image_url' => MediaUrl::fromMedia($media, $request, 'thumb'),
                    'unit_price' => (float) $item->unit_price_snapshot,
                    'quantity' => $item->quantity,
                    'line_total' => round((float) $item->unit_price_snapshot * $item->quantity, 2),
                ];
            })->values()),
        ];
    }
}
