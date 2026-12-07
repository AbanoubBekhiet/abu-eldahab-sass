<?php

namespace App\Http\Controllers\Api\V1\Merchant;

use App\Enums\OrderStatus;
use App\Enums\UserRole;
use App\Enums\UserStatus;
use App\Http\Controllers\Controller;
use App\Http\Resources\CustomerResource;
use App\Http\Resources\OrderResource;
use App\Models\Order;
use App\Models\User;
use App\Services\TenantContext;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Gate;
use Illuminate\Validation\Rules\Enum;

class MerchantCustomerController extends Controller
{
    public function index(Request $request): JsonResponse
    {
        $tenantId = TenantContext::current()->id();
        $status = $request->string('status')->toString();
        $search = $request->string('search')->toString();

        $customers = User::query()
            ->where('tenant_id', $tenantId)
            ->whereHas('roles', fn ($q) => $q->where('name', UserRole::Customer->value))
            ->with(['addresses' => fn ($q) => $q->where('is_default', true)])
            ->withCount('orders')
            ->withSum(['orders' => fn ($q) => $q->where('status', '!=', OrderStatus::Cancelled)], 'total')
            ->when($status !== '' && $status !== 'all', fn ($q) => $q->where('status', $status))
            ->when($search !== '', function ($q) use ($search): void {
                $q->where(function ($sub) use ($search): void {
                    $sub->where('name', 'like', "%{$search}%")
                        ->orWhere('phone', 'like', "%{$search}%")
                        ->orWhere('email', 'like', "%{$search}%");
                });
            })
            ->latest()
            ->paginate($request->integer('per_page', 15));

        return response()->json([
            'data' => CustomerResource::collection($customers),
            'meta' => [
                'current_page' => $customers->currentPage(),
                'last_page' => $customers->lastPage(),
                'per_page' => $customers->perPage(),
                'total' => $customers->total(),
            ],
        ]);
    }

    public function show(User $customer): JsonResponse
    {
        Gate::authorize('viewCustomer', $customer);

        $customer->load(['addresses'])
            ->loadCount('orders')
            ->loadSum(['orders' => fn ($q) => $q->where('status', '!=', OrderStatus::Cancelled)], 'total');

        $orders = Order::query()
            ->where('user_id', $customer->id)
            ->withCount('items')
            ->latest('placed_at')
            ->limit(20)
            ->get();

        return response()->json([
            'data' => [
                'customer' => new CustomerResource($customer),
                'addresses' => $customer->addresses,
                'orders' => OrderResource::collection($orders),
            ],
        ]);
    }

    public function orders(Request $request, User $customer): JsonResponse
    {
        Gate::authorize('viewCustomer', $customer);

        $orders = Order::query()
            ->where('user_id', $customer->id)
            ->with(['items.product.media', 'statusHistories.changedBy:id,name'])
            ->withCount('items')
            ->latest('placed_at')
            ->paginate($request->integer('per_page', 10));

        return response()->json([
            'data' => OrderResource::collection($orders),
            'meta' => [
                'current_page' => $orders->currentPage(),
                'last_page' => $orders->lastPage(),
                'per_page' => $orders->perPage(),
                'total' => $orders->total(),
            ],
        ]);
    }

    public function updateStatus(Request $request, User $customer): JsonResponse
    {
        Gate::authorize('updateCustomerStatus', $customer);

        $validated = $request->validate([
            'status' => ['required', new Enum(UserStatus::class)],
        ]);

        $customer->update(['status' => $validated['status']]);

        return response()->json([
            'data' => new CustomerResource($customer->fresh(['addresses']) ?? $customer),
        ]);
    }
}
