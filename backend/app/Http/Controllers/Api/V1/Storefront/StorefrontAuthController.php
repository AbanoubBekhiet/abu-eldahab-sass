<?php

namespace App\Http\Controllers\Api\V1\Storefront;

use App\Enums\UserRole;
use App\Enums\UserStatus;
use App\Http\Controllers\Controller;
use App\Http\Requests\Storefront\LoginCustomerRequest;
use App\Http\Requests\Storefront\RegisterCustomerRequest;
use App\Http\Resources\AuthUserResource;
use App\Models\User;
use App\Services\TenantContext;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Http\Response;
use Illuminate\Support\Facades\Hash;
use Illuminate\Validation\Rule;
use Laravel\Sanctum\PersonalAccessToken;

class StorefrontAuthController extends Controller
{
    public function register(RegisterCustomerRequest $request): JsonResponse
    {
        $tenantId = TenantContext::current()->id();
        $validated = $request->validated();

        $user = User::query()->create([
            'tenant_id' => $tenantId,
            'name' => $validated['name'],
            'phone' => $validated['phone'],
            'email' => $validated['email'] ?? null,
            'password' => $validated['password'],
            'status' => UserStatus::Active,
            'locale' => $validated['locale'] ?? 'ar',
        ]);
        $user->assignRole(UserRole::Customer->value);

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
            return response()->json(['message' => 'Your account is suspended.'], 403);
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
                Rule::unique('users', 'phone')->where('tenant_id', $tenantId)->ignore($user->id),
            ],
            'email' => [
                'nullable',
                'email',
                'max:191',
                Rule::unique('users', 'email')->where('tenant_id', $tenantId)->ignore($user->id),
            ],
            'locale' => ['sometimes', 'in:ar,en'],
        ]);

        $user->update($validated);

        return response()->json([
            'data' => new AuthUserResource($user->fresh(['roles', 'tenant.media']) ?? $user),
        ]);
    }
}
