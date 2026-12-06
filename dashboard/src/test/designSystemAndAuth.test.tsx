import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter } from 'react-router-dom';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { ProtectedRoute } from '@/app/guards';
import { AppShell } from '@/components/layout/AppShell';
import {
  Badge,
  Button,
  ConfirmDialog,
  DataTable,
  Tabs,
  TabsContent,
  TabsList,
  TabsTrigger,
} from '@/components/ui';
import { LoginPage } from '@/features/auth/pages/LoginPage';
import { queryKeys } from '@/lib/queryKeys';
import { applyTenantThemeColors, pickContrastText } from '@/lib/theme';
import type { AuthUser } from '@/types/api';

function renderWithProviders(ui: React.ReactElement) {
  const client = new QueryClient({
    defaultOptions: { queries: { retry: false }, mutations: { retry: false } },
  });
  return render(
    <QueryClientProvider client={client}>
      <MemoryRouter>{ui}</MemoryRouter>
    </QueryClientProvider>,
  );
}

describe('Stitch Design System & Theme Helpers', () => {
  afterEach(() => {
    applyTenantThemeColors(null);
    vi.restoreAllMocks();
  });

  it('computes WCAG contrast text and applies merchant CSS variables at runtime', () => {
    expect(pickContrastText('#1B365D')).toBe('#FFFFFF');
    expect(pickContrastText('#A0E0EF')).toBe('#181C22');

    applyTenantThemeColors({
      primary: '#0F766E',
      secondary: '#0284C7',
      accent: '#5EEAD4',
    });

    expect(document.documentElement.style.getPropertyValue('--token-primary')).toBe('#0F766E');
    expect(document.documentElement.style.getPropertyValue('--token-on-primary')).toBe('#FFFFFF');
  });

  it('renders Button, Badge, Tabs, ConfirmDialog, and DataTable cleanly', async () => {
    const user = userEvent.setup();
    const onConfirm = vi.fn();

    renderWithProviders(
      <div>
        <Button variant="primary">حفظ التعديلات</Button>
        <Badge variant="success">نشط</Badge>
        <Tabs defaultValue="a">
          <TabsList>
            <TabsTrigger value="a">الكل</TabsTrigger>
            <TabsTrigger value="b">نشط</TabsTrigger>
          </TabsList>
          <TabsContent value="a">محتوى الكل</TabsContent>
          <TabsContent value="b">محتوى النشط</TabsContent>
        </Tabs>
        <DataTable<{ id: number; name: string }>
          data={[{ id: 1, name: 'سوبر ماركت الخير' }]}
          columns={[{ accessorKey: 'name', header: 'المتجر' }]}
        />
      </div>,
    );

    expect(screen.getByRole('button', { name: 'حفظ التعديلات' })).toBeInTheDocument();
    expect(screen.getByText('سوبر ماركت الخير')).toBeInTheDocument();

    await user.click(screen.getByRole('tab', { name: 'نشط' }));
    expect(screen.getByText('محتوى النشط')).toBeInTheDocument();

    // Render Radix ConfirmDialog separately to verify modal focus trap & confirmation callback
    renderWithProviders(
      <ConfirmDialog
        open
        onOpenChange={() => undefined}
        title="تأكيد الإيقاف"
        description="هل تريد إيقاف المتجر مؤقتاً؟"
        onConfirm={onConfirm}
      />,
    );

    await user.click(screen.getByRole('button', { name: 'تأكيد' }));
    expect(onConfirm).toHaveBeenCalledTimes(1);
  });
});

describe('LoginPage & AppShell Role Navigation', () => {
  afterEach(() => {
    vi.restoreAllMocks();
  });

  it('renders management-only login and validates inputs without customer registration', async () => {
    const user = userEvent.setup();
    renderWithProviders(<LoginPage />);

    expect(screen.queryByRole('button', { name: /أنا عميل/ })).not.toBeInTheDocument();
    expect(screen.queryByText(/تسجيل حساب العميل/)).not.toBeInTheDocument();

    await user.click(screen.getByRole('button', { name: 'دخول' }));

    expect(await screen.findByText('يرجى إدخال بريد إلكتروني صحيح')).toBeInTheDocument();
    expect(screen.getByText('كلمة المرور يجب أن تكون 6 أحرف على الأقل')).toBeInTheDocument();
  });

  it('shows suspended screen to merchant portal users when their store is suspended', async () => {
    const suspendedMerchant: AuthUser = {
      id: 10,
      tenant_id: 2,
      name: 'خالد المنصور',
      email: 'merchant@alkhair.eg',
      phone: '+201004829130',
      role: 'merchant_admin',
      roles: ['merchant_admin'],
      permissions: [],
      status: 'active',
      locale: 'ar',
      impersonating: false,
      impersonated_tenant_id: null,
      tenant: {
        id: 2,
        uuid: 'u-1',
        slug: 'alkhair-market',
        app_name: 'سوبر ماركت الخير الطازج',
        status: 'suspended',
        suspension_reason: 'مراجعة إدارية مؤقتة',
        logo_url: null,
        logo_thumb_url: null,
        app_icon_url: null,
        colors: { primary: '#1B365D', secondary: '#005A9C', accent: '#60C1E5' },
        contact: {
          phone: null,
          whatsapp: null,
          email: null,
          address: null,
          delivery_area: null,
          social_links: {},
        },
        description: null,
        currency: 'ج.م',
        delivery_fee: 20,
        free_delivery_threshold: null,
        opening_time: null,
        closing_time: null,
        onboarded_at: '2026-12-05T00:00:00Z',
      },
    };

    const client = new QueryClient({
      defaultOptions: { queries: { retry: false }, mutations: { retry: false } },
    });
    client.setQueryData(queryKeys.auth.me, suspendedMerchant);

    render(
      <QueryClientProvider client={client}>
        <MemoryRouter>
          <ProtectedRoute portal="merchant" allowedRoles={['merchant_admin', 'staff']}>
            <div>محتوى لوحة التاجر</div>
          </ProtectedRoute>
        </MemoryRouter>
      </QueryClientProvider>,
    );

    expect(screen.getByText('هذه المنصة موقوفة حالياً')).toBeInTheDocument();
    expect(screen.getByText(/مراجعة إدارية مؤقتة/)).toBeInTheDocument();
    expect(screen.queryByText('محتوى لوحة التاجر')).not.toBeInTheDocument();
  });

  it('renders impersonation banner and merchant links when impersonating', async () => {
    const mockUser: AuthUser = {
      id: 1,
      tenant_id: null,
      name: 'مروان عبد الله',
      email: 'admin@tatbeky.app',
      phone: null,
      role: 'super_admin',
      roles: ['super_admin'],
      permissions: ['tenants.impersonate'],
      status: 'active',
      locale: 'ar',
      impersonating: true,
      impersonated_tenant_id: 2,
      tenant: {
        id: 2,
        uuid: 'u-1',
        slug: 'alkhair-market',
        app_name: 'سوبر ماركت الخير الطازج',
        status: 'active',
        logo_url: null,
        logo_thumb_url: null,
        app_icon_url: null,
        colors: { primary: '#1B365D', secondary: '#005A9C', accent: '#60C1E5' },
        contact: {
          phone: null,
          whatsapp: null,
          email: null,
          address: null,
          delivery_area: null,
          social_links: {},
        },
        description: null,
        currency: 'EGP',
        delivery_fee: 20,
        free_delivery_threshold: null,
        opening_time: null,
        closing_time: null,
        onboarded_at: '2026-12-05T00:00:00Z',
      },
    };

    vi.stubGlobal(
      'fetch',
      vi.fn((input: RequestInfo | URL) => {
        const url = String(input);
        if (url.includes('/auth/me')) {
          return Promise.resolve(
            new Response(JSON.stringify({ data: mockUser }), {
              status: 200,
              headers: { 'Content-Type': 'application/json' },
            }),
          );
        }
        return Promise.resolve(
          new Response(JSON.stringify({ data: [], meta: { unread_count: 0 } }), {
            status: 200,
            headers: { 'Content-Type': 'application/json' },
          }),
        );
      }),
    );

    renderWithProviders(
      <AppShell title="لوحة التحكم">
        <div>محتوى تجريبي</div>
      </AppShell>,
    );

    await waitFor(() => {
      expect(screen.getByRole('status')).toHaveTextContent('سوبر ماركت الخير الطازج');
    });

    expect(screen.getByRole('link', { name: 'المنتجات' })).toBeInTheDocument();
    expect(screen.getByRole('button', { name: /إنهاء الانتحال/ })).toBeInTheDocument();
  });
});
