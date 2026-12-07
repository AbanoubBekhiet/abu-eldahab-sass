import { FlashList } from '@shopify/flash-list';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useRouter } from 'expo-router';
import { Bell, CheckCheck } from 'lucide-react-native';
import { Pressable, RefreshControl, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { fetchNotifications, markAllNotificationsRead } from '@/api/storefrontApi';
import { AppLogo } from '@/components/ui/AppLogo';
import { ScreenHeader } from '@/components/ui/ScreenHeader';
import { EmptyState, ErrorState, ListSkeleton } from '@/components/ui/StateViews';
import { extractErrorMessage } from '@/lib/api';
import { formatRelativeTime } from '@/lib/format';
import { queryKeys } from '@/lib/queryKeys';
import { useSessionStore } from '@/stores/sessionStore';
import { useToastStore } from '@/stores/toastStore';
import { useBrandTheme } from '@/theme/BrandThemeProvider';
import type { StoreNotification } from '@/types/storefront';

export default function NotificationsScreen() {
  const router = useRouter();
  const queryClient = useQueryClient();
  const palette = useBrandTheme();
  const tenantSlug = useSessionStore((s) => s.tenantSlug);
  const token = useSessionStore((s) => s.token);
  const showToast = useToastStore((s) => s.showToast);

  const notificationsQuery = useQuery({
    queryKey: queryKeys.notifications(tenantSlug),
    queryFn: fetchNotifications,
    enabled: Boolean(tenantSlug && token),
  });

  const markReadMutation = useMutation({
    mutationFn: markAllNotificationsRead,
    onSuccess: async () => {
      await queryClient.invalidateQueries({ queryKey: queryKeys.notifications(tenantSlug) });
      showToast('تم تحديد جميع الإشعارات كمقروءة', 'success');
    },
    onError: (err) => {
      showToast(extractErrorMessage(err), 'error');
    },
  });

  const items = notificationsQuery.data?.data ?? [];
  const unreadCount = notificationsQuery.data?.unread_count ?? 0;

  return (
    <SafeAreaView className="flex-1 bg-surface" edges={['bottom']}>
      <ScreenHeader
        title="الإشعارات"
        subtitle={unreadCount > 0 ? `${unreadCount} غير مقروءة` : undefined}
        rightAction={
          token && unreadCount > 0 ? (
            <Pressable
              onPress={() => markReadMutation.mutate()}
              disabled={markReadMutation.isPending}
              accessibilityRole="button"
              accessibilityLabel="تحديد الكل كمقروء"
              className="h-[44px] w-[44px] items-center justify-center rounded-full bg-ice-surface"
            >
              <CheckCheck size={20} color={palette.primary} />
            </Pressable>
          ) : undefined
        }
      />

      {!token ? (
        <View className="flex-1 justify-center p-4">
          <EmptyState
            title="سجّل دخولك لعرض الإشعارات"
            description="ستصلك تنبيهات فورية بتحديثات حالة طلباتك."
            actionLabel="تسجيل الدخول"
            onAction={() => router.push('/(auth)/login')}
            icon={<Bell size={26} color={palette.primary} />}
          />
        </View>
      ) : notificationsQuery.isLoading ? (
        <View className="p-4">
          <ListSkeleton rows={4} />
        </View>
      ) : notificationsQuery.isError ? (
        <View className="p-4">
          <ErrorState onAction={() => void notificationsQuery.refetch()} />
        </View>
      ) : (
        <FlashList
          data={items}
          keyExtractor={(item: StoreNotification) => String(item.id)}
          contentContainerStyle={{ padding: 16 }}
          ItemSeparatorComponent={() => <View className="h-2.5" />}
          refreshControl={
            <RefreshControl
              refreshing={notificationsQuery.isRefetching}
              onRefresh={() => void notificationsQuery.refetch()}
              tintColor={palette.primary}
            />
          }
          ListEmptyComponent={
            <EmptyState
              title="لا توجد إشعارات حالياً"
              description="عند صدور تحديث لطلباتك سيظهر هنا."
            />
          }
          renderItem={({ item }) => {
            const productId = Number(item.data?.product_id ?? 0);
            const orderId = Number(item.data?.order_id ?? 0);
            const canNavigate =
              (item.type === 'product_offer' && productId > 0) || orderId > 0;

            return (
              <Pressable
                disabled={!canNavigate}
                onPress={() => {
                  if (item.type === 'product_offer' && productId > 0) {
                    router.push(`/product/${productId}`);
                  } else if (orderId > 0) {
                    router.push(`/order/${orderId}`);
                  }
                }}
                className={[
                  'gap-1 rounded-xl border p-4',
                  item.is_read
                    ? 'border-outline-subtle bg-surface-card'
                    : 'border-outline bg-ice-surface',
                ].join(' ')}
              >
                <View className="flex-row items-start justify-end gap-2.5">
                  <View className="flex-1 gap-1">
                    <View className="flex-row items-center justify-between gap-2">
                      <Text className="font-body text-[11px] text-on-surface-subtle">
                        {formatRelativeTime(item.created_at)}
                      </Text>
                      <Text className="flex-1 font-headline text-sm text-on-surface text-right">
                        {item.title}
                      </Text>
                    </View>
                    <Text className="font-body text-sm leading-5 text-on-surface-muted text-right">
                      {item.body}
                    </Text>
                  </View>
                  <AppLogo size={36} roundedClassName="rounded-lg" />
                </View>
              </Pressable>
            );
          }}
        />
      )}
    </SafeAreaView>
  );
}
