<?php

namespace App\Http\Controllers\Api\V1\Storefront;

use App\Http\Controllers\Controller;
use App\Http\Requests\Storefront\StoreAddressRequest;
use App\Http\Resources\CustomerAddressResource;
use App\Models\CustomerAddress;
use App\Models\User;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Http\Response;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Gate;

class StorefrontAddressController extends Controller
{
    public function index(Request $request): JsonResponse
    {
        /** @var User $customer */
        $customer = $request->user();
        $addresses = CustomerAddress::query()
            ->where('user_id', $customer->id)
            ->orderByDesc('is_default')
            ->latest()
            ->get();

        return response()->json([
            'data' => CustomerAddressResource::collection($addresses),
        ]);
    }

    public function store(StoreAddressRequest $request): JsonResponse
    {
        /** @var User $customer */
        $customer = $request->user();
        $validated = $request->validated();

        $address = DB::transaction(function () use ($customer, $validated): CustomerAddress {
            $isDefault = (bool) ($validated['is_default'] ?? false);
            if ($isDefault || ! CustomerAddress::query()->where('user_id', $customer->id)->exists()) {
                CustomerAddress::query()->where('user_id', $customer->id)->update(['is_default' => false]);
                $isDefault = true;
            }

            return CustomerAddress::query()->create(array_merge($validated, [
                'user_id' => $customer->id,
                'is_default' => $isDefault,
            ]));
        });

        return response()->json([
            'data' => new CustomerAddressResource($address),
        ], 201);
    }

    public function update(StoreAddressRequest $request, CustomerAddress $address): JsonResponse
    {
        Gate::authorize('update', $address);

        $validated = $request->validated();

        DB::transaction(function () use ($address, $validated): void {
            if (! empty($validated['is_default'])) {
                CustomerAddress::query()
                    ->where('user_id', $address->user_id)
                    ->where('id', '!=', $address->id)
                    ->update(['is_default' => false]);
            }
            $address->update($validated);
        });

        return response()->json([
            'data' => new CustomerAddressResource($address->fresh() ?? $address),
        ]);
    }

    public function destroy(CustomerAddress $address): Response
    {
        Gate::authorize('delete', $address);
        $address->delete();

        return response()->noContent();
    }
}
