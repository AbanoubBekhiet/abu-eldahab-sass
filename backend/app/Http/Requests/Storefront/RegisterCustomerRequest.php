<?php

namespace App\Http\Requests\Storefront;

use App\Models\Tenant;
use App\Services\TenantContext;
use Illuminate\Foundation\Http\FormRequest;
use Illuminate\Validation\Rule;

class RegisterCustomerRequest extends FormRequest
{
    public function authorize(): bool
    {
        return true;
    }

    /**
     * @return array<string, mixed>
     */
    public function rules(): array
    {
        $tenantId = TenantContext::current()->id();

        return [
            'name' => ['required', 'string', 'max:120'],
            'phone' => [
                'required',
                'string',
                'max:30',
                Rule::unique('users', 'phone')->whereNull('deleted_at'),
            ],
            'email' => [
                'nullable',
                'email',
                'max:191',
                Rule::unique('users', 'email')->where('tenant_id', $tenantId),
            ],
            'password' => ['required', 'string', 'min:6', 'max:100', 'confirmed'],
            'locale' => ['nullable', 'in:ar'],
            // Mandatory single delivery address and GPS/Map coordinates at registration
            'label' => ['nullable', 'string', 'max:60'],
            'area' => ['required', 'string', 'max:120', Tenant::deliveryAreaClosure()],
            'street' => ['required', 'string', 'max:255'],
            'landmark' => ['nullable', 'string', 'max:255'],
            'latitude' => ['required', 'numeric', 'between:-90,90'],
            'longitude' => ['required', 'numeric', 'between:-180,180'],
        ];
    }

    /**
     * @return array<string, string>
     */
    public function messages(): array
    {
        return [
            'name.required' => 'يرجى إدخال الاسم الكامل.',
            'phone.required' => 'يرجى إدخال رقم الهاتف.',
            'phone.unique' => 'رقم الهاتف مسجل بالفعل.',
            'email.email' => 'يرجى إدخال بريد إلكتروني صحيح.',
            'email.unique' => 'البريد الإلكتروني مسجل بالفعل في هذا المتجر.',
            'password.required' => 'يرجى إدخال كلمة المرور.',
            'password.confirmed' => 'كلمتا المرور غير متطابقتين.',
            'area.required' => 'يرجى إدخال المنطقة أو الحي.',
            'street.required' => 'يرجى إدخال اسم الشارع.',
            'latitude.required' => 'يرجى تحديد موقعك على الخريطة.',
            'longitude.required' => 'يرجى تحديد موقعك على الخريطة.',
        ];
    }
}
