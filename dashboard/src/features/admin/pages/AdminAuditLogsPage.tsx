import { useMemo, useState } from 'react';
import { useInfiniteQuery, useQuery } from '@tanstack/react-query';
import { useTranslation } from 'react-i18next';
import { AppShell } from '@/components/layout/AppShell';
import {
  Badge,
  Card,
  DataTable,
  InfiniteScrollSentinel,
  Select,
  type DataTableColumnDef,
} from '@/components/ui';
import { formatDateTime, formatNumber } from '@/lib/format';
import { queryKeys } from '@/lib/queryKeys';
import type { AuditLogItem } from '@/types/api';
import { fetchAdminAuditLogsApi, fetchAdminTenantsApi } from '../api/adminApi';

const ACTION_LABELS = {
  'tenant.created': 'إنشاء متجر جديد',
  'tenant.suspended': 'إيقاف متجر',
  'tenant.activated': 'تفعيل متجر',
  'tenant.rent_payment_updated': 'تحديث سداد إيجار متجر',
  'impersonation.started': 'بدء جلسة انتحال',
  'impersonation.ended': 'إنهاء جلسة انتحال',
  'platform_settings.updated': 'تحديث إعدادات المنصة',
  'merchant.onboarding_completed': 'اكتمال إعداد متجر (انتحال)',
  'merchant.settings_updated': 'تحديث إعدادات متجر (انتحال)',
  'merchant.order_status_updated': 'تحديث حالة طلب (انتحال)',
} as const;

function getActionLabel(action: string): string {
  return (ACTION_LABELS as Record<string, string>)[action] ?? action;
}

const ACTION_BADGE_TONE: Record<string, 'primary' | 'warning' | 'danger' | 'success' | 'neutral'> =
  {
    'tenant.created': 'success',
    'tenant.suspended': 'danger',
    'tenant.activated': 'success',
    'tenant.rent_payment_updated': 'success',
    'impersonation.started': 'warning',
    'impersonation.ended': 'neutral',
    'platform_settings.updated': 'primary',
  };

export function AdminAuditLogsPage() {
  const { t } = useTranslation();

  const [tenantFilter, setTenantFilter] = useState('all');
  const [actionFilter, setActionFilter] = useState('all');

  const queryParams = useMemo(
    () => ({
      tenant_id: tenantFilter !== 'all' ? Number(tenantFilter) : undefined,
      action: actionFilter !== 'all' ? actionFilter : undefined,
    }),
    [tenantFilter, actionFilter],
  );

  const {
    data: logsRes,
    isLoading,
    isError,
    refetch,
    fetchNextPage,
    hasNextPage,
    isFetchingNextPage,
  } = useInfiniteQuery({
    queryKey: queryKeys.admin.auditLogs(queryParams),
    initialPageParam: 1,
    queryFn: ({ pageParam }) => fetchAdminAuditLogsApi({ ...queryParams, page: pageParam }),
    getNextPageParam: (lastPage) =>
      lastPage.meta && lastPage.meta.current_page < lastPage.meta.last_page
        ? lastPage.meta.current_page + 1
        : undefined,
  });

  const { data: tenantsRes } = useQuery({
    queryKey: queryKeys.admin.tenants({ per_page: 100 }),
    queryFn: () => fetchAdminTenantsApi({ per_page: 100 }),
  });

  const logs = useMemo(() => logsRes?.pages.flatMap((pageData) => pageData.data) ?? [], [logsRes]);
  const meta = logsRes?.pages[0]?.meta;
  const tenants = tenantsRes?.data ?? [];

  const columns: DataTableColumnDef<AuditLogItem>[] = [
    {
      accessorKey: 'action',
      header: 'الإجراء',
      cell: ({ row }) => {
        const action = row.original.action;
        return (
          <Badge variant={ACTION_BADGE_TONE[action] ?? 'primary'}>{getActionLabel(action)}</Badge>
        );
      },
    },
    {
      id: 'actor',
      header: 'المنفّذ',
      cell: ({ row }) => (
        <div className="flex flex-col">
          <span className="font-title text-title-sm text-on-surface">
            {row.original.actor?.name ?? 'النظام'}
          </span>
          {row.original.impersonator ? (
            <span className="font-body text-body-sm text-warning">
              منتحِل: {row.original.impersonator.name}
            </span>
          ) : null}
        </div>
      ),
    },
    {
      id: 'tenant',
      header: 'المتجر المرتبط',
      cell: ({ row }) => (
        <span className="font-body text-body-sm text-on-surface">
          {row.original.tenant?.app_name ?? 'على مستوى المنصة'}
        </span>
      ),
    },
    {
      accessorKey: 'ip_address',
      header: 'عنوان IP',
      cell: ({ row }) => (
        <span className="font-body text-body-sm text-on-surface-muted tabular-nums" dir="ltr">
          {row.original.ip_address || '—'}
        </span>
      ),
    },
    {
      accessorKey: 'created_at',
      header: 'التوقيت',
      cell: ({ row }) => (
        <span className="font-body text-body-sm text-on-surface-subtle tabular-nums">
          {formatDateTime(row.original.created_at)}
        </span>
      ),
    },
  ];

  return (
    <AppShell title={t('admin.auditLogs.pageTitle')} subtitle={t('admin.auditLogs.pageSubtitle')}>
      <Card className="overflow-hidden">
        <div className="px-5 py-4 border-b border-outline-subtle flex items-center justify-between gap-3 flex-wrap">
          <h2 className="font-headline text-title-lg text-on-surface tabular-nums">
            سجل العمليات المُدقّقة ({formatNumber(meta?.total ?? logs.length)})
          </h2>
          <div className="flex items-center gap-2.5 flex-wrap">
            <Select
              ariaLabel="تصفية حسب المتجر"
              value={tenantFilter}
              onValueChange={(val) => {
                setTenantFilter(val);
              }}
              className="w-48"
              options={[
                { value: 'all', label: 'كل المتاجر' },
                ...tenants.map((ten) => ({ value: String(ten.id), label: ten.app_name })),
              ]}
            />
            <Select
              ariaLabel="تصفية حسب نوع الإجراء"
              value={actionFilter}
              onValueChange={(val) => {
                setActionFilter(val);
              }}
              className="w-52"
              options={[
                { value: 'all', label: 'كل الإجراءات' },
                { value: 'tenant.created', label: ACTION_LABELS['tenant.created'] },
                { value: 'tenant.suspended', label: ACTION_LABELS['tenant.suspended'] },
                { value: 'tenant.activated', label: ACTION_LABELS['tenant.activated'] },
                {
                  value: 'tenant.rent_payment_updated',
                  label: ACTION_LABELS['tenant.rent_payment_updated'],
                },
                { value: 'impersonation.started', label: ACTION_LABELS['impersonation.started'] },
                { value: 'impersonation.ended', label: ACTION_LABELS['impersonation.ended'] },
                {
                  value: 'platform_settings.updated',
                  label: ACTION_LABELS['platform_settings.updated'],
                },
              ]}
            />
          </div>
        </div>

        <DataTable
          data={logs}
          columns={columns}
          isLoading={isLoading}
          isError={isError}
          onRetry={() => void refetch()}
          emptyTitle="لا توجد سجلات مطابقة"
          emptySubtitle="تُسجّل هنا كل حركات إنشاء وإيقاف وتفعيل المتاجر وجلسات الانتحال."
        />

        <InfiniteScrollSentinel
          hasNextPage={hasNextPage}
          isFetchingNextPage={isFetchingNextPage}
          onLoadMore={() => void fetchNextPage()}
          totalLoaded={logs.length}
          totalCount={meta?.total}
        />
      </Card>
    </AppShell>
  );
}
