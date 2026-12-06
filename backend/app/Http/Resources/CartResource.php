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
            'status' => $this->status->value,
            'items_count' => $this->items_count,
            'subtotal' => (float) $this->subtotal,
            'last_activity_at' => $this->last_activity_at?->toIso8601String(),
            'customer' => $this->whenLoaded('user', fn (): ?array => $this->user !== null ? [
                'id' => $this->user->id,
                'name' => $this->user->name,
                'phone' => $this->user->phone,
                'email' => $this->user->email,
            ] : null),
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
