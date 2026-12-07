<?php

namespace App\Enums;

enum OrderStatus: string
{
    case Pending = 'pending';
    case Confirmed = 'confirmed';
    case Preparing = 'preparing';
    case OutForDelivery = 'out_for_delivery';
    case Delivered = 'delivered';
    case Cancelled = 'cancelled';

    /**
     * Allowed forward transitions in the merchant workflow.
     *
     * @return list<self>
     */
    public function allowedTransitions(): array
    {
        return match ($this) {
            self::Pending => [self::Confirmed, self::Preparing, self::OutForDelivery, self::Delivered, self::Cancelled],
            self::Confirmed => [self::Preparing, self::OutForDelivery, self::Delivered, self::Cancelled],
            self::Preparing => [self::OutForDelivery, self::Delivered, self::Cancelled],
            self::OutForDelivery => [self::Delivered, self::Cancelled],
            self::Delivered, self::Cancelled => [],
        };
    }

    public function canTransitionTo(self $next): bool
    {
        return in_array($next, $this->allowedTransitions(), true);
    }

    public function labelAr(): string
    {
        return match ($this) {
            self::Pending => 'قيد الانتظار',
            self::Confirmed => 'مؤكد',
            self::Preparing => 'جاري التجهيز',
            self::OutForDelivery => 'في الطريق للتوصيل',
            self::Delivered => 'تم التوصيل',
            self::Cancelled => 'ملغي',
        };
    }
}
