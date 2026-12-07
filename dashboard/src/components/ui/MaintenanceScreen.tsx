import { useState } from 'react';
import { LogOut, RefreshCw, Wrench } from 'lucide-react';
import { Button, Card } from '@/components/ui';
import { apiRequest } from '@/lib/api';
import { queryClient } from '@/lib/queryClient';
import { queryKeys } from '@/lib/queryKeys';
import type { ApiResponse } from '@/types/api';

interface MaintenanceScreenProps {
  message?: string | null;
  onCleared: () => void;
}

export function MaintenanceScreen({ message, onCleared }: MaintenanceScreenProps) {
  const [checking, setChecking] = useState(false);
  const [loggingOut, setLoggingOut] = useState(false);

  const handleRecheck = async () => {
    setChecking(true);
    try {
      const res = await apiRequest<ApiResponse<{ maintenance_mode: boolean }>>(
        '/public/maintenance-status',
      );
      if (!res.data.maintenance_mode) {
        onCleared();
        void queryClient.invalidateQueries({ queryKey: queryKeys.auth.me });
      }
    } catch {
      // Keep showing maintenance state if server is still unavailable
    } finally {
      setChecking(false);
    }
  };

  const handleReturnToLogin = async () => {
    setLoggingOut(true);
    try {
      await apiRequest('/auth/logout', { method: 'POST' });
    } catch {
      // Safe to reset local session state regardless of logout response
    } finally {
      queryClient.setQueryData(queryKeys.auth.me, null);
      queryClient.clear();
      onCleared();
      setLoggingOut(false);
    }
  };

  return (
    <div
      className="min-h-screen bg-surface flex items-center justify-center p-6"
      dir="rtl"
      role="alert"
    >
      <Card className="w-full max-w-md p-6 flex flex-col items-center text-center gap-4 border-warning/40">
        <div className="relative">
          <img
            src="/app-logo.png"
            alt="تطبيقي"
            className="w-16 h-16 rounded-2xl object-cover border border-outline-subtle bg-surface-card"
          />
          <span className="w-7 h-7 rounded-full bg-warning-container text-on-warning-container flex items-center justify-center absolute -bottom-1 -end-1 border border-surface-card">
            <Wrench className="w-3.5 h-3.5" aria-hidden="true" />
          </span>
        </div>

        <div className="flex flex-col gap-1.5">
          <h1 className="font-headline text-headline-md text-on-surface">
            المنصة في وضع الصيانة حالياً
          </h1>
          <p className="font-body text-body-md text-on-surface-muted leading-6">
            {message?.trim() ||
              'نعمل حالياً على تحديث وتحسين خدمات المنصة. يرجى المحاولة مرة أخرى بعد قليل.'}
          </p>
        </div>

        <div className="w-full flex flex-col gap-2.5 pt-2">
          <Button
            type="button"
            variant="primary"
            className="w-full"
            isLoading={checking}
            onClick={() => void handleRecheck()}
          >
            <RefreshCw className="w-4 h-4" aria-hidden="true" />
            <span>إعادة التحقق من الخدمة</span>
          </Button>

          <Button
            type="button"
            variant="outline"
            className="w-full"
            isLoading={loggingOut}
            onClick={() => void handleReturnToLogin()}
          >
            <LogOut className="w-4 h-4" aria-hidden="true" />
            <span>العودة لتسجيل الدخول</span>
          </Button>
        </div>
      </Card>
    </div>
  );
}
