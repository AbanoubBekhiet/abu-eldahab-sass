<?php

use App\Http\Controllers\Api\V1\Admin\AdminNotificationController;
use App\Http\Controllers\Api\V1\Admin\AdminOversightController;
use App\Http\Controllers\Api\V1\Admin\AdminOverviewController;
use App\Http\Controllers\Api\V1\Admin\AdminSettingsController;
use App\Http\Controllers\Api\V1\Admin\AdminTenantController;
use App\Http\Controllers\Api\V1\Auth\AuthController;
use App\Http\Controllers\Api\V1\Auth\PushTokenController;
use App\Http\Controllers\Api\V1\Merchant\MerchantCartController;
use App\Http\Controllers\Api\V1\Merchant\MerchantCategoryController;
use App\Http\Controllers\Api\V1\Merchant\MerchantCustomerController;
use App\Http\Controllers\Api\V1\Merchant\MerchantNotificationController;
use App\Http\Controllers\Api\V1\Merchant\MerchantOnboardingController;
use App\Http\Controllers\Api\V1\Merchant\MerchantOrderController;
use App\Http\Controllers\Api\V1\Merchant\MerchantOverviewController;
use App\Http\Controllers\Api\V1\Merchant\MerchantProductController;
use App\Http\Controllers\Api\V1\Merchant\MerchantSettingsController;
use App\Http\Controllers\Api\V1\Merchant\MerchantStaffController;
use App\Http\Controllers\Api\V1\Storefront\StorefrontAddressController;
use App\Http\Controllers\Api\V1\Storefront\StorefrontAuthController;
use App\Http\Controllers\Api\V1\Storefront\StorefrontCartController;
use App\Http\Controllers\Api\V1\Storefront\StorefrontCatalogController;
use App\Http\Controllers\Api\V1\Storefront\StorefrontCheckoutController;
use App\Http\Controllers\Api\V1\Storefront\StorefrontConfigController;
use App\Http\Controllers\Api\V1\Storefront\StorefrontFavoriteController;
use App\Http\Controllers\Api\V1\Storefront\StorefrontNotificationController;
use App\Http\Controllers\Api\V1\Storefront\StorefrontOrderController;
use Illuminate\Support\Facades\Route;

Route::prefix('v1')->middleware(['throttle:api'])->group(function (): void {
    // Dashboard & Super Admin Auth (no public merchant registration)
    Route::prefix('auth')->group(function (): void {
        Route::post('login', [AuthController::class, 'login'])->middleware('throttle:auth');
        Route::post('unified-login', [AuthController::class, 'unifiedLogin'])->middleware('throttle:auth');
        Route::post('customer-login', [StorefrontAuthController::class, 'loginDirect'])->middleware(['throttle:auth', 'maintenance']);

        Route::middleware('auth:sanctum')->group(function (): void {
            Route::post('logout', [AuthController::class, 'logout']);
            Route::get('me', [AuthController::class, 'me']);
            Route::post('push-tokens', [PushTokenController::class, 'store']);
            Route::delete('push-tokens', [PushTokenController::class, 'destroy']);
        });
    });

    // Super Admin Portal Routes
    Route::prefix('admin')->middleware(['auth:sanctum', 'super_admin'])->group(function (): void {
        Route::get('overview', [AdminOverviewController::class, 'index']);

        Route::get('rent-payments', [AdminTenantController::class, 'rentPaymentsOverview']);
        Route::get('tenants', [AdminTenantController::class, 'index']);
        Route::post('tenants', [AdminTenantController::class, 'store']);
        Route::get('tenants/{tenant}', [AdminTenantController::class, 'show']);
        Route::post('tenants/{tenant}/rent-payments', [AdminTenantController::class, 'recordRentPayment']);
        Route::patch('tenants/{tenant}/suspend', [AdminTenantController::class, 'suspend']);
        Route::patch('tenants/{tenant}/activate', [AdminTenantController::class, 'activate']);
        Route::post('tenants/{tenant}/impersonate', [AdminTenantController::class, 'impersonate']);
        Route::post('impersonate/stop', [AdminTenantController::class, 'stopImpersonation']);

        Route::get('orders', [AdminOversightController::class, 'orders']);
        Route::get('orders/{orderId}', [AdminOversightController::class, 'showOrder']);
        Route::get('active-carts', [AdminOversightController::class, 'activeCarts']);
        Route::get('audit-logs', [AdminOversightController::class, 'auditLogs']);

        Route::get('settings', [AdminSettingsController::class, 'index']);
        Route::patch('settings', [AdminSettingsController::class, 'update']);
        Route::get('notifications', [AdminNotificationController::class, 'index']);
        Route::post('notifications/read-all', [AdminNotificationController::class, 'markAllRead']);
    });

    // Merchant Portal Routes (merchant_admin, staff, or impersonating super_admin)
    Route::prefix('merchant')->middleware(['auth:sanctum', 'maintenance:allow_super_admin', 'tenant.auth'])->group(function (): void {
        // Onboarding & Settings allowed before onboarding completion
        Route::post('onboarding', [MerchantOnboardingController::class, 'store']);
        Route::get('settings', [MerchantSettingsController::class, 'show']);
        Route::patch('settings', [MerchantSettingsController::class, 'update']);
        Route::post('settings/logo', [MerchantSettingsController::class, 'uploadLogo']);

        // Store management routes require onboarding completion
        Route::middleware('tenant.onboarded')->group(function (): void {
            Route::get('overview', [MerchantOverviewController::class, 'index']);
            Route::get('notifications', [MerchantNotificationController::class, 'index']);
            Route::post('notifications/read-all', [MerchantNotificationController::class, 'markAllRead']);

            Route::get('categories', [MerchantCategoryController::class, 'index']);
            Route::post('categories', [MerchantCategoryController::class, 'store']);
            Route::patch('categories/reorder', [MerchantCategoryController::class, 'reorder']);
            Route::patch('categories/{category}', [MerchantCategoryController::class, 'update']);
            Route::delete('categories/{category}', [MerchantCategoryController::class, 'destroy']);

            Route::get('products', [MerchantProductController::class, 'index']);
            Route::post('products', [MerchantProductController::class, 'store']);
            Route::get('products/{product}', [MerchantProductController::class, 'show']);
            Route::patch('products/{product}', [MerchantProductController::class, 'update']);
            Route::delete('products/{product}', [MerchantProductController::class, 'destroy']);
            Route::post('products/{product}/media', [MerchantProductController::class, 'uploadMedia']);
            Route::delete('products/{product}/media/{mediaId}', [MerchantProductController::class, 'deleteMedia']);

            Route::get('orders', [MerchantOrderController::class, 'index']);
            Route::get('orders/{order}', [MerchantOrderController::class, 'show']);
            Route::patch('orders/{order}/status', [MerchantOrderController::class, 'updateStatus']);

            Route::get('active-carts', [MerchantCartController::class, 'index']);
            Route::get('active-carts/{cart}', [MerchantCartController::class, 'show']);

            Route::get('customers', [MerchantCustomerController::class, 'index']);
            Route::get('customers/{customer}', [MerchantCustomerController::class, 'show']);
            Route::get('customers/{customer}/orders', [MerchantCustomerController::class, 'orders']);
            Route::patch('customers/{customer}/status', [MerchantCustomerController::class, 'updateStatus']);

            Route::middleware('merchant_admin')->group(function (): void {
                Route::get('staff', [MerchantStaffController::class, 'index']);
                Route::post('staff', [MerchantStaffController::class, 'store']);
                Route::patch('staff/{staff}', [MerchantStaffController::class, 'update']);
                Route::delete('staff/{staff}', [MerchantStaffController::class, 'destroy']);
            });
        });
    });

    // Public platform maintenance status & directory of active, onboarded stores
    Route::get('public/maintenance-status', [StorefrontConfigController::class, 'maintenanceStatus']);
    Route::get('public/stores', [StorefrontConfigController::class, 'stores'])->middleware('maintenance');

    // Customer Mobile Storefront Routes (resolved by X-Tenant-ID or X-Tenant-Slug)
    Route::prefix('storefront')->middleware(['maintenance', 'tenant.storefront'])->group(function (): void {
        Route::get('config', [StorefrontConfigController::class, 'show']);
        Route::get('categories', [StorefrontCatalogController::class, 'categories']);
        Route::get('products', [StorefrontCatalogController::class, 'products']);
        Route::get('products/{product}', [StorefrontCatalogController::class, 'show']);

        Route::post('auth/register', [StorefrontAuthController::class, 'register'])->middleware('throttle:auth');
        Route::post('auth/login', [StorefrontAuthController::class, 'login'])->middleware('throttle:auth');

        Route::middleware('auth:sanctum')->group(function (): void {
            Route::post('auth/logout', [StorefrontAuthController::class, 'logout']);
            Route::get('profile', [StorefrontAuthController::class, 'profile']);
            Route::patch('profile', [StorefrontAuthController::class, 'updateProfile']);

            Route::get('cart', [StorefrontCartController::class, 'show']);
            Route::post('cart/items', [StorefrontCartController::class, 'addItem']);
            Route::patch('cart/items/{item}', [StorefrontCartController::class, 'updateItem']);
            Route::delete('cart/items/{item}', [StorefrontCartController::class, 'removeItem']);
            Route::delete('cart', [StorefrontCartController::class, 'clear']);
            Route::post('cart/sync', [StorefrontCartController::class, 'sync']);

            Route::post('checkout', [StorefrontCheckoutController::class, 'store']);

            Route::get('orders', [StorefrontOrderController::class, 'index']);
            Route::get('orders/{order}', [StorefrontOrderController::class, 'show']);
            Route::post('orders/{order}/reorder', [StorefrontOrderController::class, 'reorder']);

            Route::get('addresses', [StorefrontAddressController::class, 'index']);
            Route::post('addresses', [StorefrontAddressController::class, 'store']);
            Route::patch('addresses/{address}', [StorefrontAddressController::class, 'update']);
            Route::delete('addresses/{address}', [StorefrontAddressController::class, 'destroy']);

            Route::get('favorites', [StorefrontFavoriteController::class, 'index']);
            Route::post('favorites/{product}', [StorefrontFavoriteController::class, 'store']);
            Route::delete('favorites/{product}', [StorefrontFavoriteController::class, 'destroy']);

            Route::get('notifications', [StorefrontNotificationController::class, 'index']);
            Route::post('notifications/read-all', [StorefrontNotificationController::class, 'markAllRead']);
            Route::post('push-tokens', [StorefrontNotificationController::class, 'registerPushToken']);
        });
    });
});
