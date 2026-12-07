import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useRouter } from 'expo-router';
import {
  fetchAdminNotificationsApi,
  markAdminNotificationsReadApi,
} from '@/api/managementApi';
import { ManagementNotificationsView } from '@/components/management/ManagementNotificationsView';
import { extractErrorMessage } from '@/lib/api';
import { queryKeys } from '@/lib/queryKeys';
import { useToastStore } from '@/stores/toastStore';

export default function AdminNotificationsScreen() {
  const router = useRouter();
  const queryClient = useQueryClient();
  const showToast = useToastStore((s) => s.showToast);

  const notifQuery = useQuery({
    queryKey: queryKeys.admin.notifications,
    queryFn: fetchAdminNotificationsApi,
  });

  const readAllMutation = useMutation({
    mutationFn: markAdminNotificationsReadApi,
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: queryKeys.admin.notifications });
      showToast('تم تحديد جميع الإشعارات كمقروءة', 'success');
    },
    onError: (err) => showToast(extractErrorMessage(err), 'error'),
  });

  return (
    <ManagementNotificationsView
      title="إشعارات المشرف العام"
      subtitle="تنبيهات الطلبات الجديدة عبر جميع المتاجر"
      notifications={notifQuery.data?.data ?? []}
      isLoading={notifQuery.isLoading}
      isError={notifQuery.isError}
      isRefetching={notifQuery.isRefetching}
      error={notifQuery.error}
      isMarkingRead={readAllMutation.isPending}
      onRefresh={() => void notifQuery.refetch()}
      onMarkAllRead={() => readAllMutation.mutate()}
      onBack={() =>
        router.canGoBack() ? router.back() : router.replace('/admin')
      }
    />
  );
}
