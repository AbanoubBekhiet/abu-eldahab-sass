<?php

namespace App\Http\Controllers\Api\V1\Auth;

use App\Http\Controllers\Controller;
use App\Models\User;
use App\Services\PushNotificationService;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Http\Response;

class PushTokenController extends Controller
{
    public function __construct(private readonly PushNotificationService $pushService) {}

    public function store(Request $request): JsonResponse
    {
        /** @var User $user */
        $user = $request->user();

        $validated = $request->validate([
            'token' => ['required_without:expo_push_token', 'string', 'max:512'],
            'expo_push_token' => ['required_without:token', 'string', 'max:512'],
            'platform' => ['required', 'in:ios,android,web'],
            'token_type' => ['sometimes', 'in:expo,fcm'],
        ]);

        $tokenValue = (string) ($validated['token'] ?? $validated['expo_push_token']);
        $this->pushService->registerTokenForUser(
            user: $user,
            token: $tokenValue,
            platform: (string) $validated['platform'],
            tokenType: $validated['token_type'] ?? null,
        );

        return response()->json(['message' => 'Push token registered.']);
    }

    public function destroy(Request $request): Response
    {
        /** @var User $user */
        $user = $request->user();

        $validated = $request->validate([
            'token' => ['required', 'string', 'max:512'],
        ]);

        $this->pushService->unregisterTokenForUser($user, (string) $validated['token']);

        return response()->noContent();
    }
}
