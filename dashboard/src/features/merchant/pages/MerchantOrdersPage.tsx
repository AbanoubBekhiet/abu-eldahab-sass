import { useMemo, useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { Eye } from 'lucide-react';
import { useTranslation } from 'react-i18next';
import { AppShell } from '@/components/layout/AppShell';
import {
  Badge,
  Button,
  Card,
  ConfirmDialog,
  DataTable,
  Drawer,
  ErrorState,
  Select,
  TableSkeleton,
  Textarea,
  type DataTableColumnDef,
} from '@/components/ui';
import { useAuthMe } from '@/features/auth/hooks/useAuth';
import { OrderDetailContent } from '@/features/shared/OrderDetailContent';
import { ORDER_STATUS_BADGE, ORDER_TRANSITIONS } from '@/features/shared/orderDisplay';
import { ApiError } from '@/lib/api';
import { formatCurrency, formatDateTime, formatNumber } from '@/lib/format';
import { queryKeys } from '@/lib/queryKeys';
import { useUiStore } from '@/stores/uiStore';
import type { OrderStatus, OrderSummary, PaymentStatus } from '@/types/api';
import {
  fetchMerchantOrderDetailApi,
  fetchMerchantOrdersApi,
  updateOrderStatusApi,
} from '../api/merchantApi';

const STATUS_FILTER_PILLS: Array<{ value: string; label: string }> = [
  { value: 'all', label: 'الكل' },
  { value: 'pending', label: 'قيد الانتظار' },
  { value: 'confirmed', label: 'مؤكد' },
  { value: 'preparing', label: 'جاري التجهيز' },
  { value: 'out_for_delivery', label: 'في الطريق للتوصيل' },
  { value: 'delivered', label: 'تم التوصيل' },
  { value: 'cancelled', label: 'ملغي' },
];

export function MerchantOrdersPage() {
  const { t } = useTranslation();
  const queryClient = useQueryClient();
  const pushToast = useUiStore((s) => s.pushToast);
  const { data: user } = useAuthMe();
  const currency = user?.tenant?.currency ?? 'ج.م';

  const [page, setPage] = useState(1);
  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState('all');
  const [paymentStatusFilter, setPaymentStatusFilter] = useState('all');
  const [selectedOrderId, setSelectedOrderId] = useState<number | null>(null);
  const [transitionNote, setTransitionNote] = useState('');
  const [cancelDialogOrder, setCancelDialogOrder] = useState<OrderSummary | null>(null);

  const queryParams = useMemo(
    () => ({
      page,
      search: search.trim() || undefined,
      status: statusFilter !== 'all' ? statusFilter : undefined,
      payment_status: paymentStatusFilter !== 'all' ? paymentStatusFilter : undefined,
    }),
    [page, search, statusFilter, paymentStatusFilter],
  );

  const {
    data: ordersRes,
    isLoading,
    isError,
    refetch,
  } = useQuery({
    queryKey: queryKeys.merchant.orders(queryParams),
    queryFn: () => fetchMerchantOrdersApi(queryParams),
  });

  const {
    data: orderDetail,
    isLoading: isDetailLoading,
    isError: isDetailError,
    refetch: refetchDetail,
  } = useQuery({
    queryKey: queryKeys.merchant.order(selectedOrderId ?? 'none'),
    queryFn: () => fetchMerchantOrderDetailApi(selectedOrderId as number),
    enabled: selectedOrderId !== null,
  });

  const updateStatusMutation = useMutation({
    mutationFn: ({
      orderId,
      status,
      paymentStatus,
      note,
      cancellationReason,
    }: {
      orderId: number;
      status: OrderStatus;
      paymentStatus?: PaymentStatus;
      note?: string;
      cancellationReason?: string;
    }) =>
      updateOrderStatusApi(orderId, {
        status,
        payment_status: paymentStatus,
        note: note || null,
        cancellation_reason: cancellationReason || null,
      }),
    onSuccess: (updated) => {
      queryClient.setQueryData(queryKeys.merchant.order(updated.id), updated);
      void queryClient.invalidateQueries({ queryKey: ['merchant', 'orders'] });
      void queryClient.invalidateQueries({ queryKey: queryKeys.merchant.overview });
      setTransitionNote('');
      setCancelDialogOrder(null);
      pushToast({
        tone: 'success',
        title: `تم تحديث حالة الطلب #${updated.order_number} إلى ${t(`orderStatus.${updated.status}`)}`,
      });
    },
    onError: (error) => {
      const msg = error instanceof ApiError ? error.message : 'تعذر تحديث حالة الطلب';
      pushToast({ tone: 'error', title: msg });
    },
  });

  const orders = ordersRes?.data ?? [];
  const meta = ordersRes?.meta;
  const counts = meta?.counts;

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
          {formatCurrency(row.original.total, currency)}
        </span>
      ),
    },
    {
      accessorKey: 'payment_status',
      header: 'حالة الدفع',
      cell: ({ row }) => (
        <Badge variant={row.original.payment_status === 'paid' ? 'success' : 'neutral'}>
          {t(`paymentStatus.${row.original.payment_status}`)}
        </Badge>
      ),
    },
    {
      accessorKey: 'status',
      header: 'حالة الطلب',
      cell: ({ row }) => (
        <Badge variant={ORDER_STATUS_BADGE[row.original.status]}>
          {t(`orderStatus.${row.original.status}`)}
        </Badge>
      ),
    },
    {
      id: 'actions',
      header: 'الإجراء',
      enableSorting: false,
      cell: ({ row }) => (
        <Button
          type="button"
          size="sm"
          variant="outline"
          onClick={() => {
            setTransitionNote('');
            setSelectedOrderId(row.original.id);
          }}
        >
          <Eye className="w-4 h-4 text-primary" aria-hidden="true" />
          <span>عرض التفاصيل</span>
        </Button>
      ),
    },
  ];

  const allowedTransitions = orderDetail ? ORDER_TRANSITIONS[orderDetail.status] : [];

  return (
    <AppShell
      title={t('merchant.orders.pageTitle')}
      subtitle={t('merchant.orders.pageSubtitle')}
      searchValue={search}
      onSearchChange={(val) => {
        setSearch(val);
        setPage(1);
      }}
      searchPlaceholder="ابحث برقم الطلب أو اسم العميل أو الهاتف..."
    >
      <div className="flex flex-col gap-5">
        {/* Stitch Filter Bar */}
        <section
          aria-label="تصفية الطلبات"
          className="flex items-center justify-between gap-3 flex-wrap"
        >
          <div className="flex items-center gap-2 flex-wrap">
            {STATUS_FILTER_PILLS.map((pill) => {
              const count = counts?.[pill.value as keyof typeof counts];
              const isSelected = statusFilter === pill.value;
              return (
                <button
                  key={pill.value}
                  type="button"
                  onClick={() => {
                    setStatusFilter(pill.value);
                    setPage(1);
                  }}
                  className={`px-4 py-1.5 rounded-full font-label text-label-md transition-colors duration-state-change cursor-pointer ${
                    isSelected
                      ? 'bg-mint-surface border-2 border-primary text-on-mint-surface'
                      : 'bg-surface-card border border-outline-subtle text-on-surface-muted hover:border-primary'
                  }`}
                >
                  {pill.label}
                  {count !== undefined ? ` (${formatNumber(count)})` : ''}
                </button>
              );
            })}
          </div>

          <Select
            ariaLabel="تصفية حسب حالة الدفع"
            value={paymentStatusFilter}
            onValueChange={(val) => {
              setPaymentStatusFilter(val);
              setPage(1);
            }}
            className="w-44"
            options={[
              { value: 'all', label: 'كل حالات الدفع' },
              { value: 'unpaid', label: t('paymentStatus.unpaid') },
              { value: 'paid', label: t('paymentStatus.paid') },
              { value: 'refunded', label: t('paymentStatus.refunded') },
            ]}
          />
        </section>

        {/* Orders Table */}
        <Card className="overflow-hidden">
          <DataTable
            data={orders}
            columns={columns}
            isLoading={isLoading}
            isError={isError}
            onRetry={() => void refetch()}
            emptyTitle="لا توجد طلبات مطابقة"
            emptySubtitle="ستظهر الطلبات الجديدة هنا فور قيام العملاء بالشراء من تطبيق المتجر."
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

      {/* Order Detail & Workflow Drawer */}
      <Drawer
        open={selectedOrderId !== null}
        onOpenChange={(open) => {
          if (!open) setSelectedOrderId(null);
        }}
        title={orderDetail ? `تفاصيل الطلب #${orderDetail.order_number}` : 'تفاصيل الطلب'}
        subtitle="بيانات العميل، الأصناف، ومراحل تنفيذ الطلب"
      >
        {isDetailLoading ? (
          <TableSkeleton rows={6} />
        ) : isDetailError || !orderDetail ? (
          <ErrorState onRetry={() => void refetchDetail()} />
        ) : (
          <div className="flex flex-col gap-5">
            <OrderDetailContent order={orderDetail} currency={currency} />

            {/* Status Workflow Controls */}
            {allowedTransitions.length > 0 ? (
              <div className="p-4 rounded-lg bg-ice-surface border border-outline flex flex-col gap-3">
                <h3 className="font-headline text-title-sm text-primary-deep">تحديث حالة الطلب</h3>
                <Textarea
                  label="ملاحظة / سبب التحديث (اختياري)"
                  rows={2}
                  placeholder="أضف ملاحظة تظهر في سجل الطلب..."
                  value={transitionNote}
                  onChange={(e) => setTransitionNote(e.target.value)}
                />
                <div className="flex items-center gap-2 flex-wrap">
                  {allowedTransitions.map((nextStatus) =>
                    nextStatus === 'cancelled' ? (
                      <Button
                        key={nextStatus}
                        type="button"
                        variant="danger"
                        size="sm"
                        isLoading={updateStatusMutation.isPending}
                        onClick={() => setCancelDialogOrder(orderDetail)}
                      >
                        إلغاء الطلب
                      </Button>
                    ) : (
                      <Button
                        key={nextStatus}
                        type="button"
                        variant="primary"
                        size="sm"
                        isLoading={updateStatusMutation.isPending}
                        onClick={() =>
                          updateStatusMutation.mutate({
                            orderId: orderDetail.id,
                            status: nextStatus,
                            note: transitionNote.trim() || undefined,
                          })
                        }
                      >
                        تحديث إلى: {t(`orderStatus.${nextStatus}`)}
                      </Button>
                    ),
                  )}
                </div>
              </div>
            ) : null}
          </div>
        )}
      </Drawer>

      <ConfirmDialog
        open={Boolean(cancelDialogOrder)}
        onOpenChange={(open) => {
          if (!open) setCancelDialogOrder(null);
        }}
        title="تأكيد إلغاء الطلب"
        description={
          cancelDialogOrder
            ? `هل أنت متأكد من إلغاء الطلب #${cancelDialogOrder.order_number}؟ سيتم إرجاع المخزون وإخطار العميل.`
            : 'هل أنت متأكد من إلغاء هذا الطلب؟'
        }
        confirmLabel="تأكيد الإلغاء"
        destructive
        isLoading={updateStatusMutation.isPending}
        onConfirm={() => {
          if (cancelDialogOrder) {
            updateStatusMutation.mutate({
              orderId: cancelDialogOrder.id,
              status: 'cancelled',
              cancellationReason: transitionNote.trim() || 'تم الإلغاء من قِبل المتجر',
            });
          }
        }}
      />
    </AppShell>
  );
}
