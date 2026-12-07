import { useEffect, useState } from 'react';
import { QueryClientProvider } from '@tanstack/react-query';
import { RouterProvider } from 'react-router-dom';
import { AppErrorBoundary, ToastViewport } from '@/components/ui';
import { MaintenanceScreen } from '@/components/ui/MaintenanceScreen';
import { DashboardNotificationsWatcher } from '@/hooks/useDashboardNotifications';
import { queryClient } from '@/lib/queryClient';
import { router } from './app/router';

export function App() {
  const [maintenanceState, setMaintenanceState] = useState<{
    active: boolean;
    message?: string | null;
  }>({ active: false });

  useEffect(() => {
    const onMaintenance = (event: Event) => {
      const custom = event as CustomEvent<{ message?: string }>;
      setMaintenanceState({ active: true, message: custom.detail?.message });
    };
    window.addEventListener('tatbeky:maintenance-mode', onMaintenance);
    return () => window.removeEventListener('tatbeky:maintenance-mode', onMaintenance);
  }, []);

  return (
    <AppErrorBoundary>
      <QueryClientProvider client={queryClient}>
        {maintenanceState.active ? (
          <MaintenanceScreen
            message={maintenanceState.message}
            onCleared={() => setMaintenanceState({ active: false })}
          />
        ) : (
          <>
            <DashboardNotificationsWatcher />
            <RouterProvider router={router} />
          </>
        )}
        <ToastViewport />
      </QueryClientProvider>
    </AppErrorBoundary>
  );
}

export default App;
