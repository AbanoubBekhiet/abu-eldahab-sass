import { useQueryClient } from '@tanstack/react-query';
import { useRouter } from 'expo-router';
import { LogOut, RefreshCw, ShieldAlert } from 'lucide-react-native';
import { useState } from 'react';
import { Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { fetchAuthMeApi } from '@/api/managementApi';
import { fetchStorefrontConfig } from '@/api/storefrontApi';
import { AppButton } from '@/components/ui/AppButton';
import { queryKeys } from '@/lib/queryKeys';
import { useSessionStore } from '@/stores/sessionStore';
import { useToastStore } from '@/stores/toastStore';
import { useBrandTheme } from '@/theme/BrandThemeProvider';

export function TenantSuspendedView() {
  const router = useRouter();
  const queryClient = useQueryClient();
  const palette = useBrandTheme();
  const tenantSlug = useSessionStore((s) => s.tenantSlug);
  const tenantConfig = useSessionStore((s) => s.tenantConfig);
  const tenantSuspended = useSessionStore((s) => s.tenantSuspended);
  const user = useSessionStore((s) => s.user);
  const token = useSessionStore((s) => s.token);
  const setTenantConfig = useSessionStore((s) => s.setTenantConfig);
  const setUser = useSessionStore((s) => s.setUser);
  const clearTenantSuspended = useSessionStore((s) => s.clearTenantSuspended);
  const clearAuth = useSessionStore((s) => s.clearAuth);
  const showToast = useToastStore((s) => s.showToast);
  const [checking, setChecking] = useState(false);

  const isManagementUser = Boolean(user && user.role !== 'customer');
  const appName =
    tenantSuspended?.tenantName ??
    (isManagementUser ? user?.tenant?.app_name : tenantConfig?.app_name);
  const reason =
    tenantSuspended?.reason ??
    (isManagementUser ? user?.tenant?.suspension_reason : tenantConfig?.suspension_reason);

  const handleRecheck = async () => {
    setChecking(true);
    try {
      if (isManagementUser && token) {
        const freshUser = await fetchAuthMeApi();
        setUser(freshUser);
        if (freshUser.tenant?.status !== 'suspended') {
          clearTenantSuspended();
          showToast('تمت إعادة تفعيل المنصة، يمكنك المتابعة الآن', 'success');
          return;
        }
      } else if (tenantSlug) {
        const freshConfig = await fetchStorefrontConfig(tenantSlug);
        setTenantConfig(freshConfig);
        await queryClient.invalidateQueries({ queryKey: queryKeys.config(tenantSlug) });
        if (freshConfig.status === 'active') {
          showToast('تمت إعادة تفعيل المتجر، يمكنك المتابعة الآن', 'success');
          return;
        }
      }
      showToast('ما زالت هذه المنصة متوقفة حالياً.', 'warning');
    } catch {
      showToast('ما زالت هذه المنصة متوقفة حالياً.', 'warning');
    } finally {
      setChecking(false);
    }
  };

  const handleLogout = async () => {
    await clearAuth();
    queryClient.clear();
    router.replace('/(auth)/login');
  };

  return (
    <SafeAreaView className="flex-1 items-center justify-center bg-surface px-6">
      <View className="w-full max-w-[400px] items-center gap-4 rounded-2xl border border-error bg-surface-card p-6">
        <View className="h-16 w-16 items-center justify-center rounded-2xl bg-error-container">
          <ShieldAlert size={32} color={palette.onErrorContainer} />
        </View>

        <Text className="text-center font-headline text-xl text-on-surface">
          هذه المنصة موقوفة حالياً
        </Text>

        <Text className="text-center font-body text-sm leading-6 text-on-surface-muted">
          عذراً، {appName ? `متجر «${appName}»` : 'هذا المتجر'} متوقف مؤقتاً من قِبل إدارة
          المنصة ولا يمكن المتابعة في الوقت الحالي.
        </Text>

        {reason ? (
          <View className="w-full rounded-lg bg-error-container px-4 py-3">
            <Text className="text-right font-body text-xs text-on-error-container">
              السبب: {reason}
            </Text>
          </View>
        ) : null}

        <View className="w-full gap-2.5 pt-1">
          <AppButton
            label="إعادة التحقق من الحالة"
            onPress={() => void handleRecheck()}
            loading={checking}
            icon={<RefreshCw size={16} color={palette.onPrimary} />}
            fullWidth
          />
          <AppButton
            label="تسجيل الخروج"
            variant="outline"
            onPress={() => void handleLogout()}
            icon={<LogOut size={16} color={palette.primary} />}
            fullWidth
          />
        </View>
      </View>
    </SafeAreaView>
  );
}
