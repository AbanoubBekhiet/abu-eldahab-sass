import { useRouter } from 'expo-router';
import { ChevronRight } from 'lucide-react-native';
import type { ReactNode } from 'react';
import { Pressable, Text, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useBrandTheme } from '@/theme/BrandThemeProvider';

interface ScreenHeaderProps {
  title: string;
  subtitle?: string;
  showBack?: boolean;
  onBack?: () => void;
  rightAction?: ReactNode;
}

export function ScreenHeader({
  title,
  subtitle,
  showBack = true,
  onBack,
  rightAction,
}: ScreenHeaderProps) {
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const palette = useBrandTheme();

  return (
    <View
      style={{ paddingTop: Math.max(insets.top, 8) + 4 }}
      className="border-b border-outline-subtle bg-surface-card px-4 pb-3"
    >
      <View className="flex-row items-center justify-between gap-3">
        {showBack ? (
          <Pressable
            onPress={() =>
              onBack ? onBack() : router.canGoBack() ? router.back() : router.replace('/(tabs)')
            }
            accessibilityRole="button"
            accessibilityLabel="رجوع"
            className="h-[44px] w-[44px] items-center justify-center rounded-full border border-outline-subtle bg-surface"
          >
            <ChevronRight size={22} color={palette.onSurface} strokeWidth={2.2} />
          </Pressable>
        ) : (
          <View className="w-[44px]" />
        )}

        <View className="flex-1 items-end">
          <Text className="font-headline text-base text-on-surface text-right" numberOfLines={1}>
            {title}
          </Text>
          {subtitle ? (
            <Text className="font-body text-xs text-on-surface-muted text-right" numberOfLines={1}>
              {subtitle}
            </Text>
          ) : null}
        </View>

        {rightAction ? rightAction : <View className="w-[44px]" />}
      </View>
    </View>
  );
}
