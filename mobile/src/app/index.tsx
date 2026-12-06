import { Redirect, useLocalSearchParams } from 'expo-router';
import { useEffect } from 'react';
import { ActivityIndicator, View } from 'react-native';
import { useSessionStore } from '@/stores/sessionStore';
import { useBrandTheme } from '@/theme/BrandThemeProvider';

export default function IndexGate() {
  const { tenant } = useLocalSearchParams<{ tenant?: string }>();
  const hydrated = useSessionStore((s) => s.hydrated);
  const tenantSlug = useSessionStore((s) => s.tenantSlug);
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

  if (!tenantSlug) {
    return <Redirect href="/(auth)/store-entry" />;
  }

  return <Redirect href="/(tabs)" />;
}
