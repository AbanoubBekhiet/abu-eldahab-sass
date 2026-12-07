import { useMemo, useState } from 'react';
import { useInfiniteQuery, useQuery } from '@tanstack/react-query';
import { Eye, Lock, ShoppingCart, Store } from 'lucide-react';
import { useTranslation } from 'react-i18next';
import { AppShell } from '@/components/layout/AppShell';
import {
  Badge,
  Button,
  Card,
  DataTable,
  InfiniteScrollSentinel,
  Select,
  type DataTableColumnDef,
} from '@/components/ui';
import { CartDetailDrawer } from '@/features/shared/CartDetailDrawer';
import { formatCurrency, formatDateTime, formatNumber, formatRelativeTime } from '@/lib/format';
import { queryKeys } from '@/lib/queryKeys';
import type { ActiveCart } from '@/types/api';
import { fetchAdminActiveCartsApi, fetchAdminTenantsApi } from '../api/adminApi';

export function AdminActiveCartsPage() {
  const { t } = useTranslation();

  const [tenantFilter, setTenantFilter] = useState('all');
  const [selectedCart, setSelectedCart] = useState<ActiveCart | null>(null);

  const queryParams = useMemo(
    () => ({
      tenant_id: tenantFilter !== 'all' ? Number(tenantFilter) : undefined,
    }),
    [tenantFilter],
  );

  const {
    data: cartsRes,
    isLoading,
    isError,
    refetch,
    fetchNextPage,
    hasNextPage,
    isFetchingNextPage,
  } = useInfiniteQuery({
    queryKey: queryKeys.admin.activeCarts(queryParams),
    initialPageParam: 1,
    queryFn: ({ pageParam }) => fetchAdminActiveCartsApi({ ...queryParams, page: pageParam }),
    getNextPageParam: (lastPage) =>
      lastPage.meta && lastPage.meta.current_page < lastPage.meta.last_page
        ? lastPage.meta.current_page + 1
        : undefined,
  });

  const { data: tenantsRes } = useQuery({
    queryKey: queryKeys.admin.tenants({ per_page: 100 }),
    queryFn: () => fetchAdminTenantsApi({ per_page: 100 }),
  });

  const carts = useMemo(
    () => cartsRes?.pages.flatMap((pageData) => pageData.data) ?? [],
    [cartsRes],
  );
  const meta = cartsRes?.pages[0]?.meta;
  const storeStats = meta?.store_stats ?? [];
  const tenants = tenantsRes?.data ?? [];

  const columns: DataTableColumnDef<ActiveCart>[] = [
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
      id: 'customer',
      header: 'العميل',
      cell: ({ row }) => (
        <div className="flex flex-col">
          <span className="font-title text-title-sm text-on-surface">
            {row.original.customer?.name ?? 'عميل'}
          </span>
          {row.original.customer?.phone ? (
            <span className="font-body text-body-sm text-on-surface-subtle tabular-nums" dir="ltr">
              {row.original.customer.phone}
            </span>
          ) : null}
        </div>
      ),
    },
    {
      accessorKey: 'items_count',
      header: 'عدد المنتجات',
      cell: ({ row }) => (
        <Badge variant="primary">
          <ShoppingCart className="w-3.5 h-3.5 me-1" aria-hidden="true" />
          {formatNumber(row.original.items_count)} منتج
        </Badge>
      ),
    },
    {
      accessorKey: 'subtotal',
      header: 'القيمة الحالية',
      cell: ({ row }) => (
        <span className="font-headline text-title-sm text-primary tabular-nums">
          {formatCurrency(row.original.subtotal)}
        </span>
      ),
    },
    {
      accessorKey: 'last_activity_at',
      header: 'آخر نشاط',
      cell: ({ row }) => (
        <div className="flex flex-col">
          <span className="font-body text-body-sm text-on-surface">
            {formatRelativeTime(row.original.last_activity_at)}
          </span>
          <span className="font-body text-body-sm text-on-surface-subtle tabular-nums">
            {formatDateTime(row.original.last_activity_at)}
          </span>
        </div>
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
          onClick={() => setSelectedCart(row.original)}
        >
          <Eye className="w-4 h-4 text-primary" aria-hidden="true" />
          <span>التفاصيل</span>
        </Button>
      ),
    },
  ];

  return (
    <AppShell
      title={t('admin.activeCarts.pageTitle')}
      subtitle={t('admin.activeCarts.pageSubtitle')}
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
                <ShoppingCart className="w-4 h-4 text-primary" aria-hidden="true" />
                <span>إحصائية السلات النشطة لكل متجر</span>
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
                    className={`flex items-center justify-between gap-3 rounded-lg border p-3 text-start transition-colors ${
                      isSelected
                        ? 'border-primary bg-primary/5'
                        : 'border-outline-subtle bg-surface hover:border-primary/40'
                    }`}
                  >
                    <div className="flex items-center gap-2.5 min-w-0">
                      <span className="w-9 h-9 rounded-lg bg-surface-container flex items-center justify-center shrink-0 overflow-hidden">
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
                    <Badge variant={stat.active_carts_count > 0 ? 'primary' : 'neutral'}>
                      <span className="tabular-nums">{formatNumber(stat.active_carts_count)}</span>
                    </Badge>
                  </button>
                );
              })}
            </div>
          </Card>
        ) : null}

        <Card className="overflow-hidden">
          <div className="px-5 py-4 border-b border-outline-subtle flex items-center justify-between gap-3 flex-wrap">
            <h2 className="font-headline text-title-lg text-on-surface tabular-nums">
              السلات النشطة عبر المتاجر ({formatNumber(meta?.total ?? carts.length)})
            </h2>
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
          </div>

          <DataTable
            data={carts}
            columns={columns}
            isLoading={isLoading}
            isError={isError}
            onRetry={() => void refetch()}
            emptyTitle="لا توجد سلات نشطة"
            emptySubtitle="لا توجد حالياً سلات تحتوي على منتجات عبر المتاجر المختارة."
          />

          <InfiniteScrollSentinel
            hasNextPage={hasNextPage}
            isFetchingNextPage={isFetchingNextPage}
            onLoadMore={() => void fetchNextPage()}
            totalLoaded={carts.length}
            totalCount={meta?.total}
          />
        </Card>
      </div>

      <CartDetailDrawer cart={selectedCart} onClose={() => setSelectedCart(null)} />
    </AppShell>
  );
}
