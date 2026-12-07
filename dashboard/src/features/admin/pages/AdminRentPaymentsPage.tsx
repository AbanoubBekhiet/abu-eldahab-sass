import { useMemo, useState } from 'react';
import { useInfiniteQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { Banknote, CheckCircle2, Eye, Store, XCircle } from 'lucide-react';
import { useNavigate } from 'react-router-dom';
import { AppShell } from '@/components/layout/AppShell';
import {
  Badge,
  Button,
  Card,
  DataTable,
  Dialog,
  InfiniteScrollSentinel,
  Input,
  Select,
  Switch,
  Textarea,
  type DataTableColumnDef,
} from '@/components/ui';
import { getFriendlyErrorMessage } from '@/lib/api';
import { formatCurrency, formatDateTime, formatNumber } from '@/lib/format';
import { queryKeys } from '@/lib/queryKeys';
import { useUiStore } from '@/stores/uiStore';
import type { TenantRentOverviewRow } from '@/types/api';
import { fetchAdminRentPaymentsApi, recordAdminTenantRentPaymentApi } from '../api/adminApi';

function getCurrentBillingMonth(): string {
  const now = new Date();
  const y = now.getFullYear();
  const m = String(now.getMonth() + 1).padStart(2, '0');
  return `${y}-${m}`;
}

export function AdminRentPaymentsPage() {
  const navigate = useNavigate();
  const queryClient = useQueryClient();
  const pushToast = useUiStore((s) => s.pushToast);

  const [billingMonth, setBillingMonth] = useState(getCurrentBillingMonth);
  const [statusFilter, setStatusFilter] = useState<'all' | 'paid' | 'unpaid'>('all');
  const [search, setSearch] = useState('');

  const [editingRow, setEditingRow] = useState<TenantRentOverviewRow | null>(null);
  const [isPaidInput, setIsPaidInput] = useState(false);
  const [amountInput, setAmountInput] = useState('');
  const [noteInput, setNoteInput] = useState('');

  const queryParams = useMemo(
    () => ({
      billing_month: billingMonth,
      status: statusFilter !== 'all' ? statusFilter : undefined,
      search: search.trim() || undefined,
    }),
    [billingMonth, statusFilter, search],
  );

  const {
    data: pagesData,
    isLoading,
    isError,
    refetch,
    fetchNextPage,
    hasNextPage,
    isFetchingNextPage,
  } = useInfiniteQuery({
    queryKey: queryKeys.admin.rentPayments(queryParams),
    initialPageParam: 1,
    queryFn: ({ pageParam }) => fetchAdminRentPaymentsApi({ ...queryParams, page: pageParam }),
    getNextPageParam: (lastPage) =>
      lastPage.meta && lastPage.meta.current_page < lastPage.meta.last_page
        ? lastPage.meta.current_page + 1
        : undefined,
  });

  const saveMutation = useMutation({
    mutationFn: () => {
      if (!editingRow) throw new Error('لم يتم اختيار المتجر');
      const numericAmount = amountInput.trim() === '' ? null : Number(amountInput);
      return recordAdminTenantRentPaymentApi(editingRow.tenant_id, {
        billing_month: billingMonth,
        is_paid: isPaidInput,
        amount:
          numericAmount !== null && Number.isFinite(numericAmount) && numericAmount >= 0
            ? numericAmount
            : null,
        note: noteInput.trim() || null,
      });
    },
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: ['admin', 'rent-payments'] });
      void queryClient.invalidateQueries({ queryKey: ['admin', 'tenants'] });
      pushToast({ tone: 'success', title: 'تم تحديث حالة السداد الشهري بنجاح' });
      setEditingRow(null);
    },
    onError: (err) => {
      pushToast({
        tone: 'error',
        title: getFriendlyErrorMessage(err, 'تعذر حفظ حالة السداد الشهري'),
      });
    },
  });

  const openEditor = (row: TenantRentOverviewRow) => {
    setEditingRow(row);
    setIsPaidInput(row.is_paid);
    setAmountInput(row.amount !== null && row.amount !== undefined ? String(row.amount) : '');
    setNoteInput(row.note ?? '');
  };

  const rows = useMemo(
    () => pagesData?.pages.flatMap((pageData) => pageData.data) ?? [],
    [pagesData],
  );
  const meta = pagesData?.pages[0]?.meta;
  const summary = meta?.summary;

  const columns: DataTableColumnDef<TenantRentOverviewRow>[] = [
    {
      accessorKey: 'app_name',
      header: 'المتجر',
      cell: ({ row }) => (
        <button
          type="button"
          onClick={() => navigate(`/admin/tenants/${row.original.tenant_id}`)}
          className="flex items-center gap-3 text-start hover:opacity-80 transition-opacity"
        >
          <span className="w-9 h-9 rounded-lg bg-surface-container flex items-center justify-center shrink-0 overflow-hidden border border-outline-subtle">
            {row.original.logo_thumb_url ? (
              <img
                src={row.original.logo_thumb_url}
                alt={row.original.app_name}
                className="w-full h-full object-cover"
              />
            ) : (
              <Store className="w-4 h-4 text-primary" aria-hidden="true" />
            )}
          </span>
          <div className="flex flex-col">
            <span className="font-title text-title-sm text-secondary">{row.original.app_name}</span>
            <span className="font-body text-body-sm text-on-surface-subtle tabular-nums" dir="ltr">
              {row.original.phone || row.original.email || '-'}
            </span>
          </div>
        </button>
      ),
    },
    {
      accessorKey: 'is_paid',
      header: 'حالة الدفع',
      cell: ({ row }) => (
        <Badge variant={row.original.is_paid ? 'success' : 'danger'}>
          {row.original.is_paid ? (
            <>
              <CheckCircle2 className="w-3.5 h-3.5 me-1" aria-hidden="true" />
              مدفوع
            </>
          ) : (
            <>
              <XCircle className="w-3.5 h-3.5 me-1" aria-hidden="true" />
              غير مدفوع
            </>
          )}
        </Badge>
      ),
    },
    {
      accessorKey: 'amount',
      header: 'المبلغ',
      cell: ({ row }) => (
        <span className="font-headline text-title-sm text-on-surface tabular-nums">
          {row.original.amount !== null ? formatCurrency(row.original.amount) : '-'}
        </span>
      ),
    },
    {
      accessorKey: 'paid_at',
      header: 'تاريخ السداد',
      cell: ({ row }) => (
        <span className="font-body text-body-sm text-on-surface-muted tabular-nums">
          {row.original.paid_at ? formatDateTime(row.original.paid_at) : '-'}
        </span>
      ),
    },
    {
      accessorKey: 'note',
      header: 'ملاحظات',
      cell: ({ row }) => (
        <span className="font-body text-body-sm text-on-surface-subtle line-clamp-1">
          {row.original.note || '-'}
        </span>
      ),
    },
    {
      id: 'actions',
      header: 'الإجراء',
      enableSorting: false,
      cell: ({ row }) => (
        <div className="flex items-center gap-2">
          <Button
            type="button"
            size="sm"
            variant={row.original.is_paid ? 'outline' : 'primary'}
            onClick={() => openEditor(row.original)}
          >
            <Banknote className="w-4 h-4" aria-hidden="true" />
            <span>{row.original.is_paid ? 'تعديل الحالة' : 'تسجيل الدفع'}</span>
          </Button>
          <Button
            type="button"
            size="sm"
            variant="ghost"
            onClick={() => navigate(`/admin/tenants/${row.original.tenant_id}`)}
            aria-label="عرض بروفايل المتجر"
          >
            <Eye className="w-4 h-4 text-on-surface-subtle" aria-hidden="true" />
          </Button>
        </div>
      ),
    },
  ];

  return (
    <AppShell
      title="اشتراكات وإيجارات التجار"
      subtitle="متابعة سداد الإيجار الشهري لجميع المتاجر على المنصة وتحديث حالة الدفع بسهولة."
      searchValue={search}
      onSearchChange={setSearch}
      searchPlaceholder="ابحث باسم المتجر أو الهاتف أو البريد..."
    >
      <div className="flex flex-col gap-5">
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
          <Card className="p-4 flex flex-col gap-1">
            <span className="font-body text-body-sm text-on-surface-subtle">إجمالي المتاجر</span>
            <span className="font-headline text-headline-md text-on-surface tabular-nums">
              {formatNumber(summary?.total_tenants ?? 0)}
            </span>
          </Card>
          <Card className="p-4 flex flex-col gap-1">
            <span className="font-body text-body-sm text-on-surface-subtle">تم السداد</span>
            <span className="font-headline text-headline-md text-success tabular-nums">
              {formatNumber(summary?.paid_count ?? 0)}
            </span>
          </Card>
          <Card className="p-4 flex flex-col gap-1">
            <span className="font-body text-body-sm text-on-surface-subtle">لم يتم السداد</span>
            <span className="font-headline text-headline-md text-error tabular-nums">
              {formatNumber(summary?.unpaid_count ?? 0)}
            </span>
          </Card>
          <Card className="p-4 flex flex-col gap-1">
            <span className="font-body text-body-sm text-on-surface-subtle">المحصّل للشهر</span>
            <span className="font-headline text-headline-md text-primary tabular-nums">
              {formatCurrency(summary?.total_collected ?? 0)}
            </span>
          </Card>
        </div>

        <Card className="overflow-hidden">
          <div className="px-5 py-4 border-b border-outline-subtle flex items-center justify-between gap-3 flex-wrap">
            <h2 className="font-headline text-title-lg text-on-surface tabular-nums">
              حالة السداد لشهر {billingMonth} ({formatNumber(meta?.total ?? rows.length)})
            </h2>
            <div className="flex items-center gap-2.5 flex-wrap">
              <input
                type="month"
                dir="ltr"
                value={billingMonth}
                onChange={(e) => e.target.value && setBillingMonth(e.target.value)}
                className="h-10 rounded-md border border-outline bg-surface px-3 text-body-md text-on-surface tabular-nums"
                aria-label="اختيار الشهر"
              />
              <Select
                ariaLabel="تصفية حسب حالة السداد"
                value={statusFilter}
                onValueChange={(val) => setStatusFilter(val as 'all' | 'paid' | 'unpaid')}
                className="w-40"
                options={[
                  { value: 'all', label: 'الكل' },
                  { value: 'paid', label: 'مدفوع فقط' },
                  { value: 'unpaid', label: 'غير مدفوع فقط' },
                ]}
              />
            </div>
          </div>

          <DataTable
            data={rows}
            columns={columns}
            isLoading={isLoading}
            isError={isError}
            onRetry={() => void refetch()}
            emptyTitle="لا توجد متاجر مطابقة"
            emptySubtitle="جرّب تغيير الشهر أو تصفية البحث لعرض التجار."
          />

          <InfiniteScrollSentinel
            hasNextPage={hasNextPage}
            isFetchingNextPage={isFetchingNextPage}
            onLoadMore={() => void fetchNextPage()}
            totalLoaded={rows.length}
            totalCount={meta?.total}
          />
        </Card>
      </div>

      <Dialog
        open={editingRow !== null}
        onOpenChange={(open) => !open && setEditingRow(null)}
        title={`سداد شهر ${billingMonth} — ${editingRow?.app_name ?? ''}`}
        description="حدّد ما إذا كان التاجر قد سدد قيمة الاشتراك/الإيجار الشهري لهذا الشهر."
      >
        <div className="flex flex-col gap-4">
          <div className="p-3 rounded-md bg-surface border border-outline-subtle">
            <Switch
              label="تم سداد الاشتراك لهذا الشهر"
              checked={isPaidInput}
              onCheckedChange={setIsPaidInput}
            />
          </div>
          <Input
            label="المبلغ المدفوع (ج.م)"
            type="number"
            min="0"
            step="0.01"
            dir="ltr"
            className="text-start tabular-nums"
            placeholder="1500"
            value={amountInput}
            onChange={(e) => setAmountInput(e.target.value)}
          />
          <Textarea
            label="ملاحظات السداد (اختياري)"
            rows={2}
            placeholder="مثال: تم التحويل عبر فودافون كاش..."
            value={noteInput}
            onChange={(e) => setNoteInput(e.target.value)}
          />
          <div className="flex items-center justify-end gap-2 pt-2">
            <Button type="button" variant="outline" onClick={() => setEditingRow(null)}>
              إلغاء
            </Button>
            <Button
              type="button"
              isLoading={saveMutation.isPending}
              onClick={() => saveMutation.mutate()}
            >
              حفظ حالة الدفع
            </Button>
          </div>
        </div>
      </Dialog>
    </AppShell>
  );
}
