import { CheckCircle2, Info, X, XCircle } from 'lucide-react-native';
import { Pressable, Text, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { AppLogo } from '@/components/ui/AppLogo';
import { useToastStore, type ToastTone } from '@/stores/toastStore';
import { useBrandTheme } from '@/theme/BrandThemeProvider';

const TONE_BOX: Record<ToastTone, { bg: string; text: string }> = {
  info: { bg: 'bg-primary border-primary', text: 'text-on-primary' },
  success: { bg: 'bg-success-container border-outline', text: 'text-on-success-container' },
  warning: { bg: 'bg-warning-container border-warning-container', text: 'text-on-warning-container' },
  error: { bg: 'bg-error border-error', text: 'text-on-error' },
};

export function ToastBanner() {
  const insets = useSafeAreaInsets();
  const toasts = useToastStore((s) => s.toasts);
  const dismissToast = useToastStore((s) => s.dismissToast);
  const palette = useBrandTheme();

  if (toasts.length === 0) return null;

  return (
    <View
      pointerEvents="box-none"
      style={{ top: insets.top + 8 }}
      className="absolute inset-x-4 z-50 gap-2"
    >
      {toasts.map((toast) => {
        const style = TONE_BOX[toast.tone];
        const iconColor =
          toast.tone === 'success'
            ? palette.onSuccessContainer
            : toast.tone === 'warning'
              ? palette.onWarningContainer
              : toast.tone === 'error'
                ? palette.onError
                : palette.onPrimary;

        return (
          <View
            key={toast.id}
            accessibilityLiveRegion="polite"
            className={[
              'flex-row items-center justify-between gap-2 rounded-lg border px-3.5 py-3 shadow-sm',
              style.bg,
            ].join(' ')}
          >
            <View className="flex-row flex-1 items-center gap-2">
              {toast.tone === 'success' ? (
                <CheckCircle2 size={18} color={iconColor} />
              ) : toast.tone === 'error' ? (
                <XCircle size={18} color={iconColor} />
              ) : toast.tone === 'info' ? (
                <AppLogo size={26} roundedClassName="rounded-md" />
              ) : (
                <Info size={18} color={iconColor} />
              )}
              <Text className={['flex-1 font-bodyMedium text-xs text-right', style.text].join(' ')}>
                {toast.message}
              </Text>
            </View>
            <Pressable
              onPress={() => dismissToast(toast.id)}
              accessibilityRole="button"
              accessibilityLabel="إغلاق الإشعار"
              hitSlop={8}
              className="h-8 w-8 items-center justify-center"
            >
              <X size={16} color={iconColor} />
            </Pressable>
          </View>
        );
      })}
    </View>
  );
}
