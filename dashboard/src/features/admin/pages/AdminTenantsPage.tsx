import { useMemo, useState } from 'react';
import { useInfiniteQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { Eye, Plus, ShieldAlert, ShieldBan, ShieldCheck } from 'lucide-react';
import { useTranslation } from 'react-i18next';
import { useNavigate } from 'react-router-dom';
import { AppShell } from '@/components/layout/AppShell';
import {
  Badge,
  Button,
  Card,
  ConfirmDialog,
  DataTable,
  Dialog,
  InfiniteScrollSentinel,
  Select,
  Textarea,
  type DataTableColumnDef,
} from '@/components/ui';
import { resolveHomeRoute } from '@/features/auth/hooks/useAuth';
import { ApiError } from '@/lib/api';
import { formatCurrency, formatNumber } from '@/lib/format';
import { queryKeys } from '@/lib/queryKeys';
import { applyTenantThemeColors } from '@/lib/theme';
import { useUiStore } from '@/stores/uiStore';
import type { TenantStatus, TenantSummary } from '@/types/api';
import {
  activateAdminTenantApi,
  fetchAdminTenantsApi,
  impersonateAdminTenantApi,
  suspendAdminTenantApi,
} from '../api/adminApi';
import { CreateTenantDialog } from '../components/CreateTenantDialog';

const TENANT_STATUS_BADGE: Record<TenantStatus, 'success' | 'warning' | 'danger'> = {
  active: 'success',
  pending_onboarding: 'warning',
  suspended: 'danger',
};

const FILTER_CHIPS: Array<{ value: string; label: string }> = [
  { value: 'all', label: 'الكل' },
  { value: 'active', label: 'نشط' },
  { value: 'pending_onboarding', label: 'قيد الإعداد' },
  { value: 'suspended', label: 'موقوف' },
];

export function AdminTenantsPage() {
  const { t } = useTranslation();
  const navigate = useNavigate();
  const queryClient = useQueryClient();
  const pushToast = useUiStore((s) => s.pushToast);

  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState('all');
  const [sortBy, setSortBy] = useState('newest');
  const [createOpen, setCreateOpen] = useState(false);
  const [suspendTarget, setSuspendTarget] = useState<TenantSummary | null>(null);
  const [suspendReason, setSuspendReason] = useState('');
  const [impersonateTarget, setImpersonateTarget] = useState<TenantSummary | null>(null);

  const queryParams = useMemo(
    () => ({
      search: search.trim() || undefined,
      status: statusFilter !== 'all' ? statusFilter : undefined,
      sort: sortBy,
    }),
    [search, statusFilter, sortBy],
  );

  const {
    data: tenantsRes,
    isLoading,
    isError,
    refetch,
    fetchNextPage,
    hasNextPage,
    isFetchingNextPage,
  } = useInfiniteQuery({
    queryKey: queryKeys.admin.tenants(queryParams),
    initialPageParam: 1,
    queryFn: ({ pageParam }) => fetchAdminTenantsApi({ ...queryParams, page: pageParam }),
    getNextPageParam: (lastPage) =>
      lastPage.meta && lastPage.meta.current_page < lastPage.meta.last_page
        ? lastPage.meta.current_page + 1
        : undefined,
  });

  const invalidateAdminTenants = () => {
    void queryClient.invalidateQueries({ queryKey: ['admin', 'tenants'] });
    void queryClient.invalidateQueries({ queryKey: queryKeys.admin.overview });
    void queryClient.invalidateQueries({ queryKey: ['admin', 'audit-logs'] });
  };

  const suspendMutation = useMutation({
    mutationFn: ({ id, reason }: { id: number; reason: string }) =>
      suspendAdminTenantApi(id, reason),
    onSuccess: (updated) => {
      invalidateAdminTenants();
      setSuspendTarget(null);
      setSuspendReason('');
      pushToast({ tone: 'info', title: `تم إيقاف متجر "${updated.app_name}" مؤقتاً` });
    },
    onError: (error) => {
      const msg = error instanceof ApiError ? error.message : 'تعذر إيقاف المتجر';
      pushToast({ tone: 'error', title: msg });
    },
  });

  const activateMutation = useMutation({
    mutationFn: (id: number) => activateAdminTenantApi(id),
    onSuccess: (updated) => {
      invalidateAdminTenants();
      pushToast({ tone: 'success', title: `تم تفعيل متجر "${updated.app_name}"` });
    },
    onError: (error) => {
      const msg = error instanceof ApiError ? error.message : 'تعذر تفعيل المتجر';
      pushToast({ tone: 'error', title: msg });
    },
  });

  const impersonateMutation = useMutation({
    mutationFn: (id: number) => impersonateAdminTenantApi(id),
    onSuccess: async (payload) => {
      setImpersonateTarget(null);
      queryClient.setQueryData(queryKeys.auth.me, payload.user);
      await queryClient.invalidateQueries({ queryKey: queryKeys.auth.me });
      applyTenantThemeColors(payload.user.tenant?.colors ?? payload.impersonated_tenant.colors);
      pushToast({
        tone: 'info',
        title: `بدأت جلسة الانتحال لمتجر "${payload.impersonated_tenant.app_name}"`,
      });
      navigate(resolveHomeRoute(payload.user), { replace: true });
    },
    onError: (error) => {
      const msg = error instanceof ApiError ? error.message : 'تعذر بدء جلسة الانتحال';
      pushToast({ tone: 'error', title: msg });
    },
  });

  const tenants = useMemo(
    () => tenantsRes?.pages.flatMap((pageData) => pageData.data) ?? [],
    [tenantsRes],
  );
  const meta = tenantsRes?.pages[0]?.meta;
  const counts = meta?.counts;

  const columns: DataTableColumnDef<TenantSummary>[] = [
    {
      accessorKey: 'app_name',
      header: 'المتجر',
      cell: ({ row }) => {
        const tenant = row.original;
        return (
          <div className="flex items-center gap-3 min-w-0">
            {tenant.logo_thumb_url ? (
              <img
                src={tenant.logo_thumb_url}
                alt={tenant.app_name}
                loading="lazy"
                decoding="async"
                className="w-10 h-10 rounded-md object-cover border border-outline-subtle shrink-0"
              />
            ) : (
              <span className="w-10 h-10 rounded-md bg-primary text-on-primary flex items-center justify-center font-headline text-title-md shrink-0">
                {tenant.app_name.charAt(0)}
              </span>
            )}
            <button
              type="button"
              onClick={() => navigate(`/admin/tenants/${tenant.id}`)}
              className="flex flex-col min-w-0 text-start hover:underline cursor-pointer"
            >
              <span className="font-title text-title-sm text-on-surface truncate">
                {tenant.app_name}
              </span>
              <span className="font-body text-body-sm text-on-surface-subtle truncate">
                {tenant.delivery_area ? `${tenant.delivery_area} • ` : ''}
                {formatNumber(tenant.products_count)} منتج
              </span>
            </button>
          </div>
        );
      },
    },
    {
      accessorKey: 'phone',
      header: 'التواصل',
      cell: ({ row }) => (
        <div className="flex flex-col">
          <span className="font-body text-body-sm text-on-surface tabular-nums" dir="ltr">
            {row.original.phone || '—'}
          </span>
          {row.original.email ? (
            <span className="font-body text-body-sm text-on-surface-subtle truncate" dir="ltr">
              {row.original.email}
            </span>
          ) : null}
        </div>
      ),
    },
    {
      accessorKey: 'orders_count',
      header: 'الطلبات',
      cell: ({ row }) => (
        <span className="font-body text-body-md text-on-surface tabular-nums">
          {formatNumber(row.original.orders_count)}
        </span>
      ),
    },
    {
      accessorKey: 'total_sales',
      header: 'المبيعات',
      cell: ({ row }) => (
        <span className="font-headline text-title-sm text-primary tabular-nums">
          {formatCurrency(row.original.total_sales)}
        </span>
      ),
    },
    {
      accessorKey: 'status',
      header: 'الحالة',
      cell: ({ row }) => (
        <Badge variant={TENANT_STATUS_BADGE[row.original.status]}>
          {t(`tenantStatus.${row.original.status}`)}
        </Badge>
      ),
    },
    {
      id: 'rent_status',
      header: 'إيجار الشهر',
      enableSorting: false,
      cell: ({ row }) => (
        <Badge variant={row.original.current_month_rent_paid ? 'success' : 'warning'}>
          {row.original.current_month_rent_paid ? 'مدفوع' : 'غير مدفوع'}
        </Badge>
      ),
    },
    {
      id: 'actions',
      header: 'الإجراءات',
      enableSorting: false,
      cell: ({ row }) => {
        const tenant = row.original;
        return (
          <div className="flex items-center gap-1.5">
            <Button
              type="button"
              variant="icon"
              aria-label={`عرض بروفايل ${tenant.app_name}`}
              title="فتح بروفايل المنصة"
              onClick={() => navigate(`/admin/tenants/${tenant.id}`)}
            >
              <Eye className="w-4 h-4 text-primary" />
            </Button>
            <Button
              type="button"
              variant="icon"
              aria-label={`انتحال ${tenant.app_name}`}
              title="الدخول كبوابة التاجر (انتحال مُسجَّل)"
              onClick={() => setImpersonateTarget(tenant)}
            >
              <ShieldAlert className="w-4 h-4 text-secondary" />
            </Button>
            {tenant.status === 'suspended' ? (
              <Button
                type="button"
                variant="icon"
                aria-label={`تفعيل ${tenant.app_name}`}
                title="إعادة تفعيل المتجر"
                disabled={activateMutation.isPending}
                onClick={() => activateMutation.mutate(tenant.id)}
              >
                <ShieldCheck className="w-4 h-4 text-success" />
              </Button>
            ) : (
              <Button
                type="button"
                variant="icon"
                aria-label={`إيقاف ${tenant.app_name}`}
                title="إيقاف مؤقت"
                onClick={() => {
                  setSuspendReason('');
                  setSuspendTarget(tenant);
                }}
              >
                <ShieldBan className="w-4 h-4 text-error" />
              </Button>
            )}
          </div>
        );
      },
    },
  ];

  return (
    <AppShell
      title={t('admin.tenants.pageTitle')}
      subtitle={t('admin.tenants.pageSubtitle')}
      searchValue={search}
      onSearchChange={(val) => {
        setSearch(val);
      }}
      searchPlaceholder="ابحث باسم المتجر أو الهاتف أو البريد..."
      headerActions={
        <Button type="button" onClick={() => setCreateOpen(true)}>
          <Plus className="w-4 h-4" aria-hidden="true" />
          <span>{t('admin.tenants.addAction')}</span>
        </Button>
      }
    >
      <div className="flex flex-col gap-5">
        {/* Stitch Status Filter Strip + Sort */}
        <section
          aria-label="تصفية المتاجر"
          className="flex flex-wrap items-center justify-between gap-3"
        >
          <div className="flex items-center gap-2 flex-wrap">
            {FILTER_CHIPS.map((chip) => {
              const count = counts?.[chip.value as keyof typeof counts];
              const isSelected = statusFilter === chip.value;
              return (
                <button
                  key={chip.value}
                  type="button"
                  onClick={() => {
                    setStatusFilter(chip.value);
                  }}
                  className={`px-4 py-1.5 rounded-full font-label text-label-md transition-colors duration-state-change cursor-pointer ${
                    isSelected
                      ? 'bg-primary text-on-primary'
                      : 'bg-surface-card border border-outline-subtle text-on-surface-muted hover:border-primary'
                  }`}
                >
                  {chip.label}
                  {count !== undefined ? ` (${formatNumber(count)})` : ''}
                </button>
              );
            })}
          </div>

          <div className="flex items-center gap-2">
            <span className="font-body text-body-sm text-on-surface-subtle">ترتيب حسب:</span>
            <Select
              ariaLabel="ترتيب المتاجر"
              value={sortBy}
              onValueChange={(val) => {
                setSortBy(val);
              }}
              className="w-44"
              options={[
                { value: 'newest', label: 'الأحدث انضماماً' },
                { value: 'sales', label: 'الأعلى مبيعاً' },
                { value: 'orders', label: 'عدد الطلبات' },
              ]}
            />
          </div>
        </section>

        {/* Vendors Table */}
        <Card className="overflow-hidden">
          <DataTable
            data={tenants}
            columns={columns}
            isLoading={isLoading}
            isError={isError}
            onRetry={() => void refetch()}
            emptyTitle="لا يوجد تجار مطابقون"
            emptySubtitle="أنشئ حساب تاجر جديد ليبدأ بإعداد تطبيق متجره."
            emptyAction={
              <Button onClick={() => setCreateOpen(true)}>
                <Plus className="w-4 h-4" aria-hidden="true" />
                <span>{t('admin.tenants.addAction')}</span>
              </Button>
            }
          />

          <InfiniteScrollSentinel
            hasNextPage={hasNextPage}
            isFetchingNextPage={isFetchingNextPage}
            onLoadMore={() => void fetchNextPage()}
            totalLoaded={tenants.length}
            totalCount={meta?.total}
          />
        </Card>
      </div>

      {/* Create Merchant Dialog */}
      <CreateTenantDialog open={createOpen} onOpenChange={setCreateOpen} />

      {/* Suspend Dialog with optional reason */}
      <Dialog
        open={Boolean(suspendTarget)}
        onOpenChange={(open) => {
          if (!open) setSuspendTarget(null);
        }}
        title="تأكيد إيقاف المتجر"
        description={
          suspendTarget
            ? `هل أنت متأكد من إيقاف متجر "${suspendTarget.app_name}" مؤقتاً؟`
            : undefined
        }
        maxWidthClassName="max-w-md"
      >
        <div className="flex flex-col gap-4">
          <Textarea
            label="سبب الإيقاف (اختياري)"
            rows={3}
            placeholder="أدخل سبب الإيقاف ليظهر في سجل المتجر والتدقيق..."
            value={suspendReason}
            onChange={(e) => setSuspendReason(e.target.value)}
          />
          <div className="flex items-center justify-end gap-2">
            <Button variant="outline" onClick={() => setSuspendTarget(null)}>
              {t('common.cancel')}
            </Button>
            <Button
              variant="danger"
              isLoading={suspendMutation.isPending}
              onClick={() => {
                if (suspendTarget) {
                  suspendMutation.mutate({ id: suspendTarget.id, reason: suspendReason.trim() });
                }
              }}
            >
              تأكيد الإيقاف
            </Button>
          </div>
        </div>
      </Dialog>

      {/* Audited Impersonation Confirmation */}
      <ConfirmDialog
        open={Boolean(impersonateTarget)}
        onOpenChange={(open) => {
          if (!open) setImpersonateTarget(null);
        }}
        title="بدء جلسة انتحال مُسجَّلة"
        description={
          impersonateTarget
            ? `ستدخل الآن إلى بوابة متجر "${impersonateTarget.app_name}" بوضع الانتحال. جميع الإجراءات يتم تسجيلها في سجل التدقيق.`
            : ''
        }
        confirmLabel="متابعة والانتحال"
        destructive={false}
        isLoading={impersonateMutation.isPending}
        onConfirm={() => {
          if (impersonateTarget) {
            impersonateMutation.mutate(impersonateTarget.id);
          }
        }}
      />
    </AppShell>
  );
}
