<?php

namespace App\Services;

use App\Models\Tenant;
use Closure;

class TenantContext
{
    private ?Tenant $tenant = null;

    private ?int $tenantId = null;

    private ?int $impersonatorUserId = null;

    private bool $bypassed = false;

    public static function current(): self
    {
        return app(self::class);
    }

    public function setTenant(Tenant $tenant, ?int $impersonatorUserId = null): void
    {
        $this->tenant = $tenant;
        $this->tenantId = $tenant->id;
        $this->impersonatorUserId = $impersonatorUserId;
        $this->bypassed = false;
    }

    public function setTenantId(?int $tenantId): void
    {
        $this->tenant = null;
        $this->tenantId = $tenantId;
        $this->bypassed = false;
    }

    public function id(): ?int
    {
        return $this->tenantId;
    }

    public function tenant(): ?Tenant
    {
        if ($this->tenant === null && $this->tenantId !== null) {
            $this->tenant = Tenant::query()->find($this->tenantId);
        }

        return $this->tenant;
    }

    public function impersonatorId(): ?int
    {
        return $this->impersonatorUserId;
    }

    public function isImpersonating(): bool
    {
        return $this->impersonatorUserId !== null && $this->tenantId !== null;
    }

    public function isBypassed(): bool
    {
        return $this->bypassed;
    }

    public function reset(): void
    {
        $this->tenant = null;
        $this->tenantId = null;
        $this->impersonatorUserId = null;
        $this->bypassed = false;
    }

    /**
     * Execute a callback without tenant global scoping (for Super Admin read-only views or seeders).
     *
     * @template T
     *
     * @param  Closure(): T  $callback
     * @return T
     */
    public function withoutTenantScope(Closure $callback): mixed
    {
        $previous = $this->bypassed;
        $this->bypassed = true;

        try {
            return $callback();
        } finally {
            $this->bypassed = $previous;
        }
    }
}
