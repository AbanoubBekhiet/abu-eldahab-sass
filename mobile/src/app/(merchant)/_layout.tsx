import { Redirect, Tabs, usePathname, useRouter } from 'expo-router';
import { BarChart3, FolderTree, Menu, Package, ReceiptText } from 'lucide-react-native';
import { Pressable, Text, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { ImpersonationBanner } from '@/components/management/ManagementShared';
import { TenantSuspendedView } from '@/components/ui/TenantSuspendedView';
import { useSessionStore } from '@/stores/sessionStore';
import { useBrandTheme } from '@/theme/BrandThemeProvider';

const MERCHANT_TABS = [
  { name: 'index', href: '/(merchant)' as const, match: '/(merchant)', exact: true, label: 'الرئيسية', Icon: BarChart3 },
  { name: 'orders', href: '/(merchant)/orders' as const, match: '/orders', exact: false, label: 'الطلبات', Icon: ReceiptText },
  { name: 'products', href: '/(merchant)/products' as const, match: '/products', exact: false, label: 'المنتجات', Icon: Package },
  { name: 'categories', href: '/(merchant)/categories' as const, match: '/categories', exact: false, label: 'الأقسام', Icon: FolderTree },
  { name: 'more', href: '/(merchant)/more' as const, match: '/more', exact: false, label: 'المزيد', Icon: Menu },
];

function MerchantTabBar() {
  const router = useRouter();
  const pathname = usePathname();
  const insets = useSafeAreaInsets();
  const palette = useBrandTheme();

  return (
    <View
      style={{ paddingBottom: Math.max(insets.bottom, 6) }}
      className="flex-row items-center border-t border-outline-subtle bg-surface-card px-1 pt-1.5"
    >
      {MERCHANT_TABS.map((tab) => {
        const isFocused = tab.exact
          ? pathname === '/' || pathname === '/(merchant)' || pathname === '/(merchant)/index'
          : pathname.includes(tab.match);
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
            className="min-h-[48px] flex-1 items-center justify-center gap-1 py-1"
          >
            <Icon size={21} color={color} strokeWidth={isFocused ? 2.4 : 1.9} />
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

export default function MerchantLayout() {
  const pathname = usePathname();
  const token = useSessionStore((s) => s.token);
  const user = useSessionStore((s) => s.user);
  const tenantSuspended = useSessionStore((s) => s.tenantSuspended);

  if (!token || !user) {
    return <Redirect href="/(auth)/login" />;
  }

  if (user.role === 'super_admin' && !user.impersonating) {
    return <Redirect href="/(admin)" />;
  }

  if (user.role === 'customer') {
    return <Redirect href="/(tabs)" />;
  }

  if (tenantSuspended || user.tenant?.status === 'suspended') {
    return <TenantSuspendedView />;
  }

  if (user.tenant && !user.tenant.onboarded_at && !pathname.includes('/onboarding')) {
    return <Redirect href="/(merchant)/onboarding" />;
  }

  return (
    <View className="flex-1 bg-surface">
      <ImpersonationBanner />
      <Tabs
        screenOptions={{ headerShown: false }}
        tabBar={() => (pathname.includes('/onboarding') ? null : <MerchantTabBar />)}
      >
        <Tabs.Screen name="index" />
        <Tabs.Screen name="orders" />
        <Tabs.Screen name="products" />
        <Tabs.Screen name="categories" />
        <Tabs.Screen name="more" />
        <Tabs.Screen name="onboarding" options={{ href: null }} />
        <Tabs.Screen name="customers" options={{ href: null }} />
        <Tabs.Screen name="active-carts" options={{ href: null }} />
        <Tabs.Screen name="notifications" options={{ href: null }} />
        <Tabs.Screen name="staff" options={{ href: null }} />
        <Tabs.Screen name="settings" options={{ href: null }} />
      </Tabs>
    </View>
  );
}
