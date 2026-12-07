import '@/global.css';
import { Cairo_600SemiBold, Cairo_700Bold, useFonts } from '@expo-google-fonts/cairo';
import {
  Tajawal_400Regular,
  Tajawal_500Medium,
  Tajawal_700Bold,
} from '@expo-google-fonts/tajawal';
import { PersistQueryClientProvider } from '@tanstack/react-query-persist-client';
import { Stack, usePathname } from 'expo-router';
import * as SplashScreen from 'expo-splash-screen';
import { StatusBar } from 'expo-status-bar';
import { useEffect } from 'react';
import { I18nManager, LogBox, Platform } from 'react-native';
import { GestureHandlerRootView } from 'react-native-gesture-handler';
import { SafeAreaProvider } from 'react-native-safe-area-context';
import { AppErrorBoundary } from '@/components/ui/ErrorBoundary';
import { MaintenanceView } from '@/components/ui/MaintenanceView';
import { TenantSuspendedView } from '@/components/ui/TenantSuspendedView';
import { ToastBanner } from '@/components/ui/ToastBanner';
import { useSessionSync } from '@/hooks/useSessionSync';
import { mmkvPersister, queryClient } from '@/lib/queryClient';
import { useSessionStore } from '@/stores/sessionStore';
import { BrandThemeProvider } from '@/theme/BrandThemeProvider';
import { ensureAndroidNotificationChannelAsync } from '@/lib/notifications';

void SplashScreen.preventAutoHideAsync();
void ensureAndroidNotificationChannelAsync();

if (Platform.OS !== 'web') {
  LogBox.ignoreAllLogs(true);
  if (!I18nManager.isRTL) {
    I18nManager.allowRTL(true);
    I18nManager.forceRTL(true);
  }
} else if (typeof document !== 'undefined') {
  document.documentElement.dir = 'rtl';
  document.documentElement.lang = 'ar';
}

function AppShell() {
  useSessionSync();
  const pathname = usePathname();
  const user = useSessionStore((s) => s.user);
  const tenantSuspended = useSessionStore((s) => s.tenantSuspended);
  const maintenanceMode = useSessionStore((s) => s.maintenanceMode);
  const isSuperAdminNotImpersonating = user?.role === 'super_admin' && !user.impersonating;
  const isMaintenanceBlocked = maintenanceMode.active && !isSuperAdminNotImpersonating;
  const isSuspendedBlocked =
    Boolean(tenantSuspended) &&
    !isSuperAdminNotImpersonating &&
    pathname !== '/store-entry' &&
    pathname !== '/login';

  return (
    <>
      <StatusBar style="dark" />
      {isMaintenanceBlocked ? (
        <MaintenanceView />
      ) : isSuspendedBlocked ? (
        <TenantSuspendedView />
      ) : (
        <Stack screenOptions={{ headerShown: false, animation: 'fade' }} />
      )}
      <ToastBanner />
    </>
  );
}

export default function RootLayout() {
  const [fontsLoaded, fontError] = useFonts({
    Cairo_600SemiBold,
    Cairo_700Bold,
    Tajawal_400Regular,
    Tajawal_500Medium,
    Tajawal_700Bold,
  });

  const hydrated = useSessionStore((s) => s.hydrated);
  const hydrateSession = useSessionStore((s) => s.hydrateSession);

  useEffect(() => {
    void hydrateSession();
  }, [hydrateSession]);

  useEffect(() => {
    if (hydrated && (fontsLoaded || fontError)) {
      void SplashScreen.hideAsync();
    }
  }, [hydrated, fontsLoaded, fontError]);

  if (!hydrated || (!fontsLoaded && !fontError)) {
    return null;
  }

  return (
    <GestureHandlerRootView style={{ flex: 1 }}>
      <SafeAreaProvider>
        <PersistQueryClientProvider
          client={queryClient}
          persistOptions={{
            persister: mmkvPersister,
            dehydrateOptions: {
              shouldDehydrateQuery: (query) => query.queryKey[0] !== 'live-notifications',
            },
          }}
        >
          <BrandThemeProvider>
            <AppErrorBoundary>
              <AppShell />
            </AppErrorBoundary>
          </BrandThemeProvider>
        </PersistQueryClientProvider>
      </SafeAreaProvider>
    </GestureHandlerRootView>
  );
}
