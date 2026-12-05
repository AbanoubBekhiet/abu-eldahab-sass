<?php

namespace App\Http\Controllers\Api\V1\Admin;

use App\Http\Controllers\Controller;
use App\Models\PlatformSetting;
use App\Services\AuditLogger;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;

class AdminSettingsController extends Controller
{
    public function __construct(private readonly AuditLogger $auditLogger) {}

    public function index(): JsonResponse
    {
        $settings = PlatformSetting::query()->orderBy('group')->orderBy('key')->get();

        $formatted = [];
        foreach ($settings as $setting) {
            $raw = $setting->value;
            $formatted[$setting->key] = is_array($raw) && array_key_exists('data', $raw) ? $raw['data'] : $raw;
        }

        return response()->json(['data' => $formatted]);
    }

    public function update(Request $request): JsonResponse
    {
        $validated = $request->validate([
            'platform_name' => ['sometimes', 'string', 'max:120'],
            'support_email' => ['sometimes', 'email', 'max:191'],
            'support_phone' => ['nullable', 'string', 'max:30'],
            'default_currency' => ['sometimes', 'string', 'max:8'],
            'maintenance_mode' => ['sometimes', 'boolean'],
        ]);

        foreach ($validated as $key => $value) {
            PlatformSetting::setValue($key, $value);
        }

        $this->auditLogger->log(
            action: 'platform_settings.updated',
            actor: $request->user(),
            metadata: ['keys' => array_keys($validated)],
            request: $request,
        );

        return $this->index();
    }
}
