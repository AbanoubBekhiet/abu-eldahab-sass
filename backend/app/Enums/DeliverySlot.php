<?php

namespace App\Enums;

enum DeliverySlot: string
{
    case Instant = 'instant';
    case Scheduled = 'scheduled';
}
