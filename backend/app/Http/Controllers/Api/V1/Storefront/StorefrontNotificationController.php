<?php

namespace App\Http\Controllers\Api\V1\Storefront;

use App\Http\Controllers\Controller;
use App\Http\Resources\StoreNotificationResource;
use App\Models\StoreNotification;
use App\Models\User;
use App\Services\PushNotificationService;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Http\Response;

class StorefrontNotificationController extends Controller
{
    public function index(Request $request): JsonResponse
    {
        /** @var User $customer */
        $customer = $request->user();

        $notifications = StoreNotification::query()
            ->where('user_id', $customer->id)
            ->latest('created_at')
            ->limit(30)
            ->get();

        return response()->json([
            'data' => StoreNotificationResource::collection($notifications),
            'meta' => [
                'unread_count' => $notifications->whereNull('read_at')->count(),
            ],
        ]);
    }

    public function markAllRead(Request $request): Response
    {
        /** @var User $customer */
        $customer = $request->user();

        StoreNotification::query()
            ->where('user_id', $customer->id)
            ->whereNull('read_at')
            ->update(['read_at' => now()]);

        return response()->noContent();
    }

    public function registerPushToken(Request $request, PushNotificationService $pushService): JsonResponse
    {
        /** @var User $customer */
        $customer = $request->user();
        $validated = $request->validate([
            'token' => ['required_without:expo_push_token', 'string', 'max:512'],
            'expo_push_token' => ['required_without:token', 'string', 'max:512'],
            'platform' => ['required', 'in:ios,android,web'],
            'token_type' => ['sometimes', 'in:expo,fcm'],
        ]);

        $tokenValue = (string) ($validated['token'] ?? $validated['expo_push_token']);
        $pushService->registerTokenForUser(
            user: $customer,
            token: $tokenValue,
            platform: (string) $validated['platform'],
            tokenType: $validated['token_type'] ?? null,
        );

        return response()->json(['message' => 'Push token registered.']);
    }
}
