import { useInfiniteQuery } from '@tanstack/react-query';
import { Search } from 'lucide-react-native';
import { useMemo, useState } from 'react';
import { ActivityIndicator, FlatList, RefreshControl, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { fetchAdminOrdersApi } from '@/api/managementApi';
import { FilterChipStrip } from '@/components/management/ManagementShared';
import { AppBadge } from '@/components/ui/AppBadge';
import { AppInput } from '@/components/ui/AppInput';
import { EmptyState, ErrorState, SkeletonBox } from '@/components/ui/StateViews';
import { extractErrorMessage } from '@/lib/api';
import { formatCurrency, formatDateTime, formatNumber } from '@/lib/format';
import { ORDER_STATUS_DISPLAY } from '@/lib/orderStatusDisplay';
import { queryKeys } from '@/lib/queryKeys';
import { useBrandTheme } from '@/theme/BrandThemeProvider';
import type { OrderSummary } from '@/types/storefront';

export default function AdminOrdersScreen() {
  const palette = useBrandTheme();
  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState('all');

  const queryParams = useMemo(
    () => ({
      search: search.trim() || undefined,
      status: statusFilter !== 'all' ? statusFilter : undefined,
    }),
    [search, statusFilter],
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
        <FilterChipStrip
          selected={statusFilter}
          onSelect={setStatusFilter}
          items={[
            { value: 'all', label: 'الكل' },
            { value: 'pending', label: 'قيد الانتظار' },
            { value: 'confirmed', label: 'مؤكد' },
            { value: 'preparing', label: 'تجهيز' },
            { value: 'delivered', label: 'تم التوصيل' },
            { value: 'cancelled', label: 'ملغي' },
          ]}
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
