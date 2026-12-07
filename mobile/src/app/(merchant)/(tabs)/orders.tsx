import { useInfiniteQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { Search } from 'lucide-react-native';
import { useMemo, useState } from 'react';
import {
  ActivityIndicator,
  FlatList,
  Modal,
  Pressable,
  RefreshControl,
  ScrollView,
  Text,
  View,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import {
  fetchMerchantOrderDetailApi,
  fetchMerchantOrdersApi,
  updateMerchantOrderStatusApi,
} from '@/api/managementApi';
import {
  ALL_ORDER_STATUSES,
  DARK_MODAL_BACKDROP_STYLE,
  FilterChipStrip,
} from '@/components/management/ManagementShared';
import { AppBadge } from '@/components/ui/AppBadge';
import { AppButton } from '@/components/ui/AppButton';
import { AppInput } from '@/components/ui/AppInput';
import { EmptyState, ErrorState, SkeletonBox } from '@/components/ui/StateViews';
import { extractErrorMessage } from '@/lib/api';
import { formatCurrency, formatDateTime, formatNumber } from '@/lib/format';
import { ORDER_STATUS_DISPLAY } from '@/lib/orderStatusDisplay';
import { queryKeys } from '@/lib/queryKeys';
import { useSessionStore } from '@/stores/sessionStore';
import { useToastStore } from '@/stores/toastStore';
import { useBrandTheme } from '@/theme/BrandThemeProvider';
import type { OrderStatus, OrderSummary } from '@/types/storefront';

export default function MerchantOrdersScreen() {
  const palette = useBrandTheme();
  const queryClient = useQueryClient();
  const user = useSessionStore((s) => s.user);
  const tenantId = user?.tenant?.id ?? null;
  const showToast = useToastStore((s) => s.showToast);

  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState('pending');
  const [selectedOrderId, setSelectedOrderId] = useState<number | null>(null);
  const [detailOrder, setDetailOrder] = useState<OrderSummary | null>(null);
  const [detailLoading, setDetailLoading] = useState(false);

  const queryParams = useMemo(
    () => ({
      search: search.trim() || undefined,
      status: statusFilter !== 'all' ? statusFilter : undefined,
    }),
    [search, statusFilter],
  );

  const ordersQuery = useInfiniteQuery({
    queryKey: queryKeys.merchant.orders(tenantId, queryParams),
    initialPageParam: 1,
    queryFn: ({ pageParam }) => fetchMerchantOrdersApi({ ...queryParams, page: pageParam }),
    getNextPageParam: (last) =>
      last.meta && last.meta.current_page < last.meta.last_page
        ? last.meta.current_page + 1
        : undefined,
  });

  const orders = useMemo(
    () => ordersQuery.data?.pages.flatMap((p) => p.data) ?? [],
    [ordersQuery.data],
  );

  const statusMutation = useMutation({
    mutationFn: ({ orderId, status }: { orderId: number; status: OrderStatus }) =>
      updateMerchantOrderStatusApi(orderId, { status }),
    onSuccess: (updated) => {
      void queryClient.invalidateQueries({ queryKey: ['merchant', 'orders'] });
      void queryClient.invalidateQueries({ queryKey: queryKeys.merchant.overview(tenantId) });
      if (detailOrder?.id === updated.id) {
        setDetailOrder(updated);
      }
      showToast(`تم تحديث حالة الطلب #${updated.order_number}`, 'success');
    },
    onError: (err) => {
      showToast(extractErrorMessage(err, 'تعذر تحديث حالة الطلب.'), 'error');
    },
  });

  const openDetail = async (order: OrderSummary) => {
    setSelectedOrderId(order.id);
    setDetailOrder(order);
    setDetailLoading(true);
    try {
      const full = await fetchMerchantOrderDetailApi(order.id);
      setDetailOrder(full);
    } catch {
      // Keep summary fallback
    } finally {
      setDetailLoading(false);
    }
  };

  const renderOrder = ({ item }: { item: OrderSummary }) => {
    const currentDisplay = ORDER_STATUS_DISPLAY[item.status];
    return (
      <View className="mb-3 rounded-xl border border-outline-subtle bg-surface-card p-4 gap-3">
        <Pressable onPress={() => void openDetail(item)} className="gap-1.5">
          <View className="flex-row items-center justify-between">
            <AppBadge
              label={currentDisplay.label}
              badgeClassName={currentDisplay.badgeClassName}
              textClassName={currentDisplay.textClassName}
            />
            <Text className="font-headline text-sm text-on-surface">#{item.order_number}</Text>
          </View>
          <View className="flex-row items-center justify-between">
            <Text className="font-headline text-sm text-primary">{formatCurrency(item.total)}</Text>
            <Text className="font-body text-xs text-on-surface-muted">
              {item.customer_name} • {item.customer_phone}
            </Text>
          </View>
          <Text className="font-body text-[11px] text-on-surface-subtle text-right">
            {formatDateTime(item.placed_at)}
            {item.items_count !== undefined ? ` • ${formatNumber(item.items_count)} منتج` : ''}
          </Text>
        </Pressable>

        {/* Inline instant status update pills */}
        <ScrollView horizontal showsHorizontalScrollIndicator={false}>
          <View className="flex-row gap-1.5 pt-1">
            {ALL_ORDER_STATUSES.map((st) => {
              const info = ORDER_STATUS_DISPLAY[st];
              const isActive = item.status === st;
              return (
                <Pressable
                  key={st}
                  disabled={statusMutation.isPending || isActive}
                  onPress={() => statusMutation.mutate({ orderId: item.id, status: st })}
                  className={[
                    'rounded-full border px-2.5 py-1',
                    isActive ? info.badgeClassName : 'border-outline-subtle bg-surface',
                  ].join(' ')}
                >
                  <Text
                    className={[
                      'font-label text-[11px]',
                      isActive ? info.textClassName : 'text-on-surface-muted',
                    ].join(' ')}
                  >
                    {info.label}
                  </Text>
                </Pressable>
              );
            })}
          </View>
        </ScrollView>
      </View>
    );
  };

  return (
    <SafeAreaView className="flex-1 bg-surface" edges={['top']}>
      <View className="border-b border-outline-subtle bg-surface-card px-4 py-3">
        <Text className="font-headline text-lg text-on-surface text-right">إدارة الطلبات</Text>
      </View>

      <View className="gap-3 px-4 pt-3 pb-2">
        <AppInput
          placeholder="ابحث برقم الطلب أو اسم العميل أو الهاتف..."
          value={search}
          onChangeText={setSearch}
          leadingIcon={<Search size={18} color={palette.onSurfaceSubtle} />}
        />
        <FilterChipStrip
          selected={statusFilter}
          onSelect={setStatusFilter}
          items={[
            { value: 'pending', label: 'قيد الانتظار' },
            { value: 'all', label: 'الكل' },
            { value: 'confirmed', label: 'مؤكد' },
            { value: 'preparing', label: 'تجهيز' },
            { value: 'out_for_delivery', label: 'التوصيل' },
            { value: 'delivered', label: 'تم التوصيل' },
            { value: 'cancelled', label: 'ملغي' },
          ]}
        />
      </View>

      {ordersQuery.isLoading ? (
        <View className="px-4 gap-3 pt-2">
          <SkeletonBox className="h-28 rounded-xl" />
          <SkeletonBox className="h-28 rounded-xl" />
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

      {/* Order Detail Modal */}
      <Modal
        visible={selectedOrderId !== null}
        transparent
        animationType="slide"
        onRequestClose={() => setSelectedOrderId(null)}
      >
        <Pressable
          onPress={() => setSelectedOrderId(null)}
          style={DARK_MODAL_BACKDROP_STYLE}
          className="flex-1 justify-end"
        >
          <Pressable
            onPress={(e) => e.stopPropagation()}
            className="max-h-[85%] rounded-t-2xl border-t border-outline-subtle bg-surface-card p-5"
          >
            <ScrollView contentContainerClassName="gap-3">
              {detailOrder ? (
                <>
                  <Text className="font-headline text-base text-on-surface text-right">
                    تفاصيل الطلب #{detailOrder.order_number}
                  </Text>
                  <Text className="font-body text-xs text-on-surface-muted text-right">
                    العميل: {detailOrder.customer_name} • {detailOrder.customer_phone}
                  </Text>
                  {detailOrder.shipping_address ? (
                    <Text className="font-body text-xs text-on-surface text-right">
                      العنوان: {detailOrder.shipping_address.area} -{' '}
                      {detailOrder.shipping_address.street}
                    </Text>
                  ) : null}
                  {detailLoading ? (
                    <ActivityIndicator className="py-3" color={palette.primary} />
                  ) : (
                    detailOrder.items?.map((entry) => (
                      <View
                        key={entry.id}
                        className="flex-row items-center justify-between border-t border-outline-subtle pt-2"
                      >
                        <Text className="font-headline text-xs text-primary">
                          {formatCurrency(entry.line_total)}
                        </Text>
                        <Text className="font-body text-xs text-on-surface text-right">
                          {entry.name} × {formatNumber(entry.quantity)}
                        </Text>
                      </View>
                    ))
                  )}
                  <View className="flex-row items-center justify-between border-t border-outline-subtle pt-2">
                    <Text className="font-headline text-base text-primary">
                      {formatCurrency(detailOrder.total)}
                    </Text>
                    <Text className="font-title text-sm text-on-surface">الإجمالي (دفع عند الاستلام)</Text>
                  </View>
                </>
              ) : null}
              <AppButton
                label="إغلاق"
                variant="outline"
                onPress={() => setSelectedOrderId(null)}
                fullWidth
              />
            </ScrollView>
          </Pressable>
        </Pressable>
      </Modal>
    </SafeAreaView>
  );
}
