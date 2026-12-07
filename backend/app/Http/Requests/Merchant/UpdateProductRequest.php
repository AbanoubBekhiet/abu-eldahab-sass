<?php

namespace App\Http\Requests\Merchant;

use App\Enums\ProductStatus;
use App\Http\Requests\Merchant\Concerns\ValidatesProductOffer;
use App\Models\Product;
use App\Services\TenantContext;
use Illuminate\Foundation\Http\FormRequest;
use Illuminate\Validation\Rule;
use Illuminate\Validation\Rules\Enum;
use Illuminate\Validation\Validator;

class UpdateProductRequest extends FormRequest
{
    use ValidatesProductOffer;

    public function authorize(): bool
    {
        return $this->user()?->isMerchantStaff() || $this->user()?->isSuperAdmin();
    }

    /**
     * @return array<string, mixed>
     */
    public function rules(): array
    {
        $tenantId = TenantContext::current()->id();

        return [
            'category_id' => [
                'sometimes',
                'integer',
                Rule::exists('categories', 'id')->where('tenant_id', $tenantId)->whereNull('deleted_at'),
            ],
            'name' => ['sometimes', 'string', 'max:200'],
            'description' => ['nullable', 'string', 'max:5000'],
            'price' => ['sometimes', 'numeric', 'min:0', 'max:9999999'],
            'offer_price' => ['nullable', 'numeric', 'min:0', 'max:9999999'],
            'offer_ends_at' => ['nullable', 'date'],
            'stock_quantity' => ['sometimes', 'integer', 'min:0', 'max:1000000'],
            'low_stock_threshold' => ['nullable', 'integer', 'min:0', 'max:100000'],
            'unit_label' => ['nullable', 'string', 'max:40'],
            'status' => ['sometimes', new Enum(ProductStatus::class)],
            'is_featured' => ['nullable', 'boolean'],
            'variants' => ['nullable', 'array'],
            'variants.*.id' => ['nullable', 'integer'],
            'variants.*.label' => ['required_with:variants', 'string', 'max:100'],
            'variants.*.price' => ['required_with:variants', 'numeric', 'min:0'],
            'variants.*.stock_quantity' => ['required_with:variants', 'integer', 'min:0'],
            'variants.*.is_default' => ['nullable', 'boolean'],
            'variants.*.is_active' => ['nullable', 'boolean'],
        ];
    }

    public function withValidator(Validator $validator): void
    {
        $validator->after(function (Validator $v): void {
            $routeProduct = $this->route('product');
            $existingProduct = $routeProduct instanceof Product ? $routeProduct : null;
            $this->validateOfferFields($v, $existingProduct);
        });
    }
}
