<?php

namespace App\Http\Requests\Merchant\Concerns;

use App\Models\Product;
use Carbon\Carbon;
use Illuminate\Validation\Validator;

trait ValidatesProductOffer
{
    protected function validateOfferFields(Validator $validator, ?Product $existingProduct = null): void
    {
        $hasOfferPriceKey = $this->exists('offer_price');
        $hasOfferEndsKey = $this->exists('offer_ends_at');

        if (! $hasOfferPriceKey && ! $hasOfferEndsKey) {
            return;
        }

        $offerPrice = $hasOfferPriceKey ? $this->input('offer_price') : $existingProduct?->offer_price;
        $offerEndsAt = $hasOfferEndsKey ? $this->input('offer_ends_at') : $existingProduct?->offer_ends_at?->toIso8601String();

        $priceCleared = $offerPrice === null || $offerPrice === '';
        $endsCleared = $offerEndsAt === null || $offerEndsAt === '';

        if ($priceCleared && $endsCleared) {
            return;
        }

        if ($priceCleared || $endsCleared) {
            $validator->errors()->add('offer_price', 'يجب تحديد سعر العرض ووقت انتهاء العرض معاً.');

            return;
        }

        $basePrice = $this->filled('price')
            ? (float) $this->input('price')
            : (float) ($existingProduct !== null ? $existingProduct->price : 0);

        if ((float) $offerPrice >= $basePrice) {
            $validator->errors()->add('offer_price', 'سعر العرض يجب أن يكون أقل من سعر المنتج الأساسي.');
        }

        try {
            $parsedEndsAt = Carbon::parse((string) $offerEndsAt);
        } catch (\Throwable) {
            $validator->errors()->add('offer_ends_at', 'صيغة وقت انتهاء العرض غير صالحة.');

            return;
        }

        $endsAtChanged = $existingProduct === null
            || $existingProduct->offer_ends_at === null
            || ! $existingProduct->offer_ends_at->equalTo($parsedEndsAt)
            || $existingProduct->offer_price === null;

        if ($endsAtChanged && ! $parsedEndsAt->isFuture()) {
            $validator->errors()->add('offer_ends_at', 'يجب أن يكون وقت انتهاء العرض في المستقبل.');
        }
    }
}
