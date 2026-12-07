import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useRouter } from 'expo-router';
import {
  fetchMerchantNotificationsApi,
  markMerchantNotificationsReadApi,
} from '@/api/managementApi';
import { ManagementNotificationsView } from '@/components/management/ManagementNotificationsView';
import { extractErrorMessage } from '@/lib/api';
import { queryKeys } from '@/lib/queryKeys';
import { useSessionStore } from '@/stores/sessionStore';
import { useToastStore } from '@/stores/toastStore';

export default function MerchantNotificationsScreen() {
  const router = useRouter();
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

  return (
    <ManagementNotificationsView
      title="إشعارات المتجر"
      subtitle="الطلبات الجديدة والتنبيهات"
      notifications={notifQuery.data ?? []}
      isLoading={notifQuery.isLoading}
      isError={notifQuery.isError}
      isRefetching={notifQuery.isRefetching}
      error={notifQuery.error}
      isMarkingRead={readAllMutation.isPending}
      onRefresh={() => void notifQuery.refetch()}
      onMarkAllRead={() => readAllMutation.mutate()}
      onBack={() =>
        router.canGoBack() ? router.back() : router.replace('/merchant/more')
      }
    />
  );
}
