import { useMemo, useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { CheckCircle2, Eye, Plus, ShieldAlert, ShieldBan, ShieldCheck } from 'lucide-react';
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
  Drawer,
  ErrorState,
  Select,
  TableSkeleton,
  Textarea,
  type DataTableColumnDef,
} from '@/components/ui';
import { resolveHomeRoute } from '@/features/auth/hooks/useAuth';
import { ApiError } from '@/lib/api';
import { formatCurrency, formatDateTime, formatNumber } from '@/lib/format';
import { queryKeys } from '@/lib/queryKeys';
import { applyTenantThemeColors } from '@/lib/theme';
import { useUiStore } from '@/stores/uiStore';
import type { TenantStatus, TenantSummary } from '@/types/api';
import {
  activateAdminTenantApi,
  fetchAdminTenantDetailApi,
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

  const [page, setPage] = useState(1);
  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState('all');
  const [sortBy, setSortBy] = useState('newest');
  const [createOpen, setCreateOpen] = useState(false);
  const [selectedTenantId, setSelectedTenantId] = useState<number | null>(null);
  const [suspendTarget, setSuspendTarget] = useState<TenantSummary | null>(null);
  const [suspendReason, setSuspendReason] = useState('');
  const [impersonateTarget, setImpersonateTarget] = useState<TenantSummary | null>(null);

  const queryParams = useMemo(
    () => ({
      page,
      search: search.trim() || undefined,
      status: statusFilter !== 'all' ? statusFilter : undefined,
      sort: sortBy,
    }),
    [page, search, statusFilter, sortBy],
  );

  const {
    data: tenantsRes,
    isLoading,
    isError,
    refetch,
  } = useQuery({
    queryKey: queryKeys.admin.tenants(queryParams),
    queryFn: () => fetchAdminTenantsApi(queryParams),
  });

  const {
    data: tenantDetail,
    isLoading: isDetailLoading,
    isError: isDetailError,
    refetch: refetchDetail,
  } = useQuery({
    queryKey: queryKeys.admin.tenant(selectedTenantId ?? 'none'),
    queryFn: () => fetchAdminTenantDetailApi(selectedTenantId as number),
    enabled: selectedTenantId !== null,
  });

  const invalidateAdminTenants = () => {
    void queryClient.invalidateQueries({ queryKey: ['admin', 'tenants'] });
    void queryClient.invalidateQueries({ queryKey: queryKeys.admin.overview });
    void queryClient.invalidateQueries({ queryKey: ['admin', 'audit-logs'] });
    if (selectedTenantId) {
      void queryClient.invalidateQueries({ queryKey: queryKeys.admin.tenant(selectedTenantId) });
    }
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
      setSelectedTenantId(null);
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

  const tenants = tenantsRes?.data ?? [];
  const meta = tenantsRes?.meta;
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
            <div className="flex flex-col min-w-0">
              <span className="font-title text-title-sm text-on-surface truncate">
                {tenant.app_name}
              </span>
              <span className="font-body text-body-sm text-on-surface-subtle truncate">
                {tenant.delivery_area ? `${tenant.delivery_area} • ` : ''}
                {formatNumber(tenant.products_count)} منتج
              </span>
            </div>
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
              aria-label={`عرض ${tenant.app_name}`}
              title="عرض تفاصيل المتجر"
              onClick={() => setSelectedTenantId(tenant.id)}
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
        setPage(1);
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
                    setPage(1);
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
                setPage(1);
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
      </div>

      {/* Create Merchant Dialog */}
      <CreateTenantDialog open={createOpen} onOpenChange={setCreateOpen} />

      {/* Tenant Detail Drawer */}
      <Drawer
        open={selectedTenantId !== null}
        onOpenChange={(open) => {
          if (!open) setSelectedTenantId(null);
        }}
        title={tenantDetail ? tenantDetail.tenant.app_name : 'تفاصيل المتجر'}
        subtitle={tenantDetail ? `Slug: ${tenantDetail.tenant.slug}` : undefined}
      >
        {isDetailLoading ? (
          <TableSkeleton rows={5} />
        ) : isDetailError || !tenantDetail ? (
          <ErrorState onRetry={() => void refetchDetail()} />
        ) : (
          <div className="flex flex-col gap-5">
            <div className="p-4 rounded-lg bg-surface border border-outline-subtle flex items-center justify-between gap-3 flex-wrap">
              <div className="flex items-center gap-3 min-w-0">
                {tenantDetail.tenant.logo_thumb_url ? (
                  <img
                    src={tenantDetail.tenant.logo_thumb_url}
                    alt={tenantDetail.tenant.app_name}
                    loading="lazy"
                    decoding="async"
                    className="w-12 h-12 rounded-md object-cover border border-outline-subtle shrink-0"
                  />
                ) : (
                  <span className="w-12 h-12 rounded-md bg-primary text-on-primary flex items-center justify-center font-headline text-title-lg shrink-0">
                    {tenantDetail.tenant.app_name.charAt(0)}
                  </span>
                )}
                <div className="flex flex-col min-w-0">
                  <span className="font-headline text-title-md text-on-surface truncate">
                    {tenantDetail.tenant.app_name}
                  </span>
                  <span
                    className="font-body text-body-sm text-on-surface-subtle tabular-nums"
                    dir="ltr"
                  >
                    {tenantDetail.tenant.email ||
                      tenantDetail.tenant.phone ||
                      tenantDetail.tenant.slug}
                  </span>
                </div>
              </div>
              <Badge variant={TENANT_STATUS_BADGE[tenantDetail.tenant.status]}>
                {t(`tenantStatus.${tenantDetail.tenant.status}`)}
              </Badge>
            </div>

            {tenantDetail.tenant.suspension_reason ? (
              <div className="p-3 rounded-md bg-error-container text-on-error-container font-body text-body-sm">
                سبب الإيقاف: {tenantDetail.tenant.suspension_reason}
              </div>
            ) : null}

            {/* Brand Colors & Contact */}
            <div className="p-4 rounded-lg bg-surface border border-outline-subtle flex flex-col gap-3">
              <h3 className="font-headline text-title-sm text-on-surface">
                ألوان التطبيق وبيانات التواصل
              </h3>
              <div className="flex items-center gap-3">
                <span
                  className="w-7 h-7 rounded-md border border-outline-subtle"
                  style={{ backgroundColor: tenantDetail.tenant.colors.primary }}
                  title={`Primary: ${tenantDetail.tenant.colors.primary}`}
                />
                <span
                  className="w-7 h-7 rounded-md border border-outline-subtle"
                  style={{ backgroundColor: tenantDetail.tenant.colors.secondary }}
                  title={`Secondary: ${tenantDetail.tenant.colors.secondary}`}
                />
                <span
                  className="w-7 h-7 rounded-md border border-outline-subtle"
                  style={{ backgroundColor: tenantDetail.tenant.colors.accent }}
                  title={`Accent: ${tenantDetail.tenant.colors.accent}`}
                />
              </div>
              <div className="grid grid-cols-2 gap-2 font-body text-body-sm text-on-surface-muted">
                <span>الهاتف: {tenantDetail.tenant.phone || '—'}</span>
                <span>واتساب: {tenantDetail.tenant.whatsapp || '—'}</span>
                <span className="col-span-2">العنوان: {tenantDetail.tenant.address || '—'}</span>
                <span className="col-span-2">
                  تاريخ التأسيس: {formatDateTime(tenantDetail.tenant.created_at)}
                </span>
              </div>
            </div>

            {/* Staff List */}
            <div className="flex flex-col gap-2">
              <h3 className="font-headline text-title-sm text-on-surface">
                حسابات الإدارة والموظفين ({formatNumber(tenantDetail.staff.length)})
              </h3>
              <div className="border border-outline-subtle rounded-lg divide-y divide-outline-subtle bg-surface">
                {tenantDetail.staff.map((member) => (
                  <div key={member.id} className="p-3 flex items-center justify-between gap-2">
                    <div className="flex flex-col">
                      <span className="font-title text-title-sm text-on-surface">
                        {member.name}
                      </span>
                      <span className="font-body text-body-sm text-on-surface-subtle" dir="ltr">
                        {member.email}
                      </span>
                    </div>
                    <Badge variant={member.status === 'active' ? 'success' : 'danger'}>
                      {member.status === 'active' ? t('common.active') : t('common.suspended')}
                    </Badge>
                  </div>
                ))}
              </div>
            </div>

            {/* Quick Admin Actions */}
            <div className="flex items-center gap-2 pt-2 border-t border-outline-subtle flex-wrap">
              <Button
                type="button"
                variant="secondary"
                onClick={() => setImpersonateTarget(tenantDetail.tenant)}
              >
                <ShieldAlert className="w-4 h-4" aria-hidden="true" />
                <span>الدخول كبوابة التاجر (انتحال)</span>
              </Button>

              {tenantDetail.tenant.status === 'suspended' ? (
                <Button
                  type="button"
                  variant="primary"
                  isLoading={activateMutation.isPending}
                  onClick={() => activateMutation.mutate(tenantDetail.tenant.id)}
                >
                  <CheckCircle2 className="w-4 h-4" aria-hidden="true" />
                  <span>إعادة تفعيل المتجر</span>
                </Button>
              ) : (
                <Button
                  type="button"
                  variant="danger"
                  onClick={() => {
                    setSuspendReason('');
                    setSuspendTarget(tenantDetail.tenant);
                  }}
                >
                  <ShieldBan className="w-4 h-4" aria-hidden="true" />
                  <span>إيقاف المتجر</span>
                </Button>
              )}
            </div>
          </div>
        )}
      </Drawer>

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
