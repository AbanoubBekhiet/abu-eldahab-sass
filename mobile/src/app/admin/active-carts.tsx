import { useInfiniteQuery } from '@tanstack/react-query';
import { useRouter } from 'expo-router';
import { ShoppingCart, Store } from 'lucide-react-native';
import { useMemo, useState } from 'react';
import {
  ActivityIndicator,
  FlatList,
  Pressable,
  RefreshControl,
  ScrollView,
  Text,
  View,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { fetchAdminActiveCartsApi } from '@/api/managementApi';
import { AppBadge } from '@/components/ui/AppBadge';
import { AppImage } from '@/components/ui/AppImage';
import { ScreenHeader } from '@/components/ui/ScreenHeader';
import { EmptyState, ErrorState, SkeletonBox } from '@/components/ui/StateViews';
import { extractErrorMessage } from '@/lib/api';
import { formatCurrency, formatDateTime, formatNumber } from '@/lib/format';
import { queryKeys } from '@/lib/queryKeys';
import { useBrandTheme } from '@/theme/BrandThemeProvider';
import type { ActiveCart } from '@/types/storefront';

export default function AdminActiveCartsScreen() {
  const router = useRouter();
  const palette = useBrandTheme();
  const [selectedTenantId, setSelectedTenantId] = useState<number | null>(null);

  const cartsQuery = useInfiniteQuery({
    queryKey: queryKeys.admin.activeCarts({ tenant_id: selectedTenantId ?? undefined }),
    initialPageParam: 1,
    queryFn: ({ pageParam }) =>
      fetchAdminActiveCartsApi({ page: pageParam, tenant_id: selectedTenantId ?? undefined }),
    getNextPageParam: (last) =>
      last.meta && last.meta.current_page < last.meta.last_page
        ? last.meta.current_page + 1
        : undefined,
  });

  const carts = useMemo(
    () => cartsQuery.data?.pages.flatMap((p) => p.data) ?? [],
    [cartsQuery.data],
  );
  const storeStats = cartsQuery.data?.pages[0]?.meta?.store_stats ?? [];

  const renderCart = ({ item }: { item: ActiveCart }) => (
    <View className="mb-3 rounded-xl border border-outline-subtle bg-surface-card p-4 gap-1.5">
      <View className="flex-row items-center justify-between">
        <Text className="font-headline text-sm text-primary">{formatCurrency(item.subtotal)}</Text>
        <Text className="font-headline text-sm text-on-surface">
          {item.customer?.name ?? 'عميل'}
        </Text>
      </View>
      <Text className="font-body text-xs text-on-surface-muted text-right">
        {item.tenant_name ? `${item.tenant_name} • ` : ''}
        {formatNumber(item.items_count)} منتج في السلة
      </Text>
      {item.last_activity_at ? (
        <Text className="font-body text-[11px] text-on-surface-subtle text-right">
          آخر نشاط: {formatDateTime(item.last_activity_at)}
        </Text>
      ) : null}
    </View>
  );

  return (
    <SafeAreaView className="flex-1 bg-surface" edges={['bottom']}>
      <ScreenHeader
        title="السلال النشطة"
        subtitle="متابعة سلال الشراء عبر جميع المتاجر"
        onBack={() =>
          router.canGoBack() ? router.back() : router.replace('/admin/settings')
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
          ListHeaderComponent={
            storeStats.length > 0 ? (
              <View className="mb-4 gap-2">
                <View className="flex-row items-center justify-between">
                  {selectedTenantId !== null ? (
                    <Pressable onPress={() => setSelectedTenantId(null)}>
                      <Text className="font-label text-xs text-primary">عرض الكل</Text>
                    </Pressable>
                  ) : (
                    <View />
                  )}
                  <View className="flex-row items-center gap-1.5">
                    <Text className="font-headline text-sm text-on-surface">
                      السلات النشطة لكل متجر
                    </Text>
                    <ShoppingCart size={15} color={palette.primary} />
                  </View>
                </View>
                <ScrollView
                  horizontal
                  showsHorizontalScrollIndicator={false}
                  contentContainerClassName="gap-2.5"
                >
                  {storeStats.map((stat) => {
                    const active = selectedTenantId === stat.tenant_id;
                    return (
                      <Pressable
                        key={stat.tenant_id}
                        onPress={() =>
                          setSelectedTenantId(active ? null : stat.tenant_id)
                        }
                        style={active ? { borderColor: palette.primary } : undefined}
                        className={`rounded-xl border p-3 min-w-[140px] gap-2 ${
                          active ? 'bg-surface-card' : 'border-outline-subtle bg-surface-card'
                        }`}
                      >
                        <View className="flex-row items-center justify-end gap-2">
                          <Text
                            className="font-title text-xs text-on-surface flex-1 text-right"
                            numberOfLines={1}
                          >
                            {stat.app_name}
                          </Text>
                          <View className="h-6 w-6 rounded-md overflow-hidden border border-outline-subtle bg-surface items-center justify-center">
                            <AppImage
                              uri={stat.logo_thumb_url}
                              fallback={<Store size={12} color={palette.primary} />}
                            />
                          </View>
                        </View>
                        <View className="flex-row items-center justify-between">
                          <AppBadge
                            label={formatNumber(stat.active_carts_count)}
                            tone={stat.active_carts_count > 0 ? 'mint' : 'neutral'}
                          />
                          <Text className="font-body text-[11px] text-on-surface-subtle">
                            سلة نشطة
                          </Text>
                        </View>
                      </Pressable>
                    );
                  })}
                </ScrollView>
              </View>
            ) : undefined
          }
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
          ListEmptyComponent={<EmptyState title="لا توجد سلال نشطة حالياً" />}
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
