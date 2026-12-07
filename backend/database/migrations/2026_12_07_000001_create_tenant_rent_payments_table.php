<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        Schema::create('tenant_rent_payments', function (Blueprint $table): void {
            $table->id();
            $table->foreignId('tenant_id')->constrained('tenants')->cascadeOnDelete();
            $table->string('billing_month', 7);
            $table->decimal('amount', 10, 2)->nullable();
            $table->boolean('is_paid')->default(true);
            $table->timestamp('paid_at')->nullable();
            $table->string('note', 500)->nullable();
            $table->foreignId('recorded_by_user_id')->nullable()->constrained('users')->nullOnDelete();
            $table->timestamps();

            $table->unique(['tenant_id', 'billing_month']);
            $table->index(['billing_month', 'is_paid']);
        });
    }

    public function down(): void
    {
        Schema::dropIfExists('tenant_rent_payments');
    }
};
