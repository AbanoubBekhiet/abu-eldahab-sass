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
use App\Models\TenantRentPayment;
use App\Models\User;
use App\Services\AuditLogger;
use App\Services\TenantConfigCache;
use App\Services\TenantContext;
use App\Support\MediaUrl;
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

            $currentMonth = now()->format('Y-m');

            $query = Tenant::query()
                ->with([
                    'media',
                    'rentPayments' => fn ($q) => $q->where('billing_month', $currentMonth),
                ])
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
                'app_name_en' => null,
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
            $currentMonth = now()->format('Y-m');

            $tenant->load([
                'media',
                'rentPayments' => fn ($q) => $q->with('recordedBy:id,name')->orderByDesc('billing_month')->limit(24),
            ])
                ->loadCount(['products', 'orders', 'categories', 'carts'])
                ->loadSum(['orders' => fn ($q) => $q->where('status', '!=', OrderStatus::Cancelled)], 'total');

            $staff = User::query()
                ->where('tenant_id', $tenant->id)
                ->whereHas('roles', fn ($q) => $q->whereIn('name', [UserRole::MerchantAdmin->value, UserRole::Staff->value]))
                ->get(['id', 'name', 'email', 'phone', 'status', 'created_at']);

            $customersCount = User::query()
                ->where('tenant_id', $tenant->id)
                ->whereHas('roles', fn ($q) => $q->where('name', UserRole::Customer->value))
                ->count();

            $rentPayments = $tenant->rentPayments->map(fn (TenantRentPayment $payment): array => [
                'id' => $payment->id,
                'billing_month' => $payment->billing_month,
                'amount' => $payment->amount !== null ? (float) $payment->amount : null,
                'is_paid' => (bool) $payment->is_paid,
                'paid_at' => $payment->paid_at?->toIso8601String(),
                'note' => $payment->note,
                'recorded_by_name' => $payment->recordedBy?->name,
                'updated_at' => $payment->updated_at?->toIso8601String(),
            ])->values();

            return response()->json([
                'data' => [
                    'tenant' => new TenantResource($tenant),
                    'staff' => $staff,
                    'stats' => [
                        'products_count' => (int) ($tenant->products_count ?? 0),
                        'categories_count' => (int) ($tenant->categories_count ?? 0),
                        'orders_count' => (int) ($tenant->orders_count ?? 0),
                        'carts_count' => (int) ($tenant->carts_count ?? 0),
                        'customers_count' => $customersCount,
                        'total_sales' => (float) ($tenant->orders_sum_total ?? 0),
                    ],
                    'current_month' => $currentMonth,
                    'rent_payments' => $rentPayments,
                ],
            ]);
        });
    }

    public function recordRentPayment(Request $request, Tenant $tenant): JsonResponse
    {
        $validated = $request->validate([
            'billing_month' => ['sometimes', 'string', 'regex:/^\d{4}-(0[1-9]|1[0-2])$/'],
            'is_paid' => ['required', 'boolean'],
            'amount' => ['nullable', 'numeric', 'min:0', 'max:9999999.99'],
            'note' => ['nullable', 'string', 'max:500'],
        ]);

        $billingMonth = $validated['billing_month'] ?? now()->format('Y-m');
        $isPaid = (bool) $validated['is_paid'];

        /** @var TenantRentPayment $payment */
        $payment = TenantRentPayment::query()->updateOrCreate(
            [
                'tenant_id' => $tenant->id,
                'billing_month' => $billingMonth,
            ],
            [
                'is_paid' => $isPaid,
                'amount' => array_key_exists('amount', $validated) ? $validated['amount'] : null,
                'paid_at' => $isPaid ? now() : null,
                'note' => $validated['note'] ?? null,
                'recorded_by_user_id' => $request->user()?->id,
            ],
        );

        $payment->load('recordedBy:id,name');

        $this->auditLogger->log(
            action: 'tenant.rent_payment_updated',
            actor: $request->user(),
            auditable: $tenant,
            tenantId: $tenant->id,
            metadata: [
                'billing_month' => $billingMonth,
                'is_paid' => $isPaid,
                'amount' => $payment->amount !== null ? (float) $payment->amount : null,
            ],
            request: $request,
        );

        $currentMonth = now()->format('Y-m');
        $tenant->load([
            'media',
            'rentPayments' => fn ($q) => $q->where('billing_month', $currentMonth),
        ]);

        return response()->json([
            'data' => [
                'rent_payment' => [
                    'id' => $payment->id,
                    'billing_month' => $payment->billing_month,
                    'amount' => $payment->amount !== null ? (float) $payment->amount : null,
                    'is_paid' => (bool) $payment->is_paid,
                    'paid_at' => $payment->paid_at?->toIso8601String(),
                    'note' => $payment->note,
                    'recorded_by_name' => $payment->recordedBy?->name,
                    'updated_at' => $payment->updated_at?->toIso8601String(),
                ],
                'tenant' => new TenantResource($tenant),
            ],
        ]);
    }

    public function rentPaymentsOverview(Request $request): JsonResponse
    {
        return TenantContext::current()->withoutTenantScope(function () use ($request): JsonResponse {
            $requestedMonth = $request->string('billing_month')->toString();
            $billingMonth = preg_match('/^\d{4}-(0[1-9]|1[0-2])$/', $requestedMonth) === 1
                ? $requestedMonth
                : now()->format('Y-m');

            $status = $request->string('status', 'all')->toString();
            $search = $request->string('search')->toString();

            $totalTenants = Tenant::query()->count();
            $paidCount = Tenant::query()
                ->whereHas('rentPayments', fn ($q) => $q->where('billing_month', $billingMonth)->where('is_paid', true))
                ->count();
            $totalCollected = (float) TenantRentPayment::query()
                ->where('billing_month', $billingMonth)
                ->where('is_paid', true)
                ->sum('amount');

            $tenants = Tenant::query()
                ->with([
                    'media',
                    'rentPayments' => fn ($q) => $q->where('billing_month', $billingMonth),
                ])
                ->when($search !== '', function ($q) use ($search): void {
                    $q->where(function ($sub) use ($search): void {
                        $sub->where('app_name', 'like', "%{$search}%")
                            ->orWhere('slug', 'like', "%{$search}%")
                            ->orWhere('phone', 'like', "%{$search}%")
                            ->orWhere('email', 'like', "%{$search}%");
                    });
                })
                ->when($status === 'paid', fn ($q) => $q->whereHas(
                    'rentPayments',
                    fn ($pq) => $pq->where('billing_month', $billingMonth)->where('is_paid', true),
                ))
                ->when($status === 'unpaid', fn ($q) => $q->whereDoesntHave(
                    'rentPayments',
                    fn ($pq) => $pq->where('billing_month', $billingMonth)->where('is_paid', true),
                ))
                ->orderBy('app_name')
                ->paginate($request->integer('per_page', 20));

            $rows = $tenants->getCollection()->map(function (Tenant $tenant) use ($billingMonth, $request): array {
                $payment = $tenant->rentPayments->firstWhere('billing_month', $billingMonth);
                $logo = $tenant->getFirstMedia('logo');

                return [
                    'tenant_id' => $tenant->id,
                    'slug' => $tenant->slug,
                    'app_name' => $tenant->app_name,
                    'status' => $tenant->status->value,
                    'logo_url' => MediaUrl::fromMedia($logo, $request),
                    'logo_thumb_url' => MediaUrl::fromMedia($logo, $request, 'thumb'),
                    'phone' => $tenant->phone,
                    'email' => $tenant->email,
                    'billing_month' => $billingMonth,
                    'is_paid' => $payment !== null && (bool) $payment->is_paid,
                    'amount' => $payment?->amount !== null ? (float) $payment->amount : null,
                    'paid_at' => $payment?->paid_at?->toIso8601String(),
                    'note' => $payment?->note,
                    'updated_at' => $payment?->updated_at?->toIso8601String(),
                ];
            })->values()->all();

            return response()->json([
                'data' => $rows,
                'meta' => [
                    'current_page' => $tenants->currentPage(),
                    'last_page' => $tenants->lastPage(),
                    'per_page' => $tenants->perPage(),
                    'total' => $tenants->total(),
                    'billing_month' => $billingMonth,
                    'summary' => [
                        'total_tenants' => $totalTenants,
                        'paid_count' => $paidCount,
                        'unpaid_count' => max(0, $totalTenants - $paidCount),
                        'total_collected' => $totalCollected,
                    ],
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
