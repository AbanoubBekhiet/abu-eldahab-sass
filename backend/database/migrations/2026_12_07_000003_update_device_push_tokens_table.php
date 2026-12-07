<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        $driver = Schema::getConnection()->getDriverName();

        if ($driver === 'mysql') {
            Schema::table('device_push_tokens', function (Blueprint $table): void {
                $table->dropForeign(['tenant_id']);
            });
        }

        Schema::table('device_push_tokens', function (Blueprint $table): void {
            $table->unsignedBigInteger('tenant_id')->nullable()->change();
            $table->string('expo_push_token', 512)->change();
            $table->string('token_type', 20)->default('expo')->after('platform');
        });

        if ($driver === 'mysql') {
            Schema::table('device_push_tokens', function (Blueprint $table): void {
                $table->foreign('tenant_id')->references('id')->on('tenants')->cascadeOnDelete();
            });
        }
    }

    public function down(): void
    {
        $driver = Schema::getConnection()->getDriverName();

        if ($driver === 'mysql') {
            Schema::table('device_push_tokens', function (Blueprint $table): void {
                $table->dropForeign(['tenant_id']);
            });
        }

        Schema::table('device_push_tokens', function (Blueprint $table): void {
            $table->dropColumn('token_type');
            $table->string('expo_push_token', 255)->change();
        });
    }
};
