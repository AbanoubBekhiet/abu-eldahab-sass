import { useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { History, MapPin, Phone, ShieldBan, ShieldCheck } from 'lucide-react';
import { useTranslation } from 'react-i18next';
import { AppShell } from '@/components/layout/AppShell';
import {
  Badge,
  Button,
  Card,
  ConfirmDialog,
  DataTable,
  Drawer,
  EmptyState,
  ErrorState,
  Select,
  TableSkeleton,
  type DataTableColumnDef,
} from '@/components/ui';
import { useAuthMe } from '@/features/auth/hooks/useAuth';
import { ApiError } from '@/lib/api';
import { formatCurrency, formatDateTime, formatNumber } from '@/lib/format';
import { queryKeys } from '@/lib/queryKeys';
import { useUiStore } from '@/stores/uiStore';
import type { CustomerItem, OrderStatus, UserStatus } from '@/types/api';
import {
  fetchCustomerDetailApi,
  fetchCustomersApi,
  updateCustomerStatusApi,
} from '../api/merchantApi';

const ORDER_STATUS_BADGE: Record<
  OrderStatus,
  'warning' | 'primary' | 'success' | 'danger' | 'neutral'
> = {
  pending: 'warning',
  confirmed: 'primary',
  preparing: 'primary',
  out_for_delivery: 'primary',
  delivered: 'success',
  cancelled: 'danger',
};

export function MerchantCustomersPage() {
  const { t } = useTranslation();
  const queryClient = useQueryClient();
  const pushToast = useUiStore((s) => s.pushToast);
  const { data: user } = useAuthMe();
  const currency = user?.tenant?.currency ?? 'ج.م';

  const [page, setPage] = useState(1);
  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState('all');
  const [selectedCustomerId, setSelectedCustomerId] = useState<number | null>(null);
  const [statusActionTarget, setStatusActionTarget] = useState<{
    customer: CustomerItem;
    nextStatus: UserStatus;
  } | null>(null);

  const queryParams = {
    page,
    search: search.trim() || undefined,
    status: statusFilter !== 'all' ? statusFilter : undefined,
  };

  const {
    data: customersRes,
    isLoading,
    isError,
    refetch,
  } = useQuery({
    queryKey: queryKeys.merchant.customers(queryParams),
    queryFn: () => fetchCustomersApi(queryParams),
  });

  const {
    data: customerDetail,
    isLoading: isDetailLoading,
    isError: isDetailError,
    refetch: refetchDetail,
  } = useQuery({
    queryKey: queryKeys.merchant.customer(selectedCustomerId ?? 'none'),
    queryFn: () => fetchCustomerDetailApi(selectedCustomerId as number),
    enabled: selectedCustomerId !== null,
  });

  const statusMutation = useMutation({
    mutationFn: ({ customerId, status }: { customerId: number; status: UserStatus }) =>
      updateCustomerStatusApi(customerId, status),
    onSuccess: (updated) => {
      void queryClient.invalidateQueries({ queryKey: ['merchant', 'customers'] });
      if (selectedCustomerId === updated.id) {
        void queryClient.invalidateQueries({ queryKey: queryKeys.merchant.customer(updated.id) });
      }
      setStatusActionTarget(null);
      pushToast({
        tone: 'success',
        title: updated.status === 'active' ? 'تم تفعيل حساب العميل' : 'تم إيقاف حساب العميل',
      });
    },
    onError: (error) => {
      const msg = error instanceof ApiError ? error.message : 'تعذر تحديث حالة العميل';
      pushToast({ tone: 'error', title: msg });
    },
  });

  const customers = customersRes?.data ?? [];
  const meta = customersRes?.meta;

  const columns: DataTableColumnDef<CustomerItem>[] = [
    {
      accessorKey: 'name',
      header: 'العميل',
      cell: ({ row }) => (
        <div className="flex items-center gap-3 min-w-0">
          <div className="w-9 h-9 rounded-full bg-mint-surface text-primary-deep flex items-center justify-center font-headline text-title-sm shrink-0">
            {row.original.name.charAt(0)}
          </div>
          <div className="flex flex-col min-w-0">
            <span className="font-title text-title-sm text-on-surface truncate">
              {row.original.name}
            </span>
            {row.original.email ? (
              <span className="font-body text-body-sm text-on-surface-subtle truncate" dir="ltr">
                {row.original.email}
              </span>
            ) : null}
          </div>
        </div>
      ),
    },
    {
      accessorKey: 'phone',
      header: 'رقم الهاتف',
      cell: ({ row }) => (
        <span className="font-body text-body-sm text-on-surface-muted tabular-nums" dir="ltr">
          {row.original.phone || '—'}
        </span>
      ),
    },
    {
      accessorKey: 'default_area',
      header: 'المنطقة',
      cell: ({ row }) => (
        <span className="font-body text-body-sm text-on-surface">
          {row.original.default_area || '—'}
        </span>
      ),
    },
    {
      accessorKey: 'orders_count',
      header: 'عدد الطلبات',
      cell: ({ row }) => (
        <span className="font-body text-body-sm text-on-surface tabular-nums">
          {formatNumber(row.original.orders_count)} طلب
        </span>
      ),
    },
    {
      accessorKey: 'total_spent',
      header: 'إجمالي الإنفاق',
      cell: ({ row }) => (
        <span className="font-headline text-title-sm text-primary tabular-nums">
          {formatCurrency(row.original.total_spent, currency)}
        </span>
      ),
    },
    {
      accessorKey: 'status',
      header: 'حالة الحساب',
      cell: ({ row }) => (
        <Badge variant={row.original.status === 'active' ? 'success' : 'danger'}>
          {row.original.status === 'active' ? t('common.active') : t('common.suspended')}
        </Badge>
      ),
    },
    {
      id: 'actions',
      header: 'إجراء',
      enableSorting: false,
      cell: ({ row }) => {
        const customer = row.original;
        const nextStatus: UserStatus = customer.status === 'active' ? 'suspended' : 'active';
        return (
          <div className="flex items-center gap-1.5">
            <Button
              type="button"
              size="sm"
              variant="outline"
              onClick={() => setSelectedCustomerId(customer.id)}
            >
              <History className="w-3.5 h-3.5 text-primary" aria-hidden="true" />
              <span>سجل الطلبات</span>
            </Button>
            <Button
              type="button"
              variant="icon"
              aria-label={customer.status === 'active' ? 'إيقاف الحساب' : 'تفعيل الحساب'}
              onClick={() => setStatusActionTarget({ customer, nextStatus })}
            >
              {customer.status === 'active' ? (
                <ShieldBan className="w-4 h-4 text-error" />
              ) : (
                <ShieldCheck className="w-4 h-4 text-success" />
              )}
            </Button>
          </div>
        );
      },
    },
  ];

  return (
    <AppShell
      title={t('merchant.customers.pageTitle')}
      subtitle={t('merchant.customers.pageSubtitle')}
      searchValue={search}
      onSearchChange={(val) => {
        setSearch(val);
        setPage(1);
      }}
      searchPlaceholder="ابحث باسم العميل أو رقم الهاتف..."
    >
      <Card className="overflow-hidden">
        <div className="px-5 py-4 border-b border-outline-subtle flex items-center justify-between gap-3 flex-wrap">
          <h2 className="font-headline text-title-lg text-on-surface tabular-nums">
            العملاء المسجلون ({formatNumber(meta?.total ?? customers.length)})
          </h2>
          <Select
            ariaLabel="تصفية حسب حالة الحساب"
            value={statusFilter}
            onValueChange={(val) => {
              setStatusFilter(val);
              setPage(1);
            }}
            className="w-44"
            options={[
              { value: 'all', label: 'كل الحسابات' },
              { value: 'active', label: t('common.active') },
              { value: 'suspended', label: t('common.suspended') },
            ]}
          />
        </div>

        <DataTable
          data={customers}
          columns={columns}
          isLoading={isLoading}
          isError={isError}
          onRetry={() => void refetch()}
          emptyTitle="لا يوجد عملاء بعد"
          emptySubtitle="سيظهر العملاء هنا بمجرد تسجيلهم في تطبيق المتجر."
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

      {/* Customer Detail & Orders History Drawer */}
      <Drawer
        open={selectedCustomerId !== null}
        onOpenChange={(open) => {
          if (!open) setSelectedCustomerId(null);
        }}
        title={customerDetail ? customerDetail.customer.name : 'تفاصيل العميل'}
        subtitle="العناوين المسجلة وسجل الطلبات الأخيرة"
      >
        {isDetailLoading ? (
          <TableSkeleton rows={5} />
        ) : isDetailError || !customerDetail ? (
          <ErrorState onRetry={() => void refetchDetail()} />
        ) : (
          <div className="flex flex-col gap-5">
            {/* Summary Info */}
            <div className="p-4 rounded-lg bg-surface border border-outline-subtle flex items-center justify-between gap-3 flex-wrap">
              <div className="flex flex-col gap-1">
                <span className="font-headline text-title-md text-on-surface">
                  {customerDetail.customer.name}
                </span>
                {customerDetail.customer.phone ? (
                  <span
                    className="inline-flex items-center gap-1.5 font-body text-body-sm text-on-surface-muted tabular-nums"
                    dir="ltr"
                  >
                    <Phone className="w-3.5 h-3.5" aria-hidden="true" />
                    {customerDetail.customer.phone}
                  </span>
                ) : null}
              </div>
              <div className="flex flex-col items-end gap-1">
                <Badge variant={customerDetail.customer.status === 'active' ? 'success' : 'danger'}>
                  {customerDetail.customer.status === 'active'
                    ? t('common.active')
                    : t('common.suspended')}
                </Badge>
                <span className="font-headline text-title-sm text-primary tabular-nums">
                  إجمالي الإنفاق: {formatCurrency(customerDetail.customer.total_spent, currency)}
                </span>
              </div>
            </div>

            {/* Saved Addresses */}
            <div className="flex flex-col gap-2">
              <h3 className="font-headline text-title-sm text-on-surface">العناوين المحفوظة</h3>
              {customerDetail.addresses.length === 0 ? (
                <p className="font-body text-body-sm text-on-surface-subtle">
                  لا توجد عناوين محفوظة لهذا العميل.
                </p>
              ) : (
                <div className="flex flex-col gap-2">
                  {customerDetail.addresses.map((addr) => (
                    <div
                      key={addr.id}
                      className="p-3 rounded-md bg-surface border border-outline-subtle flex items-start gap-2.5"
                    >
                      <MapPin className="w-4 h-4 text-primary shrink-0 mt-0.5" aria-hidden="true" />
                      <div className="flex flex-col gap-0.5">
                        <div className="flex items-center gap-2">
                          <span className="font-title text-title-sm text-on-surface">
                            {addr.label}
                          </span>
                          {addr.is_default ? <Badge variant="primary">افتراضي</Badge> : null}
                        </div>
                        <span className="font-body text-body-sm text-on-surface-muted">
                          {addr.city} — {addr.area}، {addr.street}
                          {addr.building ? ` (${addr.building})` : ''}
                        </span>
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>

            {/* Orders History */}
            <div className="flex flex-col gap-2">
              <h3 className="font-headline text-title-sm text-on-surface">
                الطلبات الأخيرة ({formatNumber(customerDetail.orders.length)})
              </h3>
              {customerDetail.orders.length === 0 ? (
                <EmptyState
                  title="لا توجد طلبات لهذا العميل"
                  subtitle="لم يقم هذا العميل بإرسال طلبات بعد."
                />
              ) : (
                <div className="divide-y divide-outline-subtle border border-outline-subtle rounded-md bg-surface">
                  {customerDetail.orders.map((order) => (
                    <div
                      key={order.id}
                      className="p-3 flex items-center justify-between gap-2 flex-wrap"
                    >
                      <div className="flex flex-col gap-0.5">
                        <span className="font-title text-title-sm text-on-surface tabular-nums">
                          #{order.order_number}
                        </span>
                        <span className="font-body text-body-sm text-on-surface-subtle">
                          {formatDateTime(order.placed_at)}
                        </span>
                      </div>
                      <div className="flex items-center gap-2">
                        <Badge variant={ORDER_STATUS_BADGE[order.status]}>
                          {t(`orderStatus.${order.status}`)}
                        </Badge>
                        <span className="font-headline text-title-sm text-primary tabular-nums">
                          {formatCurrency(order.total, currency)}
                        </span>
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>
          </div>
        )}
      </Drawer>

      {/* Suspend / Activate Confirmation */}
      <ConfirmDialog
        open={Boolean(statusActionTarget)}
        onOpenChange={(open) => {
          if (!open) setStatusActionTarget(null);
        }}
        title={
          statusActionTarget?.nextStatus === 'suspended'
            ? 'إيقاف حساب العميل'
            : 'إعادة تفعيل حساب العميل'
        }
        description={
          statusActionTarget?.nextStatus === 'suspended'
            ? `هل أنت متأكد من إيقاف حساب "${statusActionTarget.customer.name}"؟ لن يتمكن من تسجيل الدخول أو الطلب.`
            : `هل تريد إعادة تفعيل حساب "${statusActionTarget?.customer.name}"؟`
        }
        destructive={statusActionTarget?.nextStatus === 'suspended'}
        isLoading={statusMutation.isPending}
        onConfirm={() => {
          if (statusActionTarget) {
            statusMutation.mutate({
              customerId: statusActionTarget.customer.id,
              status: statusActionTarget.nextStatus,
            });
          }
        }}
      />
    </AppShell>
  );
}
