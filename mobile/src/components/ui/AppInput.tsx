import type { ReactNode } from 'react';
import { Text, TextInput, View, type TextInputProps } from 'react-native';
import { useBrandTheme } from '@/theme/BrandThemeProvider';

interface AppInputProps extends TextInputProps {
  label?: string;
  error?: string;
  hint?: string;
  leadingIcon?: ReactNode;
}

export function AppInput({
  label,
  error,
  hint,
  leadingIcon,
  className = '',
  style,
  ...rest
}: AppInputProps) {
  const palette = useBrandTheme();

  return (
    <View className="w-full gap-1.5">
      {label ? (
        <Text className="font-title text-sm text-on-surface text-right">{label}</Text>
      ) : null}
      <View
        className={[
          'min-h-[46px] flex-row items-center gap-2.5 rounded-md border bg-surface-card px-3.5',
          error ? 'border-error' : 'border-outline-subtle',
        ].join(' ')}
      >
        {leadingIcon ? <View className="shrink-0">{leadingIcon}</View> : null}
        <TextInput
          placeholderTextColor={palette.onSurfaceSubtle}
          textAlign="right"
          accessibilityLabel={label ?? rest.placeholder}
          className={[
            'min-h-[44px] flex-1 py-2 font-body text-sm text-on-surface',
            className,
          ].join(' ')}
          style={[{ writingDirection: 'rtl' }, style]}
          {...rest}
        />
      </View>
      {error ? (
        <Text className="font-body text-xs text-error text-right">{error}</Text>
      ) : hint ? (
        <Text className="font-body text-xs text-on-surface-subtle text-right">{hint}</Text>
      ) : null}
    </View>
  );
}
