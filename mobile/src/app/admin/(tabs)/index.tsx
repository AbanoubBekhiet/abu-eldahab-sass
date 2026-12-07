import { useQuery } from '@tanstack/react-query';
import { useRouter } from 'expo-router';
import { ArrowLeft, Bell, Store } from 'lucide-react-native';
import { Pressable, RefreshControl, ScrollView, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { fetchAdminNotificationsApi, fetchAdminOverviewApi } from '@/api/managementApi';
import { KpiCard, TENANT_STATUS_DISPLAY } from '@/components/management/ManagementShared';
import { AppBadge } from '@/components/ui/AppBadge';
import { AppImage } from '@/components/ui/AppImage';
import { AppLogo } from '@/components/ui/AppLogo';
import { ErrorState, SkeletonBox } from '@/components/ui/StateViews';
import { extractErrorMessage } from '@/lib/api';
import { formatCurrency, formatDateTime, formatNumber } from '@/lib/format';
import { queryKeys } from '@/lib/queryKeys';
import { useSessionStore } from '@/stores/sessionStore';
import { useBrandTheme } from '@/theme/BrandThemeProvider';

export default function AdminOverviewScreen() {
  const router = useRouter();
  const palette = useBrandTheme();
  const user = useSessionStore((s) => s.user);

  const overviewQuery = useQuery({
    queryKey: queryKeys.admin.overview,
    queryFn: fetchAdminOverviewApi,
  });

  const notifQuery = useQuery({
    queryKey: queryKeys.admin.notifications,
    queryFn: fetchAdminNotificationsApi,
    refetchInterval: 15_000,
  });
  const unreadCount = notifQuery.data?.unread_count ?? 0;

  const data = overviewQuery.data;

  return (
    <SafeAreaView className="flex-1 bg-surface" edges={['top']}>
      <View className="border-b border-outline-subtle bg-surface-card px-4 py-3 flex-row items-center justify-between">
        <Pressable
          onPress={() => router.push('/admin/notifications')}
          accessibilityLabel="الإشعارات"
          className="relative h-10 w-10 items-center justify-center rounded-full border border-outline-subtle bg-surface"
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
        <View className="flex-row items-center gap-2.5">
          <View className="items-end">
            <Text className="font-headline text-lg text-on-surface">لوحة المشرف العام</Text>
            <Text className="font-body text-[11px] text-primary">{user?.name}</Text>
          </View>
          <AppLogo size={36} roundedClassName="rounded-xl" />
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
            description={extractErrorMessage(overviewQuery.error, 'تعذر تحميل ملخص المنصة.')}
            onAction={() => void overviewQuery.refetch()}
          />
        ) : (
          <>
            <View className="flex-row flex-wrap gap-3 justify-between">
              <KpiCard label="إجمالي الإيرادات" value={formatCurrency(data.kpis.total_revenue)} />
              <KpiCard
                label="إجمالي المنصات"
                value={formatNumber(data.kpis.tenants_total)}
                sublabel={`نشط ${formatNumber(data.kpis.tenants_active)} • موقوف ${formatNumber(data.kpis.tenants_suspended)}`}
              />
              <KpiCard label="الطلبات الجارية" value={formatNumber(data.kpis.active_orders_count)} />
              <KpiCard label="السلال النشطة" value={formatNumber(data.kpis.active_carts_count)} />
              <KpiCard label="إجمالي العملاء" value={formatNumber(data.kpis.total_customers_count)} />
              <KpiCard label="قيد الإعداد" value={formatNumber(data.kpis.tenants_pending)} />
            </View>

            {/* Quick Links */}
            <View className="flex-row gap-2.5">
              <Pressable
                onPress={() => router.push('/admin/rent-payments')}
                className="flex-1 rounded-xl border border-outline-subtle bg-surface-card p-3.5 items-center justify-center"
              >
                <Text className="font-title text-xs text-primary">الاشتراكات</Text>
              </Pressable>
              <Pressable
                onPress={() => router.push('/admin/audit-logs')}
                className="flex-1 rounded-xl border border-outline-subtle bg-surface-card p-3.5 items-center justify-center"
              >
                <Text className="font-title text-xs text-primary">سجل التدقيق</Text>
              </Pressable>
              <Pressable
                onPress={() => router.push('/admin/active-carts')}
                className="flex-1 rounded-xl border border-outline-subtle bg-surface-card p-3.5 items-center justify-center"
              >
                <Text className="font-title text-xs text-primary">السلال النشطة</Text>
              </Pressable>
            </View>

            {/* Top Stores */}
            <View className="rounded-xl border border-outline-subtle bg-surface-card p-4 gap-3">
              <View className="flex-row items-center justify-between">
                <Pressable
                  onPress={() => router.navigate('/admin/tenants')}
                  className="flex-row items-center gap-1"
                >
                  <ArrowLeft size={14} color={palette.primary} />
                  <Text className="font-label text-xs text-primary">عرض الكل</Text>
                </Pressable>
                <Text className="font-headline text-base text-on-surface">أبرز المنصات</Text>
              </View>

              {data.top_tenants.length === 0 ? (
                <Text className="font-body text-xs text-on-surface-subtle text-right">
                  لا توجد منصات مسجلة بعد.
                </Text>
              ) : (
                data.top_tenants.map((tenant) => {
                  const st = TENANT_STATUS_DISPLAY[tenant.status];
                  return (
                    <Pressable
                      key={tenant.id}
                      onPress={() => router.push(`/admin/tenant/${tenant.id}`)}
                      className="flex-row items-center justify-between gap-3 border-t border-outline-subtle pt-3"
                    >
                      <View className="items-start gap-1">
                        <Text className="font-headline text-sm text-primary">
                          {formatCurrency(tenant.total_sales)}
                        </Text>
                        <AppBadge label={st.label} tone={st.tone} />
                      </View>
                      <View className="flex-1 flex-row items-center justify-end gap-2.5">
                        <View className="items-end">
                          <Text className="font-title text-sm text-on-surface" numberOfLines={1}>
                            {tenant.app_name}
                          </Text>
                          <Text className="font-body text-xs text-on-surface-subtle">
                            {formatNumber(tenant.orders_count)} طلب
                          </Text>
                        </View>
                        <View
                          style={{ backgroundColor: tenant.colors.primary }}
                          className="h-10 w-10 items-center justify-center overflow-hidden rounded-xl border border-outline-subtle"
                        >
                          <AppImage
                            uri={tenant.logo_thumb_url ?? tenant.logo_url}
                            fallback={<Store size={18} color={palette.onPrimary} />}
                          />
                        </View>
                      </View>
                    </Pressable>
                  );
                })
              )}
            </View>

            {/* Recent Audit Logs */}
            <View className="rounded-xl border border-outline-subtle bg-surface-card p-4 gap-3">
              <Text className="font-headline text-base text-on-surface text-right">
                أحدث العمليات على المنصة
              </Text>
              {data.recent_activity.length === 0 ? (
                <Text className="font-body text-xs text-on-surface-subtle text-right">
                  لا توجد حركات مسجلة بعد.
                </Text>
              ) : (
                data.recent_activity.slice(0, 6).map((item) => (
                  <View
                    key={item.id}
                    className="flex-row items-center justify-between border-t border-outline-subtle pt-2.5"
                  >
                    <Text className="font-body text-[11px] text-on-surface-subtle">
                      {formatDateTime(item.created_at)}
                    </Text>
                    <View className="items-end flex-1 ms-2">
                      <Text className="font-title text-xs text-on-surface text-right">
                        {item.action}
                      </Text>
                      <Text className="font-body text-[11px] text-on-surface-muted text-right">
                        {item.actor?.name ?? 'النظام'}
                        {item.tenant ? ` • ${item.tenant.app_name}` : ''}
                      </Text>
                    </View>
                  </View>
                ))
              )}
            </View>
          </>
        )}
      </ScrollView>
    </SafeAreaView>
  );
}
