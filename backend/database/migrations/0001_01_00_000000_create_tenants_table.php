<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        Schema::create('tenants', function (Blueprint $table) {
            $table->id();
            $table->uuid('uuid')->unique();
            $table->string('slug', 80)->unique();
            $table->string('app_name', 120);
            $table->string('app_name_en', 120)->nullable();
            $table->string('status', 30)->default('pending_onboarding')->index();
            $table->string('primary_color', 7)->default('#1B365D');
            $table->string('secondary_color', 7)->default('#005A9C');
            $table->string('accent_color', 7)->default('#60C1E5');
            $table->string('phone', 30)->nullable();
            $table->string('whatsapp', 30)->nullable();
            $table->string('email', 191)->nullable();
            $table->string('address', 500)->nullable();
            $table->string('delivery_area', 255)->nullable();
            $table->json('social_links')->nullable();
            $table->text('description')->nullable();
            $table->string('currency', 8)->default('EGP');
            $table->decimal('delivery_fee', 10, 2)->default(0);
            $table->decimal('free_delivery_threshold', 10, 2)->nullable();
            $table->string('opening_time', 5)->nullable();
            $table->string('closing_time', 5)->nullable();
            $table->timestamp('onboarded_at')->nullable();
            $table->timestamp('suspended_at')->nullable();
            $table->string('suspension_reason', 500)->nullable();
            $table->timestamps();
            $table->softDeletes();

            $table->index('created_at');
        });
    }

    public function down(): void
    {
        Schema::dropIfExists('tenants');
    }
};
