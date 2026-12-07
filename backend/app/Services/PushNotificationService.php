<?php

namespace App\Services;

use App\Models\DevicePushToken;
use App\Models\User;
use Illuminate\Support\Collection;
use Illuminate\Support\Facades\Cache;
use Illuminate\Support\Facades\Http;
use Illuminate\Support\Facades\Log;

class PushNotificationService
{
    public function registerTokenForUser(
        User $user,
        string $token,
        string $platform,
        ?string $tokenType = null,
    ): DevicePushToken {
        $resolvedType = $tokenType;
        if ($resolvedType === null || $resolvedType === '') {
            $resolvedType = (str_starts_with($token, 'ExponentPushToken[') || str_starts_with($token, 'ExpoPushToken['))
                ? 'expo'
                : 'fcm';
        }

        return DevicePushToken::query()->updateOrCreate(
            [
                'user_id' => $user->id,
                'expo_push_token' => $token,
            ],
            [
                'tenant_id' => $user->tenant_id,
                'platform' => $platform,
                'token_type' => $resolvedType,
                'last_used_at' => now(),
            ],
        );
    }

    public function unregisterTokenForUser(User $user, string $token): void
    {
        DevicePushToken::query()
            ->where('user_id', $user->id)
            ->where('expo_push_token', $token)
            ->delete();
    }

    /**
     * Send push notifications via Expo Push and/or Firebase Cloud Messaging (FCM v1).
     *
     * @param  list<int>  $recipientUserIds
     * @param  array<string, mixed>  $data
     */
    public function sendToUsers(array $recipientUserIds, string $title, string $body, array $data = []): void
    {
        $userIds = array_values(array_unique(array_filter($recipientUserIds, fn (int $id): bool => $id > 0)));
        if ($userIds === []) {
            return;
        }

        $tokens = DevicePushToken::query()
            ->whereIn('user_id', $userIds)
            ->get();

        if ($tokens->isEmpty()) {
            return;
        }

        [$expoTokens, $fcmTokens] = $tokens->partition(
            fn (DevicePushToken $item): bool => $item->token_type === 'expo'
                || str_starts_with($item->expo_push_token, 'ExponentPushToken[')
                || str_starts_with($item->expo_push_token, 'ExpoPushToken['),
        );

        if ($expoTokens->isNotEmpty()) {
            $this->sendViaExpoPush($expoTokens, $title, $body, $data);
        }

        if ($fcmTokens->isNotEmpty()) {
            $this->sendViaFcmV1($fcmTokens, $title, $body, $data);
        }
    }

    /**
     * @param  Collection<int, DevicePushToken>  $tokens
     * @param  array<string, mixed>  $data
     */
    private function sendViaExpoPush(Collection $tokens, string $title, string $body, array $data): void
    {
        $messages = $tokens->map(fn (DevicePushToken $t): array => [
            'to' => $t->expo_push_token,
            'sound' => 'default',
            'title' => $title,
            'body' => $body,
            'channelId' => 'orders',
            'priority' => 'high',
            'data' => $data,
        ])->values()->all();

        foreach (array_chunk($messages, 100) as $batch) {
            try {
                Http::timeout(10)->post('https://exp.host/--/api/v2/push/send', $batch);
            } catch (\Throwable $e) {
                Log::warning('Expo push delivery failed', ['error' => $e->getMessage()]);
            }
        }
    }

    /**
     * @param  Collection<int, DevicePushToken>  $tokens
     * @param  array<string, mixed>  $data
     */
    private function sendViaFcmV1(Collection $tokens, string $title, string $body, array $data): void
    {
        $serviceAccount = $this->loadServiceAccount();
        if ($serviceAccount === null) {
            Log::info('FCM service account not configured; skipping external FCM push delivery.', [
                'token_count' => $tokens->count(),
            ]);

            return;
        }

        $projectId = (string) ($serviceAccount['project_id'] ?? config('services.firebase.project_id', 'tatbeky'));
        $accessToken = $this->getGoogleAccessToken($serviceAccount);
        if ($accessToken === null) {
            return;
        }

        $stringData = [];
        foreach ($data as $key => $val) {
            if ($val !== null) {
                $stringData[(string) $key] = is_scalar($val) ? (string) $val : (string) json_encode($val);
            }
        }

        $endpoint = "https://fcm.googleapis.com/v1/projects/{$projectId}/messages:send";

        foreach ($tokens as $deviceToken) {
            try {
                $payload = [
                    'message' => [
                        'token' => $deviceToken->expo_push_token,
                        'notification' => [
                            'title' => $title,
                            'body' => $body,
                        ],
                        'data' => $stringData,
                        'android' => [
                            'priority' => 'high',
                            'notification' => [
                                'channel_id' => 'orders',
                                'sound' => 'default',
                            ],
                        ],
                        'webpush' => [
                            'notification' => [
                                'title' => $title,
                                'body' => $body,
                                'icon' => '/app-logo.png',
                                'dir' => 'rtl',
                                'lang' => 'ar',
                            ],
                        ],
                    ],
                ];

                $response = Http::withToken($accessToken)->timeout(10)->post($endpoint, $payload);

                if ($response->status() === 404) {
                    $deviceToken->delete();
                } elseif (! $response->successful()) {
                    Log::warning('FCM push failed for token', [
                        'token_id' => $deviceToken->id,
                        'status' => $response->status(),
                    ]);
                }
            } catch (\Throwable $e) {
                Log::warning('FCM push exception', [
                    'token_id' => $deviceToken->id,
                    'error' => $e->getMessage(),
                ]);
            }
        }
    }

    /**
     * @return array{client_email: string, private_key: string, project_id?: string}|null
     */
    private function loadServiceAccount(): ?array
    {
        $inline = config('services.firebase.credentials_json');
        if (is_string($inline) && trim($inline) !== '') {
            $decoded = json_decode($inline, true);
            if (is_array($decoded) && ! empty($decoded['client_email']) && ! empty($decoded['private_key'])) {
                /** @var array{client_email: string, private_key: string, project_id?: string} $decoded */
                return $decoded;
            }
        }

        $path = config('services.firebase.credentials');
        if (is_string($path) && trim($path) !== '') {
            $resolved = str_starts_with($path, '/') ? $path : base_path($path);
            if (is_file($resolved) && is_readable($resolved)) {
                $decoded = json_decode((string) file_get_contents($resolved), true);
                if (is_array($decoded) && ! empty($decoded['client_email']) && ! empty($decoded['private_key'])) {
                    /** @var array{client_email: string, private_key: string, project_id?: string} $decoded */
                    return $decoded;
                }
            }
        }

        return null;
    }

    /**
     * @param  array{client_email: string, private_key: string, project_id?: string}  $serviceAccount
     */
    private function getGoogleAccessToken(array $serviceAccount): ?string
    {
        $cacheKey = 'firebase:fcm:access_token:'.md5($serviceAccount['client_email']);
        /** @var string|null $cached */
        $cached = Cache::get($cacheKey);
        if (is_string($cached) && $cached !== '') {
            return $cached;
        }

        $now = time();
        $header = $this->base64UrlEncode((string) json_encode(['alg' => 'RS256', 'typ' => 'JWT']));
        $claims = $this->base64UrlEncode((string) json_encode([
            'iss' => $serviceAccount['client_email'],
            'scope' => 'https://www.googleapis.com/auth/firebase.messaging',
            'aud' => 'https://oauth2.googleapis.com/token',
            'iat' => $now,
            'exp' => $now + 3600,
        ]));

        $signingInput = "{$header}.{$claims}";
        $signature = '';
        if (! openssl_sign($signingInput, $signature, $serviceAccount['private_key'], OPENSSL_ALGO_SHA256)) {
            Log::warning('Failed signing Firebase JWT assertion.');

            return null;
        }

        $jwt = $signingInput.'.'.$this->base64UrlEncode($signature);

        try {
            $response = Http::asForm()->timeout(10)->post('https://oauth2.googleapis.com/token', [
                'grant_type' => 'urn:ietf:params:oauth:grant-type:jwt-bearer',
                'assertion' => $jwt,
            ]);

            $token = $response->json('access_token');
            if (is_string($token) && $token !== '') {
                Cache::put($cacheKey, $token, now()->addMinutes(50));

                return $token;
            }
        } catch (\Throwable $e) {
            Log::warning('Failed exchanging Firebase OAuth token', ['error' => $e->getMessage()]);
        }

        return null;
    }

    private function base64UrlEncode(string $value): string
    {
        return rtrim(strtr(base64_encode($value), '+/', '-_'), '=');
    }
}
