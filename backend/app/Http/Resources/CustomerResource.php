<?php

namespace App\Http\Resources;

use App\Models\User;
use Illuminate\Http\Request;
use Illuminate\Http\Resources\Json\JsonResource;

/**
 * @mixin User
 *
 * @property int|null $orders_count
 * @property float|string|null $orders_sum_total
 */
class CustomerResource extends JsonResource
{
    /**
     * @return array<string, mixed>
     */
    public function toArray(Request $request): array
    {
        return [
            'id' => $this->id,
            'name' => $this->name,
            'email' => $this->email,
            'phone' => $this->phone,
            'status' => $this->status->value,
            'locale' => $this->locale,
            'orders_count' => (int) ($this->orders_count ?? 0),
            'total_spent' => (float) ($this->orders_sum_total ?? 0),
            'default_area' => $this->whenLoaded('addresses', fn (): ?string => $this->addresses->first()?->area),
            'default_address' => $this->whenLoaded('addresses', function (): ?array {
                $addr = $this->addresses->firstWhere('is_default', true) ?? $this->addresses->first();
                if ($addr === null) {
                    return null;
                }

                return [
                    'id' => $addr->id,
                    'label' => $addr->label,
                    'area' => $addr->area,
                    'street' => $addr->street,
                    'landmark' => $addr->landmark,
                    'latitude' => $addr->latitude !== null ? (float) $addr->latitude : null,
                    'longitude' => $addr->longitude !== null ? (float) $addr->longitude : null,
                ];
            }),
            'created_at' => $this->created_at?->toIso8601String(),
        ];
    }
}
