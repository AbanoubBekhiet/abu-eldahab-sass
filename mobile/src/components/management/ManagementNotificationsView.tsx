import { CheckCheck } from 'lucide-react-native';
import { RefreshControl, ScrollView, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { AppButton } from '@/components/ui/AppButton';
import { AppLogo } from '@/components/ui/AppLogo';
import { ScreenHeader } from '@/components/ui/ScreenHeader';
import { EmptyState, ErrorState, SkeletonBox } from '@/components/ui/StateViews';
import { extractErrorMessage } from '@/lib/api';
import { formatDateTime } from '@/lib/format';
import { useBrandTheme } from '@/theme/BrandThemeProvider';
import type { StoreNotification } from '@/types/storefront';

interface ManagementNotificationsViewProps {
  title: string;
  subtitle: string;
  notifications: StoreNotification[];
  isLoading: boolean;
  isError: boolean;
  isRefetching: boolean;
  error: unknown;
  isMarkingRead: boolean;
  onRefresh: () => void;
  onMarkAllRead: () => void;
  onBack: () => void;
}

export function ManagementNotificationsView({
  title,
  subtitle,
  notifications,
  isLoading,
  isError,
  isRefetching,
  error,
  isMarkingRead,
  onRefresh,
  onMarkAllRead,
  onBack,
}: ManagementNotificationsViewProps) {
  const palette = useBrandTheme();

  return (
    <SafeAreaView className="flex-1 bg-surface" edges={['bottom']}>
      <ScreenHeader title={title} subtitle={subtitle} onBack={onBack} />

      <ScrollView
        contentContainerClassName="gap-3 px-4 py-4 pb-10"
        refreshControl={
          <RefreshControl
            refreshing={isRefetching}
            onRefresh={onRefresh}
            tintColor={palette.primary}
          />
        }
      >
        {notifications.some((n) => !n.is_read) ? (
          <AppButton
            label="تحديد الكل كمقروء"
            size="sm"
            variant="outline"
            loading={isMarkingRead}
            icon={<CheckCheck size={15} color={palette.primary} />}
            onPress={onMarkAllRead}
          />
        ) : null}

        {isLoading ? (
          <>
            <SkeletonBox className="h-20 rounded-xl" />
            <SkeletonBox className="h-20 rounded-xl" />
          </>
        ) : isError ? (
          <ErrorState description={extractErrorMessage(error)} onAction={onRefresh} />
        ) : notifications.length === 0 ? (
          <EmptyState title="لا توجد إشعارات حالياً" />
        ) : (
          notifications.map((item) => (
            <View
              key={item.id}
              className={[
                'rounded-xl border p-4 gap-1',
                item.is_read
                  ? 'border-outline-subtle bg-surface-card'
                  : 'border-primary bg-ice-surface',
              ].join(' ')}
            >
              <View className="flex-row items-start justify-end gap-2.5">
                <View className="flex-1 gap-1">
                  <View className="flex-row items-center justify-between gap-2">
                    <Text className="font-body text-[11px] text-on-surface-subtle">
                      {formatDateTime(item.created_at)}
                    </Text>
                    <Text className="font-headline text-sm text-on-surface flex-1 text-right">
                      {item.title}
                    </Text>
                  </View>
                  {item.tenant_name ? (
                    <Text className="font-label text-[11px] text-primary text-right">
                      {item.tenant_name}
                    </Text>
                  ) : null}
                  <Text className="font-body text-xs text-on-surface-muted text-right leading-5">
                    {item.body}
                  </Text>
                </View>
                <AppLogo size={36} roundedClassName="rounded-lg" />
              </View>
            </View>
          ))
        )}
      </ScrollView>
    </SafeAreaView>
  );
}
