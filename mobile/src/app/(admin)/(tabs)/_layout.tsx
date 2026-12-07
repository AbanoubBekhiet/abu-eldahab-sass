import { Tabs, usePathname, useRouter } from 'expo-router';
import { BarChart3, ReceiptText, Sliders, Store } from 'lucide-react-native';
import { Pressable, Text, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useBrandTheme } from '@/theme/BrandThemeProvider';

const ADMIN_TABS = [
  { name: 'index', href: '/(admin)/(tabs)' as const, match: 'index', label: 'الرئيسية', Icon: BarChart3 },
  { name: 'tenants', href: '/(admin)/(tabs)/tenants' as const, match: 'tenants', label: 'المنصات', Icon: Store },
  { name: 'orders', href: '/(admin)/(tabs)/orders' as const, match: 'orders', label: 'الطلبات', Icon: ReceiptText },
  { name: 'settings', href: '/(admin)/(tabs)/settings' as const, match: 'settings', label: 'الإدارة', Icon: Sliders },
];

function AdminTabBar() {
  const router = useRouter();
  const pathname = usePathname();
  const insets = useSafeAreaInsets();
  const palette = useBrandTheme();

  return (
    <View
      style={{ paddingBottom: Math.max(insets.bottom, 6) }}
      className="flex-row items-center border-t border-outline-subtle bg-surface-card px-1 pt-1.5"
    >
      {ADMIN_TABS.map((tab) => {
        const isFocused =
          tab.match === 'index'
            ? pathname === '/' || pathname === '/(admin)' || pathname.endsWith('/(tabs)')
            : pathname.endsWith(`/${tab.match}`);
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

export default function AdminTabsLayout() {
  return (
    <Tabs screenOptions={{ headerShown: false }} tabBar={() => <AdminTabBar />}>
      <Tabs.Screen name="index" />
      <Tabs.Screen name="tenants" />
      <Tabs.Screen name="orders" />
      <Tabs.Screen name="settings" />
    </Tabs>
  );
}
