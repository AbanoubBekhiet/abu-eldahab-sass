<?php

namespace App\Http\Resources\Admin;

use App\Models\Tenant;
use App\Support\MediaUrl;
use Illuminate\Http\Request;
use Illuminate\Http\Resources\Json\JsonResource;

/**
 * @mixin Tenant
 *
 * @property int|null $products_count
 * @property int|null $orders_count
 * @property float|string|null $orders_sum_total
 */
class TenantResource extends JsonResource
{
    /**
     * @return array<string, mixed>
     */
    public function toArray(Request $request): array
    {
        $logo = $this->getFirstMedia('logo');
        $currentMonth = now()->format('Y-m');
        $currentRentPayment = $this->relationLoaded('rentPayments')
            ? $this->rentPayments->firstWhere('billing_month', $currentMonth)
            : null;

        return [
            'id' => $this->id,
            'uuid' => $this->uuid,
            'slug' => $this->slug,
            'app_name' => $this->app_name,
            'status' => $this->status->value,
            'logo_url' => MediaUrl::fromMedia($logo, $request),
            'logo_thumb_url' => MediaUrl::fromMedia($logo, $request, 'thumb'),
            'colors' => [
                'primary' => $this->primary_color,
                'secondary' => $this->secondary_color,
                'accent' => $this->accent_color,
            ],
            'phone' => $this->phone,
            'whatsapp' => $this->whatsapp,
            'email' => $this->email,
            'address' => $this->address,
            'delivery_area' => $this->delivery_area,
            'delivery_areas' => Tenant::normalizeDeliveryAreas($this->delivery_areas),
            'social_links' => array_intersect_key(
                $this->social_links ?? [],
                array_flip(['facebook', 'instagram', 'tiktok']),
            ) ?: (object) [],
            'products_count' => (int) ($this->products_count ?? 0),
            'orders_count' => (int) ($this->orders_count ?? 0),
            'total_sales' => (float) ($this->orders_sum_total ?? 0),
            'current_month' => $currentMonth,
            'current_month_rent_paid' => $currentRentPayment !== null && $currentRentPayment->is_paid,
            'current_month_rent_amount' => $currentRentPayment?->amount !== null ? (float) $currentRentPayment->amount : null,
            'current_month_rent_paid_at' => $currentRentPayment?->paid_at?->toIso8601String(),
            'onboarded_at' => $this->onboarded_at?->toIso8601String(),
            'suspended_at' => $this->suspended_at?->toIso8601String(),
            'suspension_reason' => $this->suspension_reason,
            'created_at' => $this->created_at?->toIso8601String(),
        ];
    }
}
