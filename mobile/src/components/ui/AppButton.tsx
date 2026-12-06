import type { ReactNode } from 'react';
import { ActivityIndicator, Pressable, Text, View } from 'react-native';
import { useBrandTheme } from '@/theme/BrandThemeProvider';

export type AppButtonVariant =
  | 'primary'
  | 'secondary'
  | 'mint'
  | 'outline'
  | 'danger'
  | 'ghost';

interface AppButtonProps {
  label: string;
  onPress: () => void;
  variant?: AppButtonVariant;
  disabled?: boolean;
  loading?: boolean;
  icon?: ReactNode;
  fullWidth?: boolean;
  size?: 'md' | 'sm';
  accessibilityLabel?: string;
}

const VARIANT_CLASSES: Record<AppButtonVariant, { container: string; text: string }> = {
  primary: {
    container: 'bg-primary active:bg-primary-hover border border-primary',
    text: 'text-on-primary',
  },
  secondary: {
    container: 'bg-secondary border border-secondary',
    text: 'text-on-secondary',
  },
  mint: {
    container: 'bg-mint-surface border border-outline',
    text: 'text-on-mint-surface',
  },
  outline: {
    container: 'bg-surface-card border border-outline-subtle',
    text: 'text-on-surface',
  },
  danger: {
    container: 'bg-error border border-error',
    text: 'text-on-error',
  },
  ghost: {
    container: 'bg-transparent border border-transparent',
    text: 'text-primary',
  },
};

export function AppButton({
  label,
  onPress,
  variant = 'primary',
  disabled = false,
  loading = false,
  icon,
  fullWidth = false,
  size = 'md',
  accessibilityLabel,
}: AppButtonProps) {
  const palette = useBrandTheme();
  const styles = VARIANT_CLASSES[variant];
  const isDisabled = disabled || loading;

  const spinnerColor =
    variant === 'primary'
      ? palette.onPrimary
      : variant === 'secondary'
        ? palette.onSecondary
        : variant === 'danger'
          ? palette.onError
          : variant === 'mint'
            ? palette.onMintSurface
            : palette.primary;

  return (
    <Pressable
      onPress={onPress}
      disabled={isDisabled}
      accessibilityRole="button"
      accessibilityLabel={accessibilityLabel ?? label}
      accessibilityState={{ disabled: isDisabled, busy: loading }}
      className={[
        'min-h-[44px] flex-row items-center justify-center gap-2 rounded-md px-4',
        size === 'sm' ? 'py-2' : 'py-3',
        fullWidth ? 'w-full' : '',
        styles.container,
        isDisabled ? 'opacity-50' : '',
      ].join(' ')}
    >
      {loading ? (
        <ActivityIndicator size="small" color={spinnerColor} />
      ) : (
        <>
          {icon ? <View>{icon}</View> : null}
          <Text
            className={['font-label text-center text-sm', styles.text].join(' ')}
            numberOfLines={1}
          >
            {label}
          </Text>
        </>
      )}
    </Pressable>
  );
}
