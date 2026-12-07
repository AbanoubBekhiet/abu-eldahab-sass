<?php

namespace App\Http\Controllers\Api\V1\Storefront;

use App\Enums\UserRole;
use App\Enums\UserStatus;
use App\Http\Controllers\Controller;
use App\Http\Requests\Storefront\LoginCustomerRequest;
use App\Http\Requests\Storefront\RegisterCustomerRequest;
use App\Http\Resources\AuthUserResource;
use App\Models\CustomerAddress;
use App\Models\StoreNotification;
use App\Models\User;
use App\Services\TenantContext;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Http\Response;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Hash;
use Illuminate\Validation\Rule;
use Laravel\Sanctum\PersonalAccessToken;

class StorefrontAuthController extends Controller
{
    public function register(RegisterCustomerRequest $request): JsonResponse
    {
        $tenantId = TenantContext::current()->id();
        $validated = $request->validated();

        $user = DB::transaction(function () use ($tenantId, $validated): User {
            $user = User::query()->create([
                'tenant_id' => $tenantId,
                'name' => $validated['name'],
                'phone' => $validated['phone'],
                'email' => $validated['email'] ?? null,
                'password' => $validated['password'],
                'status' => UserStatus::Active,
                'locale' => 'ar',
            ]);
            $user->assignRole(UserRole::Customer->value);

            CustomerAddress::query()->create([
                'tenant_id' => $tenantId,
                'user_id' => $user->id,
                'label' => $validated['label'] ?? 'المنزل',
                'area' => $validated['area'],
                'street' => $validated['street'],
                'landmark' => $validated['landmark'] ?? null,
                'latitude' => (float) $validated['latitude'],
                'longitude' => (float) $validated['longitude'],
                'is_default' => true,
            ]);

            StoreNotification::query()->create([
                'tenant_id' => $tenantId,
                'user_id' => null,
                'type' => 'customer_registered',
                'title' => 'تسجيل عميل جديد',
                'body' => "قام {$user->name} ({$user->phone}) بالتسجيل في متجرك.",
                'data' => [
                    'customer_id' => $user->id,
                    'customer_name' => $user->name,
                    'customer_phone' => $user->phone,
                ],
            ]);

            return $user;
        });

        $token = $user->createToken('mobile-app', ['storefront'])->plainTextToken;

        return response()->json([
            'data' => [
                'user' => new AuthUserResource($user->load(['roles', 'tenant.media'])),
                'token' => $token,
            ],
        ], 201);
    }

    public function login(LoginCustomerRequest $request): JsonResponse
    {
        $tenantId = TenantContext::current()->id();
        $validated = $request->validated();
        $identifier = $validated['identifier'];

        /** @var User|null $user */
        $user = User::query()
            ->where('tenant_id', $tenantId)
            ->whereHas('roles', fn ($q) => $q->where('name', UserRole::Customer->value))
            ->where(function ($q) use ($identifier): void {
                $q->where('phone', $identifier)->orWhere('email', $identifier);
            })
            ->first();

        if ($user === null || ! Hash::check($validated['password'], $user->password)) {
            return response()->json(['message' => 'Invalid credentials.'], 401);
        }

        if (! $user->isActive()) {
            return response()->json(['message' => 'تم إيقاف حسابك. يرجى التواصل مع إدارة المتجر.'], 403);
        }

        $token = $user->createToken($validated['device_name'] ?? 'mobile-app', ['storefront'])->plainTextToken;

        return response()->json([
            'data' => [
                'user' => new AuthUserResource($user->load(['roles', 'tenant.media'])),
                'token' => $token,
            ],
        ]);
    }

    public function loginDirect(LoginCustomerRequest $request): JsonResponse
    {
        $validated = $request->validated();
        $identifier = $validated['identifier'];

        /** @var User|null $user */
        $user = User::query()
            ->withoutGlobalScopes()
            ->with(['tenant'])
            ->whereHas('roles', fn ($q) => $q->where('name', UserRole::Customer->value))
            ->where(function ($q) use ($identifier): void {
                $q->where('phone', $identifier)->orWhere('email', $identifier);
            })
            ->first();

        if ($user === null || ! Hash::check($validated['password'], $user->password)) {
            return response()->json(['message' => 'بيانات الدخول غير صحيحة.'], 401);
        }

        if (! $user->isActive()) {
            return response()->json(['message' => 'تم إيقاف حسابك. يرجى التواصل مع إدارة المتجر.'], 403);
        }

        if ($user->tenant !== null && $user->tenant->isSuspended()) {
            return response()->json([
                'code' => 'TENANT_SUSPENDED',
                'message' => 'هذه المنصة موقوفة حالياً.',
                'tenant_name' => $user->tenant->app_name,
                'suspension_reason' => $user->tenant->suspension_reason,
            ], 403);
        }

        $token = $user->createToken($validated['device_name'] ?? 'mobile-app', ['storefront'])->plainTextToken;

        return response()->json([
            'data' => [
                'user' => new AuthUserResource($user->load(['roles', 'tenant.media'])),
                'token' => $token,
            ],
        ]);
    }

    public function logout(Request $request): Response
    {
        $bearer = $request->bearerToken();
        if (is_string($bearer) && $bearer !== '') {
            PersonalAccessToken::findToken($bearer)?->delete();
        }

        return response()->noContent();
    }

    public function profile(Request $request): JsonResponse
    {
        /** @var User $user */
        $user = $request->user();

        return response()->json([
            'data' => new AuthUserResource($user->load(['roles', 'tenant.media'])),
        ]);
    }

    public function updateProfile(Request $request): JsonResponse
    {
        /** @var User $user */
        $user = $request->user();
        $tenantId = TenantContext::current()->id();

        $validated = $request->validate([
            'name' => ['sometimes', 'string', 'max:120'],
            'phone' => [
                'sometimes',
                'string',
                'max:30',
                Rule::unique('users', 'phone')->whereNull('deleted_at')->ignore($user->id),
            ],
            'email' => [
                'nullable',
                'email',
                'max:191',
                Rule::unique('users', 'email')->where('tenant_id', $tenantId)->ignore($user->id),
            ],
            'locale' => ['sometimes', 'in:ar'],
        ], [
            'phone.unique' => 'رقم الهاتف مسجل بالفعل.',
        ]);

        $user->update($validated);

        return response()->json([
            'data' => new AuthUserResource($user->fresh(['roles', 'tenant.media']) ?? $user),
        ]);
    }
}
