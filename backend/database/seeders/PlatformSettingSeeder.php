<?php

namespace Database\Seeders;

use App\Models\PlatformSetting;
use Illuminate\Database\Seeder;

class PlatformSettingSeeder extends Seeder
{
    public function run(): void
    {
        PlatformSetting::setValue('platform_name', 'تطبيقي SaaS', 'general', 'Platform brand name');
        PlatformSetting::setValue('support_email', 'support@tatbeky.app', 'general', 'Support contact email');
        PlatformSetting::setValue('support_phone', '+201000000000', 'general', 'Support hotline');
        PlatformSetting::setValue('default_currency', 'EGP', 'general', 'Default store currency');
        PlatformSetting::setValue('maintenance_mode', false, 'system', 'Global maintenance mode toggle');
    }
}
