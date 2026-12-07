import { useInfiniteQuery } from '@tanstack/react-query';
import { ReceiptText, Search, Store } from 'lucide-react-native';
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
import { fetchAdminOrdersApi } from '@/api/managementApi';
import { AppBadge } from '@/components/ui/AppBadge';
import { AppImage } from '@/components/ui/AppImage';
import { AppInput } from '@/components/ui/AppInput';
import { DropdownSelect } from '@/components/ui/DropdownSelect';
import { EmptyState, ErrorState, SkeletonBox } from '@/components/ui/StateViews';
import { extractErrorMessage } from '@/lib/api';
import { formatCurrency, formatDateTime, formatNumber } from '@/lib/format';
import {
  ORDER_STATUS_DISPLAY,
  ORDER_STATUS_FILTER_OPTIONS,
} from '@/lib/orderStatusDisplay';
import { queryKeys } from '@/lib/queryKeys';
import { useBrandTheme } from '@/theme/BrandThemeProvider';
import type { OrderStatus, OrderSummary } from '@/types/storefront';

export default function AdminOrdersScreen() {
  const palette = useBrandTheme();
  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState<OrderStatus | 'all'>('all');
  const [selectedTenantId, setSelectedTenantId] = useState<number | null>(null);

  const queryParams = useMemo(
    () => ({
      search: search.trim() || undefined,
      tenant_id: selectedTenantId ?? undefined,
      status: statusFilter !== 'all' ? statusFilter : undefined,
    }),
    [search, selectedTenantId, statusFilter],
  );

  const ordersQuery = useInfiniteQuery({
    queryKey: queryKeys.admin.orders(queryParams),
    initialPageParam: 1,
    queryFn: ({ pageParam }) => fetchAdminOrdersApi({ ...queryParams, page: pageParam }),
    getNextPageParam: (last) =>
      last.meta && last.meta.current_page < last.meta.last_page
        ? last.meta.current_page + 1
        : undefined,
  });

  const orders = useMemo(
    () => ordersQuery.data?.pages.flatMap((p) => p.data) ?? [],
    [ordersQuery.data],
  );
  const storeStats = ordersQuery.data?.pages[0]?.meta?.store_stats ?? [];

  const renderOrder = ({ item }: { item: OrderSummary }) => {
    const st = ORDER_STATUS_DISPLAY[item.status];
    return (
      <View className="mb-3 rounded-xl border border-outline-subtle bg-surface-card p-4 gap-2">
        <View className="flex-row items-center justify-between">
          <AppBadge
            label={st.label}
            badgeClassName={st.badgeClassName}
            textClassName={st.textClassName}
          />
          <Text className="font-headline text-sm text-on-surface">#{item.order_number}</Text>
        </View>
        <View className="flex-row items-center justify-between">
          <Text className="font-headline text-sm text-primary">{formatCurrency(item.total)}</Text>
          <Text className="font-body text-xs text-on-surface-muted">
            {item.customer_name} {item.tenant_name ? `• ${item.tenant_name}` : ''}
          </Text>
        </View>
        <Text className="font-body text-[11px] text-on-surface-subtle text-right">
          {formatDateTime(item.placed_at)}
          {item.items_count !== undefined ? ` • ${formatNumber(item.items_count)} منتج` : ''}
        </Text>
      </View>
    );
  };

  return (
    <SafeAreaView className="flex-1 bg-surface" edges={['top']}>
      <View className="border-b border-outline-subtle bg-surface-card px-4 py-3 flex-row items-center justify-between">
        <AppBadge label="قراءة فقط" tone="neutral" />
        <Text className="font-headline text-lg text-on-surface">الطلبات على مستوى المنصة</Text>
      </View>

      <View className="gap-3 px-4 pt-3 pb-2">
        <AppInput
          placeholder="ابحث برقم الطلب أو اسم العميل..."
          value={search}
          onChangeText={setSearch}
          leadingIcon={<Search size={18} color={palette.onSurfaceSubtle} />}
        />
        <DropdownSelect
          title="تصفية حسب حالة الطلب"
          value={statusFilter}
          options={ORDER_STATUS_FILTER_OPTIONS}
          onSelect={setStatusFilter}
        />
      </View>

      {ordersQuery.isLoading ? (
        <View className="px-4 gap-3 pt-2">
          <SkeletonBox className="h-24 rounded-xl" />
          <SkeletonBox className="h-24 rounded-xl" />
        </View>
      ) : ordersQuery.isError ? (
        <View className="px-4 pt-4">
          <ErrorState
            description={extractErrorMessage(ordersQuery.error)}
            onAction={() => void ordersQuery.refetch()}
          />
        </View>
      ) : (
        <FlatList
          data={orders}
          keyExtractor={(item) => String(item.id)}
          renderItem={renderOrder}
          contentContainerStyle={{ paddingHorizontal: 16, paddingBottom: 40, paddingTop: 6 }}
          ListHeaderComponent={
            storeStats.length > 0 ? (
              <View className="mb-3 gap-2">
                <View className="flex-row items-center justify-between">
                  {selectedTenantId !== null ? (
                    <Pressable onPress={() => setSelectedTenantId(null)}>
                      <Text className="font-label text-xs text-primary">عرض كل المتاجر</Text>
                    </Pressable>
                  ) : (
                    <View />
                  )}
                  <View className="flex-row items-center gap-1.5">
                    <Text className="font-headline text-sm text-on-surface">
                      إحصائية الطلبات لكل متجر
                    </Text>
                    <ReceiptText size={15} color={palette.primary} />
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
                        className="rounded-xl border border-outline-subtle bg-surface-card p-3 min-w-[165px] gap-2"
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
                        <View className="flex-row items-center justify-between gap-2">
                          <Text className="font-body text-[11px] text-on-surface-muted">
                            الشهر:{' '}
                            <Text className="font-headline text-primary">
                              {formatNumber(stat.month_orders_count)}
                            </Text>
                          </Text>
                          <Text className="font-body text-[11px] text-on-surface-muted">
                            اليوم:{' '}
                            <Text className="font-headline text-on-surface">
                              {formatNumber(stat.today_orders_count)}
                            </Text>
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
            if (ordersQuery.hasNextPage && !ordersQuery.isFetchingNextPage) {
              void ordersQuery.fetchNextPage();
            }
          }}
          onEndReachedThreshold={0.4}
          refreshControl={
            <RefreshControl
              refreshing={ordersQuery.isRefetching}
              onRefresh={() => void ordersQuery.refetch()}
              tintColor={palette.primary}
            />
          }
          ListEmptyComponent={<EmptyState title="لا توجد طلبات مطابقة" />}
          ListFooterComponent={
            ordersQuery.isFetchingNextPage ? (
              <ActivityIndicator className="py-4" color={palette.primary} />
            ) : undefined
          }
        />
      )}
    </SafeAreaView>
  );
}
