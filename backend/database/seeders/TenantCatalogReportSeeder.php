<?php

namespace Database\Seeders;

use App\Enums\ProductStatus;
use App\Models\Category;
use App\Models\Product;
use App\Models\Tenant;
use App\Services\TenantContext;
use Illuminate\Database\Seeder;

class TenantCatalogReportSeeder extends Seeder
{
    public function run(): void
    {
        $catalog = $this->catalogDefinition();
        $tenants = Tenant::query()->orderBy('id')->get();

        foreach ($tenants as $tenant) {
            TenantContext::current()->setTenant($tenant);

            try {
                foreach ($catalog as $sortOrder => $categoryData) {
                    $category = Category::query()->withTrashed()->firstOrCreate(
                        ['slug' => $categoryData['slug']],
                        [
                            'name' => $categoryData['name'],
                            'sort_order' => $sortOrder + 10,
                            'is_active' => true,
                        ]
                    );

                    foreach ($categoryData['products'] as $productData) {
                        Product::query()->withTrashed()->firstOrCreate(
                            ['slug' => $productData['slug']],
                            [
                                'category_id' => $category->id,
                                'name' => $productData['name'],
                                'description' => $productData['name'].' — '.$categoryData['name'],
                                'price' => $productData['price'],
                                'stock_quantity' => $productData['stock_quantity'] ?? 45,
                                'low_stock_threshold' => 10,
                                'unit_label' => $productData['unit_label'] ?? 'قطعة',
                                'status' => $productData['status'] ?? ProductStatus::Active,
                                'is_featured' => $productData['is_featured'] ?? false,
                            ]
                        );
                    }
                }
            } finally {
                TenantContext::current()->reset();
            }
        }
    }

    /**
     * Curated categories and products from تقرير المنتجات.pdf.
     *
     * @return list<array{
     *     name: string,
     *     slug: string,
     *     products: list<array{
     *         name: string,
     *         slug: string,
     *         price: float,
     *         unit_label?: string,
     *         stock_quantity?: int,
     *         status?: ProductStatus,
     *         is_featured?: bool,
     *     }>
     * }>
     */
    private function catalogDefinition(): array
    {
        return [
            [
                'name' => 'منتجات شركة اوكسي',
                'slug' => 'oxy-products',
                'products' => [
                    ['name' => 'اوكسي ب15 جنية', 'slug' => 'oxy-15-egp', 'price' => 158.00, 'unit_label' => 'كيس', 'is_featured' => true],
                    ['name' => 'اوكسي ب25 جنيه', 'slug' => 'oxy-25-egp', 'price' => 183.00, 'unit_label' => 'كيس'],
                    ['name' => 'اوكسي كيلو', 'slug' => 'oxy-1kg', 'price' => 430.00, 'unit_label' => 'عبوة', 'is_featured' => true],
                    ['name' => 'اوكسي اتوماتيك 5 كيلو', 'slug' => 'oxy-auto-5kg', 'price' => 975.00, 'unit_label' => 'شيكارة'],
                    ['name' => 'اوكسي سائل 1 لتر', 'slug' => 'oxy-liquid-1l', 'price' => 496.00, 'unit_label' => 'عبوة'],
                ],
            ],
            [
                'name' => 'منتجات شركة باهي',
                'slug' => 'bahy-products',
                'products' => [
                    ['name' => 'باهي ب15 جنيه', 'slug' => 'bahy-15-egp', 'price' => 95.00, 'unit_label' => 'كيس'],
                    ['name' => 'باهي ب25 جنيه', 'slug' => 'bahy-25-egp', 'price' => 155.00, 'unit_label' => 'كيس'],
                    ['name' => 'باهي كيلو', 'slug' => 'bahy-1kg', 'price' => 378.00, 'unit_label' => 'عبوة'],
                    ['name' => 'باهي اتوماتيك 2.5 كيلو', 'slug' => 'bahy-auto-2-5kg', 'price' => 630.00, 'unit_label' => 'عبوة'],
                ],
            ],
            [
                'name' => 'منظفات متنوعة',
                'slug' => 'assorted-detergents',
                'products' => [
                    ['name' => 'وفير سائل 725 جم', 'slug' => 'wafer-liquid-725g', 'price' => 365.00, 'unit_label' => 'زجاجة'],
                    ['name' => 'وفير سائل جركن 4 لتر', 'slug' => 'wafer-jerrycan-4l', 'price' => 560.00, 'unit_label' => 'جركن', 'is_featured' => true],
                    ['name' => 'بريل زجاج سائل 600 ملي', 'slug' => 'pril-glass-600ml', 'price' => 550.00, 'unit_label' => 'زجاجة'],
                    ['name' => 'فلاش الهلال منظف ارضيات 500 ملي', 'slug' => 'helal-flash-500ml', 'price' => 65.00, 'unit_label' => 'زجاجة'],
                    ['name' => 'مستر شاهين مذيب دهون 500 ملي', 'slug' => 'mr-shahin-degreaser-500ml', 'price' => 155.00, 'unit_label' => 'بخاخ'],
                ],
            ],
            [
                'name' => 'صابون',
                'slug' => 'soap-products',
                'products' => [
                    ['name' => 'صابون دوش صغير', 'slug' => 'dosh-soap-small', 'price' => 330.00, 'unit_label' => 'باكت'],
                    ['name' => 'صابون دوش كبير', 'slug' => 'dosh-soap-large', 'price' => 615.00, 'unit_label' => 'باكت'],
                    ['name' => 'صابون ريفولي 110 جم', 'slug' => 'rivoli-soap-110g', 'price' => 690.00, 'unit_label' => 'كرتونة'],
                    ['name' => 'صابون جوي 110 جم', 'slug' => 'joy-soap-110g', 'price' => 700.00, 'unit_label' => 'كرتونة', 'is_featured' => true],
                    ['name' => 'صابون لوكس 115 جرام', 'slug' => 'lux-soap-115g', 'price' => 1125.00, 'unit_label' => 'كرتونة'],
                ],
            ],
            [
                'name' => 'جل و شامبو',
                'slug' => 'gel-and-shampoo',
                'products' => [
                    ['name' => 'شاور دوش اكياس ب3 جنيه', 'slug' => 'dosh-shower-3egp', 'price' => 140.00, 'unit_label' => 'باكت'],
                    ['name' => 'شامبو كلير اكياس ازرق', 'slug' => 'clear-shampoo-blue-sachets', 'price' => 350.00, 'unit_label' => 'علبة'],
                    ['name' => 'شامبو صن سيلك اكياس', 'slug' => 'sunsilk-shampoo-sachets', 'price' => 275.00, 'unit_label' => 'علبة'],
                    ['name' => 'حمام فاتيكا اكياس', 'slug' => 'vatika-cream-sachets', 'price' => 195.00, 'unit_label' => 'علبة'],
                ],
            ],
            [
                'name' => 'خردوات',
                'slug' => 'sundries-items',
                'products' => [
                    ['name' => 'كبريت صغير 30 عود', 'slug' => 'matches-30-sticks', 'price' => 100.00, 'unit_label' => 'باكت'],
                    ['name' => 'مكن حلاقة vip رجالي', 'slug' => 'vip-men-razors', 'price' => 200.00, 'unit_label' => 'كارت'],
                    ['name' => 'حجر ايفريدي احمر قلم', 'slug' => 'eveready-red-aa-battery', 'price' => 255.00, 'unit_label' => 'علبة'],
                    ['name' => 'فرشاة اسنان كبار بغطا', 'slug' => 'adult-toothbrush-cap', 'price' => 90.00, 'unit_label' => 'دستة'],
                    ['name' => 'فحم الشعلة سريع الاشتعال', 'slug' => 'shoula-fast-charcoal', 'price' => 105.00, 'unit_label' => 'علبة', 'stock_quantity' => 0, 'status' => ProductStatus::OutOfStock],
                ],
            ],
            [
                'name' => 'منتجات شركة اريال',
                'slug' => 'ariel-products',
                'products' => [
                    ['name' => 'اريال ب5 جنيه', 'slug' => 'ariel-5-egp', 'price' => 210.00, 'unit_label' => 'ربطة'],
                    ['name' => 'اريال ب10 جنيه', 'slug' => 'ariel-10-egp', 'price' => 140.00, 'unit_label' => 'ربطة'],
                ],
            ],
            [
                'name' => 'منتجات شركة برسيل',
                'slug' => 'persil-products',
                'products' => [
                    ['name' => 'برسيل ب10 جنيه', 'slug' => 'persil-10-egp', 'price' => 145.00, 'unit_label' => 'ربطة'],
                ],
            ],
            [
                'name' => 'ادوات مدرسية',
                'slug' => 'school-supplies',
                'products' => [
                    ['name' => 'قلم جاف بريما سولو', 'slug' => 'prima-solo-pen', 'price' => 65.00, 'unit_label' => 'علبة'],
                    ['name' => 'قلم جاف روتو', 'slug' => 'roto-ballpoint-pen', 'price' => 45.00, 'unit_label' => 'علبة'],
                    ['name' => 'اسكتش سلك 100 ورقة A4', 'slug' => 'spiral-sketch-100-a4', 'price' => 43.00, 'unit_label' => 'قطعة'],
                    ['name' => 'قلم رصاص خشب لوكس علبة', 'slug' => 'lux-wood-pencil-box', 'price' => 40.00, 'unit_label' => 'علبة'],
                ],
            ],
            [
                'name' => 'حفاضات اطفال',
                'slug' => 'baby-diapers',
                'products' => [
                    ['name' => 'حفاضات بوني مقاس 4*58 ق', 'slug' => 'boni-diapers-size4', 'price' => 885.00, 'unit_label' => 'كرتونة'],
                    ['name' => 'حفاضات مولفيكس مقاس 5*56 ق بانتس', 'slug' => 'molfix-pants-size5', 'price' => 1275.00, 'unit_label' => 'كرتونة'],
                    ['name' => 'حفاضات جيرماني مقاس 4*40 ق', 'slug' => 'germany-diapers-size4', 'price' => 180.00, 'unit_label' => 'عبوة'],
                ],
            ],
            [
                'name' => 'مناديل',
                'slug' => 'tissues-paper',
                'products' => [
                    ['name' => 'مناديل كارمن سحب 500 منديل', 'slug' => 'carmen-tissues-500', 'price' => 430.00, 'unit_label' => 'باكت'],
                    ['name' => 'مناديل زينة سحب 500 منديل مضغوط 3 طبقة', 'slug' => 'zeina-tissues-500-3ply', 'price' => 450.00, 'unit_label' => 'باكت', 'is_featured' => true],
                    ['name' => 'مناديل فاميليا مطبخ كلاسيك ازرق 2 بكرة', 'slug' => 'familia-kitchen-2rolls', 'price' => 215.00, 'unit_label' => 'عبوة'],
                    ['name' => 'مناديل فوكس جيب', 'slug' => 'fox-pocket-tissues', 'price' => 150.00, 'unit_label' => 'باكت'],
                ],
            ],
            [
                'name' => 'منتجات شركة كلوركس',
                'slug' => 'clorox-products',
                'products' => [
                    ['name' => 'كلوركس الوان ظرف 150 ملي ب15 جنيه', 'slug' => 'clorox-colors-150ml-15egp', 'price' => 330.00, 'unit_label' => 'باكت'],
                    ['name' => 'كلوركس بودر مزيل بقع ظرف 30 جرام ب8 جنيه', 'slug' => 'clorox-powder-30g-8egp', 'price' => 125.00, 'unit_label' => 'باكت'],
                ],
            ],
            [
                'name' => 'فوط صحية وورقيات',
                'slug' => 'sanitary-and-paper',
                'products' => [
                    ['name' => 'موليبد مفرد طويل 8 فوطة', 'slug' => 'molped-single-long-8', 'price' => 415.00, 'unit_label' => 'باكت'],
                    ['name' => 'سوفي طويل دوبل 16 فوطة', 'slug' => 'sofy-long-double-16', 'price' => 675.00, 'unit_label' => 'باكت'],
                    ['name' => 'فويل طبخ الهدي 5 متر', 'slug' => 'alhoda-foil-5m', 'price' => 285.00, 'unit_label' => 'رول'],
                ],
            ],
            [
                'name' => 'بخور',
                'slug' => 'incense-products',
                'products' => [
                    ['name' => 'بخور ناموس عيدان مصري 30 عود', 'slug' => 'mosquito-incense-30', 'price' => 35.00, 'unit_label' => 'علبة'],
                    ['name' => 'بخور الامام عيدان كبير', 'slug' => 'imam-incense-large', 'price' => 185.00, 'unit_label' => 'علبة'],
                    ['name' => 'بخور حصيرة الحرم', 'slug' => 'haram-incense-mat', 'price' => 90.00, 'unit_label' => 'علبة', 'stock_quantity' => 0, 'status' => ProductStatus::OutOfStock],
                ],
            ],
        ];
    }
}
