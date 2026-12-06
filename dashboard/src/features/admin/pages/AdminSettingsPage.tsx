import { useEffect } from 'react';
import { zodResolver } from '@hookform/resolvers/zod';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { Save } from 'lucide-react';
import { useForm } from 'react-hook-form';
import { useTranslation } from 'react-i18next';
import { AppShell } from '@/components/layout/AppShell';
import { Button, Card, ErrorState, Input, PageSkeleton, Switch } from '@/components/ui';
import { ApiError } from '@/lib/api';
import { queryKeys } from '@/lib/queryKeys';
import { useUiStore } from '@/stores/uiStore';
import { fetchAdminSettingsApi, updateAdminSettingsApi } from '../api/adminApi';
import { platformSettingsSchema, type PlatformSettingsFormValues } from '../schemas/adminSchemas';

export function AdminSettingsPage() {
  const { t } = useTranslation();
  const queryClient = useQueryClient();
  const pushToast = useUiStore((s) => s.pushToast);

  const {
    data: settings,
    isLoading,
    isError,
    refetch,
  } = useQuery({
    queryKey: queryKeys.admin.settings,
    queryFn: fetchAdminSettingsApi,
  });

  const {
    register,
    handleSubmit,
    watch,
    setValue,
    reset,
    formState: { errors },
  } = useForm<PlatformSettingsFormValues>({
    resolver: zodResolver(platformSettingsSchema),
    defaultValues: {
      platform_name: '',
      support_email: '',
      support_phone: '',
      default_currency: 'EGP',
      maintenance_mode: false,
    },
  });

  useEffect(() => {
    if (!settings) return;
    reset({
      platform_name: String(settings.platform_name ?? ''),
      support_email: String(settings.support_email ?? ''),
      support_phone: settings.support_phone ? String(settings.support_phone) : '',
      default_currency: String(settings.default_currency ?? 'EGP'),
      maintenance_mode: Boolean(settings.maintenance_mode),
    });
  }, [settings, reset]);

  const updateMutation = useMutation({
    mutationFn: updateAdminSettingsApi,
    onSuccess: (updated) => {
      queryClient.setQueryData(queryKeys.admin.settings, updated);
      void queryClient.invalidateQueries({ queryKey: ['admin', 'audit-logs'] });
      pushToast({ tone: 'success', title: t('admin.settings.successToast') });
    },
    onError: (error) => {
      const msg = error instanceof ApiError ? error.message : 'تعذر حفظ إعدادات المنصة';
      pushToast({ tone: 'error', title: msg });
    },
  });

  const maintenanceValue = watch('maintenance_mode');

  return (
    <AppShell
      title={t('admin.settings.pageTitle')}
      subtitle={t('admin.settings.pageSubtitle')}
      headerActions={
        <Button
          type="button"
          isLoading={updateMutation.isPending}
          disabled={!settings}
          onClick={handleSubmit((values) => updateMutation.mutate(values))}
        >
          <Save className="w-4 h-4" aria-hidden="true" />
          <span>{t('common.saveChanges')}</span>
        </Button>
      }
    >
      {isLoading ? (
        <PageSkeleton />
      ) : isError || !settings ? (
        <ErrorState onRetry={() => void refetch()} />
      ) : (
        <Card className="p-6 max-w-3xl">
          <form
            onSubmit={handleSubmit((values) => updateMutation.mutate(values))}
            className="flex flex-col gap-5"
            noValidate
          >
            <h2 className="font-headline text-title-lg text-on-surface">الإعدادات العامة للمنصة</h2>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              <Input
                label="اسم المنصة"
                error={errors.platform_name?.message}
                {...register('platform_name')}
              />
              <Input
                label="العملة الافتراضية"
                dir="ltr"
                className="text-start"
                error={errors.default_currency?.message}
                {...register('default_currency')}
              />
              <Input
                label="بريد الدعم الفني"
                type="email"
                dir="ltr"
                className="text-start"
                error={errors.support_email?.message}
                {...register('support_email')}
              />
              <Input
                label="هاتف الدعم الفني"
                type="tel"
                dir="ltr"
                className="text-start tabular-nums"
                error={errors.support_phone?.message}
                {...register('support_phone')}
              />
            </div>

            <div className="p-4 rounded-md bg-surface border border-outline-subtle flex flex-col gap-1">
              <Switch
                label="وضع الصيانة الشامل"
                checked={maintenanceValue}
                onCheckedChange={(checked) =>
                  setValue('maintenance_mode', checked, { shouldDirty: true })
                }
              />
              <span className="font-body text-body-sm text-on-surface-subtle">
                عند التفعيل تظهر رسالة الصيانة المجدولة عند الاستعلام العام عن المنصة.
              </span>
            </div>

            <div className="flex items-center justify-end pt-2 border-t border-outline-subtle">
              <Button type="submit" isLoading={updateMutation.isPending}>
                <Save className="w-4 h-4" aria-hidden="true" />
                <span>{t('common.saveChanges')}</span>
              </Button>
            </div>
          </form>
        </Card>
      )}
    </AppShell>
  );
}
