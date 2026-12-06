import { useMemo, useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { AlertTriangle, CheckCircle2, Package, PackageX, Pencil, Plus, Trash2 } from 'lucide-react';
import { useTranslation } from 'react-i18next';
import { AppShell } from '@/components/layout/AppShell';
import {
  Badge,
  Button,
  Card,
  ConfirmDialog,
  DataTable,
  Select,
  type DataTableColumnDef,
} from '@/components/ui';
import { useAuthMe } from '@/features/auth/hooks/useAuth';
import { ApiError } from '@/lib/api';
import { formatCurrency, formatNumber } from '@/lib/format';
import { queryKeys } from '@/lib/queryKeys';
import { useUiStore } from '@/stores/uiStore';
import type { ProductItem, ProductStatus } from '@/types/api';
import { deleteProductApi, fetchCategoriesApi, fetchProductsApi } from '../api/merchantApi';
import { ProductFormDrawer } from '../components/ProductFormDrawer';

const PRODUCT_STATUS_BADGE: Record<ProductStatus, 'success' | 'neutral' | 'warning' | 'danger'> = {
  active: 'success',
  draft: 'neutral',
  out_of_stock: 'danger',
  archived: 'neutral',
};

export function MerchantProductsPage() {
  const { t } = useTranslation();
  const queryClient = useQueryClient();
  const pushToast = useUiStore((s) => s.pushToast);
  const { data: user } = useAuthMe();
  const currency = user?.tenant?.currency ?? 'ج.م';

  const [page, setPage] = useState(1);
  const [search, setSearch] = useState('');
  const [categoryId, setCategoryId] = useState('all');
  const [statusFilter, setStatusFilter] = useState('all');
  const [stockFilter, setStockFilter] = useState('all');
  const [drawerOpen, setDrawerOpen] = useState(false);
  const [editingProduct, setEditingProduct] = useState<ProductItem | null>(null);
  const [deletingProduct, setDeletingProduct] = useState<ProductItem | null>(null);

  const queryParams = useMemo(
    () => ({
      page,
      search: search.trim() || undefined,
      category_id: categoryId !== 'all' ? Number(categoryId) : undefined,
      status: statusFilter !== 'all' ? statusFilter : undefined,
      stock: stockFilter !== 'all' ? stockFilter : undefined,
    }),
    [page, search, categoryId, statusFilter, stockFilter],
  );

  const {
    data: productsRes,
    isLoading,
    isError,
    refetch,
  } = useQuery({
    queryKey: queryKeys.merchant.products(queryParams),
    queryFn: () => fetchProductsApi(queryParams),
  });

  const { data: flatCategories = [] } = useQuery({
    queryKey: queryKeys.merchant.categories({ flat: true }),
    queryFn: () => fetchCategoriesApi({ flat: true }),
  });

  const deleteMutation = useMutation({
    mutationFn: (productId: number) => deleteProductApi(productId),
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: ['merchant', 'products'] });
      void queryClient.invalidateQueries({ queryKey: queryKeys.merchant.overview });
      setDeletingProduct(null);
      pushToast({ tone: 'success', title: 'تم حذف المنتج بنجاح' });
    },
    onError: (error) => {
      const msg = error instanceof ApiError ? error.message : 'تعذر حذف المنتج';
      pushToast({ tone: 'error', title: msg });
    },
  });

  const products = productsRes?.data ?? [];
  const meta = productsRes?.meta;
  const summary = meta?.summary ?? {
    total: 0,
    in_stock: 0,
    low_stock: 0,
    out_of_stock: 0,
  };

  const openCreate = () => {
    setEditingProduct(null);
    setDrawerOpen(true);
  };

  const openEdit = (item: ProductItem) => {
    setEditingProduct(item);
    setDrawerOpen(true);
  };

  const columns: DataTableColumnDef<ProductItem>[] = [
    {
      accessorKey: 'name',
      header: 'المنتج',
      cell: ({ row }) => {
        const item = row.original;
        const thumb = item.images[0]?.thumb_url ?? item.images[0]?.url;
        return (
          <div className="flex items-center gap-3 min-w-0">
            {thumb ? (
              <img
                src={thumb}
                alt={item.name}
                loading="lazy"
                decoding="async"
                className="w-10 h-10 rounded-md object-cover border border-outline-subtle shrink-0"
              />
            ) : (
              <div className="w-10 h-10 rounded-md bg-ice-surface text-primary flex items-center justify-center shrink-0">
                <Package className="w-4 h-4" aria-hidden="true" />
              </div>
            )}
            <div className="flex flex-col min-w-0">
              <span className="font-title text-title-sm text-on-surface truncate">{item.name}</span>
              {item.variants && item.variants.length > 0 ? (
                <span className="font-body text-body-sm text-on-surface-subtle">
                  {formatNumber(item.variants.length)} متغيرات
                </span>
              ) : null}
            </div>
          </div>
        );
      },
    },
    {
      accessorKey: 'sku',
      header: 'SKU',
      cell: ({ row }) => (
        <span className="font-body text-body-sm text-on-surface-muted tabular-nums" dir="ltr">
          {row.original.sku || '—'}
        </span>
      ),
    },
    {
      accessorKey: 'category_name',
      header: 'القسم',
      cell: ({ row }) => (
        <span className="font-body text-body-sm text-on-surface">
          {row.original.category_name || '—'}
        </span>
      ),
    },
    {
      accessorKey: 'price',
      header: 'السعر',
      cell: ({ row }) => (
        <div className="flex flex-col">
          <span className="font-headline text-title-sm text-primary tabular-nums">
            {formatCurrency(row.original.price, currency)}
          </span>
          {row.original.compare_at_price ? (
            <span className="font-body text-body-sm text-on-surface-subtle line-through tabular-nums">
              {formatCurrency(row.original.compare_at_price, currency)}
            </span>
          ) : null}
        </div>
      ),
    },
    {
      accessorKey: 'stock_quantity',
      header: 'المخزون',
      cell: ({ row }) => {
        const item = row.original;
        const tone =
          item.stock_quantity <= 0
            ? 'danger'
            : item.stock_quantity <= item.low_stock_threshold
              ? 'warning'
              : 'success';
        return (
          <Badge variant={tone}>
            {formatNumber(item.stock_quantity)} {item.unit_label}
          </Badge>
        );
      },
    },
    {
      accessorKey: 'status',
      header: 'الحالة',
      cell: ({ row }) => (
        <Badge variant={PRODUCT_STATUS_BADGE[row.original.status]}>
          {t(`productStatus.${row.original.status}`)}
        </Badge>
      ),
    },
    {
      id: 'actions',
      header: 'إجراءات',
      enableSorting: false,
      cell: ({ row }) => (
        <div className="flex items-center gap-1.5">
          <Button
            type="button"
            variant="icon"
            aria-label={`تعديل ${row.original.name}`}
            onClick={() => openEdit(row.original)}
          >
            <Pencil className="w-4 h-4 text-primary" />
          </Button>
          <Button
            type="button"
            variant="icon"
            aria-label={`حذف ${row.original.name}`}
            onClick={() => setDeletingProduct(row.original)}
          >
            <Trash2 className="w-4 h-4 text-error" />
          </Button>
        </div>
      ),
    },
  ];

  return (
    <AppShell
      title={t('merchant.products.pageTitle')}
      subtitle={t('merchant.products.pageSubtitle')}
      searchValue={search}
      onSearchChange={(val) => {
        setSearch(val);
        setPage(1);
      }}
      searchPlaceholder="ابحث باسم المنتج أو رمز SKU..."
      headerActions={
        <Button type="button" onClick={openCreate}>
          <Plus className="w-4 h-4" aria-hidden="true" />
          <span>{t('merchant.products.addAction')}</span>
        </Button>
      }
    >
      <div className="flex flex-col gap-6">
        {/* 4-Card Inventory Summary Strip (vendor_products_inventory) */}
        <section
          aria-label="ملخص مخزون التاجر"
          className="grid grid-cols-2 lg:grid-cols-4 gap-4 items-stretch"
        >
          <Card className="p-4 flex items-center justify-between">
            <div className="flex flex-col gap-0.5">
              <span className="font-body text-body-sm text-on-surface-subtle">إجمالي الأصناف</span>
              <span className="font-headline text-headline-md text-on-surface tabular-nums">
                {formatNumber(summary.total)}
              </span>
            </div>
            <span className="w-10 h-10 rounded-md bg-ice-surface text-primary flex items-center justify-center">
              <Package className="w-5 h-5" aria-hidden="true" />
            </span>
          </Card>

          <Card className="p-4 flex items-center justify-between">
            <div className="flex flex-col gap-0.5">
              <span className="font-body text-body-sm text-on-surface-subtle">متوفر بالمخزون</span>
              <span className="font-headline text-headline-md text-primary tabular-nums">
                {formatNumber(summary.in_stock)}
              </span>
            </div>
            <span className="w-10 h-10 rounded-md bg-success-container text-on-success-container flex items-center justify-center">
              <CheckCircle2 className="w-5 h-5" aria-hidden="true" />
            </span>
          </Card>

          <Card className="p-4 flex items-center justify-between">
            <div className="flex flex-col gap-0.5">
              <span className="font-body text-body-sm text-on-surface-subtle">مخزون منخفض</span>
              <span className="font-headline text-headline-md text-on-warning-container tabular-nums">
                {formatNumber(summary.low_stock)}
              </span>
            </div>
            <span className="w-10 h-10 rounded-md bg-warning-container text-on-warning-container flex items-center justify-center">
              <AlertTriangle className="w-5 h-5" aria-hidden="true" />
            </span>
          </Card>

          <Card className="p-4 flex items-center justify-between">
            <div className="flex flex-col gap-0.5">
              <span className="font-body text-body-sm text-on-surface-subtle">نفد من المخزون</span>
              <span className="font-headline text-headline-md text-error tabular-nums">
                {formatNumber(summary.out_of_stock)}
              </span>
            </div>
            <span className="w-10 h-10 rounded-md bg-error-container text-on-error-container flex items-center justify-center">
              <PackageX className="w-5 h-5" aria-hidden="true" />
            </span>
          </Card>
        </section>

        {/* Products Table Card */}
        <Card className="overflow-hidden">
          <div className="px-5 py-4 border-b border-outline-subtle flex items-center justify-between gap-3 flex-wrap">
            <h2 className="font-headline text-title-lg text-on-surface tabular-nums">
              المنتجات المسجلة ({formatNumber(meta?.total ?? products.length)})
            </h2>
            <div className="flex items-center gap-2.5 flex-wrap">
              <Select
                ariaLabel="تصفية حسب القسم"
                value={categoryId}
                onValueChange={(val) => {
                  setCategoryId(val);
                  setPage(1);
                }}
                className="w-44"
                options={[
                  { value: 'all', label: 'كل الأقسام' },
                  ...flatCategories.map((c) => ({ value: String(c.id), label: c.name })),
                ]}
              />
              <Select
                ariaLabel="تصفية حسب الحالة"
                value={statusFilter}
                onValueChange={(val) => {
                  setStatusFilter(val);
                  setPage(1);
                }}
                className="w-40"
                options={[
                  { value: 'all', label: 'كل الحالات' },
                  { value: 'active', label: t('productStatus.active') },
                  { value: 'draft', label: t('productStatus.draft') },
                  { value: 'out_of_stock', label: t('productStatus.out_of_stock') },
                  { value: 'archived', label: t('productStatus.archived') },
                ]}
              />
              <Select
                ariaLabel="تصفية حسب المخزون"
                value={stockFilter}
                onValueChange={(val) => {
                  setStockFilter(val);
                  setPage(1);
                }}
                className="w-40"
                options={[
                  { value: 'all', label: 'كل المخزون' },
                  { value: 'low', label: 'مخزون منخفض' },
                  { value: 'out', label: 'نفد من المخزون' },
                ]}
              />
            </div>
          </div>

          <DataTable
            data={products}
            columns={columns}
            isLoading={isLoading}
            isError={isError}
            onRetry={() => void refetch()}
            emptyTitle="لا توجد منتجات مطابقة"
            emptySubtitle="أضف منتجات متجرك أو عدّل معايير البحث والتصفية."
            emptyAction={
              <Button onClick={openCreate}>
                <Plus className="w-4 h-4" aria-hidden="true" />
                <span>{t('merchant.products.addAction')}</span>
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

      <ProductFormDrawer
        open={drawerOpen}
        onOpenChange={setDrawerOpen}
        product={editingProduct}
        categories={flatCategories}
      />

      <ConfirmDialog
        open={Boolean(deletingProduct)}
        onOpenChange={(open) => {
          if (!open) setDeletingProduct(null);
        }}
        title={t('merchant.products.deleteTitle')}
        description={
          deletingProduct
            ? `هل أنت متأكد من حذف المنتج "${deletingProduct.name}" نهائياً؟`
            : t('merchant.products.deleteConfirm')
        }
        confirmLabel={t('common.delete')}
        isLoading={deleteMutation.isPending}
        onConfirm={() => {
          if (deletingProduct) deleteMutation.mutate(deletingProduct.id);
        }}
      />
    </AppShell>
  );
}
