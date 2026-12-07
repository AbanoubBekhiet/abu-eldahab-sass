import { useInfiniteQuery } from '@tanstack/react-query';
import { useRouter } from 'expo-router';
import { useMemo } from 'react';
import { ActivityIndicator, FlatList, RefreshControl, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { fetchMerchantActiveCartsApi } from '@/api/managementApi';
import { ScreenHeader } from '@/components/ui/ScreenHeader';
import { EmptyState, ErrorState, SkeletonBox } from '@/components/ui/StateViews';
import { extractErrorMessage } from '@/lib/api';
import { formatCurrency, formatDateTime, formatNumber } from '@/lib/format';
import { queryKeys } from '@/lib/queryKeys';
import { useSessionStore } from '@/stores/sessionStore';
import { useBrandTheme } from '@/theme/BrandThemeProvider';
import type { ActiveCart } from '@/types/storefront';

export default function MerchantActiveCartsScreen() {
  const router = useRouter();
  const palette = useBrandTheme();
  const user = useSessionStore((s) => s.user);
  const tenantId = user?.tenant?.id ?? null;

  const cartsQuery = useInfiniteQuery({
    queryKey: queryKeys.merchant.activeCarts(tenantId),
    initialPageParam: 1,
    queryFn: ({ pageParam }) => fetchMerchantActiveCartsApi({ page: pageParam }),
    getNextPageParam: (last) =>
      last.meta && last.meta.current_page < last.meta.last_page
        ? last.meta.current_page + 1
        : undefined,
  });

  const carts = useMemo(
    () => cartsQuery.data?.pages.flatMap((p) => p.data) ?? [],
    [cartsQuery.data],
  );

  const renderCart = ({ item }: { item: ActiveCart }) => (
    <View className="mb-3 rounded-xl border border-outline-subtle bg-surface-card p-4 gap-1.5">
      <View className="flex-row items-center justify-between">
        <Text className="font-headline text-sm text-primary">{formatCurrency(item.subtotal)}</Text>
        <Text className="font-headline text-sm text-on-surface">
          {item.customer?.name ?? 'عميل'}
        </Text>
      </View>
      <Text className="font-body text-xs text-on-surface-muted text-right">
        {item.customer?.phone ? `${item.customer.phone} • ` : ''}
        {formatNumber(item.items_count)} منتج في السلة
      </Text>
      {item.last_activity_at ? (
        <Text className="font-body text-[11px] text-on-surface-subtle text-right">
          آخر تحديث: {formatDateTime(item.last_activity_at)}
        </Text>
      ) : null}
    </View>
  );

  return (
    <SafeAreaView className="flex-1 bg-surface" edges={['bottom']}>
      <ScreenHeader
        title="السلال النشطة"
        subtitle="العملاء الذين لديهم منتجات في السلة حالياً"
        onBack={() =>
          router.canGoBack() ? router.back() : router.replace('/(merchant)/(tabs)/more')
        }
      />
      {cartsQuery.isLoading ? (
        <View className="p-4 gap-3">
          <SkeletonBox className="h-24 rounded-xl" />
          <SkeletonBox className="h-24 rounded-xl" />
        </View>
      ) : cartsQuery.isError ? (
        <View className="p-4">
          <ErrorState
            description={extractErrorMessage(cartsQuery.error)}
            onAction={() => void cartsQuery.refetch()}
          />
        </View>
      ) : (
        <FlatList
          data={carts}
          keyExtractor={(item) => String(item.id)}
          renderItem={renderCart}
          contentContainerStyle={{ padding: 16, paddingBottom: 40 }}
          onEndReached={() => {
            if (cartsQuery.hasNextPage && !cartsQuery.isFetchingNextPage) {
              void cartsQuery.fetchNextPage();
            }
          }}
          onEndReachedThreshold={0.4}
          refreshControl={
            <RefreshControl
              refreshing={cartsQuery.isRefetching}
              onRefresh={() => void cartsQuery.refetch()}
              tintColor={palette.primary}
            />
          }
          ListEmptyComponent={<EmptyState title="لا توجد سلال نشطة" />}
          ListFooterComponent={
            cartsQuery.isFetchingNextPage ? (
              <ActivityIndicator className="py-4" color={palette.primary} />
            ) : undefined
          }
        />
      )}
    </SafeAreaView>
  );
}
