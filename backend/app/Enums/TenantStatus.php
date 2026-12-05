<?php

namespace App\Enums;

enum TenantStatus: string
{
    case PendingOnboarding = 'pending_onboarding';
    case Active = 'active';
    case Suspended = 'suspended';
}
