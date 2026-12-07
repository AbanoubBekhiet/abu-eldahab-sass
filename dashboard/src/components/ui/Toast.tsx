import * as ToastPrimitive from '@radix-ui/react-toast';
import { AlertCircle, CheckCircle2, Info, X } from 'lucide-react';
import { useUiStore, type ToastTone } from '@/stores/uiStore';

const TONE_ICON: Record<ToastTone, typeof CheckCircle2> = {
  success: CheckCircle2,
  error: AlertCircle,
  info: Info,
};

const TONE_STYLES: Record<ToastTone, string> = {
  success: 'bg-success-container border-outline text-on-success-container',
  error: 'bg-error-container border-error text-on-error-container',
  info: 'bg-surface-card border-2 border-primary text-on-surface',
};

export function ToastViewport() {
  const toasts = useUiStore((s) => s.toasts);
  const dismissToast = useUiStore((s) => s.dismissToast);

  return (
    <ToastPrimitive.Provider swipeDirection="left" duration={8000}>
      {toasts.map((toast) => {
        const Icon = TONE_ICON[toast.tone];
        return (
          <ToastPrimitive.Root
            key={toast.id}
            open
            onOpenChange={(open) => {
              if (!open) dismissToast(toast.id);
            }}
            className={`border rounded-lg shadow-elevated p-4 flex items-start justify-between gap-3 ${TONE_STYLES[toast.tone]}`}
          >
            <div className="flex items-start gap-2.5 min-w-0">
              {toast.tone === 'info' ? (
                <img
                  src="/app-logo.png"
                  alt="تطبيقي"
                  className="w-7 h-7 rounded-md object-cover border border-outline-subtle bg-surface-card shrink-0"
                />
              ) : (
                <Icon className="w-5 h-5 shrink-0 mt-0.5" aria-hidden="true" />
              )}
              <div className="flex flex-col gap-0.5 min-w-0">
                <ToastPrimitive.Title className="font-title text-title-sm">
                  {toast.title}
                </ToastPrimitive.Title>
                {toast.description ? (
                  <ToastPrimitive.Description className="font-body text-body-sm opacity-90">
                    {toast.description}
                  </ToastPrimitive.Description>
                ) : null}
              </div>
            </div>
            <ToastPrimitive.Close asChild>
              <button
                type="button"
                aria-label="إغلاق التنبيه"
                className="p-1 rounded-sm hover:bg-surface/40 cursor-pointer"
              >
                <X className="w-4 h-4" aria-hidden="true" />
              </button>
            </ToastPrimitive.Close>
          </ToastPrimitive.Root>
        );
      })}
      <ToastPrimitive.Viewport className="fixed bottom-4 start-4 z-[60] flex flex-col gap-2 w-80 max-w-[calc(100vw-2rem)] outline-none" />
    </ToastPrimitive.Provider>
  );
}
