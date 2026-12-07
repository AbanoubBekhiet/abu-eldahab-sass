import { useInfiniteQuery } from '@tanstack/react-query';
import { useRouter } from 'expo-router';
import { useMemo } from 'react';
import { ActivityIndicator, FlatList, RefreshControl, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { fetchAdminAuditLogsApi } from '@/api/managementApi';
import { AppBadge } from '@/components/ui/AppBadge';
import { ScreenHeader } from '@/components/ui/ScreenHeader';
import { EmptyState, ErrorState, SkeletonBox } from '@/components/ui/StateViews';
import { extractErrorMessage } from '@/lib/api';
import { formatDateTime } from '@/lib/format';
import { queryKeys } from '@/lib/queryKeys';
import { useBrandTheme } from '@/theme/BrandThemeProvider';
import type { AuditLogItem } from '@/types/storefront';

export default function AdminAuditLogsScreen() {
  const router = useRouter();
  const palette = useBrandTheme();

  const logsQuery = useInfiniteQuery({
    queryKey: queryKeys.admin.auditLogs(),
    initialPageParam: 1,
    queryFn: ({ pageParam }) => fetchAdminAuditLogsApi({ page: pageParam }),
    getNextPageParam: (last) =>
      last.meta && last.meta.current_page < last.meta.last_page
        ? last.meta.current_page + 1
        : undefined,
  });

  const logs = useMemo(
    () => logsQuery.data?.pages.flatMap((p) => p.data) ?? [],
    [logsQuery.data],
  );

  const renderLog = ({ item }: { item: AuditLogItem }) => (
    <View className="mb-3 rounded-xl border border-outline-subtle bg-surface-card p-4 gap-1.5">
      <View className="flex-row items-center justify-between gap-2">
        <Text className="font-body text-[11px] text-on-surface-subtle">
          {formatDateTime(item.created_at)}
        </Text>
        <AppBadge label={item.action} tone="info" />
      </View>
      <Text className="font-title text-xs text-on-surface text-right">
        المنفذ: {item.actor?.name ?? 'النظام'}
        {item.tenant ? ` • ${item.tenant.app_name}` : ''}
      </Text>
      {item.impersonator ? (
        <Text className="font-body text-[11px] text-on-warning-container text-right">
          منتحِل: {item.impersonator.name}
        </Text>
      ) : null}
    </View>
  );

  return (
    <SafeAreaView className="flex-1 bg-surface" edges={['bottom']}>
      <ScreenHeader
        title="سجل التدقيق"
        subtitle="جميع الحركات المسجلة على المنصة"
        onBack={() =>
          router.canGoBack() ? router.back() : router.replace('/(admin)/(tabs)/settings')
        }
      />
      {logsQuery.isLoading ? (
        <View className="p-4 gap-3">
          <SkeletonBox className="h-20 rounded-xl" />
          <SkeletonBox className="h-20 rounded-xl" />
        </View>
      ) : logsQuery.isError ? (
        <View className="p-4">
          <ErrorState
            description={extractErrorMessage(logsQuery.error)}
            onAction={() => void logsQuery.refetch()}
          />
        </View>
      ) : (
        <FlatList
          data={logs}
          keyExtractor={(item) => String(item.id)}
          renderItem={renderLog}
          contentContainerStyle={{ padding: 16, paddingBottom: 40 }}
          onEndReached={() => {
            if (logsQuery.hasNextPage && !logsQuery.isFetchingNextPage) {
              void logsQuery.fetchNextPage();
            }
          }}
          onEndReachedThreshold={0.4}
          refreshControl={
            <RefreshControl
              refreshing={logsQuery.isRefetching}
              onRefresh={() => void logsQuery.refetch()}
              tintColor={palette.primary}
            />
          }
          ListEmptyComponent={<EmptyState title="لا توجد سجلات" />}
          ListFooterComponent={
            logsQuery.isFetchingNextPage ? (
              <ActivityIndicator className="py-4" color={palette.primary} />
            ) : undefined
          }
        />
      )}
    </SafeAreaView>
  );
}
