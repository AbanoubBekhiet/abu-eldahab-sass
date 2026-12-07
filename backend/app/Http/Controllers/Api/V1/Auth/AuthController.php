<?php

namespace App\Http\Controllers\Api\V1\Auth;

use App\Enums\UserRole;
use App\Http\Controllers\Controller;
use App\Http\Requests\Auth\LoginRequest;
use App\Http\Requests\Auth\UnifiedLoginRequest;
use App\Http\Resources\AuthUserResource;
use App\Models\PlatformSetting;
use App\Models\Tenant;
use App\Models\User;
use App\Services\TenantContext;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Http\Response;
use Illuminate\Support\Facades\Auth;
use Illuminate\Support\Facades\Hash;
use Laravel\Sanctum\PersonalAccessToken;

class AuthController extends Controller
{
    public function login(LoginRequest $request): JsonResponse
    {
        $credentials = $request->validated();

        /** @var User|null $user */
        $user = User::query()
            ->where('email', $credentials['email'])
            ->whereHas('roles', fn ($q) => $q->whereIn('name', [
                UserRole::SuperAdmin->value,
                UserRole::MerchantAdmin->value,
                UserRole::Staff->value,
            ]))
            ->first();

        if ($user === null || ! Hash::check($credentials['password'], $user->password)) {
            return response()->json(['message' => 'Invalid email or password.'], 401);
        }

        $blockedResponse = $this->validateUserAccess($user);
        if ($blockedResponse !== null) {
            return $blockedResponse;
        }

        if ($request->filled('device_name')) {
            $token = $user->createToken((string) $request->string('device_name'))->plainTextToken;

            return response()->json([
                'data' => [
                    'user' => new AuthUserResource($user->load(['roles', 'permissions', 'tenant.media'])),
                    'token' => $token,
                ],
            ]);
        }

        Auth::guard('web')->login($user, remember: true);
        if ($request->hasSession()) {
            $request->session()->regenerate();
        }

        return response()->json([
            'data' => [
                'user' => new AuthUserResource($user->load(['roles', 'permissions', 'tenant.media'])),
            ],
        ]);
    }

    public function unifiedLogin(UnifiedLoginRequest $request): JsonResponse
    {
        $credentials = $request->validated();
        $identifier = trim((string) $credentials['identifier']);
        $password = (string) $credentials['password'];
        $tenantSlugHeader = trim((string) $request->header('X-Tenant-Slug', ''));

        $candidates = User::query()
            ->withoutGlobalScopes()
            ->with(['roles', 'permissions', 'tenant.media'])
            ->where(function ($q) use ($identifier): void {
                $q->where('phone', $identifier)->orWhere('email', $identifier);
            })
            ->get();

        if ($tenantSlugHeader !== '') {
            $candidates = $candidates->sortByDesc(function (User $candidate) use ($tenantSlugHeader): int {
                if ($candidate->tenant !== null && $candidate->tenant->slug === $tenantSlugHeader) {
                    return 2;
                }

                return $candidate->tenant_id === null ? 1 : 0;
            })->values();
        }

        $user = $candidates->first(fn (User $candidate): bool => Hash::check($password, $candidate->password));

        if ($user === null) {
            return response()->json(['message' => 'بيانات الدخول غير صحيحة.'], 401);
        }

        $blockedResponse = $this->validateUserAccess($user);
        if ($blockedResponse !== null) {
            return $blockedResponse;
        }

        $deviceName = (string) ($credentials['device_name'] ?? 'mobile-app');
        $isCustomerOnly = $user->hasRole(UserRole::Customer->value)
            && ! $user->hasAnyRole([
                UserRole::SuperAdmin->value,
                UserRole::MerchantAdmin->value,
                UserRole::Staff->value,
            ]);

        $token = $isCustomerOnly
            ? $user->createToken($deviceName, ['storefront'])->plainTextToken
            : $user->createToken($deviceName)->plainTextToken;

        return response()->json([
            'data' => [
                'user' => new AuthUserResource($user),
                'token' => $token,
            ],
        ]);
    }

    private function validateUserAccess(User $user): ?JsonResponse
    {
        if (! $user->isActive()) {
            return response()->json(['message' => 'تم إيقاف حسابك. يرجى التواصل مع الإدارة.'], 403);
        }

        if (! $user->isSuperAdmin() && (bool) PlatformSetting::getValue('maintenance_mode', false)) {
            return response()->json([
                'message' => 'المنصة في وضع الصيانة حالياً، يرجى المحاولة لاحقاً.',
                'code' => 'MAINTENANCE_MODE',
            ], 503);
        }

        if ($user->tenant_id !== null) {
            $tenant = $user->relationLoaded('tenant') ? $user->tenant : Tenant::query()->find($user->tenant_id);
            if ($tenant === null || $tenant->isSuspended()) {
                return response()->json([
                    'message' => 'هذه المنصة متوقفة حالياً. يرجى التواصل مع إدارة المنصة.',
                    'code' => 'TENANT_SUSPENDED',
                    'tenant_name' => $tenant?->app_name,
                    'suspension_reason' => $tenant?->suspension_reason,
                ], 403);
            }
            TenantContext::current()->setTenant($tenant);
        }

        return null;
    }

    public function me(Request $request): JsonResponse
    {
        /** @var User $user */
        $user = $request->user();

        if (! $user->isSuperAdmin() && (bool) PlatformSetting::getValue('maintenance_mode', false)) {
            return response()->json([
                'message' => 'المنصة في وضع الصيانة حالياً، يرجى المحاولة لاحقاً.',
                'code' => 'MAINTENANCE_MODE',
            ], 503);
        }

        if ($user->isSuperAdmin()) {
            $impersonatedId = $this->resolveImpersonatedTenantId($request, $user);
            if ($impersonatedId !== null) {
                $tenant = Tenant::query()->find($impersonatedId);
                if ($tenant !== null) {
                    TenantContext::current()->setTenant($tenant, $user->id);
                }
            }
        } elseif ($user->tenant_id !== null && $user->tenant !== null) {
            TenantContext::current()->setTenant($user->tenant);
        }

        return response()->json([
            'data' => new AuthUserResource($user->load(['roles', 'permissions', 'tenant.media'])),
        ]);
    }

    public function logout(Request $request): Response
    {
        $bearer = $request->bearerToken();
        if (is_string($bearer) && $bearer !== '') {
            PersonalAccessToken::findToken($bearer)?->delete();
        }

        if ($request->hasSession()) {
            Auth::guard('web')->logout();
            $request->session()->invalidate();
            $request->session()->regenerateToken();
        }

        return response()->noContent();
    }

    private function resolveImpersonatedTenantId(Request $request, User $user): ?int
    {
        $bearer = $request->bearerToken();
        if (is_string($bearer) && $bearer !== '') {
            $token = PersonalAccessToken::findToken($bearer);
            if ($token !== null && $token->tokenable_id === $user->id && is_array($token->abilities)) {
                foreach ($token->abilities as $ability) {
                    if (is_string($ability) && str_starts_with($ability, 'impersonate:tenant:')) {
                        $id = (int) substr($ability, strlen('impersonate:tenant:'));

                        return $id > 0 ? $id : null;
                    }
                }
            }
        }

        if ($request->hasSession()) {
            $sessionId = $request->session()->get('impersonated_tenant_id');

            return is_numeric($sessionId) && (int) $sessionId > 0 ? (int) $sessionId : null;
        }

        return null;
    }
}
