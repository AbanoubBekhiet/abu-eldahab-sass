import { useMemo, useState } from 'react';
import { useInfiniteQuery, useQuery } from '@tanstack/react-query';
import { Eye, Lock, ReceiptText, Store } from 'lucide-react';
import { useTranslation } from 'react-i18next';
import { AppShell } from '@/components/layout/AppShell';
import {
  Badge,
  Button,
  Card,
  DataTable,
  Drawer,
  ErrorState,
  InfiniteScrollSentinel,
  Select,
  TableSkeleton,
  type DataTableColumnDef,
} from '@/components/ui';
import { OrderDetailContent } from '@/features/shared/OrderDetailContent';
import { ORDER_STATUS_BADGE, ORDER_STATUS_CLASSES } from '@/features/shared/orderDisplay';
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

  const [search, setSearch] = useState('');
  const [tenantFilter, setTenantFilter] = useState('all');
  const [statusFilter, setStatusFilter] = useState('all');
  const [selectedOrderId, setSelectedOrderId] = useState<number | null>(null);

  const queryParams = useMemo(
    () => ({
      search: search.trim() || undefined,
      tenant_id: tenantFilter !== 'all' ? Number(tenantFilter) : undefined,
      status: statusFilter !== 'all' ? statusFilter : undefined,
    }),
    [search, tenantFilter, statusFilter],
  );

  const {
    data: ordersRes,
    isLoading,
    isError,
    refetch,
    fetchNextPage,
    hasNextPage,
    isFetchingNextPage,
  } = useInfiniteQuery({
    queryKey: queryKeys.admin.orders(queryParams),
    initialPageParam: 1,
    queryFn: ({ pageParam }) => fetchAdminOrdersApi({ ...queryParams, page: pageParam }),
    getNextPageParam: (lastPage) =>
      lastPage.meta && lastPage.meta.current_page < lastPage.meta.last_page
        ? lastPage.meta.current_page + 1
        : undefined,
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

  const orders = useMemo(
    () => ordersRes?.pages.flatMap((pageData) => pageData.data) ?? [],
    [ordersRes],
  );
  const meta = ordersRes?.pages[0]?.meta;
  const storeStats = meta?.store_stats ?? [];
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
        <Badge
          variant={ORDER_STATUS_BADGE[row.original.status]}
          className={ORDER_STATUS_CLASSES[row.original.status].badge}
        >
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
      }}
      searchPlaceholder="ابحث برقم الطلب أو اسم العميل أو الهاتف..."
      headerActions={
        <Badge variant="neutral">
          <Lock className="w-3.5 h-3.5 me-1" aria-hidden="true" />
          وضع القراءة فقط
        </Badge>
      }
    >
      <div className="flex flex-col gap-5">
        {storeStats.length > 0 ? (
          <Card className="p-4 flex flex-col gap-3">
            <div className="flex items-center justify-between gap-2 flex-wrap">
              <h2 className="font-headline text-title-md text-on-surface flex items-center gap-2">
                <ReceiptText className="w-4 h-4 text-primary" aria-hidden="true" />
                <span>إحصائية الطلبات لكل متجر (اليوم / هذا الشهر)</span>
              </h2>
              {tenantFilter !== 'all' ? (
                <Button
                  type="button"
                  size="sm"
                  variant="ghost"
                  onClick={() => setTenantFilter('all')}
                >
                  عرض كل المتاجر
                </Button>
              ) : null}
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
              {storeStats.map((stat) => {
                const isSelected = tenantFilter === String(stat.tenant_id);
                return (
                  <button
                    key={stat.tenant_id}
                    type="button"
                    onClick={() => setTenantFilter(isSelected ? 'all' : String(stat.tenant_id))}
                    className={`flex flex-col gap-2.5 rounded-lg border p-3 text-start transition-colors ${
                      isSelected
                        ? 'border-primary bg-primary/5'
                        : 'border-outline-subtle bg-surface hover:border-primary/40'
                    }`}
                  >
                    <div className="flex items-center gap-2.5 min-w-0">
                      <span className="w-8 h-8 rounded-lg bg-surface-container flex items-center justify-center shrink-0 overflow-hidden">
                        {stat.logo_thumb_url ? (
                          <img
                            src={stat.logo_thumb_url}
                            alt={stat.app_name}
                            className="w-full h-full object-cover"
                          />
                        ) : (
                          <Store className="w-4 h-4 text-primary" aria-hidden="true" />
                        )}
                      </span>
                      <span className="font-title text-title-sm text-on-surface truncate">
                        {stat.app_name}
                      </span>
                    </div>
                    <div className="flex items-center justify-between gap-2 text-body-sm">
                      <span className="text-on-surface-subtle">
                        اليوم:{' '}
                        <strong className="font-headline text-on-surface tabular-nums">
                          {formatNumber(stat.today_orders_count)}
                        </strong>
                      </span>
                      <span className="text-on-surface-subtle">
                        هذا الشهر:{' '}
                        <strong className="font-headline text-primary tabular-nums">
                          {formatNumber(stat.month_orders_count)}
                        </strong>
                      </span>
                    </div>
                  </button>
                );
              })}
            </div>
          </Card>
        ) : null}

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

          <InfiniteScrollSentinel
            hasNextPage={hasNextPage}
            isFetchingNextPage={isFetchingNextPage}
            onLoadMore={() => void fetchNextPage()}
            totalLoaded={orders.length}
            totalCount={meta?.total}
          />
        </Card>
      </div>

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
