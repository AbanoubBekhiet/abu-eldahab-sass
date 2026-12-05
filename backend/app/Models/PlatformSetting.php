<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Model;

class PlatformSetting extends Model
{
    /** @var list<string> */
    protected $fillable = [
        'key',
        'value',
        'group',
        'description',
    ];

    /**
     * @return array<string, string>
     */
    protected function casts(): array
    {
        return [
            'value' => 'array',
        ];
    }

    public static function getValue(string $key, mixed $default = null): mixed
    {
        $setting = static::query()->where('key', $key)->first();

        if ($setting === null) {
            return $default;
        }

        $raw = $setting->value;
        if (is_array($raw) && array_key_exists('data', $raw)) {
            return $raw['data'];
        }

        return $raw ?? $default;
    }

    public static function setValue(string $key, mixed $value, string $group = 'general', ?string $description = null): self
    {
        return static::query()->updateOrCreate(
            ['key' => $key],
            [
                'value' => ['data' => $value],
                'group' => $group,
                'description' => $description,
            ]
        );
    }
}
