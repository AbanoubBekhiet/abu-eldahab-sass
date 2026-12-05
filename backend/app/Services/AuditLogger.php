<?php

namespace App\Services;

use App\Models\AuditLog;
use App\Models\User;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Http\Request;

class AuditLogger
{
    /**
     * Record an immutable audit log entry for Super Admin and impersonation actions.
     *
     * @param  array<string, mixed>  $metadata
     */
    public function log(
        string $action,
        ?User $actor = null,
        ?Model $auditable = null,
        ?int $tenantId = null,
        array $metadata = [],
        ?Request $request = null,
    ): AuditLog {
        $context = TenantContext::current();
        $resolvedActor = $actor ?? auth()->user();
        $req = $request ?? (app()->bound('request') ? request() : null);

        return AuditLog::query()->create([
            'actor_user_id' => $resolvedActor instanceof User ? $resolvedActor->id : null,
            'impersonated_by_user_id' => $context->impersonatorId(),
            'tenant_id' => $tenantId ?? $context->id(),
            'action' => $action,
            'auditable_type' => $auditable !== null ? $auditable::class : null,
            'auditable_id' => $auditable?->getKey(),
            'ip_address' => $req?->ip(),
            'user_agent' => $req?->userAgent(),
            'metadata' => $metadata,
        ]);
    }
}
