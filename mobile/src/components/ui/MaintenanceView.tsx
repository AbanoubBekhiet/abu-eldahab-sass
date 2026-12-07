import { useQueryClient } from '@tanstack/react-query';
import { useRouter } from 'expo-router';
import { LogOut, RefreshCw, Shield, Wrench } from 'lucide-react-native';
import { useState } from 'react';
import { Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { fetchMaintenanceStatusApi, logoutManagementApi } from '@/api/managementApi';
import { logoutCustomer } from '@/api/storefrontApi';
import { AppButton } from '@/components/ui/AppButton';
import { useSessionStore } from '@/stores/sessionStore';
import { useBrandTheme } from '@/theme/BrandThemeProvider';

export function MaintenanceView() {
  const router = useRouter();
  const queryClient = useQueryClient();
  const palette = useBrandTheme();
  const user = useSessionStore((s) => s.user);
  const maintenance = useSessionStore((s) => s.maintenanceMode);
  const clearMaintenanceMode = useSessionStore((s) => s.clearMaintenanceMode);
  const clearAuth = useSessionStore((s) => s.clearAuth);

  const [checking, setChecking] = useState(false);
  const [loggingOut, setLoggingOut] = useState(false);

  const handleRecheck = async () => {
    setChecking(true);
    try {
      const stillInMaintenance = await fetchMaintenanceStatusApi();
      if (!stillInMaintenance) {
        clearMaintenanceMode();
        queryClient.clear();
      }
    } catch {
      // Keep maintenance view open if server still unreachable
    } finally {
      setChecking(false);
    }
  };

  const handleLogout = async () => {
    setLoggingOut(true);
    try {
      if (user?.role === 'customer') {
        await logoutCustomer();
      } else if (user) {
        await logoutManagementApi();
      }
    } catch {
      // ignore remote logout errors during maintenance
    } finally {
      await clearAuth();
      clearMaintenanceMode();
      queryClient.clear();
      setLoggingOut(false);
      router.replace('/(auth)/login?mode=management');
    }
  };

  const handleSuperAdminLogin = () => {
    clearMaintenanceMode();
    router.replace('/(auth)/login?mode=management');
  };

  return (
    <SafeAreaView className="flex-1 bg-surface justify-center px-5">
      <View className="rounded-2xl border border-outline-subtle bg-surface-card p-6 items-center gap-4">
        <View
          style={{ backgroundColor: '#FEF3C7' }}
          className="h-16 w-16 rounded-2xl items-center justify-center"
        >
          <Wrench size={30} color="#B45309" />
        </View>

        <View className="gap-1.5 items-center">
          <Text className="font-headline text-xl text-on-surface text-center">
            المنصة في وضع الصيانة حالياً
          </Text>
          <Text className="font-body text-sm leading-6 text-on-surface-muted text-center">
            {maintenance.message?.trim() ||
              'نعمل حالياً على تحديث وتحسين خدمات المنصة. يرجى المحاولة مرة أخرى بعد قليل.'}
          </Text>
        </View>

        <View className="w-full gap-2.5 pt-1">
          <AppButton
            label="إعادة التحقق من الخدمة"
            loading={checking}
            icon={<RefreshCw size={16} color={palette.onPrimary} />}
            onPress={() => void handleRecheck()}
            fullWidth
          />

          {user ? (
            <AppButton
              label="تسجيل الخروج"
              variant="outline"
              loading={loggingOut}
              icon={<LogOut size={16} color={palette.onSurface} />}
              onPress={() => void handleLogout()}
              fullWidth
            />
          ) : (
            <AppButton
              label="دخول المشرف العام"
              variant="outline"
              icon={<Shield size={16} color={palette.onSurface} />}
              onPress={handleSuperAdminLogin}
              fullWidth
            />
          )}
        </View>
      </View>
    </SafeAreaView>
  );
}
