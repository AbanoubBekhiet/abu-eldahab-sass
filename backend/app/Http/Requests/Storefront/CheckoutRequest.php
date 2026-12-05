<?php

namespace App\Http\Requests\Storefront;

use App\Enums\DeliverySlot;
use App\Enums\PaymentMethod;
use App\Services\TenantContext;
use Illuminate\Foundation\Http\FormRequest;
use Illuminate\Validation\Rule;
use Illuminate\Validation\Rules\Enum;

class CheckoutRequest extends FormRequest
{
    public function authorize(): bool
    {
        return $this->user()?->isCustomer() ?? false;
    }

    /**
     * @return array<string, mixed>
     */
    public function rules(): array
    {
        $tenantId = TenantContext::current()->id();
        $userId = $this->user()?->id;

        return [
            'address_id' => [
                'nullable',
                'integer',
                Rule::exists('customer_addresses', 'id')
                    ->where('tenant_id', $tenantId)
                    ->where('user_id', $userId),
            ],
            'shipping_address' => ['required_without:address_id', 'array'],
            'shipping_address.label' => ['required_with:shipping_address', 'string', 'max:60'],
            'shipping_address.area' => ['required_with:shipping_address', 'string', 'max:120'],
            'shipping_address.street' => ['required_with:shipping_address', 'string', 'max:255'],
            'shipping_address.city' => ['nullable', 'string', 'max:80'],
            'shipping_address.governorate' => ['nullable', 'string', 'max:80'],
            'shipping_address.building' => ['nullable', 'string', 'max:50'],
            'shipping_address.floor' => ['nullable', 'string', 'max:20'],
            'shipping_address.apartment' => ['nullable', 'string', 'max:20'],
            'shipping_address.landmark' => ['nullable', 'string', 'max:255'],
            'delivery_slot' => ['required', new Enum(DeliverySlot::class)],
            'scheduled_at' => ['nullable', 'date', 'after:now'],
            'payment_method' => ['required', new Enum(PaymentMethod::class)],
            'notes' => ['nullable', 'string', 'max:1000'],
        ];
    }
}
