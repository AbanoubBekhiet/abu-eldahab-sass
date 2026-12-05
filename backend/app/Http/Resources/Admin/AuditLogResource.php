<?php

namespace App\Http\Resources\Admin;

use App\Models\AuditLog;
use Illuminate\Http\Request;
use Illuminate\Http\Resources\Json\JsonResource;

/** @mixin AuditLog */
class AuditLogResource extends JsonResource
{
    /**
     * @return array<string, mixed>
     */
    public function toArray(Request $request): array
    {
        return [
            'id' => $this->id,
            'action' => $this->action,
            'actor' => $this->whenLoaded('actor', fn (): ?array => $this->actor !== null ? [
                'id' => $this->actor->id,
                'name' => $this->actor->name,
                'email' => $this->actor->email,
            ] : null),
            'impersonator' => $this->whenLoaded('impersonator', fn (): ?array => $this->impersonator !== null ? [
                'id' => $this->impersonator->id,
                'name' => $this->impersonator->name,
                'email' => $this->impersonator->email,
            ] : null),
            'tenant' => $this->whenLoaded('tenant', fn (): ?array => $this->tenant !== null ? [
                'id' => $this->tenant->id,
                'app_name' => $this->tenant->app_name,
                'slug' => $this->tenant->slug,
            ] : null),
            'auditable_type' => $this->auditable_type,
            'auditable_id' => $this->auditable_id,
            'ip_address' => $this->ip_address,
            'metadata' => $this->metadata ?? (object) [],
            'created_at' => $this->created_at->toIso8601String(),
        ];
    }
}
