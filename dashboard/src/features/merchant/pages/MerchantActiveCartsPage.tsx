import { useMemo, useState } from 'react';
import { useInfiniteQuery } from '@tanstack/react-query';
import { Eye, ShoppingCart } from 'lucide-react';
import { useTranslation } from 'react-i18next';
import { AppShell } from '@/components/layout/AppShell';
import {
  Badge,
  Button,
  Card,
  DataTable,
  InfiniteScrollSentinel,
  type DataTableColumnDef,
} from '@/components/ui';
import { useAuthMe } from '@/features/auth/hooks/useAuth';
import { CartDetailDrawer } from '@/features/shared/CartDetailDrawer';
import { formatCurrency, formatDateTime, formatNumber, formatRelativeTime } from '@/lib/format';
import { queryKeys } from '@/lib/queryKeys';
import type { ActiveCart } from '@/types/api';
import { fetchMerchantActiveCartsApi } from '../api/merchantApi';

export function MerchantActiveCartsPage() {
  const { t } = useTranslation();
  const { data: user } = useAuthMe();
  const currency = user?.tenant?.currency ?? 'ج.م';

  const [selectedCart, setSelectedCart] = useState<ActiveCart | null>(null);

  const {
    data: cartsRes,
    isLoading,
    isError,
    refetch,
    fetchNextPage,
    hasNextPage,
    isFetchingNextPage,
  } = useInfiniteQuery({
    queryKey: queryKeys.merchant.activeCarts({}),
    initialPageParam: 1,
    queryFn: ({ pageParam }) => fetchMerchantActiveCartsApi({ page: pageParam }),
    getNextPageParam: (lastPage) =>
      lastPage.meta && lastPage.meta.current_page < lastPage.meta.last_page
        ? lastPage.meta.current_page + 1
        : undefined,
  });

  const carts = useMemo(
    () => cartsRes?.pages.flatMap((pageData) => pageData.data) ?? [],
    [cartsRes],
  );
  const meta = cartsRes?.pages[0]?.meta;

  const columns: DataTableColumnDef<ActiveCart>[] = [
    {
      id: 'customer',
      header: 'العميل',
      cell: ({ row }) => {
        const customer = row.original.customer;
        return (
          <div className="flex items-center gap-3 min-w-0">
            <div className="w-9 h-9 rounded-full bg-ice-surface text-primary flex items-center justify-center font-headline text-title-sm shrink-0">
              {customer?.name.charAt(0) ?? 'ع'}
            </div>
            <div className="flex flex-col min-w-0">
              <span className="font-title text-title-sm text-on-surface truncate">
                {customer?.name ?? 'عميل'}
              </span>
              {customer?.phone ? (
                <span
                  className="font-body text-body-sm text-on-surface-subtle tabular-nums"
                  dir="ltr"
                >
                  {customer.phone}
                </span>
              ) : null}
            </div>
          </div>
        );
      },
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
          {formatCurrency(row.original.subtotal, currency)}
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
      header: 'التفاصيل',
      enableSorting: false,
      cell: ({ row }) => (
        <Button
          type="button"
          size="sm"
          variant="outline"
          onClick={() => setSelectedCart(row.original)}
        >
          <Eye className="w-4 h-4 text-primary" aria-hidden="true" />
          <span>عرض السلة</span>
        </Button>
      ),
    },
  ];

  return (
    <AppShell
      title={t('merchant.activeCarts.pageTitle')}
      subtitle={t('merchant.activeCarts.pageSubtitle')}
    >
      <Card className="overflow-hidden">
        <div className="px-5 py-4 border-b border-outline-subtle flex items-center justify-between">
          <h2 className="font-headline text-title-lg text-on-surface tabular-nums">
            السلات النشطة حالياً ({formatNumber(meta?.total ?? carts.length)})
          </h2>
        </div>

        <DataTable
          data={carts}
          columns={columns}
          isLoading={isLoading}
          isError={isError}
          onRetry={() => void refetch()}
          emptyTitle="لا توجد سلات نشطة حالياً"
          emptySubtitle="تظهر هنا سلات التسوق المفتوحة التي تحتوي على منتجات قبل إتمام الطلب."
        />

        <InfiniteScrollSentinel
          hasNextPage={hasNextPage}
          isFetchingNextPage={isFetchingNextPage}
          onLoadMore={() => void fetchNextPage()}
          totalLoaded={carts.length}
          totalCount={meta?.total}
        />
      </Card>

      <CartDetailDrawer
        cart={selectedCart}
        onClose={() => setSelectedCart(null)}
        currency={currency}
        tenantLogoUrl={user?.tenant?.logo_thumb_url ?? user?.tenant?.logo_url ?? null}
      />
    </AppShell>
  );
}
