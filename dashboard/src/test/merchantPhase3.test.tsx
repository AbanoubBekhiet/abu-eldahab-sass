import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter } from 'react-router-dom';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { MerchantCategoriesPage } from '@/features/merchant/pages/MerchantCategoriesPage';
import { MerchantCustomersPage } from '@/features/merchant/pages/MerchantCustomersPage';
import { MerchantOnboardingPage } from '@/features/merchant/pages/MerchantOnboardingPage';
import { MerchantProductsPage } from '@/features/merchant/pages/MerchantProductsPage';
import { queryKeys } from '@/lib/queryKeys';
import { applyTenantThemeColors } from '@/lib/theme';
import type { AuthUser } from '@/types/api';

const merchantUser: AuthUser = {
  id: 10,
  tenant_id: 2,
  name: 'خالد المنصور',
  email: 'merchant@alkhair.eg',
  phone: '+201000000000',
  role: 'merchant_admin',
  roles: ['merchant_admin'],
  permissions: [],
  status: 'active',
  locale: 'ar',
  impersonating: false,
  impersonated_tenant_id: null,
  tenant: {
    id: 2,
    uuid: 'uuid-2',
    slug: 'alkhair',
    app_name: 'متجر الخير',
    status: 'active',
    logo_url: null,
    logo_thumb_url: null,
    app_icon_url: null,
    colors: { primary: '#1B365D', secondary: '#005A9C', accent: '#60C1E5' },
    contact: {
      phone: '+201000000000',
      whatsapp: '+201000000000',
      email: 'merchant@alkhair.eg',
      address: 'سموحة، الإسكندرية',
      delivery_area: 'الإسكندرية',
      social_links: {},
    },
    description: null,
    currency: 'ج.م',
    delivery_fee: 15,
    free_delivery_threshold: 300,
    opening_time: '08:00',
    closing_time: '23:00',
    onboarded_at: '2026-12-05T00:00:00Z',
  },
};

function renderPage(ui: React.ReactElement, preseedAuth: AuthUser = merchantUser) {
  const client = new QueryClient({
    defaultOptions: { queries: { retry: false }, mutations: { retry: false } },
  });
  client.setQueryData(queryKeys.auth.me, preseedAuth);

  return render(
    <QueryClientProvider client={client}>
      <MemoryRouter>{ui}</MemoryRouter>
    </QueryClientProvider>,
  );
}

describe('Phase 3 Merchant Portal Flows', () => {
  afterEach(() => {
    applyTenantThemeColors(null);
    vi.restoreAllMocks();
  });

  it('submits onboarding form with branding & contact info', async () => {
    const user = userEvent.setup();
    const pendingUser: AuthUser = {
      ...merchantUser,
      tenant: {
        ...merchantUser.tenant!,
        app_name: 'متجر قيد الإعداد',
        onboarded_at: null,
        status: 'pending_onboarding',
      },
    };

    const fetchMock = vi.spyOn(globalThis, 'fetch').mockImplementation(async (input) => {
      const url = typeof input === 'string' ? input : input.toString();
      if (url.includes('/sanctum/csrf-cookie')) {
        return new Response(null, { status: 204 });
      }
      if (url.includes('/merchant/onboarding')) {
        return new Response(
          JSON.stringify({
            data: { ...merchantUser.tenant!, app_name: 'سوبر ماركت البركة' },
          }),
          { status: 200, headers: { 'Content-Type': 'application/json' } },
        );
      }
      if (url.includes('/auth/me')) {
        return new Response(JSON.stringify({ data: pendingUser }), { status: 200 });
      }
      return new Response(JSON.stringify({ data: [] }), { status: 200 });
    });

    renderPage(<MerchantOnboardingPage />, pendingUser);

    const appNameInput = screen.getByLabelText('اسم التطبيق / المتجر');
    await user.clear(appNameInput);
    await user.type(appNameInput, 'سوبر ماركت البركة');

    const submitButtons = screen.getAllByRole('button', { name: 'حفظ وتفعيل المتجر' });
    const firstBtn = submitButtons[0];
    expect(firstBtn).toBeDefined();
    if (firstBtn) {
      await user.click(firstBtn);
    }

    await waitFor(() => {
      expect(
        fetchMock.mock.calls.some(([req]) => req.toString().includes('/merchant/onboarding')),
      ).toBe(true);
    });
  });

  it('renders nested categories and triggers reorder mutation', async () => {
    const user = userEvent.setup();

    const fetchMock = vi.spyOn(globalThis, 'fetch').mockImplementation(async (input) => {
      const url = typeof input === 'string' ? input : input.toString();
      if (url.includes('/sanctum/csrf-cookie')) {
        return new Response(null, { status: 204 });
      }
      if (url.includes('/merchant/notifications')) {
        return new Response(JSON.stringify({ data: [], meta: { unread_count: 0 } }), {
          status: 200,
        });
      }
      if (url.includes('/merchant/categories/reorder')) {
        return new Response(JSON.stringify({ message: 'Categories reordered.' }), {
          status: 200,
        });
      }
      if (url.includes('/merchant/categories')) {
        return new Response(
          JSON.stringify({
            data: [
              {
                id: 1,
                name: 'خضار وفواكه',
                slug: 'produce',
                description: 'طازجة يومياً',
                image_url: null,
                image_thumb_url: null,
                sort_order: 1,
                is_active: true,
                products_count: 14,
                created_at: null,
              },
              {
                id: 2,
                name: 'ألبان وأجبان',
                slug: 'dairy',
                description: null,
                image_url: null,
                image_thumb_url: null,
                sort_order: 2,
                is_active: true,
                products_count: 8,
                created_at: null,
              },
            ],
          }),
          { status: 200 },
        );
      }
      return new Response(JSON.stringify({ data: merchantUser }), { status: 200 });
    });

    renderPage(<MerchantCategoriesPage />);

    expect(await screen.findByText('خضار وفواكه')).toBeInTheDocument();
    expect(screen.getByText('ألبان وأجبان')).toBeInTheDocument();

    await user.click(screen.getByRole('button', { name: 'نقل خضار وفواكه للأسفل' }));

    await waitFor(() => {
      expect(
        fetchMock.mock.calls.some(([req]) =>
          req.toString().includes('/merchant/categories/reorder'),
        ),
      ).toBe(true);
    });
  });

  it('renders inventory summary strip and products list', async () => {
    vi.spyOn(globalThis, 'fetch').mockImplementation(async (input) => {
      const url = typeof input === 'string' ? input : input.toString();
      if (url.includes('/merchant/notifications')) {
        return new Response(JSON.stringify({ data: [], meta: { unread_count: 0 } }), {
          status: 200,
        });
      }
      if (url.includes('/merchant/categories')) {
        return new Response(
          JSON.stringify({
            data: [
              {
                id: 1,
                name: 'خضار وفواكه',
                slug: 'produce',
                description: null,
                image_url: null,
                image_thumb_url: null,
                sort_order: 1,
                is_active: true,
                created_at: null,
              },
            ],
          }),
          { status: 200 },
        );
      }
      if (url.includes('/merchant/products')) {
        return new Response(
          JSON.stringify({
            data: [
              {
                id: 101,
                category_id: 1,
                category_name: 'خضار وفواكه',
                name: 'طماطم بلدي',
                slug: 'tomatoes',
                description: null,
                price: 25,
                offer_price: 20,
                offer_ends_at: '2026-12-30T20:00:00Z',
                has_active_offer: true,
                effective_price: 20,
                stock_quantity: 4,
                low_stock_threshold: 5,
                unit_label: 'كجم',
                status: 'active',
                is_featured: true,
                images: [],
                variants: [],
                created_at: null,
              },
            ],
            meta: {
              current_page: 1,
              last_page: 1,
              per_page: 15,
              total: 1,
              summary: { total: 12, in_stock: 8, low_stock: 3, out_of_stock: 1 },
            },
          }),
          { status: 200 },
        );
      }
      return new Response(JSON.stringify({ data: merchantUser }), { status: 200 });
    });

    renderPage(<MerchantProductsPage />);

    expect(await screen.findByText('طماطم بلدي')).toBeInTheDocument();
    expect(screen.getByText('إجمالي الأصناف')).toBeInTheDocument();
    expect(screen.queryByText('SKU')).not.toBeInTheDocument();

    const user = userEvent.setup();
    await user.click(screen.getByRole('button', { name: 'إضافة منتج' }));
    expect(screen.queryByLabelText('السعر قبل الخصم')).not.toBeInTheDocument();
    await user.click(screen.getByRole('switch', { name: 'تفعيل عرض مؤقت على المنتج' }));
    expect(screen.getByLabelText('سعر العرض')).toBeInTheDocument();
    expect(screen.getByLabelText('ينتهي العرض في')).toBeInTheDocument();
  });

  it('opens customer history drawer when clicking order history button', async () => {
    const user = userEvent.setup();

    vi.spyOn(globalThis, 'fetch').mockImplementation(async (input) => {
      const url = typeof input === 'string' ? input : input.toString();
      if (url.includes('/merchant/notifications')) {
        return new Response(JSON.stringify({ data: [], meta: { unread_count: 0 } }), {
          status: 200,
        });
      }
      if (url.includes('/merchant/customers/55/orders')) {
        return new Response(
          JSON.stringify({
            data: [
              {
                id: 900,
                tenant_id: 2,
                order_number: 'TZ-4821',
                status: 'delivered',
                payment_method: 'cod',
                delivery_slot: 'instant',
                scheduled_at: null,
                subtotal: 300,
                delivery_fee: 15,
                discount_amount: 0,
                total: 315,
                customer_id: 55,
                customer_name: 'أحمد المنصوري',
                customer_phone: '+201024589120',
                shipping_address: {
                  label: 'المنزل',
                  city: 'الإسكندرية',
                  area: 'سموحة',
                  street: 'شارع فوزي معاذ',
                },
                notes: 'ملاحظة اختبارية',
                cancellation_reason: null,
                placed_at: '2026-12-05T10:00:00Z',
                delivered_at: null,
                cancelled_at: null,
                items_count: 1,
                items: [
                  {
                    id: 1,
                    product_id: 10,
                    product_variant_id: null,
                    name: 'عسل نحل طبيعي',
                    variant_label: null,
                    sku: null,
                    unit_price: 300,
                    quantity: 1,
                    line_total: 300,
                  },
                ],
                status_history: [],
              },
            ],
            meta: { current_page: 1, last_page: 1, per_page: 10, total: 1 },
          }),
          { status: 200 },
        );
      }
      if (url.includes('/merchant/customers/55')) {
        return new Response(
          JSON.stringify({
            data: {
              customer: {
                id: 55,
                name: 'أحمد المنصوري',
                email: 'ahmed@example.com',
                phone: '+201024589120',
                status: 'active',
                locale: 'ar',
                orders_count: 1,
                total_spent: 315,
                default_area: 'سموحة',
                created_at: null,
              },
              addresses: [
                {
                  id: 1,
                  label: 'المنزل',
                  city: 'الإسكندرية',
                  area: 'سموحة',
                  street: 'شارع فوزي معاذ',
                  notes: null,
                  is_default: true,
                },
              ],
              orders: [
                {
                  id: 900,
                  tenant_id: 2,
                  order_number: 'TZ-4821',
                  status: 'delivered',
                  payment_method: 'cod',
                  delivery_slot: 'instant',
                  scheduled_at: null,
                  subtotal: 300,
                  delivery_fee: 15,
                  discount_amount: 0,
                  total: 315,
                  customer_id: 55,
                  customer_name: 'أحمد المنصوري',
                  customer_phone: '+201024589120',
                  shipping_address: null,
                  notes: null,
                  cancellation_reason: null,
                  placed_at: '2026-12-05T10:00:00Z',
                  delivered_at: null,
                  cancelled_at: null,
                },
              ],
            },
          }),
          { status: 200 },
        );
      }
      if (url.includes('/merchant/customers')) {
        return new Response(
          JSON.stringify({
            data: [
              {
                id: 55,
                name: 'أحمد المنصوري',
                email: 'ahmed@example.com',
                phone: '+201024589120',
                status: 'active',
                locale: 'ar',
                orders_count: 1,
                total_spent: 315,
                default_area: 'سموحة',
                created_at: null,
              },
            ],
            meta: { current_page: 1, last_page: 1, per_page: 15, total: 1 },
          }),
          { status: 200 },
        );
      }
      return new Response(JSON.stringify({ data: merchantUser }), { status: 200 });
    });

    renderPage(<MerchantCustomersPage />);

    expect(await screen.findByText('أحمد المنصوري')).toBeInTheDocument();
    await user.click(screen.getByRole('button', { name: 'سجل الطلبات' }));

    expect(await screen.findByText('#TZ-4821')).toBeInTheDocument();
    expect(screen.getByText('المنزل')).toBeInTheDocument();

    // Expand order inline to verify full order details render
    await user.click(screen.getByRole('button', { name: /#TZ-4821/ }));
    expect(await screen.findByText('عسل نحل طبيعي')).toBeInTheDocument();
  });
});
