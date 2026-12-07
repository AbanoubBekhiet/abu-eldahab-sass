<?php

namespace App\Http\Controllers\Api\V1\Merchant;

use App\Http\Controllers\Controller;
use App\Http\Resources\StoreNotificationResource;
use App\Models\StoreNotification;
use App\Models\User;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Http\Response;

class MerchantNotificationController extends Controller
{
    public function index(Request $request): JsonResponse
    {
        /** @var User $user */
        $user = $request->user();

        $notifications = StoreNotification::query()
            ->where(function ($q) use ($user): void {
                $q->where('user_id', $user->id)->orWhereNull('user_id');
            })
            ->latest('created_at')
            ->limit(40)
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
        /** @var User $user */
        $user = $request->user();

        StoreNotification::query()
            ->where(function ($q) use ($user): void {
                $q->where('user_id', $user->id)->orWhereNull('user_id');
            })
            ->whereNull('read_at')
            ->update(['read_at' => now()]);

        return response()->noContent();
    }
}
