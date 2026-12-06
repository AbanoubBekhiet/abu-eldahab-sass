import { useMemo, useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import { useTranslation } from 'react-i18next';
import { AppShell } from '@/components/layout/AppShell';
import { Badge, Button, Card, DataTable, Select, type DataTableColumnDef } from '@/components/ui';
import { formatDateTime, formatNumber } from '@/lib/format';
import { queryKeys } from '@/lib/queryKeys';
import type { AuditLogItem } from '@/types/api';
import { fetchAdminAuditLogsApi, fetchAdminTenantsApi } from '../api/adminApi';

const ACTION_LABELS = {
  'tenant.created': 'إنشاء متجر جديد',
  'tenant.suspended': 'إيقاف متجر',
  'tenant.activated': 'تفعيل متجر',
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
    'impersonation.started': 'warning',
    'impersonation.ended': 'neutral',
    'platform_settings.updated': 'primary',
  };

export function AdminAuditLogsPage() {
  const { t } = useTranslation();

  const [page, setPage] = useState(1);
  const [tenantFilter, setTenantFilter] = useState('all');
  const [actionFilter, setActionFilter] = useState('all');

  const queryParams = useMemo(
    () => ({
      page,
      tenant_id: tenantFilter !== 'all' ? Number(tenantFilter) : undefined,
      action: actionFilter !== 'all' ? actionFilter : undefined,
    }),
    [page, tenantFilter, actionFilter],
  );

  const {
    data: logsRes,
    isLoading,
    isError,
    refetch,
  } = useQuery({
    queryKey: queryKeys.admin.auditLogs(queryParams),
    queryFn: () => fetchAdminAuditLogsApi(queryParams),
  });

  const { data: tenantsRes } = useQuery({
    queryKey: queryKeys.admin.tenants({ per_page: 100 }),
    queryFn: () => fetchAdminTenantsApi({ per_page: 100 }),
  });

  const logs = logsRes?.data ?? [];
  const meta = logsRes?.meta;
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
                setPage(1);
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
                setPage(1);
              }}
              className="w-52"
              options={[
                { value: 'all', label: 'كل الإجراءات' },
                { value: 'tenant.created', label: ACTION_LABELS['tenant.created'] },
                { value: 'tenant.suspended', label: ACTION_LABELS['tenant.suspended'] },
                { value: 'tenant.activated', label: ACTION_LABELS['tenant.activated'] },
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

        {meta && meta.last_page > 1 ? (
          <div className="px-5 py-3 border-t border-outline-subtle flex items-center justify-between gap-3">
            <span className="font-body text-body-sm text-on-surface-subtle tabular-nums">
              صفحة {formatNumber(meta.current_page)} من {formatNumber(meta.last_page)}
            </span>
            <div className="flex items-center gap-2">
              <Button
                type="button"
                size="sm"
                variant="outline"
                disabled={page <= 1}
                onClick={() => setPage((p) => Math.max(1, p - 1))}
              >
                {t('common.prevPage')}
              </Button>
              <Button
                type="button"
                size="sm"
                variant="outline"
                disabled={page >= meta.last_page}
                onClick={() => setPage((p) => Math.min(meta.last_page, p + 1))}
              >
                {t('common.nextPage')}
              </Button>
            </div>
          </div>
        ) : null}
      </Card>
    </AppShell>
  );
}
