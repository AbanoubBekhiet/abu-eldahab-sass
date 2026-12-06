import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter } from 'react-router-dom';
import { afterEach, describe, expect, it, vi } from 'vitest';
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

  it('lets user choose between customer and admin, and validates admin login inputs', async () => {
    const user = userEvent.setup();
    renderWithProviders(<LoginPage />);

    expect(screen.getByRole('button', { name: /أنا عميل/ })).toBeInTheDocument();
    await user.click(screen.getByRole('button', { name: /أنا إدارة/ }));
    await user.click(screen.getByRole('button', { name: 'دخول' }));

    expect(await screen.findByText('يرجى إدخال بريد إلكتروني صحيح')).toBeInTheDocument();
    expect(screen.getByText('كلمة المرور يجب أن تكون 6 أحرف على الأقل')).toBeInTheDocument();
  });

  it('shows registered apps with logos and names for customers, then completes customer registration', async () => {
    const user = userEvent.setup();
    const fetchSpy = vi.fn((input: RequestInfo | URL, init?: RequestInit) => {
      const url = String(input);
      if (url.includes('/public/stores')) {
        return Promise.resolve(
          new Response(
            JSON.stringify({
              data: [
                {
                  id: 2,
                  uuid: 'u-1',
                  slug: 'alkhair-market',
                  app_name: 'سوبر ماركت الخير الطازج',
                  app_name_en: 'Al-Khair Market',
                  status: 'active',
                  logo_url: 'https://cdn.example.com/logo.png',
                  logo_thumb_url: 'https://cdn.example.com/logo-thumb.png',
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
              ],
            }),
            { status: 200, headers: { 'Content-Type': 'application/json' } },
          ),
        );
      }

      if (url.includes('/storefront/auth/register') && init?.method === 'POST') {
        return Promise.resolve(
          new Response(
            JSON.stringify({
              data: {
                user: {
                  id: 50,
                  tenant_id: 2,
                  name: 'أحمد حسن',
                  email: null,
                  phone: '+201024589120',
                  role: 'customer',
                  roles: ['customer'],
                  permissions: [],
                  status: 'active',
                  locale: 'ar',
                  tenant: null,
                },
                token: 'tok-123',
              },
            }),
            { status: 201, headers: { 'Content-Type': 'application/json' } },
          ),
        );
      }

      return Promise.resolve(new Response('{}', { status: 200 }));
    });

    vi.stubGlobal('fetch', fetchSpy);

    renderWithProviders(<LoginPage />);

    await user.click(screen.getByRole('button', { name: /أنا عميل/ }));
    const storeBtn = await screen.findByRole('button', { name: /سوبر ماركت الخير الطازج/ });
    expect(screen.getByAltText('سوبر ماركت الخير الطازج')).toHaveAttribute(
      'src',
      'https://cdn.example.com/logo-thumb.png',
    );

    await user.click(storeBtn);
    expect(screen.getByLabelText('الاسم الكامل')).toBeInTheDocument();

    await user.type(screen.getByLabelText('الاسم الكامل'), 'أحمد حسن');
    await user.type(screen.getByLabelText('رقم الهاتف'), '+201024589120');
    await user.type(screen.getByLabelText('كلمة المرور'), 'password123');
    await user.type(screen.getByLabelText('تأكيد كلمة المرور'), 'password123');
    await user.click(screen.getByRole('button', { name: 'تسجيل حساب العميل' }));

    expect(await screen.findByText('تم تسجيل حسابك بنجاح')).toBeInTheDocument();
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
        app_name_en: null,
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
