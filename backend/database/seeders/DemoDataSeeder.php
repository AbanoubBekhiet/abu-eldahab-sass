<?php

namespace Database\Seeders;

use App\Enums\CartStatus;
use App\Enums\DeliverySlot;
use App\Enums\OrderStatus;
use App\Enums\PaymentMethod;
use App\Enums\PaymentStatus;
use App\Enums\ProductStatus;
use App\Enums\TenantStatus;
use App\Enums\UserRole;
use App\Enums\UserStatus;
use App\Models\Cart;
use App\Models\CartItem;
use App\Models\Category;
use App\Models\CustomerAddress;
use App\Models\Order;
use App\Models\OrderItem;
use App\Models\OrderStatusHistory;
use App\Models\Product;
use App\Models\ProductVariant;
use App\Models\Tenant;
use App\Models\User;
use App\Services\TenantContext;
use Illuminate\Database\Seeder;
use Illuminate\Support\Facades\Hash;

class DemoDataSeeder extends Seeder
{
    public function run(): void
    {
        $password = Hash::make('password');

        // 1. Platform Super Admin
        $superAdmin = User::query()->firstOrCreate(
            ['email' => 'admin@tatbeky.app', 'tenant_id' => null],
            [
                'name' => 'مروان عبد الله',
                'phone' => '+201000000001',
                'password' => $password,
                'status' => UserStatus::Active,
                'locale' => 'ar',
            ]
        );
        $superAdmin->assignRole(UserRole::SuperAdmin->value);

        // 2. Tenant 1: Active & Onboarded Store (Stitch default Navy/Ocean/Cyan theme)
        $tenant1 = Tenant::query()->firstOrCreate(
            ['slug' => 'alkhair-market'],
            [
                'app_name' => 'سوبر ماركت الخير الطازج',
                'app_name_en' => 'Al-Khair Fresh Market',
                'status' => TenantStatus::Active,
                'primary_color' => '#1B365D',
                'secondary_color' => '#005A9C',
                'accent_color' => '#60C1E5',
                'phone' => '+201004829130',
                'whatsapp' => '+201004829130',
                'email' => 'ops@alkhair-market.eg',
                'address' => '14 شارع فوزي معاذ، سموحة، الإسكندرية',
                'delivery_area' => 'سموحة، رشدي، سيدي جابر — الإسكندرية',
                'social_links' => [
                    'facebook' => 'https://facebook.com/alkhairmarket',
                    'instagram' => 'https://instagram.com/alkhairmarket',
                ],
                'description' => 'نوفر الخضروات والفواكه الطازجة ومنتجات الألبان والمخبوزات اليومية.',
                'currency' => 'EGP',
                'delivery_fee' => 20,
                'free_delivery_threshold' => 300,
                'opening_time' => '08:00',
                'closing_time' => '23:30',
                'onboarded_at' => now(),
            ]
        );

        $merchant1 = User::query()->firstOrCreate(
            ['email' => 'merchant@alkhair.eg', 'tenant_id' => $tenant1->id],
            [
                'name' => 'خالد المنصور',
                'phone' => '+201004829130',
                'password' => $password,
                'status' => UserStatus::Active,
                'locale' => 'ar',
            ]
        );
        $merchant1->assignRole(UserRole::MerchantAdmin->value);

        $staff1 = User::query()->firstOrCreate(
            ['email' => 'staff@alkhair.eg', 'tenant_id' => $tenant1->id],
            [
                'name' => 'سارة الشافعي',
                'phone' => '+201004829131',
                'password' => $password,
                'status' => UserStatus::Active,
                'locale' => 'ar',
            ]
        );
        $staff1->assignRole(UserRole::Staff->value);

        $customer1 = User::query()->firstOrCreate(
            ['phone' => '+201024589120', 'tenant_id' => $tenant1->id],
            [
                'name' => 'أحمد المنصوري',
                'email' => 'ahmed@customer.eg',
                'password' => $password,
                'status' => UserStatus::Active,
                'locale' => 'ar',
            ]
        );
        $customer1->assignRole(UserRole::Customer->value);

        $this->seedTenantStorefront($tenant1, $customer1);

        // 3. Tenant 2: Second Active Store (for multi-tenant isolation & runtime theming preview)
        $tenant2 = Tenant::query()->firstOrCreate(
            ['slug' => 'alnil-store'],
            [
                'app_name' => 'أسواق النيل المركزية',
                'app_name_en' => 'Nile Central Market',
                'status' => TenantStatus::Active,
                'primary_color' => '#0F766E',
                'secondary_color' => '#0284C7',
                'accent_color' => '#5EEAD4',
                'phone' => '+201129384756',
                'whatsapp' => '+201129384756',
                'email' => 'hello@alnil-store.eg',
                'address' => 'شارع 9، المعادي، القاهرة',
                'delivery_area' => 'المعادي، دجلة، زهراء المعادي',
                'currency' => 'EGP',
                'delivery_fee' => 25,
                'onboarded_at' => now(),
            ]
        );

        $merchant2 = User::query()->firstOrCreate(
            ['email' => 'merchant@alnil.eg', 'tenant_id' => $tenant2->id],
            [
                'name' => 'طارق إبراهيم',
                'phone' => '+201129384756',
                'password' => $password,
                'status' => UserStatus::Active,
                'locale' => 'ar',
            ]
        );
        $merchant2->assignRole(UserRole::MerchantAdmin->value);

        // 4. Tenant 3: Pending Onboarding Store
        $tenant3 = Tenant::query()->firstOrCreate(
            ['slug' => 'delta-farms'],
            [
                'app_name' => 'مزارع الدلتا العضوية',
                'app_name_en' => 'Delta Organic Farms',
                'status' => TenantStatus::PendingOnboarding,
                'primary_color' => '#1B365D',
                'secondary_color' => '#005A9C',
                'accent_color' => '#60C1E5',
                'email' => 'owner@delta-farms.eg',
                'onboarded_at' => null,
            ]
        );

        $merchant3 = User::query()->firstOrCreate(
            ['email' => 'merchant@delta.eg', 'tenant_id' => $tenant3->id],
            [
                'name' => 'كريم فتحي',
                'phone' => '+201287451209',
                'password' => $password,
                'status' => UserStatus::Active,
                'locale' => 'ar',
            ]
        );
        $merchant3->assignRole(UserRole::MerchantAdmin->value);

        TenantContext::current()->reset();
    }

    private function seedTenantStorefront(Tenant $tenant, User $customer): void
    {
        TenantContext::current()->setTenant($tenant);

        $vegCat = Category::query()->firstOrCreate(
            ['slug' => 'vegetables-fruits'],
            [
                'name' => 'خضار وفواكه',
                'name_en' => 'Vegetables & Fruits',
                'sort_order' => 1,
                'is_active' => true,
            ]
        );

        Category::query()->firstOrCreate(
            ['slug' => 'fresh-vegetables'],
            [
                'parent_id' => $vegCat->id,
                'name' => 'خضروات طازجة',
                'name_en' => 'Fresh Vegetables',
                'sort_order' => 1,
                'is_active' => true,
            ]
        );

        $dairyCat = Category::query()->firstOrCreate(
            ['slug' => 'dairy-cheese'],
            [
                'name' => 'ألبان وأجبان',
                'name_en' => 'Dairy & Cheese',
                'sort_order' => 2,
                'is_active' => true,
            ]
        );

        $tomato = Product::query()->firstOrCreate(
            ['slug' => 'organic-baladi-tomatoes'],
            [
                'category_id' => $vegCat->id,
                'name' => 'طماطم بلدي عضوية',
                'name_en' => 'Organic Baladi Tomatoes',
                'sku' => 'KH-1042',
                'description' => 'طماطم بلدي ناضجة تُقطف يومياً من مزارع عضوية معتمدة.',
                'price' => 24,
                'compare_at_price' => 30,
                'stock_quantity' => 140,
                'low_stock_threshold' => 15,
                'unit_label' => 'كجم',
                'status' => ProductStatus::Active,
                'is_featured' => true,
            ]
        );

        ProductVariant::query()->firstOrCreate(
            ['product_id' => $tomato->id, 'label' => '500 جم'],
            ['label_en' => '500 g', 'price' => 14, 'stock_quantity' => 80, 'is_default' => false, 'sort_order' => 0]
        );
        $tomato1Kg = ProductVariant::query()->firstOrCreate(
            ['product_id' => $tomato->id, 'label' => '1 كجم'],
            ['label_en' => '1 kg', 'price' => 24, 'compare_at_price' => 30, 'stock_quantity' => 140, 'is_default' => true, 'sort_order' => 1]
        );

        $milk = Product::query()->firstOrCreate(
            ['slug' => 'fresh-farm-milk'],
            [
                'category_id' => $dairyCat->id,
                'name' => 'حليب مزرعة طازج',
                'name_en' => 'Fresh Farm Milk',
                'sku' => 'KH-2088',
                'description' => 'حليب طبيعي كامل الدسم معبأ يومياً.',
                'price' => 48,
                'stock_quantity' => 12,
                'low_stock_threshold' => 15,
                'unit_label' => 'لتر',
                'status' => ProductStatus::Active,
                'is_featured' => true,
            ]
        );

        CustomerAddress::query()->firstOrCreate(
            ['user_id' => $customer->id, 'label' => 'المنزل'],
            [
                'governorate' => 'الإسكندرية',
                'city' => 'الإسكندرية',
                'area' => 'سموحة',
                'street' => '14 شارع فوزي معاذ',
                'building' => '14',
                'floor' => '4',
                'apartment' => '8',
                'is_default' => true,
            ]
        );

        if (! Order::query()->exists()) {
            $order = Order::query()->create([
                'user_id' => $customer->id,
                'order_number' => 'ORD-00001',
                'status' => OrderStatus::Preparing,
                'payment_method' => PaymentMethod::Cod,
                'payment_status' => PaymentStatus::Unpaid,
                'delivery_slot' => DeliverySlot::Instant,
                'subtotal' => 96,
                'delivery_fee' => 20,
                'discount_amount' => 0,
                'total' => 116,
                'shipping_address_snapshot' => [
                    'label' => 'المنزل',
                    'area' => 'سموحة',
                    'street' => '14 شارع فوزي معاذ',
                ],
                'customer_name_snapshot' => $customer->name,
                'customer_phone_snapshot' => $customer->phone,
                'placed_at' => now()->subHour(),
            ]);

            OrderItem::query()->create([
                'order_id' => $order->id,
                'product_id' => $tomato->id,
                'product_variant_id' => $tomato1Kg->id,
                'product_name_snapshot' => $tomato->name,
                'variant_label_snapshot' => $tomato1Kg->label,
                'sku_snapshot' => $tomato->sku,
                'unit_price' => 24,
                'quantity' => 2,
                'line_total' => 48,
            ]);
            OrderItem::query()->create([
                'order_id' => $order->id,
                'product_id' => $milk->id,
                'product_name_snapshot' => $milk->name,
                'sku_snapshot' => $milk->sku,
                'unit_price' => 48,
                'quantity' => 1,
                'line_total' => 48,
            ]);

            OrderStatusHistory::query()->create([
                'order_id' => $order->id,
                'from_status' => null,
                'to_status' => OrderStatus::Pending,
                'changed_by_user_id' => $customer->id,
                'note' => 'Order placed',
            ]);
            OrderStatusHistory::query()->create([
                'order_id' => $order->id,
                'from_status' => OrderStatus::Pending,
                'to_status' => OrderStatus::Preparing,
                'note' => 'Confirmed by store',
            ]);
        }

        if (! Cart::query()->where('status', CartStatus::Active)->exists()) {
            $cart = Cart::query()->create([
                'user_id' => $customer->id,
                'status' => CartStatus::Active,
                'subtotal' => 48,
                'items_count' => 2,
                'last_activity_at' => now(),
            ]);
            CartItem::query()->create([
                'cart_id' => $cart->id,
                'product_id' => $tomato->id,
                'product_variant_id' => $tomato1Kg->id,
                'quantity' => 2,
                'unit_price_snapshot' => 24,
            ]);
        }
    }
}
