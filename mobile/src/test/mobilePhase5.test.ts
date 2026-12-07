import { beforeEach, describe, expect, it, vi } from 'vitest';
import { extractErrorMessage } from '@/lib/api';
import { resolvePostLoginRoute } from '@/lib/authRedirect';
import {
  buildGoogleMapsUrl,
  buildTelUrl,
  buildWhatsAppUrl,
} from '@/lib/contactActions';
import { formatCurrency, formatNumber } from '@/lib/format';
import {
  isProductOfferActive,
  parseOfferDateInputToIso,
  resolveProductDisplayPricing,
} from '@/lib/productOffer';
import {
  addressSchema,
  checkoutSchema,
  loginSchema,
  registerSchema,
  storeSlugSchema,
} from '@/schemas/storefrontSchemas';
import {
  calculateDeliveryFee,
  computeCartTotals,
  useCartStore,
} from '@/stores/cartStore';
import { useSessionStore } from '@/stores/sessionStore';
import {
  buildMerchantPalette,
  pickContrastText,
  STITCH_DEFAULT_PALETTE,
} from '@/theme/tokens';

vi.mock('react-native', () => ({
  Platform: { OS: 'web' },
  TurboModuleRegistry: { get: () => null },
}));

vi.mock('react-native-mmkv', () => ({
  createMMKV: () => {
    const map = new Map<string, string>();
    return {
      getString: (k: string) => map.get(k),
      set: (k: string, v: string) => map.set(k, v),
      remove: (k: string) => map.delete(k),
    };
  },
}));

vi.mock('expo-constants', () => ({
  default: { expoConfig: { hostUri: undefined } },
}));

vi.mock('expo-secure-store', () => ({
  getItemAsync: async () => null,
  setItemAsync: async () => undefined,
  deleteItemAsync: async () => undefined,
}));

describe('Runtime merchant branding tokens', () => {
  it('returns default Stitch Navy/Ocean palette when merchant colors are missing', () => {
    const palette = buildMerchantPalette(null);
    expect(palette.primary).toBe(STITCH_DEFAULT_PALETTE.primary);
    expect(palette.secondary).toBe(STITCH_DEFAULT_PALETTE.secondary);
    expect(palette.onPrimary).toBe('#FFFFFF');
  });

  it('derives light/dark contrast text for light and dark merchant brand colors', () => {
    expect(pickContrastText('#FFFFFF')).toBe('#181C22');
    expect(pickContrastText('#1B365D')).toBe('#FFFFFF');

    const brightMerchant = buildMerchantPalette({
      primary: '#FDE047',
      secondary: '#0EA5E9',
      accent: '#22C55E',
    });
    expect(brightMerchant.primary).toBe('#FDE047');
    expect(brightMerchant.onPrimary).toBe('#181C22');
    expect(brightMerchant.secondary).toBe('#0EA5E9');
    expect(brightMerchant.softAccent).toBe('#22C55E');
  });
});

describe('Offline tenant-scoped cart & checkout math', () => {
  beforeEach(() => {
    useCartStore.setState({ itemsByTenant: {}, pendingSyncByTenant: {} });
  });

  it('isolates cart items across different merchant slugs and computes free delivery threshold', () => {
    const store = useCartStore.getState();

    store.addItem('alkhair', {
      product_id: 10,
      product_variant_id: 101,
      name: 'طماطم بلدي',
      variant_label: '1 كجم',
      image_url: null,
      unit_price: 25,
      quantity: 3,
    });

    store.addItem('freshmart', {
      product_id: 99,
      product_variant_id: null,
      name: 'لبن طازج',
      variant_label: null,
      image_url: null,
      unit_price: 40,
      quantity: 1,
    });

    const alkhairItems = useCartStore.getState().itemsByTenant.alkhair ?? [];
    const freshmartItems = useCartStore.getState().itemsByTenant.freshmart ?? [];

    expect(alkhairItems).toHaveLength(1);
    expect(freshmartItems).toHaveLength(1);

    const belowThreshold = computeCartTotals(alkhairItems, 20, 150);
    expect(belowThreshold.itemsCount).toBe(3);
    expect(belowThreshold.subtotal).toBe(75);
    expect(belowThreshold.deliveryFee).toBe(20);
    expect(belowThreshold.total).toBe(95);
    expect(belowThreshold.remainingForFreeDelivery).toBe(75);

    useCartStore.getState().updateQuantity('alkhair', '10:101', 6);
    const updatedItems = useCartStore.getState().itemsByTenant.alkhair ?? [];
    const qualifiesFree = computeCartTotals(updatedItems, 20, 150);
    expect(qualifiesFree.subtotal).toBe(150);
    expect(qualifiesFree.deliveryFee).toBe(0);
    expect(qualifiesFree.total).toBe(150);
    expect(qualifiesFree.remainingForFreeDelivery).toBeNull();
  });

  it('returns 0 delivery fee for empty cart and clears items cleanly', () => {
    expect(calculateDeliveryFee(0, 25, 200)).toBe(0);
    useCartStore.getState().addItem('alkhair', {
      product_id: 5,
      product_variant_id: null,
      name: 'زيت زيتون',
      variant_label: null,
      image_url: null,
      unit_price: 120,
      quantity: 2,
    });
    useCartStore.getState().removeItem('alkhair', '5:base');
    expect(useCartStore.getState().itemsByTenant.alkhair).toEqual([]);
  });
});

describe('Storefront Arabic Zod schemas', () => {
  it('validates merchant slug, login, register, address, and checkout forms', () => {
    expect(storeSlugSchema.safeParse({ slug: 'alkhair' }).success).toBe(true);
    expect(storeSlugSchema.safeParse({ slug: 'متجر' }).success).toBe(false);

    expect(
      loginSchema.safeParse({ identifier: '01012345678', password: 'password123' }).success,
    ).toBe(true);

    expect(
      registerSchema.safeParse({
        name: 'أحمد علي',
        phone: '01012345678',
        email: '',
        password: 'password123',
        password_confirmation: 'password123',
        area: 'سموحة',
        street: '14 شارع فوزي معاذ',
        latitude: null,
        longitude: null,
      }).success,
    ).toBe(false);

    expect(
      registerSchema.safeParse({
        name: 'أحمد علي',
        phone: '01012345678',
        email: '',
        password: 'password123',
        password_confirmation: 'password123',
        area: 'سموحة',
        street: '14 شارع فوزي معاذ',
        latitude: 31.2156,
        longitude: 29.9553,
      }).success,
    ).toBe(true);

    expect(
      addressSchema.safeParse({
        area: 'سموحة',
        street: '14 شارع فوزي معاذ',
        latitude: 31.2156,
        longitude: 29.9553,
      }).success,
    ).toBe(true);

    expect(
      addressSchema.safeParse({
        area: 'سموحة',
        street: '14 شارع فوزي معاذ',
        latitude: null,
        longitude: null,
      }).success,
    ).toBe(false);

    expect(
      checkoutSchema.safeParse({
        address_id: null,
        area: '',
        street: '',
        delivery_slot: 'scheduled',
        scheduled_at: '',
        payment_method: 'cod',
      }).success,
    ).toBe(false);

    expect(
      checkoutSchema.safeParse({
        address_id: 4,
        delivery_slot: 'instant',
        payment_method: 'cod',
      }).success,
    ).toBe(true);
  });

  it('formats numbers and currency strictly with English digits', () => {
    expect(formatNumber(0)).toBe('0');
    expect(formatNumber(1020)).toBe('1,020');
    expect(formatCurrency(150.5, 'EGP')).toBe('150.5 ج.م');
  });

  it('normalizes technical network/HTML errors cleanly and preserves chosen store across customer logout', async () => {
    expect(extractErrorMessage(new Error('Network request failed'))).toContain('تعذر الاتصال بالإنترنت');
    expect(extractErrorMessage(new Error('<html>500</html>'), 'فشل الطلب')).toBe('فشل الطلب');

    const session = useSessionStore.getState();
    session.setTenantSlug('alkhair');
    await session.setAuth(
      {
        id: 1,
        tenant_id: 2,
        name: 'عميل الخير',
        email: null,
        phone: '+201000000000',
        role: 'customer',
        status: 'active',
        locale: 'ar',
        tenant: null,
      },
      'cust-token-1',
    );
    await useSessionStore.getState().clearAuth();

    expect(useSessionStore.getState().token).toBeNull();
    expect(useSessionStore.getState().user).toBeNull();
    expect(useSessionStore.getState().tenantSlug).toBeNull();
    expect(useSessionStore.getState().tenantConfig).toBeNull();

    await useSessionStore.getState().setAuth(
      {
        id: 99,
        tenant_id: null,
        name: 'مدير المنصة',
        email: 'admin@tatbeky.app',
        phone: null,
        role: 'super_admin',
        status: 'active',
        locale: 'ar',
        tenant: null,
      },
      'admin-tok-1',
    );
    await useSessionStore.getState().startImpersonation(
      {
        id: 99,
        tenant_id: 2,
        name: 'مدير المنصة',
        email: 'admin@tatbeky.app',
        phone: null,
        role: 'super_admin',
        status: 'active',
        locale: 'ar',
        impersonating: true,
        impersonated_tenant_id: 2,
        tenant: null,
      },
      'imp-tok-2',
    );
    expect(useSessionStore.getState().token).toBe('imp-tok-2');
    expect(useSessionStore.getState().originalAdminToken).toBe('admin-tok-1');

    await useSessionStore.getState().finishImpersonation({
      id: 99,
      tenant_id: null,
      name: 'مدير المنصة',
      email: 'admin@tatbeky.app',
      phone: null,
      role: 'super_admin',
      status: 'active',
      locale: 'ar',
      impersonating: false,
      impersonated_tenant_id: null,
      tenant: null,
    });
    expect(useSessionStore.getState().token).toBe('admin-tok-1');
    expect(useSessionStore.getState().originalAdminToken).toBeNull();
  });

  it('builds valid tel, WhatsApp, and Google Maps contact URLs and avoids NaN formatting', () => {
    expect(formatNumber(undefined)).toBe('0');
    expect(formatCurrency(Number.NaN)).toBe('0 ج.م');
    expect(buildTelUrl('+20 100 123 4567')).toBe('tel:+201001234567');
    expect(buildWhatsAppUrl('01001234567')).toBe('https://wa.me/201001234567');
    expect(buildGoogleMapsUrl({ latitude: 31.2156, longitude: 29.9553 })).toBe(
      'https://www.google.com/maps/search/?api=1&query=31.2156,29.9553',
    );
    expect(buildGoogleMapsUrl({ addressText: 'سموحة الإسكندرية' })).toContain(
      'https://www.google.com/maps/search/?api=1&query=',
    );

    useSessionStore.getState().setMaintenanceMode(true, 'صيانة مجدولة');
    expect(useSessionStore.getState().maintenanceMode).toEqual({
      active: true,
      message: 'صيانة مجدولة',
    });
    useSessionStore.getState().clearMaintenanceMode();
    expect(useSessionStore.getState().maintenanceMode).toEqual({
      active: false,
      message: null,
    });
  });

  it('resolves post-login destination route cleanly for every role', () => {
    expect(
      resolvePostLoginRoute({ role: 'super_admin', impersonating: false, tenant: null }),
    ).toBe('/admin');
    expect(
      resolvePostLoginRoute({
        role: 'merchant_admin',
        impersonating: false,
        tenant: { onboarded_at: null } as never,
      }),
    ).toBe('/merchant/onboarding');
    expect(
      resolvePostLoginRoute({
        role: 'merchant_admin',
        impersonating: false,
        tenant: { onboarded_at: '2026-12-07T00:00:00Z' } as never,
      }),
    ).toBe('/merchant');
    expect(
      resolvePostLoginRoute({
        role: 'staff',
        impersonating: false,
        tenant: { onboarded_at: '2026-12-07T00:00:00Z' } as never,
      }),
    ).toBe('/merchant');
    expect(
      resolvePostLoginRoute({
        role: 'customer',
        impersonating: false,
        tenant: { onboarded_at: '2026-12-07T00:00:00Z' } as never,
      }),
    ).toBe('/(tabs)');
  });

  it('computes active timed product offers and expires cleanly past offer_ends_at', () => {
    const futureIso = new Date(Date.now() + 60 * 60 * 1000).toISOString();
    const pastIso = new Date(Date.now() - 60 * 1000).toISOString();

    expect(
      isProductOfferActive({ price: 100, offer_price: 75, offer_ends_at: futureIso }),
    ).toBe(true);
    expect(
      isProductOfferActive({ price: 100, offer_price: 75, offer_ends_at: pastIso }),
    ).toBe(false);

    expect(
      resolveProductDisplayPricing({ price: 100, offer_price: 75, offer_ends_at: futureIso }),
    ).toEqual({
      activePrice: 75,
      regularPrice: 100,
      hasActiveOffer: true,
    });

    expect(
      resolveProductDisplayPricing({ price: 100, offer_price: 75, offer_ends_at: pastIso }),
    ).toEqual({
      activePrice: 100,
      regularPrice: null,
      hasActiveOffer: false,
    });

    expect(parseOfferDateInputToIso('2026-12-10 23:59')).not.toBeNull();
  });
});
