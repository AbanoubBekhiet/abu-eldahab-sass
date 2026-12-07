<?php

use App\Http\Middleware\CheckMaintenanceMode;
use App\Http\Middleware\EnsureMerchantAdmin;
use App\Http\Middleware\EnsureMerchantOnboarded;
use App\Http\Middleware\EnsureSuperAdmin;
use App\Http\Middleware\ResolveAuthenticatedTenant;
use App\Http\Middleware\ResolveStorefrontTenant;
use Illuminate\Foundation\Application;
use Illuminate\Foundation\Configuration\Exceptions;
use Illuminate\Foundation\Configuration\Middleware;
use Illuminate\Http\Request;
use Illuminate\Routing\Middleware\SubstituteBindings;
use Spatie\Permission\Middleware\PermissionMiddleware;
use Spatie\Permission\Middleware\RoleMiddleware;
use Spatie\Permission\Middleware\RoleOrPermissionMiddleware;

return Application::configure(basePath: dirname(__DIR__))
    ->withRouting(
        web: __DIR__.'/../routes/web.php',
        api: __DIR__.'/../routes/api.php',
        commands: __DIR__.'/../routes/console.php',
        health: '/up',
    )
    ->withMiddleware(function (Middleware $middleware): void {
        $middleware->statefulApi();

        $middleware->prependToPriorityList(SubstituteBindings::class, ResolveAuthenticatedTenant::class);
        $middleware->prependToPriorityList(SubstituteBindings::class, ResolveStorefrontTenant::class);

        $middleware->alias([
            'tenant.auth' => ResolveAuthenticatedTenant::class,
            'tenant.storefront' => ResolveStorefrontTenant::class,
            'tenant.onboarded' => EnsureMerchantOnboarded::class,
            'super_admin' => EnsureSuperAdmin::class,
            'merchant_admin' => EnsureMerchantAdmin::class,
            'maintenance' => CheckMaintenanceMode::class,
            'maintenance' => CheckMaintenanceMode::class,
            'role' => RoleMiddleware::class,
            'permission' => PermissionMiddleware::class,
            'role_or_permission' => RoleOrPermissionMiddleware::class,
        ]);
    })
    ->withExceptions(function (Exceptions $exceptions): void {
        $exceptions->shouldRenderJsonWhen(
            fn (Request $request): bool => $request->is('api/*') || $request->expectsJson(),
        );
    })->create();
