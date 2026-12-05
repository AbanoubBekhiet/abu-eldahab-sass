import { QueryClientProvider } from '@tanstack/react-query';
import { RouterProvider } from 'react-router-dom';
import { AppErrorBoundary, ToastViewport } from '@/components/ui';
import { queryClient } from '@/lib/queryClient';
import { router } from './app/router';

export function App() {
  return (
    <AppErrorBoundary>
      <QueryClientProvider client={queryClient}>
        <RouterProvider router={router} />
        <ToastViewport />
      </QueryClientProvider>
    </AppErrorBoundary>
  );
}

export default App;
