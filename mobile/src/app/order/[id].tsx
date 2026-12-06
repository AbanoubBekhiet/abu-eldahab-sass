import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useLocalSearchParams, useRouter } from 'expo-router';
import { MapPin, RotateCcw } from 'lucide-react-native';
import { RefreshControl, ScrollView, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { fetchOrder, reorderOrder } from '@/api/storefrontApi';
import { AppBadge, type BadgeTone } from '@/components/ui/AppBadge';
import { AppButton } from '@/components/ui/AppButton';
import { ScreenHeader } from '@/components/ui/ScreenHeader';
import { ErrorState, ListSkeleton } from '@/components/ui/StateViews';
import { extractErrorMessage } from '@/lib/api';
import { formatCurrency, formatDateTime, formatNumber } from '@/lib/format';
import { queryKeys } from '@/lib/queryKeys';
import { useCartStore } from '@/stores/cartStore';
import { useSessionStore } from '@/stores/sessionStore';
import { useToastStore } from '@/stores/toastStore';
import { useBrandTheme } from '@/theme/BrandThemeProvider';
import type { OrderStatus } from '@/types/storefront';

const STATUS_BADGE: Record<OrderStatus, { label: string; tone: BadgeTone }> = {
  pending: { label: 'قيد المراجعة', tone: 'warning' },
  confirmed: { label: 'تم التأكيد', tone: 'info' },
  preparing: { label: 'جاري التجهيز', tone: 'mint' },
  out_for_delivery: { label: 'في الطريق إليك', tone: 'info' },
  delivered: { label: 'تم التوصيل', tone: 'success' },
  cancelled: { label: 'ملغي', tone: 'danger' },
};

const PAYMENT_LABELS = {
  cod: 'الدفع عند الاستلام',
  card: 'بطاقة بنكية',
  wallet: 'محفظة إلكترونية',
} as const;

export default function OrderDetailScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const router = useRouter();
  const queryClient = useQueryClient();
  const palette = useBrandTheme();
  const tenantSlug = useSessionStore((s) => s.tenantSlug) ?? '';
  const currency = useSessionStore((s) => s.tenantConfig?.currency) ?? 'ج.م';
  const replaceFromServer = useCartStore((s) => s.replaceFromServer);
  const showToast = useToastStore((s) => s.showToast);

  const orderQuery = useQuery({
    queryKey: queryKeys.order(tenantSlug, id ?? ''),
    queryFn: () => fetchOrder(id ?? ''),
    enabled: Boolean(tenantSlug && id),
  });

  const reorderMutation = useMutation({
    mutationFn: () => reorderOrder(id ?? ''),
    onSuccess: (cart) => {
      replaceFromServer(tenantSlug, cart);
      queryClient.setQueryData(queryKeys.cart(tenantSlug), cart);
      showToast('تمت إضافة منتجات الطلب إلى السلة', 'success');
      router.push('/(tabs)/cart');
    },
    onError: (err) => {
      showToast(extractErrorMessage(err, 'تعذر إعادة الطلب.'), 'error');
    },
  });

  const order = orderQuery.data;
  const badge = order ? STATUS_BADGE[order.status] : null;

  return (
    <SafeAreaView className="flex-1 bg-surface" edges={['bottom']}>
      <ScreenHeader
        title={order ? `طلب #${order.order_number}` : 'تفاصيل الطلب'}
        subtitle={order ? formatDateTime(order.placed_at) : undefined}
      />

      {orderQuery.isLoading ? (
        <View className="p-4">
          <ListSkeleton rows={4} />
        </View>
      ) : orderQuery.isError || !order ? (
        <View className="p-4">
          <ErrorState onAction={() => void orderQuery.refetch()} />
        </View>
      ) : (
        <ScrollView
          contentContainerClassName="gap-4 px-4 py-4 pb-8"
          refreshControl={
            <RefreshControl
              refreshing={orderQuery.isRefetching}
              onRefresh={() => void orderQuery.refetch()}
              tintColor={palette.primary}
            />
          }
        >
          {/* Status & Overview */}
          <View className="gap-3 rounded-xl border border-outline-subtle bg-surface-card p-4">
            <View className="flex-row items-center justify-between">
              {badge ? <AppBadge label={badge.label} tone={badge.tone} /> : null}
              <Text className="font-headline text-base text-on-surface">حالة الطلب</Text>
            </View>
            {order.cancellation_reason ? (
              <View className="rounded-md bg-error-container px-3 py-2">
                <Text className="font-body text-xs text-on-error-container text-right">
                  سبب الإلغاء: {order.cancellation_reason}
                </Text>
              </View>
            ) : null}
            <View className="flex-row items-center justify-between">
              <Text className="font-label text-xs text-on-surface">
                {PAYMENT_LABELS[order.payment_method]}
              </Text>
              <Text className="font-body text-xs text-on-surface-muted">طريقة الدفع</Text>
            </View>
            <View className="flex-row items-center justify-between">
              <Text className="font-label text-xs text-on-surface">
                {order.delivery_slot === 'scheduled' && order.scheduled_at
                  ? order.scheduled_at
                  : 'توصيل فوري'}
              </Text>
              <Text className="font-body text-xs text-on-surface-muted">موعد التوصيل</Text>
            </View>
          </View>

          {/* Shipping Address */}
          {order.shipping_address ? (
            <View className="gap-1.5 rounded-xl border border-outline-subtle bg-surface-card p-4">
              <View className="flex-row items-center justify-end gap-1.5">
                <Text className="font-headline text-sm text-on-surface">
                  عنوان التوصيل ({order.shipping_address.label ?? 'العنوان'})
                </Text>
                <MapPin size={16} color={palette.primary} />
              </View>
              <Text className="font-body text-sm text-on-surface-muted text-right">
                {[
                  order.shipping_address.area,
                  order.shipping_address.street,
                  order.shipping_address.building
                    ? `عقار ${order.shipping_address.building}`
                    : null,
                  order.shipping_address.city,
                ]
                  .filter(Boolean)
                  .join('، ')}
              </Text>
            </View>
          ) : null}

          {/* Line Items */}
          <View className="gap-2.5 rounded-xl border border-outline-subtle bg-surface-card p-4">
            <Text className="font-headline text-sm text-on-surface text-right">
              المنتجات ({formatNumber(order.items?.length ?? 0)})
            </Text>
            {(order.items ?? []).map((item) => (
              <View
                key={item.id}
                className="flex-row items-center justify-between border-t border-outline-subtle pt-2.5"
              >
                <Text className="font-headline text-sm text-primary">
                  {formatCurrency(item.line_total, currency)}
                </Text>
                <View className="flex-1 items-end pl-3">
                  <Text className="font-title text-sm text-on-surface text-right">
                    {item.name}
                  </Text>
                  <Text className="font-body text-xs text-on-surface-muted">
                    {formatNumber(item.quantity)} × {formatCurrency(item.unit_price, currency)}
                    {item.variant_label ? ` • ${item.variant_label}` : ''}
                  </Text>
                </View>
              </View>
            ))}

            <View className="mt-1 gap-1.5 border-t border-outline-subtle pt-3">
              <View className="flex-row items-center justify-between">
                <Text className="font-label text-xs text-on-surface">
                  {formatCurrency(order.subtotal, currency)}
                </Text>
                <Text className="font-body text-xs text-on-surface-muted">المجموع الفرعي</Text>
              </View>
              <View className="flex-row items-center justify-between">
                <Text className="font-label text-xs text-on-surface">
                  {order.delivery_fee === 0
                    ? 'مجاني'
                    : formatCurrency(order.delivery_fee, currency)}
                </Text>
                <Text className="font-body text-xs text-on-surface-muted">رسوم التوصيل</Text>
              </View>
              <View className="flex-row items-center justify-between pt-1">
                <Text className="font-headline text-base text-primary">
                  {formatCurrency(order.total, currency)}
                </Text>
                <Text className="font-headline text-sm text-on-surface">الإجمالي</Text>
              </View>
            </View>
          </View>

          {/* Status Timeline */}
          {order.status_history && order.status_history.length > 0 ? (
            <View className="gap-2.5 rounded-xl border border-outline-subtle bg-surface-card p-4">
              <Text className="font-headline text-sm text-on-surface text-right">
                سجل تحديثات الطلب
              </Text>
              {order.status_history.map((entry) => (
                <View
                  key={entry.id}
                  className="flex-row items-center justify-between border-t border-outline-subtle pt-2"
                >
                  <Text className="font-body text-xs text-on-surface-subtle">
                    {formatDateTime(entry.created_at)}
                  </Text>
                  <View className="items-end">
                    <Text className="font-title text-xs text-on-surface">
                      {STATUS_BADGE[entry.to_status]?.label ?? entry.to_status}
                    </Text>
                    {entry.note ? (
                      <Text className="font-body text-[11px] text-on-surface-muted">
                        {entry.note}
                      </Text>
                    ) : null}
                  </View>
                </View>
              ))}
            </View>
          ) : null}

          <AppButton
            label="إعادة طلب نفس المنتجات"
            variant="mint"
            loading={reorderMutation.isPending}
            icon={<RotateCcw size={16} color={palette.onMintSurface} />}
            onPress={() => reorderMutation.mutate()}
            fullWidth
          />
        </ScrollView>
      )}
    </SafeAreaView>
  );
}
