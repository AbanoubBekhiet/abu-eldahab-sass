<?php

namespace App\Http\Controllers\Api\V1\Storefront;

use App\Http\Controllers\Controller;
use App\Http\Resources\StoreNotificationResource;
use App\Models\DevicePushToken;
use App\Models\StoreNotification;
use App\Models\User;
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

    public function registerPushToken(Request $request): JsonResponse
    {
        /** @var User $customer */
        $customer = $request->user();
        $validated = $request->validate([
            'expo_push_token' => ['required', 'string', 'max:255'],
            'platform' => ['required', 'in:ios,android'],
        ]);

        DevicePushToken::query()->updateOrCreate(
            [
                'user_id' => $customer->id,
                'expo_push_token' => $validated['expo_push_token'],
            ],
            [
                'platform' => $validated['platform'],
                'last_used_at' => now(),
            ]
        );

        return response()->json(['message' => 'Push token registered.']);
    }
}
