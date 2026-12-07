<?php

namespace App\Http\Controllers\Api\V1\Admin;

use App\Http\Controllers\Controller;
use App\Http\Resources\StoreNotificationResource;
use App\Models\Scopes\TenantScope;
use App\Models\StoreNotification;
use App\Models\User;
use App\Services\TenantContext;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Http\Response;

class AdminNotificationController extends Controller
{
    public function index(Request $request): JsonResponse
    {
        /** @var User $superAdmin */
        $superAdmin = $request->user();

        return TenantContext::current()->withoutTenantScope(function () use ($superAdmin): JsonResponse {
            $notifications = StoreNotification::withoutGlobalScope(TenantScope::class)
                ->with(['tenant:id,app_name,slug'])
                ->where('user_id', $superAdmin->id)
                ->latest('created_at')
                ->limit(40)
                ->get();

            return response()->json([
                'data' => StoreNotificationResource::collection($notifications),
                'meta' => [
                    'unread_count' => $notifications->whereNull('read_at')->count(),
                ],
            ]);
        });
    }

    public function markAllRead(Request $request): Response
    {
        /** @var User $superAdmin */
        $superAdmin = $request->user();

        TenantContext::current()->withoutTenantScope(function () use ($superAdmin): void {
            StoreNotification::withoutGlobalScope(TenantScope::class)
                ->where('user_id', $superAdmin->id)
                ->whereNull('read_at')
                ->update(['read_at' => now()]);
        });

        return response()->noContent();
    }
}
