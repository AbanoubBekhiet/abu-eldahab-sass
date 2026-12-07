import { Redirect, Tabs, usePathname, useRouter } from 'expo-router';
import { Home, LayoutGrid, ReceiptText, ShoppingBag, User } from 'lucide-react-native';
import { Pressable, Text, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { TenantSuspendedView } from '@/components/ui/TenantSuspendedView';
import { formatNumber } from '@/lib/format';
import { useCartStore } from '@/stores/cartStore';
import { useSessionStore } from '@/stores/sessionStore';
import { useBrandTheme } from '@/theme/BrandThemeProvider';

const EMPTY_CART_ITEMS: never[] = [];

const TAB_META = [
  { name: 'index', href: '/(tabs)', match: '/', label: 'الرئيسية', Icon: Home },
  {
    name: 'categories',
    href: '/(tabs)/categories',
    match: '/categories',
    label: 'الأقسام',
    Icon: LayoutGrid,
  },
  { name: 'cart', href: '/(tabs)/cart', match: '/cart', label: 'السلة', Icon: ShoppingBag },
  { name: 'orders', href: '/(tabs)/orders', match: '/orders', label: 'طلباتي', Icon: ReceiptText },
  { name: 'profile', href: '/(tabs)/profile', match: '/profile', label: 'حسابي', Icon: User },
] as const;

function StitchTabBar() {
  const router = useRouter();
  const pathname = usePathname();
  const insets = useSafeAreaInsets();
  const palette = useBrandTheme();
  const tenantSlug = useSessionStore((s) => s.tenantSlug) ?? '';
  const cartItems = useCartStore((s) => s.itemsByTenant[tenantSlug] ?? EMPTY_CART_ITEMS);
  const cartCount = cartItems.reduce((sum, item) => sum + item.quantity, 0);

  return (
    <View
      style={{ paddingBottom: Math.max(insets.bottom, 6) }}
      className="flex-row items-center border-t border-outline-subtle bg-surface-card px-1 pt-1.5"
    >
      {TAB_META.map((tab) => {
        const isFocused =
          tab.match === '/'
            ? pathname === '/' || pathname === '/index'
            : pathname.startsWith(tab.match);
        const color = isFocused ? palette.primary : palette.onSurfaceSubtle;
        const Icon = tab.Icon;

        return (
          <Pressable
            key={tab.name}
            onPress={() => {
              if (!isFocused) {
                router.navigate(tab.href);
              }
            }}
            accessibilityRole="tab"
            accessibilityState={{ selected: isFocused }}
            accessibilityLabel={tab.label}
            className="min-h-[48px] flex-1 items-center justify-center gap-1 py-1"
          >
            <View className="relative">
              <Icon size={22} color={color} strokeWidth={isFocused ? 2.4 : 1.9} />
              {tab.name === 'cart' && cartCount > 0 ? (
                <View className="absolute -left-2.5 -top-1.5 min-w-[18px] items-center justify-center rounded-full bg-primary px-1 py-0.5">
                  <Text className="font-label text-[10px] leading-none text-on-primary">
                    {formatNumber(cartCount)}
                  </Text>
                </View>
              ) : null}
            </View>
            <Text
              className={[
                'text-[11px]',
                isFocused ? 'font-label text-primary' : 'font-body text-on-surface-subtle',
              ].join(' ')}
              numberOfLines={1}
            >
              {tab.label}
            </Text>
          </Pressable>
        );
      })}
    </View>
  );
}

export default function TabsLayout() {
  const token = useSessionStore((s) => s.token);
  const user = useSessionStore((s) => s.user);
  const tenantSlug = useSessionStore((s) => s.tenantSlug);
  const tenantSuspended = useSessionStore((s) => s.tenantSuspended);

  if (!token || !user) {
    return <Redirect href="/(auth)/login" />;
  }

  if (user.role === 'super_admin' && !user.impersonating) {
    return <Redirect href="/(admin)/(tabs)" />;
  }

  if (user.role === 'merchant_admin' || user.role === 'staff' || user.impersonating) {
    return <Redirect href="/(merchant)/(tabs)" />;
  }

  if (!tenantSlug) {
    return <Redirect href="/(auth)/store-entry" />;
  }

  if (tenantSuspended) {
    return <TenantSuspendedView />;
  }

  return (
    <Tabs screenOptions={{ headerShown: false }} tabBar={() => <StitchTabBar />}>
      <Tabs.Screen name="index" options={{ title: 'الرئيسية' }} />
      <Tabs.Screen name="categories" options={{ title: 'الأقسام' }} />
      <Tabs.Screen name="cart" options={{ title: 'السلة' }} />
      <Tabs.Screen name="orders" options={{ title: 'طلباتي' }} />
      <Tabs.Screen name="profile" options={{ title: 'حسابي' }} />
    </Tabs>
  );
}
