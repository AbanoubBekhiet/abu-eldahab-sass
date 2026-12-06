import { useMemo, useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import { Eye, Lock, ShoppingCart } from 'lucide-react';
import { useTranslation } from 'react-i18next';
import { AppShell } from '@/components/layout/AppShell';
import { Badge, Button, Card, DataTable, Select, type DataTableColumnDef } from '@/components/ui';
import { CartDetailDrawer } from '@/features/shared/CartDetailDrawer';
import { formatCurrency, formatDateTime, formatNumber, formatRelativeTime } from '@/lib/format';
import { queryKeys } from '@/lib/queryKeys';
import type { ActiveCart } from '@/types/api';
import { fetchAdminActiveCartsApi, fetchAdminTenantsApi } from '../api/adminApi';

export function AdminActiveCartsPage() {
  const { t } = useTranslation();

  const [page, setPage] = useState(1);
  const [tenantFilter, setTenantFilter] = useState('all');
  const [selectedCart, setSelectedCart] = useState<ActiveCart | null>(null);

  const queryParams = useMemo(
    () => ({
      page,
      tenant_id: tenantFilter !== 'all' ? Number(tenantFilter) : undefined,
    }),
    [page, tenantFilter],
  );

  const {
    data: cartsRes,
    isLoading,
    isError,
    refetch,
  } = useQuery({
    queryKey: queryKeys.admin.activeCarts(queryParams),
    queryFn: () => fetchAdminActiveCartsApi(queryParams),
  });

  const { data: tenantsRes } = useQuery({
    queryKey: queryKeys.admin.tenants({ per_page: 100 }),
    queryFn: () => fetchAdminTenantsApi({ per_page: 100 }),
  });

  const carts = cartsRes?.data ?? [];
  const meta = cartsRes?.meta;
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
              setPage(1);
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

      <CartDetailDrawer cart={selectedCart} onClose={() => setSelectedCart(null)} />
    </AppShell>
  );
}
