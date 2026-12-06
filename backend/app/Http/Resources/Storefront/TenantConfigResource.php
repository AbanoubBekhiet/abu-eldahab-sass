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
            'app_name_en' => $this->app_name_en,
            'status' => $this->status->value,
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
                'social_links' => $this->social_links ?? (object) [],
            ],
            'description' => $this->description,
            'currency' => $this->currency,
            'delivery_fee' => (float) $this->delivery_fee,
            'free_delivery_threshold' => $this->free_delivery_threshold !== null ? (float) $this->free_delivery_threshold : null,
            'opening_time' => $this->opening_time,
            'closing_time' => $this->closing_time,
            'onboarded_at' => $this->onboarded_at?->toIso8601String(),
        ];
    }
}
