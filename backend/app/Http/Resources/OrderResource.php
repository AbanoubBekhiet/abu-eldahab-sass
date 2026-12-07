<?php

namespace App\Http\Resources;

use App\Models\Order;
use App\Models\OrderItem;
use App\Models\OrderStatusHistory;
use App\Support\MediaUrl;
use Illuminate\Http\Request;
use Illuminate\Http\Resources\Json\JsonResource;

/** @mixin Order */
class OrderResource extends JsonResource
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
            'order_number' => $this->order_number,
            'status' => $this->status->value,
            'payment_method' => $this->payment_method->value,
            'payment_status' => $this->payment_status->value,
            'delivery_slot' => $this->delivery_slot->value,
            'scheduled_at' => $this->scheduled_at?->toIso8601String(),
            'subtotal' => (float) $this->subtotal,
            'delivery_fee' => (float) $this->delivery_fee,
            'discount_amount' => (float) $this->discount_amount,
            'total' => (float) $this->total,
            'customer_id' => $this->user_id,
            'customer_name' => $this->customer_name_snapshot,
            'customer_phone' => $this->customer_phone_snapshot,
            'shipping_address' => $this->shipping_address_snapshot,
            'notes' => $this->notes,
            'cancellation_reason' => $this->cancellation_reason,
            'placed_at' => $this->placed_at->toIso8601String(),
            'delivered_at' => $this->delivered_at?->toIso8601String(),
            'cancelled_at' => $this->cancelled_at?->toIso8601String(),
            'items_count' => $this->whenCounted('items', fn (): int => (int) $this->items_count),
            'items' => $this->whenLoaded('items', fn () => $this->items->map(function (OrderItem $item) use ($request): array {
                $media = $item->relationLoaded('product')
                    ? $item->product?->getFirstMedia('images')
                    : null;

                return [
                    'id' => $item->id,
                    'product_id' => $item->product_id,
                    'product_variant_id' => $item->product_variant_id,
                    'name' => $item->product_name_snapshot,
                    'variant_label' => $item->variant_label_snapshot,
                    'sku' => $item->sku_snapshot,
                    'image_url' => MediaUrl::fromMedia($media, $request, 'thumb'),
                    'unit_price' => (float) $item->unit_price,
                    'quantity' => $item->quantity,
                    'line_total' => (float) $item->line_total,
                ];
            })->values()),
            'status_history' => $this->whenLoaded('statusHistories', fn () => $this->statusHistories->map(fn (OrderStatusHistory $entry): array => [
                'id' => $entry->id,
                'from_status' => $entry->from_status?->value,
                'to_status' => $entry->to_status->value,
                'note' => $entry->note,
                'changed_by_name' => $entry->changedBy?->name,
                'created_at' => $entry->created_at->toIso8601String(),
            ])->values()),
        ];
    }
}
