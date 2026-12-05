<?php

namespace App\Http\Controllers\Api\V1\Storefront;

use App\Actions\Storefront\CheckoutOrderAction;
use App\Http\Controllers\Controller;
use App\Http\Requests\Storefront\CheckoutRequest;
use App\Http\Resources\OrderResource;
use App\Models\Tenant;
use App\Models\User;
use App\Services\TenantContext;
use Illuminate\Http\JsonResponse;

class StorefrontCheckoutController extends Controller
{
    public function __construct(private readonly CheckoutOrderAction $checkoutAction) {}

    public function store(CheckoutRequest $request): JsonResponse
    {
        /** @var Tenant $tenant */
        $tenant = TenantContext::current()->tenant();
        /** @var User $customer */
        $customer = $request->user();

        $order = $this->checkoutAction->execute($tenant, $customer, $request->validated());

        return response()->json([
            'data' => new OrderResource($order),
        ], 201);
    }
}
