import { useQuery } from '@tanstack/react-query';
import { useRouter } from 'expo-router';
import { ArrowLeft, Bell } from 'lucide-react-native';
import { Pressable, RefreshControl, ScrollView, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import {
  fetchMerchantNotificationsWithCountApi,
  fetchMerchantOverviewApi,
} from '@/api/managementApi';
import { KpiCard } from '@/components/management/ManagementShared';
import { AppBadge } from '@/components/ui/AppBadge';
import { ErrorState, SkeletonBox } from '@/components/ui/StateViews';
import { extractErrorMessage } from '@/lib/api';
import { formatCurrency, formatDateTime, formatNumber } from '@/lib/format';
import { ORDER_STATUS_DISPLAY } from '@/lib/orderStatusDisplay';
import { queryKeys } from '@/lib/queryKeys';
import { useSessionStore } from '@/stores/sessionStore';
import { useBrandTheme } from '@/theme/BrandThemeProvider';

export default function MerchantOverviewScreen() {
  const router = useRouter();
  const palette = useBrandTheme();
  const user = useSessionStore((s) => s.user);
  const tenantId = user?.tenant?.id ?? null;

  const overviewQuery = useQuery({
    queryKey: queryKeys.merchant.overview(tenantId),
    queryFn: fetchMerchantOverviewApi,
  });

  const notifQuery = useQuery({
    queryKey: queryKeys.merchant.notifications(tenantId),
    queryFn: fetchMerchantNotificationsWithCountApi,
    enabled: Boolean(tenantId),
    refetchInterval: 15_000,
  });
  const unreadCount = notifQuery.data?.unread_count ?? 0;

  const data = overviewQuery.data;

  return (
    <SafeAreaView className="flex-1 bg-surface" edges={['top']}>
      <View className="border-b border-outline-subtle bg-surface-card px-4 py-3 flex-row items-center justify-between">
        <Pressable
          onPress={() => router.push('/merchant/notifications')}
          className="relative h-10 w-10 items-center justify-center rounded-full border border-outline-subtle bg-surface"
          accessibilityLabel="الإشعارات"
        >
          <Bell size={18} color={palette.primary} />
          {unreadCount > 0 ? (
            <View className="absolute -top-1 -right-1 min-w-[18px] h-[18px] rounded-full bg-error items-center justify-center px-1">
              <Text className="font-headline text-[10px] text-white">
                {formatNumber(unreadCount)}
              </Text>
            </View>
          ) : null}
        </Pressable>
        <View className="items-end">
          <Text className="font-headline text-base text-on-surface">
            {user?.tenant?.app_name ?? 'إدارة المتجر'}
          </Text>
          <Text className="font-body text-[11px] text-on-surface-subtle">
            {user?.role === 'staff' ? 'حساب موظف (سب أدمن)' : 'حساب مدير المتجر'}
          </Text>
        </View>
      </View>

      <ScrollView
        contentContainerClassName="gap-4 px-4 py-4 pb-10"
        refreshControl={
          <RefreshControl
            refreshing={overviewQuery.isRefetching}
            onRefresh={() => void overviewQuery.refetch()}
            tintColor={palette.primary}
          />
        }
      >
        {overviewQuery.isLoading ? (
          <View className="gap-3">
            <SkeletonBox className="h-24 rounded-xl" />
            <SkeletonBox className="h-44 rounded-xl" />
          </View>
        ) : overviewQuery.isError || !data ? (
          <ErrorState
            description={extractErrorMessage(overviewQuery.error, 'تعذر تحميل ملخص المتجر.')}
            onAction={() => void overviewQuery.refetch()}
          />
        ) : (
          <>
            <View className="flex-row flex-wrap gap-3 justify-between">
              <KpiCard
                label="مبيعات اليوم"
                value={formatCurrency(data.kpis.today_sales)}
                sublabel={`مبيعات الشهر: ${formatCurrency(data.kpis.month_sales)}`}
              />
              <KpiCard
                label="طلبات قيد الانتظار"
                value={formatNumber(data.kpis.pending_orders_count)}
                sublabel={`طلبات اليوم: ${formatNumber(data.kpis.orders_today_count)}`}
              />
              <KpiCard
                label="السلال النشطة"
                value={formatNumber(data.kpis.active_carts_count)}
                onPress={() => router.push('/merchant/active-carts')}
              />
              <KpiCard
                label="نواقص المخزون"
                value={formatNumber(data.kpis.low_stock_count)}
              />
            </View>

            {/* Recent Orders */}
            <View className="rounded-xl border border-outline-subtle bg-surface-card p-4 gap-3">
              <View className="flex-row items-center justify-between">
                <Pressable
                  onPress={() => router.navigate('/merchant/orders')}
                  className="flex-row items-center gap-1"
                >
                  <ArrowLeft size={14} color={palette.primary} />
                  <Text className="font-label text-xs text-primary">كل الطلبات</Text>
                </Pressable>
                <Text className="font-headline text-base text-on-surface">أحدث الطلبات</Text>
              </View>

              {data.recent_orders.length === 0 ? (
                <Text className="font-body text-xs text-on-surface-subtle text-right">
                  لا توجد طلبات حديثة.
                </Text>
              ) : (
                data.recent_orders.map((order) => {
                  const st = ORDER_STATUS_DISPLAY[order.status];
                  return (
                    <View
                      key={order.id}
                      className="flex-row items-center justify-between border-t border-outline-subtle pt-3"
                    >
                      <View className="items-start gap-1">
                        <AppBadge
                          label={st.label}
                          badgeClassName={st.badgeClassName}
                          textClassName={st.textClassName}
                        />
                        <Text className="font-headline text-xs text-primary">
                          {formatCurrency(order.total)}
                        </Text>
                      </View>
                      <View className="items-end">
                        <Text className="font-headline text-sm text-on-surface">
                          #{order.order_number} • {order.customer_name}
                        </Text>
                        <Text className="font-body text-[11px] text-on-surface-subtle">
                          {formatDateTime(order.placed_at)}
                        </Text>
                      </View>
                    </View>
                  );
                })
              )}
            </View>
          </>
        )}
      </ScrollView>
    </SafeAreaView>
  );
}
