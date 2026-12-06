import { FlashList } from '@shopify/flash-list';
import { useInfiniteQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { useRouter } from 'expo-router';
import { Check, ReceiptText, RotateCcw } from 'lucide-react-native';
import { useMemo, useState } from 'react';
import { ActivityIndicator, Pressable, RefreshControl, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { fetchOrders, reorderOrder } from '@/api/storefrontApi';
import { AppBadge } from '@/components/ui/AppBadge';
import { AppButton } from '@/components/ui/AppButton';
import { EmptyState, ErrorState, ListSkeleton } from '@/components/ui/StateViews';
import { extractErrorMessage } from '@/lib/api';
import { formatCurrency, formatDateTime, formatNumber } from '@/lib/format';
import { ORDER_STATUS_DISPLAY } from '@/lib/orderStatusDisplay';
import { queryKeys } from '@/lib/queryKeys';
import { useCartStore } from '@/stores/cartStore';
import { useSessionStore } from '@/stores/sessionStore';
import { useToastStore } from '@/stores/toastStore';
import { useBrandTheme } from '@/theme/BrandThemeProvider';
import type { OrderStatus, OrderSummary } from '@/types/storefront';

const TRACK_STEPS: { key: OrderStatus; label: string }[] = [
  { key: 'confirmed', label: 'تم التأكيد' },
  { key: 'preparing', label: 'التجهيز' },
  { key: 'out_for_delivery', label: 'في الطريق' },
  { key: 'delivered', label: 'تم التوصيل' },
];

function getStepIndex(status: OrderStatus): number {
  if (status === 'pending') return 0;
  const idx = TRACK_STEPS.findIndex((s) => s.key === status);
  return idx >= 0 ? idx : 0;
}

export default function OrdersScreen() {
  const router = useRouter();
  const queryClient = useQueryClient();
  const palette = useBrandTheme();
  const tenantSlug = useSessionStore((s) => s.tenantSlug) ?? '';
  const currency = useSessionStore((s) => s.tenantConfig?.currency) ?? 'ج.م';
  const token = useSessionStore((s) => s.token);
  const replaceFromServer = useCartStore((s) => s.replaceFromServer);
  const showToast = useToastStore((s) => s.showToast);

  const [group, setGroup] = useState<'active' | 'past'>('active');
  const [reorderingId, setReorderingId] = useState<number | null>(null);

  const ordersQuery = useInfiniteQuery({
    queryKey: queryKeys.orders(tenantSlug, group),
    initialPageParam: 1,
    queryFn: ({ pageParam }) => fetchOrders(group, pageParam),
    getNextPageParam: (lastPage) =>
      lastPage.meta && lastPage.meta.current_page < lastPage.meta.last_page
        ? lastPage.meta.current_page + 1
        : undefined,
    enabled: Boolean(tenantSlug && token),
  });

  const reorderMutation = useMutation({
    mutationFn: (orderId: number) => reorderOrder(orderId),
    onMutate: (orderId) => setReorderingId(orderId),
    onSuccess: async (cart) => {
      replaceFromServer(tenantSlug, cart);
      queryClient.setQueryData(queryKeys.cart(tenantSlug), cart);
      showToast('تمت إضافة منتجات الطلب إلى السلة', 'success');
      router.push('/(tabs)/cart');
    },
    onError: (err) => {
      showToast(extractErrorMessage(err, 'تعذر إعادة الطلب حالياً.'), 'error');
    },
    onSettled: () => setReorderingId(null),
  });

  const orders = useMemo(
    () => ordersQuery.data?.pages.flatMap((pageData) => pageData.data) ?? [],
    [ordersQuery.data],
  );

  return (
    <SafeAreaView className="flex-1 bg-surface" edges={['top']}>
      <View className="gap-3 border-b border-outline-subtle bg-surface-card px-4 py-3">
        <Text className="font-headline text-lg text-on-surface text-right">طلباتي</Text>

        {token ? (
          <View className="flex-row gap-2 rounded-lg bg-surface-subtle p-1">
            <Pressable
              onPress={() => setGroup('past')}
              accessibilityRole="tab"
              accessibilityState={{ selected: group === 'past' }}
              className={[
                'min-h-[44px] flex-1 items-center justify-center rounded-md',
                group === 'past' ? 'bg-surface-card' : '',
              ].join(' ')}
            >
              <Text
                className={[
                  'text-xs',
                  group === 'past' ? 'font-label text-primary' : 'font-body text-on-surface-muted',
                ].join(' ')}
              >
                الطلبات السابقة
              </Text>
            </Pressable>

            <Pressable
              onPress={() => setGroup('active')}
              accessibilityRole="tab"
              accessibilityState={{ selected: group === 'active' }}
              className={[
                'min-h-[44px] flex-1 items-center justify-center rounded-md',
                group === 'active' ? 'bg-surface-card' : '',
              ].join(' ')}
            >
              <Text
                className={[
                  'text-xs',
                  group === 'active'
                    ? 'font-label text-primary'
                    : 'font-body text-on-surface-muted',
                ].join(' ')}
              >
                الطلبات الحالية
              </Text>
            </Pressable>
          </View>
        ) : null}
      </View>

      {!token ? (
        <View className="flex-1 justify-center p-4">
          <EmptyState
            title="سجّل دخولك لمتابعة طلباتك"
            description="اعرض حالة طلباتك الحالية وأعد طلب طلباتك السابقة بضغطة واحدة."
            actionLabel="تسجيل الدخول"
            onAction={() => router.push('/(auth)/login')}
            icon={<ReceiptText size={28} color={palette.primary} />}
          />
        </View>
      ) : ordersQuery.isLoading ? (
        <View className="p-4">
          <ListSkeleton rows={4} />
        </View>
      ) : ordersQuery.isError ? (
        <View className="p-4">
          <ErrorState onAction={() => void ordersQuery.refetch()} />
        </View>
      ) : (
        <FlashList
          data={orders}
          keyExtractor={(item: OrderSummary) => String(item.id)}
          contentContainerStyle={{ padding: 16 }}
          ItemSeparatorComponent={() => <View className="h-3" />}
          onEndReachedThreshold={0.4}
          onEndReached={() => {
            if (ordersQuery.hasNextPage && !ordersQuery.isFetchingNextPage) {
              void ordersQuery.fetchNextPage();
            }
          }}
          ListFooterComponent={
            ordersQuery.isFetchingNextPage ? (
              <View className="py-4 items-center">
                <ActivityIndicator color={palette.primary} />
              </View>
            ) : null
          }
          refreshControl={
            <RefreshControl
              refreshing={ordersQuery.isRefetching && !ordersQuery.isFetchingNextPage}
              onRefresh={() => void ordersQuery.refetch()}
              tintColor={palette.primary}
            />
          }
          ListEmptyComponent={
            <EmptyState
              title={group === 'active' ? 'لا توجد طلبات حالية' : 'لا توجد طلبات سابقة'}
              description="عند إتمام طلب جديد سيظهر هنا مع تتبع مباشر لحالته."
              actionLabel="تصفح المنتجات"
              onAction={() => router.push('/(tabs)/categories')}
            />
          }
          renderItem={({ item }) => {
            const statusDisplay = ORDER_STATUS_DISPLAY[item.status];
            const activeStep = getStepIndex(item.status);
            return (
              <Pressable
                onPress={() => router.push(`/order/${item.id}`)}
                accessibilityRole="button"
                accessibilityLabel={`طلب رقم ${item.order_number}`}
                className="gap-3 rounded-xl border border-outline-subtle bg-surface-card p-4"
              >
                <View className="flex-row items-center justify-between gap-2">
                  <AppBadge
                    label={statusDisplay.label}
                    badgeClassName={statusDisplay.badgeClassName}
                    textClassName={statusDisplay.textClassName}
                  />
                  <View className="items-end">
                    <Text className="font-headline text-base text-on-surface">
                      طلب #{item.order_number}
                    </Text>
                    <Text className="font-body text-xs text-on-surface-subtle">
                      {formatDateTime(item.placed_at)}
                    </Text>
                  </View>
                </View>

                {group === 'active' && item.status !== 'cancelled' ? (
                  <View className="gap-2 rounded-lg bg-surface p-3">
                    <View className="flex-row items-center justify-between gap-1">
                      {TRACK_STEPS.map((step, idx) => {
                        const completed = idx <= activeStep;
                        return (
                          <View key={step.key} className="flex-1 items-center gap-1.5">
                            <View
                              className={[
                                'h-7 w-7 items-center justify-center rounded-full border',
                                completed
                                  ? 'border-primary bg-primary'
                                  : 'border-outline-subtle bg-surface-card',
                              ].join(' ')}
                            >
                              {completed ? (
                                <Check size={14} color={palette.onPrimary} strokeWidth={2.5} />
                              ) : (
                                <Text className="font-label text-[11px] text-on-surface-subtle">
                                  {formatNumber(idx + 1)}
                                </Text>
                              )}
                            </View>
                            <Text
                              className={[
                                'text-center text-[10px]',
                                completed ? 'font-label text-primary' : 'font-body text-on-surface-subtle',
                              ].join(' ')}
                              numberOfLines={1}
                            >
                              {step.label}
                            </Text>
                          </View>
                        );
                      })}
                    </View>
                  </View>
                ) : null}

                <View className="flex-row items-center justify-between border-t border-outline-subtle pt-3">
                  <View className="flex-row items-center gap-2">
                    {group === 'past' ? (
                      <AppButton
                        label="إعادة الطلب"
                        variant="mint"
                        size="sm"
                        loading={reorderingId === item.id}
                        icon={<RotateCcw size={14} color={palette.onMintSurface} />}
                        onPress={() => reorderMutation.mutate(item.id)}
                      />
                    ) : (
                      <Text className="font-label text-xs text-primary">عرض التفاصيل</Text>
                    )}
                  </View>

                  <View className="items-end">
                    <Text className="font-headline text-base text-primary">
                      {formatCurrency(item.total, currency)}
                    </Text>
                    {item.items_count !== undefined ? (
                      <Text className="font-body text-xs text-on-surface-muted">
                        {formatNumber(item.items_count)} منتجات
                      </Text>
                    ) : null}
                  </View>
                </View>
              </Pressable>
            );
          }}
        />
      )}
    </SafeAreaView>
  );
}
