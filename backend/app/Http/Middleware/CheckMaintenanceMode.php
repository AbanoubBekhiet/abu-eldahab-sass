<?php

namespace App\Http\Middleware;

use App\Models\PlatformSetting;
use App\Models\User;
use Closure;
use Illuminate\Http\Request;
use Symfony\Component\HttpFoundation\Response;

class CheckMaintenanceMode
{
    public function handle(Request $request, Closure $next, string $mode = 'strict'): Response
    {
        if (! (bool) PlatformSetting::getValue('maintenance_mode', false)) {
            return $next($request);
        }

        $user = $request->user();
        if ($mode === 'allow_super_admin' && $user instanceof User && $user->isSuperAdmin()) {
            return $next($request);
        }

        return response()->json([
            'message' => 'المنصة في وضع الصيانة حالياً، يرجى المحاولة لاحقاً.',
            'code' => 'MAINTENANCE_MODE',
        ], 503);
    }
}
