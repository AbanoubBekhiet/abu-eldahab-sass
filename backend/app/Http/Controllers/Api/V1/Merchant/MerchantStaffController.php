<?php

namespace App\Http\Controllers\Api\V1\Merchant;

use App\Enums\UserRole;
use App\Enums\UserStatus;
use App\Http\Controllers\Controller;
use App\Http\Requests\Merchant\StoreStaffRequest;
use App\Models\User;
use App\Services\TenantContext;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Http\Response;
use Illuminate\Support\Facades\Gate;
use Illuminate\Validation\Rule;
use Illuminate\Validation\Rules\Enum;

class MerchantStaffController extends Controller
{
    public function index(): JsonResponse
    {
        Gate::authorize('manageStaff', User::class);

        $tenantId = TenantContext::current()->id();
        $staff = User::query()
            ->where('tenant_id', $tenantId)
            ->whereHas('roles', fn ($q) => $q->where('name', UserRole::Staff->value))
            ->latest()
            ->get(['id', 'name', 'email', 'phone', 'status', 'created_at']);

        return response()->json(['data' => $staff]);
    }

    public function store(StoreStaffRequest $request): JsonResponse
    {
        Gate::authorize('manageStaff', User::class);

        $validated = $request->validated();
        $tenantId = TenantContext::current()->id();

        $staff = User::query()->create([
            'tenant_id' => $tenantId,
            'name' => $validated['name'],
            'email' => $validated['email'],
            'phone' => $validated['phone'] ?? null,
            'password' => $validated['password'],
            'status' => UserStatus::Active,
            'locale' => 'ar',
        ]);
        $staff->assignRole(UserRole::Staff->value);

        return response()->json([
            'data' => $staff->only(['id', 'name', 'email', 'phone', 'status', 'created_at']),
        ], 201);
    }

    public function update(Request $request, User $staff): JsonResponse
    {
        Gate::authorize('manageStaff', [User::class, $staff]);

        $validated = $request->validate([
            'name' => ['sometimes', 'string', 'max:120'],
            'phone' => ['nullable', 'string', 'max:30', Rule::unique('users', 'phone')->whereNull('deleted_at')->ignore($staff->id)],
            'status' => ['sometimes', new Enum(UserStatus::class)],
        ], [
            'phone.unique' => 'رقم الهاتف مسجل بالفعل.',
        ]);

        $staff->update($validated);

        return response()->json([
            'data' => $staff->only(['id', 'name', 'email', 'phone', 'status', 'created_at']),
        ]);
    }

    public function destroy(User $staff): Response
    {
        Gate::authorize('manageStaff', [User::class, $staff]);
        $staff->delete();

        return response()->noContent();
    }
}
