<?php

namespace App\Http\Controllers\Api\V1\Admin;

use App\Enums\OrderStatus;
use App\Enums\TenantStatus;
use App\Enums\UserRole;
use App\Enums\UserStatus;
use App\Http\Controllers\Controller;
use App\Http\Requests\Admin\CreateTenantRequest;
use App\Http\Resources\Admin\TenantResource;
use App\Http\Resources\AuthUserResource;
use App\Models\Tenant;
use App\Models\User;
use App\Services\AuditLogger;
use App\Services\TenantConfigCache;
use App\Services\TenantContext;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Str;
use Laravel\Sanctum\PersonalAccessToken;

class AdminTenantController extends Controller
{
    public function __construct(
        private readonly AuditLogger $auditLogger,
        private readonly TenantConfigCache $configCache,
    ) {}

    public function index(Request $request): JsonResponse
    {
        return TenantContext::current()->withoutTenantScope(function () use ($request): JsonResponse {
            $status = $request->string('status')->toString();
            $search = $request->string('search')->toString();
            $sort = $request->string('sort', 'newest')->toString();

            $query = Tenant::query()
                ->with(['media'])
                ->withCount(['products', 'orders'])
                ->withSum(['orders' => fn ($q) => $q->where('status', '!=', OrderStatus::Cancelled)], 'total')
                ->when($status !== '' && $status !== 'all', fn ($q) => $q->where('status', $status))
                ->when($search !== '', function ($q) use ($search): void {
                    $q->where(function ($sub) use ($search): void {
                        $sub->where('app_name', 'like', "%{$search}%")
                            ->orWhere('slug', 'like', "%{$search}%")
                            ->orWhere('phone', 'like', "%{$search}%")
                            ->orWhere('email', 'like', "%{$search}%");
                    });
                });

            match ($sort) {
                'sales' => $query->orderByDesc('orders_sum_total'),
                'orders' => $query->orderByDesc('orders_count'),
                default => $query->latest(),
            };

            $tenants = $query->paginate($request->integer('per_page', 15));

            $counts = [
                'all' => Tenant::query()->count(),
                'active' => Tenant::query()->where('status', TenantStatus::Active)->count(),
                'pending_onboarding' => Tenant::query()->where('status', TenantStatus::PendingOnboarding)->count(),
                'suspended' => Tenant::query()->where('status', TenantStatus::Suspended)->count(),
            ];

            return response()->json([
                'data' => TenantResource::collection($tenants),
                'meta' => [
                    'current_page' => $tenants->currentPage(),
                    'last_page' => $tenants->lastPage(),
                    'per_page' => $tenants->perPage(),
                    'total' => $tenants->total(),
                    'counts' => $counts,
                ],
            ]);
        });
    }

    public function store(CreateTenantRequest $request): JsonResponse
    {
        $validated = $request->validated();
        /** @var User $superAdmin */
        $superAdmin = $request->user();

        $result = DB::transaction(function () use ($validated, $superAdmin, $request): array {
            $baseSlug = $validated['slug'] ?? Str::slug($validated['app_name'], '-', 'en');
            if ($baseSlug === '') {
                $baseSlug = 'store-'.Str::lower(Str::random(6));
            }
            $slug = $baseSlug;
            $suffix = 1;
            while (Tenant::query()->where('slug', $slug)->exists()) {
                $slug = "{$baseSlug}-{$suffix}";
                $suffix++;
            }

            $tenant = Tenant::query()->create([
                'slug' => $slug,
                'app_name' => $validated['app_name'],
                'app_name_en' => $validated['app_name_en'] ?? null,
                'status' => TenantStatus::PendingOnboarding,
                'primary_color' => $validated['primary_color'] ?? '#1B365D',
                'secondary_color' => $validated['secondary_color'] ?? '#005A9C',
                'accent_color' => $validated['accent_color'] ?? '#60C1E5',
                'email' => $validated['admin_email'],
                'phone' => $validated['admin_phone'] ?? null,
            ]);

            $merchantAdmin = User::query()->create([
                'tenant_id' => $tenant->id,
                'name' => $validated['admin_name'],
                'email' => $validated['admin_email'],
                'phone' => $validated['admin_phone'] ?? null,
                'password' => $validated['admin_password'],
                'status' => UserStatus::Active,
                'locale' => 'ar',
            ]);
            $merchantAdmin->assignRole(UserRole::MerchantAdmin->value);

            $this->auditLogger->log(
                action: 'tenant.created',
                actor: $superAdmin,
                auditable: $tenant,
                tenantId: $tenant->id,
                metadata: [
                    'slug' => $tenant->slug,
                    'admin_email' => $merchantAdmin->email,
                ],
                request: $request,
            );

            return [$tenant, $merchantAdmin];
        });

        /** @var Tenant $tenant */
        [$tenant] = $result;

        return response()->json([
            'data' => new TenantResource($tenant->load('media')),
        ], 201);
    }

    public function show(Tenant $tenant): JsonResponse
    {
        return TenantContext::current()->withoutTenantScope(function () use ($tenant): JsonResponse {
            $tenant->load('media')
                ->loadCount(['products', 'orders', 'categories', 'carts'])
                ->loadSum(['orders' => fn ($q) => $q->where('status', '!=', OrderStatus::Cancelled)], 'total');

            $staff = User::query()
                ->where('tenant_id', $tenant->id)
                ->whereHas('roles', fn ($q) => $q->whereIn('name', [UserRole::MerchantAdmin->value, UserRole::Staff->value]))
                ->get(['id', 'name', 'email', 'phone', 'status', 'created_at']);

            return response()->json([
                'data' => [
                    'tenant' => new TenantResource($tenant),
                    'staff' => $staff,
                ],
            ]);
        });
    }

    public function suspend(Request $request, Tenant $tenant): JsonResponse
    {
        $reason = $request->string('reason')->toString() ?: null;

        $tenant->update([
            'status' => TenantStatus::Suspended,
            'suspended_at' => now(),
            'suspension_reason' => $reason,
        ]);

        $this->configCache->forget($tenant);

        $this->auditLogger->log(
            action: 'tenant.suspended',
            actor: $request->user(),
            auditable: $tenant,
            tenantId: $tenant->id,
            metadata: ['reason' => $reason],
            request: $request,
        );

        return response()->json(['data' => new TenantResource($tenant->fresh('media'))]);
    }

    public function activate(Request $request, Tenant $tenant): JsonResponse
    {
        $newStatus = $tenant->isOnboarded() ? TenantStatus::Active : TenantStatus::PendingOnboarding;

        $tenant->update([
            'status' => $newStatus,
            'suspended_at' => null,
            'suspension_reason' => null,
        ]);

        $this->configCache->forget($tenant);

        $this->auditLogger->log(
            action: 'tenant.activated',
            actor: $request->user(),
            auditable: $tenant,
            tenantId: $tenant->id,
            metadata: ['status' => $newStatus->value],
            request: $request,
        );

        return response()->json(['data' => new TenantResource($tenant->fresh('media'))]);
    }

    public function impersonate(Request $request, Tenant $tenant): JsonResponse
    {
        /** @var User $superAdmin */
        $superAdmin = $request->user();

        if ($request->hasSession()) {
            $request->session()->put('impersonated_tenant_id', $tenant->id);
        }

        $impersonationToken = null;
        if ($request->bearerToken() !== null || ! $request->hasSession() || app()->runningUnitTests()) {
            $impersonationToken = $superAdmin->createToken(
                "impersonation:{$tenant->slug}",
                ['*', "impersonate:tenant:{$tenant->id}"]
            )->plainTextToken;
        }

        TenantContext::current()->setTenant($tenant, $superAdmin->id);

        $this->auditLogger->log(
            action: 'impersonation.started',
            actor: $superAdmin,
            auditable: $tenant,
            tenantId: $tenant->id,
            metadata: ['tenant_slug' => $tenant->slug],
            request: $request,
        );

        return response()->json([
            'data' => [
                'user' => new AuthUserResource($superAdmin->load(['roles', 'permissions'])),
                'impersonated_tenant' => new TenantResource($tenant->load('media')),
                'token' => $impersonationToken,
            ],
        ]);
    }

    public function stopImpersonation(Request $request): JsonResponse
    {
        /** @var User $superAdmin */
        $superAdmin = $request->user();
        $tenantId = null;

        if ($request->hasSession()) {
            $sessionId = $request->session()->pull('impersonated_tenant_id');
            if (is_numeric($sessionId)) {
                $tenantId = (int) $sessionId;
            }
        }

        $bearer = $request->bearerToken();
        if (is_string($bearer) && $bearer !== '') {
            $token = PersonalAccessToken::findToken($bearer);
            if ($token !== null && $token->tokenable_id === $superAdmin->id && is_array($token->abilities)) {
                foreach ($token->abilities as $ability) {
                    if (is_string($ability) && str_starts_with($ability, 'impersonate:tenant:')) {
                        $tenantId = (int) substr($ability, strlen('impersonate:tenant:'));
                        $token->delete();
                        break;
                    }
                }
            }
        }

        TenantContext::current()->reset();

        $this->auditLogger->log(
            action: 'impersonation.ended',
            actor: $superAdmin,
            tenantId: $tenantId,
            request: $request,
        );

        return response()->json([
            'data' => [
                'user' => new AuthUserResource($superAdmin->load(['roles', 'permissions'])),
            ],
        ]);
    }
}
