<?php

namespace App\Http\Controllers\Api\V1\Merchant;

use App\Http\Controllers\Controller;
use App\Http\Resources\StoreNotificationResource;
use App\Models\StoreNotification;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Response;

class MerchantNotificationController extends Controller
{
    public function index(): JsonResponse
    {
        $notifications = StoreNotification::query()
            ->whereNull('user_id')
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

    public function markAllRead(): Response
    {
        StoreNotification::query()
            ->whereNull('user_id')
            ->whereNull('read_at')
            ->update(['read_at' => now()]);

        return response()->noContent();
    }
}
