import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useRouter } from 'expo-router';
import { CheckCheck } from 'lucide-react-native';
import { RefreshControl, ScrollView, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import {
  fetchMerchantNotificationsApi,
  markMerchantNotificationsReadApi,
} from '@/api/managementApi';
import { AppButton } from '@/components/ui/AppButton';
import { ScreenHeader } from '@/components/ui/ScreenHeader';
import { EmptyState, ErrorState, SkeletonBox } from '@/components/ui/StateViews';
import { extractErrorMessage } from '@/lib/api';
import { formatDateTime } from '@/lib/format';
import { queryKeys } from '@/lib/queryKeys';
import { useSessionStore } from '@/stores/sessionStore';
import { useToastStore } from '@/stores/toastStore';
import { useBrandTheme } from '@/theme/BrandThemeProvider';

export default function MerchantNotificationsScreen() {
  const router = useRouter();
  const palette = useBrandTheme();
  const queryClient = useQueryClient();
  const user = useSessionStore((s) => s.user);
  const tenantId = user?.tenant?.id ?? null;
  const showToast = useToastStore((s) => s.showToast);

  const notifQuery = useQuery({
    queryKey: queryKeys.merchant.notifications(tenantId),
    queryFn: fetchMerchantNotificationsApi,
  });

  const readAllMutation = useMutation({
    mutationFn: markMerchantNotificationsReadApi,
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: queryKeys.merchant.notifications(tenantId) });
      showToast('تم تحديد جميع الإشعارات كمقروءة', 'success');
    },
    onError: (err) => showToast(extractErrorMessage(err), 'error'),
  });

  const list = notifQuery.data ?? [];

  return (
    <SafeAreaView className="flex-1 bg-surface" edges={['bottom']}>
      <ScreenHeader
        title="إشعارات المتجر"
        subtitle="الطلبات والعملاء الجدد والتنبيهات"
        onBack={() =>
          router.canGoBack() ? router.back() : router.replace('/(merchant)/(tabs)/more')
        }
      />

      <ScrollView
        contentContainerClassName="gap-3 px-4 py-4 pb-10"
        refreshControl={
          <RefreshControl
            refreshing={notifQuery.isRefetching}
            onRefresh={() => void notifQuery.refetch()}
            tintColor={palette.primary}
          />
        }
      >
        {list.some((n) => !n.is_read) ? (
          <AppButton
            label="تحديد الكل كمقروء"
            size="sm"
            variant="outline"
            loading={readAllMutation.isPending}
            icon={<CheckCheck size={15} color={palette.primary} />}
            onPress={() => readAllMutation.mutate()}
          />
        ) : null}

        {notifQuery.isLoading ? (
          <>
            <SkeletonBox className="h-20 rounded-xl" />
            <SkeletonBox className="h-20 rounded-xl" />
          </>
        ) : notifQuery.isError ? (
          <ErrorState
            description={extractErrorMessage(notifQuery.error)}
            onAction={() => void notifQuery.refetch()}
          />
        ) : list.length === 0 ? (
          <EmptyState title="لا توجد إشعارات حالياً" />
        ) : (
          list.map((item) => (
            <View
              key={item.id}
              className={[
                'rounded-xl border p-4 gap-1',
                item.is_read
                  ? 'border-outline-subtle bg-surface-card'
                  : 'border-primary bg-ice-surface',
              ].join(' ')}
            >
              <Text className="font-headline text-sm text-on-surface text-right">{item.title}</Text>
              <Text className="font-body text-xs text-on-surface-muted text-right">{item.body}</Text>
              <Text className="font-body text-[11px] text-on-surface-subtle text-right">
                {formatDateTime(item.created_at)}
              </Text>
            </View>
          ))
        )}
      </ScrollView>
    </SafeAreaView>
  );
}
