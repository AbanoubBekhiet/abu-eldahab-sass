import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter, Route, Routes } from 'react-router-dom';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { MaintenanceScreen } from '@/components/ui/MaintenanceScreen';
import { ToastViewport } from '@/components/ui/Toast';
import { DashboardNotificationsWatcher } from '@/hooks/useDashboardNotifications';
import { AdminActiveCartsPage } from '@/features/admin/pages/AdminActiveCartsPage';
import { AdminOrdersPage } from '@/features/admin/pages/AdminOrdersPage';
import { AdminRentPaymentsPage } from '@/features/admin/pages/AdminRentPaymentsPage';
import { AdminSettingsPage } from '@/features/admin/pages/AdminSettingsPage';
import { AdminTenantProfilePage } from '@/features/admin/pages/AdminTenantProfilePage';
import { AdminTenantsPage } from '@/features/admin/pages/AdminTenantsPage';
import { DeliveryAreasInput } from '@/features/merchant/components/DeliveryAreasInput';
import { MerchantActiveCartsPage } from '@/features/merchant/pages/MerchantActiveCartsPage';
import { MerchantOrdersPage } from '@/features/merchant/pages/MerchantOrdersPage';
import { queryKeys } from '@/lib/queryKeys';
import { applyTenantThemeColors } from '@/lib/theme';
import { useUiStore } from '@/stores/uiStore';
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

const superAdminUser: AuthUser = {
  id: 1,
  tenant_id: null,
  name: 'مدير المنصة',
  email: 'admin@tatbeky.app',
  phone: null,
  role: 'super_admin',
  roles: ['super_admin'],
  permissions: [],
  status: 'active',
  locale: 'ar',
  impersonating: false,
  impersonated_tenant_id: null,
  tenant: null,
};

function renderPage(ui: React.ReactElement, preseedAuth: AuthUser) {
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

describe('Phase 4 Merchant Orders, Carts & Super Admin Oversight', () => {
  afterEach(() => {
    applyTenantThemeColors(null);
    vi.restoreAllMocks();
  });

  it('renders merchant orders, opens detail drawer, and updates order status', async () => {
    const user = userEvent.setup();
    const baseOrder = {
      id: 701,
      tenant_id: 2,
      order_number: 'TZ-7001',
      status: 'pending',
      payment_method: 'cod',
      delivery_slot: 'instant',
      scheduled_at: null,
      subtotal: 200,
      delivery_fee: 15,
      discount_amount: 0,
      total: 215,
      customer_id: 55,
      customer_name: 'أحمد المنصوري',
      customer_phone: '+201024589120',
      shipping_address: {
        label: 'المنزل',
        city: 'الإسكندرية',
        area: 'سموحة',
        street: 'شارع فوزي معاذ',
      },
      notes: 'بدون بصل',
      cancellation_reason: null,
      placed_at: '2026-12-05T12:00:00Z',
      delivered_at: null,
      cancelled_at: null,
      items_count: 1,
      items: [
        {
          id: 1,
          product_id: 101,
          product_variant_id: null,
          name: 'طماطم بلدي',
          variant_label: '1 كجم',
          sku: 'TZ-101',
          unit_price: 200,
          quantity: 1,
          line_total: 200,
        },
      ],
      status_history: [],
    };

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
      if (url.includes('/merchant/orders/701/status')) {
        return new Response(JSON.stringify({ data: { ...baseOrder, status: 'confirmed' } }), {
          status: 200,
        });
      }
      if (url.includes('/merchant/orders/701')) {
        return new Response(JSON.stringify({ data: baseOrder }), { status: 200 });
      }
      if (url.includes('/merchant/orders')) {
        return new Response(
          JSON.stringify({
            data: [baseOrder],
            meta: {
              current_page: 1,
              last_page: 1,
              per_page: 15,
              total: 1,
              counts: {
                all: 1,
                pending: 1,
                confirmed: 0,
                preparing: 0,
                out_for_delivery: 0,
                delivered: 0,
                cancelled: 0,
              },
            },
          }),
          { status: 200 },
        );
      }
      return new Response(JSON.stringify({ data: merchantUser }), { status: 200 });
    });

    renderPage(<MerchantOrdersPage />, merchantUser);

    expect(await screen.findByText('#TZ-7001')).toBeInTheDocument();
    await user.click(screen.getByRole('button', { name: 'عرض التفاصيل' }));

    expect(await screen.findByText('طماطم بلدي')).toBeInTheDocument();
    await user.click(screen.getByRole('button', { name: 'تحديث إلى: مؤكد' }));

    await waitFor(() => {
      expect(
        fetchMock.mock.calls.some(([req]) =>
          req.toString().includes('/merchant/orders/701/status'),
        ),
      ).toBe(true);
    });
  });

  it('renders merchant active carts and opens cart items drawer', async () => {
    const user = userEvent.setup();

    vi.spyOn(globalThis, 'fetch').mockImplementation(async (input) => {
      const url = typeof input === 'string' ? input : input.toString();
      if (url.includes('/merchant/notifications')) {
        return new Response(JSON.stringify({ data: [], meta: { unread_count: 0 } }), {
          status: 200,
        });
      }
      if (url.includes('/merchant/active-carts')) {
        return new Response(
          JSON.stringify({
            data: [
              {
                id: 33,
                tenant_id: 2,
                tenant_name: 'سوبر ماركت الخير',
                tenant_logo_url: 'https://cdn.example/store-logo.png',
                status: 'active',
                items_count: 2,
                subtotal: 120,
                last_activity_at: '2026-12-05T11:30:00Z',
                customer: {
                  id: 55,
                  name: 'ندى عبد الرحمن',
                  phone: '+201118923405',
                  email: 'nada@example.com',
                },
                items: [
                  {
                    id: 1,
                    product_id: 12,
                    product_variant_id: null,
                    name: 'حليب مزرعة طازج',
                    variant_label: '1 لتر',
                    image_url: null,
                    unit_price: 60,
                    quantity: 2,
                    line_total: 120,
                  },
                ],
              },
            ],
            meta: { current_page: 1, last_page: 1, per_page: 15, total: 1 },
          }),
          { status: 200 },
        );
      }
      return new Response(JSON.stringify({ data: merchantUser }), { status: 200 });
    });

    renderPage(<MerchantActiveCartsPage />, merchantUser);

    expect(await screen.findByText('ندى عبد الرحمن')).toBeInTheDocument();
    await user.click(screen.getByRole('button', { name: 'عرض السلة' }));

    expect(await screen.findByText('حليب مزرعة طازج')).toBeInTheDocument();
    const fallbackImg = screen.getByAltText('حليب مزرعة طازج');
    expect(fallbackImg).toHaveAttribute('src', 'https://cdn.example/store-logo.png');
  });

  it('allows super admin to list merchants and trigger audited impersonation', async () => {
    const user = userEvent.setup();

    const fetchMock = vi.spyOn(globalThis, 'fetch').mockImplementation(async (input) => {
      const url = typeof input === 'string' ? input : input.toString();
      if (url.includes('/sanctum/csrf-cookie')) {
        return new Response(null, { status: 204 });
      }
      if (url.includes('/admin/tenants/2/impersonate')) {
        return new Response(
          JSON.stringify({
            data: {
              user: {
                ...superAdminUser,
                impersonating: true,
                impersonated_tenant_id: 2,
                tenant: merchantUser.tenant,
              },
              impersonated_tenant: merchantUser.tenant,
              token: null,
            },
          }),
          { status: 200 },
        );
      }
      if (url.includes('/admin/tenants')) {
        return new Response(
          JSON.stringify({
            data: [
              {
                id: 2,
                uuid: 'uuid-2',
                slug: 'alkhair',
                app_name: 'سوبر ماركت الخير',
                status: 'active',
                logo_url: null,
                logo_thumb_url: null,
                colors: { primary: '#1B365D', secondary: '#005A9C', accent: '#60C1E5' },
                phone: '+201004829130',
                whatsapp: null,
                email: 'ops@alkhair.eg',
                address: 'سموحة',
                delivery_area: 'سموحة',
                social_links: {},
                products_count: 18,
                orders_count: 42,
                total_sales: 12400,
                onboarded_at: '2026-12-05T00:00:00Z',
                suspended_at: null,
                suspension_reason: null,
                created_at: null,
              },
            ],
            meta: {
              current_page: 1,
              last_page: 1,
              per_page: 15,
              total: 1,
              counts: { all: 1, active: 1, pending_onboarding: 0, suspended: 0 },
            },
          }),
          { status: 200 },
        );
      }
      return new Response(JSON.stringify({ data: superAdminUser }), { status: 200 });
    });

    renderPage(<AdminTenantsPage />, superAdminUser);

    expect(await screen.findByText('سوبر ماركت الخير')).toBeInTheDocument();
    await user.click(screen.getByRole('button', { name: 'انتحال سوبر ماركت الخير' }));
    await user.click(screen.getByRole('button', { name: 'متابعة والانتحال' }));

    await waitFor(() => {
      expect(
        fetchMock.mock.calls.some(([req]) =>
          req.toString().includes('/admin/tenants/2/impersonate'),
        ),
      ).toBe(true);
    });
  });

  it('renders super admin cross-tenant orders in read-only mode', async () => {
    vi.spyOn(globalThis, 'fetch').mockImplementation(async (input) => {
      const url = typeof input === 'string' ? input : input.toString();
      if (url.includes('/admin/tenants')) {
        return new Response(
          JSON.stringify({
            data: [],
            meta: {
              current_page: 1,
              last_page: 1,
              per_page: 100,
              total: 0,
              counts: { all: 0, active: 0, pending_onboarding: 0, suspended: 0 },
            },
          }),
          { status: 200 },
        );
      }
      if (url.includes('/admin/orders')) {
        return new Response(
          JSON.stringify({
            data: [
              {
                id: 901,
                tenant_id: 2,
                tenant_name: 'سوبر ماركت الخير',
                order_number: 'TZ-9001',
                status: 'delivered',
                payment_method: 'cod',
                delivery_slot: 'instant',
                scheduled_at: null,
                subtotal: 500,
                delivery_fee: 0,
                discount_amount: 0,
                total: 500,
                customer_id: 77,
                customer_name: 'مريم السيد',
                customer_phone: '+201283407712',
                shipping_address: null,
                notes: null,
                cancellation_reason: null,
                placed_at: '2026-12-05T10:00:00Z',
                delivered_at: null,
                cancelled_at: null,
                items_count: 3,
              },
            ],
            meta: { current_page: 1, last_page: 1, per_page: 15, total: 1 },
          }),
          { status: 200 },
        );
      }
      return new Response(JSON.stringify({ data: superAdminUser }), { status: 200 });
    });

    renderPage(<AdminOrdersPage />, superAdminUser);

    expect(await screen.findByText('#TZ-9001')).toBeInTheDocument();
    expect(screen.getByText('وضع القراءة فقط')).toBeInTheDocument();
    expect(screen.getByText('سوبر ماركت الخير')).toBeInTheDocument();
  });

  it('renders dedicated tenant profile and records monthly rent payment', async () => {
    const user = userEvent.setup();
    const fetchMock = vi.spyOn(globalThis, 'fetch').mockImplementation(async (input) => {
      const url = typeof input === 'string' ? input : input.toString();
      if (url.includes('/sanctum/csrf-cookie')) {
        return new Response(null, { status: 204 });
      }
      if (url.includes('/rent-payments')) {
        return new Response(
          JSON.stringify({
            data: {
              rent_payment: {
                id: 1,
                billing_month: '2026-12',
                amount: 1200,
                is_paid: true,
                paid_at: '2026-12-07T00:00:00Z',
                note: 'سداد شهري',
                recorded_by_name: 'مدير المنصة',
                updated_at: '2026-12-07T00:00:00Z',
              },
              tenant: {
                id: 2,
                uuid: 'uuid-2',
                slug: 'alkhair',
                app_name: 'سوبر ماركت الخير',
                status: 'active',
                logo_url: null,
                logo_thumb_url: null,
                colors: { primary: '#1B365D', secondary: '#005A9C', accent: '#60C1E5' },
                phone: '+201004829130',
                whatsapp: null,
                email: 'ops@alkhair.eg',
                address: 'سموحة',
                delivery_area: 'سموحة',
                social_links: {},
                products_count: 18,
                orders_count: 42,
                total_sales: 12400,
                current_month: '2026-12',
                current_month_rent_paid: true,
                onboarded_at: '2026-12-05T00:00:00Z',
                suspended_at: null,
                suspension_reason: null,
                created_at: null,
              },
            },
          }),
          { status: 200 },
        );
      }
      if (url.includes('/admin/tenants/2')) {
        return new Response(
          JSON.stringify({
            data: {
              tenant: {
                id: 2,
                uuid: 'uuid-2',
                slug: 'alkhair',
                app_name: 'سوبر ماركت الخير',
                status: 'active',
                logo_url: null,
                logo_thumb_url: null,
                colors: { primary: '#1B365D', secondary: '#005A9C', accent: '#60C1E5' },
                phone: '+201004829130',
                whatsapp: null,
                email: 'ops@alkhair.eg',
                address: 'سموحة',
                delivery_area: 'سموحة',
                social_links: {},
                products_count: 18,
                orders_count: 42,
                total_sales: 12400,
                current_month: '2026-12',
                current_month_rent_paid: false,
                onboarded_at: '2026-12-05T00:00:00Z',
                suspended_at: null,
                suspension_reason: null,
                created_at: null,
              },
              staff: [],
              stats: {
                products_count: 18,
                categories_count: 4,
                orders_count: 42,
                carts_count: 2,
                customers_count: 35,
                total_sales: 12400,
              },
              current_month: '2026-12',
              rent_payments: [],
            },
          }),
          { status: 200 },
        );
      }
      return new Response(JSON.stringify({ data: superAdminUser }), { status: 200 });
    });

    const client = new QueryClient({
      defaultOptions: { queries: { retry: false }, mutations: { retry: false } },
    });
    client.setQueryData(queryKeys.auth.me, superAdminUser);

    render(
      <QueryClientProvider client={client}>
        <MemoryRouter initialEntries={['/admin/tenants/2']}>
          <Routes>
            <Route path="/admin/tenants/:id" element={<AdminTenantProfilePage />} />
          </Routes>
        </MemoryRouter>
      </QueryClientProvider>,
    );

    expect(await screen.findByText('بروفايل المنصة: سوبر ماركت الخير')).toBeInTheDocument();
    expect(screen.getByText('متابعة سداد الإيجار الشهري')).toBeInTheDocument();

    await user.click(screen.getByRole('button', { name: 'حفظ حالة السداد' }));
    await waitFor(() => {
      expect(
        fetchMock.mock.calls.some(([req]) =>
          req.toString().includes('/admin/tenants/2/rent-payments'),
        ),
      ).toBe(true);
    });
  });

  it('omits platform_name and default_currency fields in AdminSettingsPage', async () => {
    vi.spyOn(globalThis, 'fetch').mockImplementation(async (input) => {
      const url = typeof input === 'string' ? input : input.toString();
      if (url.includes('/admin/settings')) {
        return new Response(
          JSON.stringify({
            data: {
              support_email: 'support@tatbeky.app',
              support_phone: '01000000000',
              maintenance_mode: false,
            },
          }),
          { status: 200 },
        );
      }
      return new Response(JSON.stringify({ data: superAdminUser }), { status: 200 });
    });

    renderPage(<AdminSettingsPage />, superAdminUser);

    expect(await screen.findByText('الإعدادات العامة للمنصة')).toBeInTheDocument();
    expect(screen.queryByLabelText('اسم المنصة')).not.toBeInTheDocument();
    expect(screen.queryByLabelText('العملة الافتراضية')).not.toBeInTheDocument();
    expect(screen.getByLabelText('بريد الدعم الفني')).toBeInTheDocument();
    expect(screen.getAllByRole('button', { name: 'حفظ التعديلات' })).toHaveLength(1);
  });

  it('renders AdminRentPaymentsPage with monthly summary and store payment status', async () => {
    vi.spyOn(globalThis, 'fetch').mockImplementation(async (input) => {
      const url = typeof input === 'string' ? input : input.toString();
      if (url.includes('/admin/rent-payments')) {
        return new Response(
          JSON.stringify({
            data: [
              {
                tenant_id: 2,
                slug: 'alkhair',
                app_name: 'متجر الخير',
                status: 'active',
                logo_url: null,
                logo_thumb_url: null,
                phone: '+201004829130',
                email: 'merchant@alkhair.eg',
                billing_month: '2026-12',
                is_paid: true,
                amount: 1500,
                paid_at: '2026-12-02T10:00:00Z',
                note: 'تحويل بنكي',
                updated_at: null,
              },
            ],
            meta: {
              current_page: 1,
              last_page: 1,
              per_page: 20,
              total: 1,
              billing_month: '2026-12',
              summary: {
                total_tenants: 1,
                paid_count: 1,
                unpaid_count: 0,
                total_collected: 1500,
              },
            },
          }),
          { status: 200 },
        );
      }
      return new Response(JSON.stringify({ data: superAdminUser }), { status: 200 });
    });

    renderPage(<AdminRentPaymentsPage />, superAdminUser);

    expect(await screen.findByText('متجر الخير')).toBeInTheDocument();
    expect(screen.getByText('تم السداد')).toBeInTheDocument();
    expect(screen.getByText('مدفوع')).toBeInTheDocument();
  });

  it('shows per-store oversight statistics on AdminOrdersPage and AdminActiveCartsPage', async () => {
    vi.spyOn(globalThis, 'fetch').mockImplementation(async (input) => {
      const url = typeof input === 'string' ? input : input.toString();
      if (url.includes('/admin/orders')) {
        return new Response(
          JSON.stringify({
            data: [],
            meta: {
              current_page: 1,
              last_page: 1,
              per_page: 15,
              total: 0,
              store_stats: [
                {
                  tenant_id: 2,
                  app_name: 'سوبر ماركت الخير',
                  logo_thumb_url: null,
                  today_orders_count: 4,
                  month_orders_count: 19,
                },
              ],
            },
          }),
          { status: 200 },
        );
      }
      if (url.includes('/admin/active-carts')) {
        return new Response(
          JSON.stringify({
            data: [],
            meta: {
              current_page: 1,
              last_page: 1,
              per_page: 15,
              total: 0,
              store_stats: [
                {
                  tenant_id: 3,
                  app_name: 'أسواق النيل',
                  logo_thumb_url: null,
                  active_carts_count: 7,
                },
              ],
            },
          }),
          { status: 200 },
        );
      }
      if (url.includes('/admin/tenants')) {
        return new Response(JSON.stringify({ data: [], meta: { total: 0 } }), { status: 200 });
      }
      return new Response(JSON.stringify({ data: superAdminUser }), { status: 200 });
    });

    renderPage(<AdminOrdersPage />, superAdminUser);
    expect(
      await screen.findByText('إحصائية الطلبات لكل متجر (اليوم / هذا الشهر)'),
    ).toBeInTheDocument();
    expect(screen.getByText('سوبر ماركت الخير')).toBeInTheDocument();

    renderPage(<AdminActiveCartsPage />, superAdminUser);
    expect(await screen.findByText('إحصائية السلات النشطة لكل متجر')).toBeInTheDocument();
    expect(screen.getByText('أسواق النيل')).toBeInTheDocument();
  });

  it('adds and removes delivery areas in DeliveryAreasInput and renders MaintenanceScreen actions', async () => {
    const user = userEvent.setup();
    const onChange = vi.fn();
    render(<DeliveryAreasInput value={['سموحة']} onChange={onChange} />);

    await user.type(screen.getByPlaceholderText('مثال: سموحة، المعادي، مدينة نصر...'), 'رشدي');
    await user.click(screen.getByRole('button', { name: 'إضافة منطقة' }));
    expect(onChange).toHaveBeenCalledWith(['سموحة', 'رشدي']);

    const onCleared = vi.fn();
    render(<MaintenanceScreen message="جاري التحديث" onCleared={onCleared} />);
    expect(screen.getByText('المنصة في وضع الصيانة حالياً')).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'إعادة التحقق من الخدمة' })).toBeInTheDocument();
  });

  it('shows notification bell and unread order alerts for super admin in AppShell', async () => {
    const user = userEvent.setup();
    vi.spyOn(globalThis, 'fetch').mockImplementation(async (input) => {
      const url = typeof input === 'string' ? input : input.toString();
      if (url.includes('/admin/notifications/read-all')) {
        return new Response(null, { status: 204 });
      }
      if (url.includes('/admin/notifications')) {
        return new Response(
          JSON.stringify({
            data: [
              {
                id: 50,
                tenant_id: 2,
                tenant_name: 'سوبر ماركت الخير',
                type: 'order_created',
                title: 'طلب جديد #ORD-00050',
                body: 'طلب جديد بقيمة 240 ج.م',
                data: { order_id: 50 },
                is_read: false,
                read_at: null,
                created_at: '2026-12-07T04:00:00Z',
              },
            ],
            meta: { unread_count: 1 },
          }),
          { status: 200 },
        );
      }
      if (url.includes('/admin/settings')) {
        return new Response(
          JSON.stringify({
            data: {
              support_email: 'support@tatbeky.app',
              support_phone: null,
              maintenance_mode: false,
            },
          }),
          { status: 200 },
        );
      }
      return new Response(JSON.stringify({ data: superAdminUser }), { status: 200 });
    });

    renderPage(<AdminSettingsPage />, superAdminUser);

    const bellButton = await screen.findByRole('button', { name: 'الإشعارات' });
    await user.click(bellButton);
    expect(await screen.findByText('طلب جديد #ORD-00050')).toBeInTheDocument();
    expect(screen.getByText('سوبر ماركت الخير')).toBeInTheDocument();
  });

  it('pops a toast notification when the very first unread order arrives after an empty fetch', async () => {
    useUiStore.setState({ toasts: [] });
    let callCount = 0;
    vi.spyOn(globalThis, 'fetch').mockImplementation(async (input) => {
      const url = typeof input === 'string' ? input : input.toString();
      if (url.includes('/admin/notifications')) {
        callCount += 1;
        return new Response(
          JSON.stringify({
            data:
              callCount === 1
                ? []
                : [
                    {
                      id: 101,
                      tenant_id: 2,
                      tenant_name: 'سوبر ماركت الخير',
                      type: 'order_created',
                      title: 'طلب جديد #ORD-00101',
                      body: 'تم استلام طلب جديد بقيمة 300 ج.م',
                      data: { order_id: 101 },
                      is_read: false,
                      read_at: null,
                      created_at: '2026-12-07T04:00:00Z',
                    },
                  ],
            meta: { unread_count: callCount === 1 ? 0 : 1 },
          }),
          { status: 200 },
        );
      }
      return new Response(JSON.stringify({ data: superAdminUser }), { status: 200 });
    });

    const client = new QueryClient({
      defaultOptions: { queries: { retry: false } },
    });
    client.setQueryData(queryKeys.auth.me, superAdminUser);

    render(
      <QueryClientProvider client={client}>
        <DashboardNotificationsWatcher />
        <ToastViewport />
      </QueryClientProvider>,
    );

    await waitFor(() =>
      expect(client.getQueryState(queryKeys.admin.notifications)?.status).toBe('success'),
    );
    await client.refetchQueries({ queryKey: queryKeys.admin.notifications });

    expect(await screen.findByText('طلب جديد #ORD-00101')).toBeInTheDocument();
  });
});
