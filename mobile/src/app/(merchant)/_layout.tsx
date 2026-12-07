import { Redirect, Stack, usePathname } from 'expo-router';
import { View } from 'react-native';
import { ImpersonationBanner } from '@/components/management/ManagementShared';
import { TenantSuspendedView } from '@/components/ui/TenantSuspendedView';
import { useSessionStore } from '@/stores/sessionStore';

export default function MerchantRootLayout() {
  const pathname = usePathname();
  const token = useSessionStore((s) => s.token);
  const user = useSessionStore((s) => s.user);
  const tenantSuspended = useSessionStore((s) => s.tenantSuspended);

  if (!token || !user) {
    return <Redirect href="/(auth)/login" />;
  }

  if (user.role === 'super_admin' && !user.impersonating) {
    return <Redirect href="/(admin)/(tabs)" />;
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
      <Stack screenOptions={{ headerShown: false, animation: 'fade' }} />
    </View>
  );
}
