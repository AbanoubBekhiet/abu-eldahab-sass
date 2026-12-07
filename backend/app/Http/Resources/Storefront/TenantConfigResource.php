<?php

namespace App\Http\Resources\Storefront;

use App\Models\Tenant;
use App\Support\MediaUrl;
use Illuminate\Http\Request;
use Illuminate\Http\Resources\Json\JsonResource;

/** @mixin Tenant */
class TenantConfigResource extends JsonResource
{
    /**
     * @return array<string, mixed>
     */
    public function toArray(Request $request): array
    {
        $logo = $this->getFirstMedia('logo');

        return [
            'id' => $this->id,
            'uuid' => $this->uuid,
            'slug' => $this->slug,
            'app_name' => $this->app_name,
            'status' => $this->status->value,
            'suspension_reason' => $this->suspension_reason,
            'logo_url' => MediaUrl::fromMedia($logo, $request),
            'logo_thumb_url' => MediaUrl::fromMedia($logo, $request, 'thumb'),
            'app_icon_url' => MediaUrl::fromMedia($logo, $request, 'app_icon'),
            'colors' => [
                'primary' => $this->primary_color,
                'secondary' => $this->secondary_color,
                'accent' => $this->accent_color,
            ],
            'contact' => [
                'phone' => $this->phone,
                'whatsapp' => $this->whatsapp,
                'email' => $this->email,
                'address' => $this->address,
                'delivery_area' => $this->delivery_area,
                'social_links' => array_intersect_key(
                    $this->social_links ?? [],
                    array_flip(['facebook', 'instagram', 'tiktok']),
                ) ?: (object) [],
            ],
            'description' => $this->description,
            'delivery_areas' => Tenant::normalizeDeliveryAreas($this->delivery_areas),
            'currency' => $this->currency,
            'delivery_fee' => (float) $this->delivery_fee,
            'free_delivery_threshold' => $this->free_delivery_threshold !== null ? (float) $this->free_delivery_threshold : null,
            'opening_time' => $this->opening_time,
            'closing_time' => $this->closing_time,
            'onboarded_at' => $this->onboarded_at?->toIso8601String(),
        ];
    }
}
