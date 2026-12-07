import { useQueryClient } from '@tanstack/react-query';
import { useRouter } from 'expo-router';
import {
  Bell,
  ChevronLeft,
  LogOut,
  ShoppingCart,
  Sliders,
  UserCheck,
  Users,
} from 'lucide-react-native';
import { useState } from 'react';
import { Pressable, ScrollView, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { logoutManagementApi } from '@/api/managementApi';
import { AppButton } from '@/components/ui/AppButton';
import { ConfirmDialog } from '@/components/ui/StateViews';
import { unregisterDevicePushTokensAsync } from '@/lib/notifications';
import { useSessionStore } from '@/stores/sessionStore';
import { useBrandTheme } from '@/theme/BrandThemeProvider';

export default function MerchantMoreScreen() {
  const router = useRouter();
  const queryClient = useQueryClient();
  const palette = useBrandTheme();
  const user = useSessionStore((s) => s.user);
  const clearAuth = useSessionStore((s) => s.clearAuth);
  const [logoutOpen, setLogoutOpen] = useState(false);
  const [loggingOut, setLoggingOut] = useState(false);

  const isMerchantAdmin = user?.role === 'merchant_admin' || Boolean(user?.impersonating);

  const rows = [
    {
      title: 'العملاء',
      subtitle: 'عرض وإدارة حسابات عملاء المتجر',
      Icon: Users,
      href: '/merchant/customers' as const,
      visible: true,
    },
    {
      title: 'السلال النشطة',
      subtitle: 'متابعة سلال التسوق الحالية',
      Icon: ShoppingCart,
      href: '/merchant/active-carts' as const,
      visible: true,
    },
    {
      title: 'الإشعارات',
      subtitle: 'تنبيهات الطلبات والعملاء الجدد',
      Icon: Bell,
      href: '/merchant/notifications' as const,
      visible: true,
    },
    {
      title: 'فريق العمل (السب أدمن)',
      subtitle: 'إضافة وتعديل حسابات الموظفين',
      Icon: UserCheck,
      href: '/merchant/staff' as const,
      visible: isMerchantAdmin,
    },
    {
      title: 'إعدادات المتجر والتطبيق',
      subtitle: 'الاسم والألوان والتوصيل وبيانات التواصل',
      Icon: Sliders,
      href: '/merchant/settings' as const,
      visible: isMerchantAdmin,
    },
  ].filter((row) => row.visible);

  const handleLogout = async () => {
    setLoggingOut(true);
    try {
      await unregisterDevicePushTokensAsync();
      await logoutManagementApi();
    } catch {
      // Ignore network errors
    } finally {
      await clearAuth();
      queryClient.clear();
      setLoggingOut(false);
      setLogoutOpen(false);
      router.replace('/(auth)/login');
    }
  };

  return (
    <SafeAreaView className="flex-1 bg-surface" edges={['top']}>
      <View className="border-b border-outline-subtle bg-surface-card px-4 py-3">
        <Text className="font-headline text-lg text-on-surface text-right">
          إعدادات وأقسام المتجر
        </Text>
      </View>

      <ScrollView contentContainerClassName="gap-4 px-4 py-4 pb-10">
        <View className="rounded-xl border border-outline-subtle bg-surface-card p-4 items-end gap-1">
          <Text className="font-headline text-base text-on-surface">{user?.name}</Text>
          <Text className="font-body text-xs text-on-surface-muted">{user?.email}</Text>
        </View>

        <View className="overflow-hidden rounded-xl border border-outline-subtle bg-surface-card">
          {rows.map((row, idx) => {
            const Icon = row.Icon;
            return (
              <Pressable
                key={row.href}
                onPress={() => router.push(row.href)}
                className={[
                  'min-h-[58px] flex-row items-center justify-between px-4 py-3',
                  idx > 0 ? 'border-t border-outline-subtle' : '',
                ].join(' ')}
              >
                <ChevronLeft size={18} color={palette.onSurfaceSubtle} />
                <View className="flex-1 flex-row items-center justify-end gap-3">
                  <View className="flex-1 items-end">
                    <Text className="font-title text-sm text-on-surface">{row.title}</Text>
                    <Text className="font-body text-xs text-on-surface-muted">{row.subtitle}</Text>
                  </View>
                  <View className="h-10 w-10 items-center justify-center rounded-full bg-ice-surface">
                    <Icon size={18} color={palette.primary} />
                  </View>
                </View>
              </Pressable>
            );
          })}
        </View>

        <AppButton
          label="تسجيل الخروج"
          variant="danger"
          icon={<LogOut size={16} color={palette.onError} />}
          onPress={() => setLogoutOpen(true)}
          fullWidth
        />
      </ScrollView>

      <ConfirmDialog
        visible={logoutOpen}
        title="تسجيل الخروج"
        description="هل تريد تسجيل الخروج من لوحة إدارة المتجر؟"
        confirmLabel="تسجيل الخروج"
        destructive
        loading={loggingOut}
        onCancel={() => setLogoutOpen(false)}
        onConfirm={() => void handleLogout()}
      />
    </SafeAreaView>
  );
}
