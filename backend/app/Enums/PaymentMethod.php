<?php

namespace App\Enums;

enum PaymentMethod: string
{
    case Cod = 'cod';
    case Card = 'card';
    case Wallet = 'wallet';
}
