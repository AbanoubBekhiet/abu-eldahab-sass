import { useMemo, useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import { Eye, Lock } from 'lucide-react';
import { useTranslation } from 'react-i18next';
import { AppShell } from '@/components/layout/AppShell';
import {
  Badge,
  Button,
  Card,
  DataTable,
  Drawer,
  ErrorState,
  Select,
  TableSkeleton,
  type DataTableColumnDef,
} from '@/components/ui';
import { OrderDetailContent } from '@/features/shared/OrderDetailContent';
import { ORDER_STATUS_BADGE } from '@/features/shared/orderDisplay';
import { formatCurrency, formatDateTime, formatNumber } from '@/lib/format';
import { queryKeys } from '@/lib/queryKeys';
import type { OrderSummary } from '@/types/api';
import {
  fetchAdminOrderDetailApi,
  fetchAdminOrdersApi,
  fetchAdminTenantsApi,
} from '../api/adminApi';

export function AdminOrdersPage() {
  const { t } = useTranslation();

  const [page, setPage] = useState(1);
  const [search, setSearch] = useState('');
  const [tenantFilter, setTenantFilter] = useState('all');
  const [statusFilter, setStatusFilter] = useState('all');
  const [selectedOrderId, setSelectedOrderId] = useState<number | null>(null);

  const queryParams = useMemo(
    () => ({
      page,
      search: search.trim() || undefined,
      tenant_id: tenantFilter !== 'all' ? Number(tenantFilter) : undefined,
      status: statusFilter !== 'all' ? statusFilter : undefined,
    }),
    [page, search, tenantFilter, statusFilter],
  );

  const {
    data: ordersRes,
    isLoading,
    isError,
    refetch,
  } = useQuery({
    queryKey: queryKeys.admin.orders(queryParams),
    queryFn: () => fetchAdminOrdersApi(queryParams),
  });

  const { data: tenantsRes } = useQuery({
    queryKey: queryKeys.admin.tenants({ per_page: 100 }),
    queryFn: () => fetchAdminTenantsApi({ per_page: 100 }),
  });

  const {
    data: orderDetail,
    isLoading: isDetailLoading,
    isError: isDetailError,
    refetch: refetchDetail,
  } = useQuery({
    queryKey: ['admin', 'orders', selectedOrderId],
    queryFn: () => fetchAdminOrderDetailApi(selectedOrderId as number),
    enabled: selectedOrderId !== null,
  });

  const orders = ordersRes?.data ?? [];
  const meta = ordersRes?.meta;
  const tenants = tenantsRes?.data ?? [];

  const columns: DataTableColumnDef<OrderSummary>[] = [
    {
      accessorKey: 'order_number',
      header: 'رقم الطلب',
      cell: ({ row }) => (
        <span className="font-title text-title-sm text-on-surface tabular-nums">
          #{row.original.order_number}
        </span>
      ),
    },
    {
      accessorKey: 'tenant_name',
      header: 'المتجر',
      cell: ({ row }) => (
        <span className="font-title text-title-sm text-secondary">
          {row.original.tenant_name || `متجر #${row.original.tenant_id}`}
        </span>
      ),
    },
    {
      accessorKey: 'customer_name',
      header: 'العميل',
      cell: ({ row }) => (
        <div className="flex flex-col">
          <span className="font-body text-body-md text-on-surface">
            {row.original.customer_name}
          </span>
          <span className="font-body text-body-sm text-on-surface-subtle tabular-nums" dir="ltr">
            {row.original.customer_phone}
          </span>
        </div>
      ),
    },
    {
      accessorKey: 'placed_at',
      header: 'التاريخ',
      cell: ({ row }) => (
        <span className="font-body text-body-sm text-on-surface-muted tabular-nums">
          {formatDateTime(row.original.placed_at)}
        </span>
      ),
    },
    {
      accessorKey: 'total',
      header: 'الإجمالي',
      cell: ({ row }) => (
        <span className="font-headline text-title-sm text-primary tabular-nums">
          {formatCurrency(row.original.total)}
        </span>
      ),
    },
    {
      accessorKey: 'status',
      header: 'الحالة',
      cell: ({ row }) => (
        <Badge variant={ORDER_STATUS_BADGE[row.original.status]}>
          {t(`orderStatus.${row.original.status}`)}
        </Badge>
      ),
    },
    {
      id: 'actions',
      header: 'عرض',
      enableSorting: false,
      cell: ({ row }) => (
        <Button
          type="button"
          size="sm"
          variant="outline"
          onClick={() => setSelectedOrderId(row.original.id)}
        >
          <Eye className="w-4 h-4 text-primary" aria-hidden="true" />
          <span>التفاصيل</span>
        </Button>
      ),
    },
  ];

  return (
    <AppShell
      title={t('admin.orders.pageTitle')}
      subtitle={t('admin.orders.pageSubtitle')}
      searchValue={search}
      onSearchChange={(val) => {
        setSearch(val);
        setPage(1);
      }}
      searchPlaceholder="ابحث برقم الطلب أو اسم العميل أو الهاتف..."
      headerActions={
        <Badge variant="neutral">
          <Lock className="w-3.5 h-3.5 me-1" aria-hidden="true" />
          وضع القراءة فقط
        </Badge>
      }
    >
      <Card className="overflow-hidden">
        <div className="px-5 py-4 border-b border-outline-subtle flex items-center justify-between gap-3 flex-wrap">
          <h2 className="font-headline text-title-lg text-on-surface tabular-nums">
            إجمالي الطلبات ({formatNumber(meta?.total ?? orders.length)})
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
              ariaLabel="تصفية حسب الحالة"
              value={statusFilter}
              onValueChange={(val) => {
                setStatusFilter(val);
                setPage(1);
              }}
              className="w-44"
              options={[
                { value: 'all', label: 'كل الحالات' },
                { value: 'pending', label: t('orderStatus.pending') },
                { value: 'confirmed', label: t('orderStatus.confirmed') },
                { value: 'preparing', label: t('orderStatus.preparing') },
                { value: 'out_for_delivery', label: t('orderStatus.out_for_delivery') },
                { value: 'delivered', label: t('orderStatus.delivered') },
                { value: 'cancelled', label: t('orderStatus.cancelled') },
              ]}
            />
          </div>
        </div>

        <DataTable
          data={orders}
          columns={columns}
          isLoading={isLoading}
          isError={isError}
          onRetry={() => void refetch()}
          emptyTitle="لا توجد طلبات مطابقة"
          emptySubtitle="جرّب تغيير المتجر أو حالة الطلب لعرض النتائج."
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

      {/* Read-Only Cross-Tenant Order Detail Drawer */}
      <Drawer
        open={selectedOrderId !== null}
        onOpenChange={(open) => {
          if (!open) setSelectedOrderId(null);
        }}
        title={orderDetail ? `تفاصيل الطلب #${orderDetail.order_number}` : 'تفاصيل الطلب'}
        subtitle={
          orderDetail?.tenant_name
            ? `المتجر: ${orderDetail.tenant_name} (عرض للقراءة فقط)`
            : 'عرض للقراءة فقط'
        }
      >
        {isDetailLoading ? (
          <TableSkeleton rows={6} />
        ) : isDetailError || !orderDetail ? (
          <ErrorState onRetry={() => void refetchDetail()} />
        ) : (
          <OrderDetailContent order={orderDetail} />
        )}
      </Drawer>
    </AppShell>
  );
}
