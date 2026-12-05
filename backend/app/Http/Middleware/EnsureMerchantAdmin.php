<?php

namespace App\Http\Middleware;

use App\Models\User;
use Closure;
use Illuminate\Http\Request;
use Symfony\Component\HttpFoundation\Response;

class EnsureMerchantAdmin
{
    public function handle(Request $request, Closure $next): Response
    {
        $user = $request->user();

        if (! $user instanceof User || (! $user->isMerchantAdmin() && ! $user->isSuperAdmin())) {
            return response()->json(['message' => 'Forbidden: Merchant Admin access required.'], 403);
        }

        return $next($request);
    }
}
