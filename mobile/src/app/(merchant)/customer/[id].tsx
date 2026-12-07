import { useInfiniteQuery, useQuery } from '@tanstack/react-query';
import { useLocalSearchParams, useRouter } from 'expo-router';
import { ChevronDown, ChevronUp, MapPin, Phone } from 'lucide-react-native';
import { useMemo, useState } from 'react';
import {
  ActivityIndicator,
  FlatList,
  Pressable,
  RefreshControl,
  Text,
  View,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import {
  fetchMerchantCustomerDetailApi,
  fetchMerchantCustomerOrdersApi,
} from '@/api/managementApi';
import {
  CustomerContactActions,
  OrderOrCartItemCard,
} from '@/components/management/CustomerActionRow';
import { AppBadge } from '@/components/ui/AppBadge';
import { ScreenHeader } from '@/components/ui/ScreenHeader';
import { EmptyState, ErrorState, SkeletonBox } from '@/components/ui/StateViews';
import { extractErrorMessage } from '@/lib/api';
import { formatCurrency, formatDateTime, formatNumber } from '@/lib/format';
import { ORDER_STATUS_DISPLAY } from '@/lib/orderStatusDisplay';
import { queryKeys } from '@/lib/queryKeys';
import { useSessionStore } from '@/stores/sessionStore';
import { useBrandTheme } from '@/theme/BrandThemeProvider';
import type { OrderSummary } from '@/types/storefront';

export default function MerchantCustomerDetailScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const customerId = Number(id);
  const router = useRouter();
  const palette = useBrandTheme();
  const user = useSessionStore((s) => s.user);
  const tenantId = user?.tenant?.id ?? null;

  const [expandedOrderId, setExpandedOrderId] = useState<number | null>(null);

  const detailQuery = useQuery({
    queryKey: queryKeys.merchant.customer(tenantId, Number.isFinite(customerId) ? customerId : 'none'),
    queryFn: () => fetchMerchantCustomerDetailApi(customerId),
    enabled: Number.isFinite(customerId) && customerId > 0,
  });

  const ordersQuery = useInfiniteQuery({
    queryKey: queryKeys.merchant.customerOrders(
      tenantId,
      Number.isFinite(customerId) ? customerId : 'none',
    ),
    initialPageParam: 1,
    queryFn: ({ pageParam }) =>
      fetchMerchantCustomerOrdersApi(customerId, { page: pageParam, per_page: 10 }),
    getNextPageParam: (last) =>
      last.meta && last.meta.current_page < last.meta.last_page
        ? last.meta.current_page + 1
        : undefined,
    enabled: Number.isFinite(customerId) && customerId > 0,
  });

  const orders = useMemo(
    () => ordersQuery.data?.pages.flatMap((p) => p.data) ?? [],
    [ordersQuery.data],
  );

  const detail = detailQuery.data;
  const primaryAddress = detail?.addresses?.[0] ?? null;
  const addressText = primaryAddress
    ? [primaryAddress.area, primaryAddress.street, primaryAddress.landmark]
        .filter(Boolean)
        .join(' - ')
    : null;

  const renderOrder = ({ item }: { item: OrderSummary }) => {
    const st = ORDER_STATUS_DISPLAY[item.status];
    const isExpanded = expandedOrderId === item.id;

    return (
      <View className="mb-3 rounded-xl border border-outline-subtle bg-surface-card overflow-hidden">
        <Pressable
          onPress={() => setExpandedOrderId(isExpanded ? null : item.id)}
          className="p-4 gap-2"
        >
          <View className="flex-row items-center justify-between gap-2">
            <View className="flex-row items-center gap-2">
              {isExpanded ? (
                <ChevronUp size={18} color={palette.primary} />
              ) : (
                <ChevronDown size={18} color={palette.onSurfaceSubtle} />
              )}
              <AppBadge
                label={st.label}
                badgeClassName={st.badgeClassName}
                textClassName={st.textClassName}
              />
            </View>
            <Text className="font-headline text-sm text-on-surface">#{item.order_number}</Text>
          </View>

          <View className="flex-row items-center justify-between">
            <Text className="font-headline text-sm text-primary">{formatCurrency(item.total)}</Text>
            <Text className="font-body text-xs text-on-surface-muted">
              {formatDateTime(item.placed_at)}
              {item.items_count !== undefined ? ` • ${formatNumber(item.items_count)} منتج` : ''}
            </Text>
          </View>
        </Pressable>

        {isExpanded ? (
          <View className="border-t border-outline-subtle bg-surface p-3.5 gap-3">
            {item.shipping_address ? (
              <View className="flex-row items-center justify-end gap-1.5">
                <Text className="font-body text-xs text-on-surface-muted text-right flex-1">
                  {[item.shipping_address.area, item.shipping_address.street]
                    .filter(Boolean)
                    .join(' - ')}
                </Text>
                <MapPin size={14} color={palette.primary} />
              </View>
            ) : null}

            {item.notes ? (
              <Text className="font-body text-xs text-on-ice-surface bg-ice-surface rounded-md px-3 py-2 text-right">
                ملاحظات: {item.notes}
              </Text>
            ) : null}

            {item.items && item.items.length > 0 ? (
              <View className="gap-2">
                {item.items.map((entry) => (
                  <OrderOrCartItemCard
                    key={entry.id}
                    name={entry.name}
                    variantLabel={entry.variant_label}
                    imageUrl={entry.image_url}
                    quantity={entry.quantity}
                    unitPrice={entry.unit_price}
                    lineTotal={entry.line_total}
                  />
                ))}
              </View>
            ) : null}

            <View className="border-t border-outline-subtle pt-2.5 gap-1">
              <View className="flex-row items-center justify-between">
                <Text className="font-body text-xs text-on-surface">
                  {formatCurrency(item.subtotal)}
                </Text>
                <Text className="font-body text-xs text-on-surface-muted">المجموع الفرعي</Text>
              </View>
              <View className="flex-row items-center justify-between">
                <Text className="font-body text-xs text-on-surface">
                  {formatCurrency(item.delivery_fee)}
                </Text>
                <Text className="font-body text-xs text-on-surface-muted">رسوم التوصيل</Text>
              </View>
              <View className="flex-row items-center justify-between">
                <Text className="font-headline text-sm text-primary">
                  {formatCurrency(item.total)}
                </Text>
                <Text className="font-title text-xs text-on-surface">الإجمالي النهائي</Text>
              </View>
            </View>
          </View>
        ) : null}
      </View>
    );
  };

  return (
    <SafeAreaView className="flex-1 bg-surface" edges={['bottom']}>
      <ScreenHeader
        title={detail ? `بروفايل ${detail.customer.name}` : 'بروفايل العميل'}
        subtitle="بيانات التواصل والموقع وسجل الطلبات"
        onBack={() =>
          router.canGoBack() ? router.back() : router.replace('/(merchant)/customers')
        }
      />

      {detailQuery.isLoading ? (
        <View className="p-4 gap-3">
          <SkeletonBox className="h-36 rounded-xl" />
          <SkeletonBox className="h-28 rounded-xl" />
        </View>
      ) : detailQuery.isError || !detail ? (
        <View className="p-4">
          <ErrorState
            description={extractErrorMessage(detailQuery.error)}
            onAction={() => void detailQuery.refetch()}
          />
        </View>
      ) : (
        <FlatList
          data={orders}
          keyExtractor={(item) => String(item.id)}
          renderItem={renderOrder}
          contentContainerStyle={{ padding: 16, paddingBottom: 40 }}
          onEndReached={() => {
            if (ordersQuery.hasNextPage && !ordersQuery.isFetchingNextPage) {
              void ordersQuery.fetchNextPage();
            }
          }}
          onEndReachedThreshold={0.4}
          refreshControl={
            <RefreshControl
              refreshing={ordersQuery.isRefetching}
              onRefresh={() => {
                void detailQuery.refetch();
                void ordersQuery.refetch();
              }}
              tintColor={palette.primary}
            />
          }
          ListHeaderComponent={
            <View className="gap-3 mb-4">
              <View className="rounded-xl border border-outline-subtle bg-surface-card p-4 gap-3">
                <View className="flex-row items-center justify-between">
                  <AppBadge
                    label={detail.customer.status === 'active' ? 'نشط' : 'موقوف'}
                    tone={detail.customer.status === 'active' ? 'success' : 'danger'}
                  />
                  <Text className="font-headline text-base text-on-surface">
                    {detail.customer.name}
                  </Text>
                </View>

                {detail.customer.phone ? (
                  <View className="flex-row items-center justify-end gap-1.5">
                    <Text className="font-body text-xs text-on-surface-muted">
                      {detail.customer.phone}
                    </Text>
                    <Phone size={14} color={palette.primary} />
                  </View>
                ) : null}

                {addressText ? (
                  <View className="flex-row items-center justify-end gap-1.5">
                    <Text className="font-body text-xs text-on-surface-muted text-right flex-1">
                      {addressText}
                    </Text>
                    <MapPin size={14} color={palette.primary} />
                  </View>
                ) : null}

                <Text className="font-headline text-sm text-primary text-right">
                  إجمالي الإنفاق: {formatCurrency(detail.customer.total_spent)} •{' '}
                  {formatNumber(detail.customer.orders_count)} طلب
                </Text>

                {/* Phone, WhatsApp, and Google Maps Quick Actions */}
                <CustomerContactActions
                  phone={detail.customer.phone}
                  latitude={primaryAddress?.latitude ?? null}
                  longitude={primaryAddress?.longitude ?? null}
                  addressText={addressText}
                />
              </View>

              <Text className="font-headline text-sm text-on-surface text-right">
                سجل الطلبات ({formatNumber(ordersQuery.data?.pages[0]?.meta?.total ?? orders.length)})
              </Text>
            </View>
          }
          ListEmptyComponent={
            ordersQuery.isLoading ? (
              <SkeletonBox className="h-24 rounded-xl" />
            ) : (
              <EmptyState title="لا توجد طلبات لهذا العميل" />
            )
          }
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
