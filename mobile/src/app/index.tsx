import { Redirect, useLocalSearchParams } from 'expo-router';
import { useEffect } from 'react';
import { ActivityIndicator, View } from 'react-native';
import { useSessionStore } from '@/stores/sessionStore';
import { useBrandTheme } from '@/theme/BrandThemeProvider';

export default function IndexGate() {
  const { tenant } = useLocalSearchParams<{ tenant?: string }>();
  const hydrated = useSessionStore((s) => s.hydrated);
  const user = useSessionStore((s) => s.user);
  const token = useSessionStore((s) => s.token);
  const setTenantSlug = useSessionStore((s) => s.setTenantSlug);
  const palette = useBrandTheme();

  useEffect(() => {
    if (tenant && typeof tenant === 'string' && tenant.trim().length >= 2) {
      setTenantSlug(tenant.trim().toLowerCase());
    }
  }, [tenant, setTenantSlug]);

  if (!hydrated) {
    return (
      <View className="flex-1 items-center justify-center bg-surface">
        <ActivityIndicator size="large" color={palette.primary} />
      </View>
    );
  }

  if (!token || !user) {
    return <Redirect href="/(auth)/login" />;
  }

  if (user.role === 'super_admin' && !user.impersonating) {
    return <Redirect href="/(admin)/(tabs)" />;
  }

  if (user.role === 'merchant_admin' || user.role === 'staff' || user.impersonating) {
    if (user.tenant && !user.tenant.onboarded_at) {
      return <Redirect href="/(merchant)/onboarding" />;
    }
    return <Redirect href="/(merchant)/(tabs)" />;
  }

  return <Redirect href="/(tabs)" />;
}
