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
            ->limit(1)
            ->get();

        return response()->json([
            'data' => CustomerAddressResource::collection($addresses),
        ]);
    }

    public function store(StoreAddressRequest $request): JsonResponse
    {
        /** @var User $customer */
        $customer = $request->user();
        $validated = $this->withDefaultLabel($request->validated());

        [$address, $wasCreated] = DB::transaction(function () use ($customer, $validated): array {
            $existing = CustomerAddress::query()
                ->where('user_id', $customer->id)
                ->orderByDesc('is_default')
                ->latest()
                ->first();

            if ($existing !== null) {
                $existing->update(array_merge($validated, ['is_default' => true]));

                return [$existing->fresh() ?? $existing, false];
            }

            $created = CustomerAddress::query()->create(array_merge($validated, [
                'user_id' => $customer->id,
                'is_default' => true,
            ]));

            return [$created, true];
        });

        return response()->json([
            'data' => new CustomerAddressResource($address),
        ], $wasCreated ? 201 : 200);
    }

    public function update(StoreAddressRequest $request, CustomerAddress $address): JsonResponse
    {
        Gate::authorize('update', $address);

        $validated = $this->withDefaultLabel($request->validated());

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

    /**
     * @param  array<string, mixed>  $validated
     * @return array<string, mixed>
     */
    private function withDefaultLabel(array $validated): array
    {
        $label = $validated['label'] ?? null;
        if (! is_string($label) || trim($label) === '') {
            $validated['label'] = 'عنوان التوصيل';
        }

        return $validated;
    }
}
