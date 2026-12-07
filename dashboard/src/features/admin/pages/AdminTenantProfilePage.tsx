import { useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import {
  ArrowRight,
  Banknote,
  CheckCircle2,
  Package,
  ShieldAlert,
  ShieldBan,
  ShoppingBag,
  Users,
  XCircle,
} from 'lucide-react';
import { useTranslation } from 'react-i18next';
import { useNavigate, useParams } from 'react-router-dom';
import { AppShell } from '@/components/layout/AppShell';
import {
  Badge,
  Button,
  Card,
  ConfirmDialog,
  Dialog,
  ErrorState,
  Input,
  PageSkeleton,
  Switch,
  Textarea,
} from '@/components/ui';
import { resolveHomeRoute } from '@/features/auth/hooks/useAuth';
import { getFriendlyErrorMessage } from '@/lib/api';
import { formatCurrency, formatDateTime, formatNumber } from '@/lib/format';
import { queryKeys } from '@/lib/queryKeys';
import { applyTenantThemeColors } from '@/lib/theme';
import { useUiStore } from '@/stores/uiStore';
import type { TenantRentPayment, TenantStatus } from '@/types/api';
import {
  activateAdminTenantApi,
  fetchAdminTenantDetailApi,
  impersonateAdminTenantApi,
  recordAdminTenantRentPaymentApi,
  suspendAdminTenantApi,
} from '../api/adminApi';

const TENANT_STATUS_BADGE: Record<TenantStatus, 'success' | 'warning' | 'danger'> = {
  active: 'success',
  pending_onboarding: 'warning',
  suspended: 'danger',
};

function RentPaymentEditor({
  tenantId,
  initialMonth,
  existingPayment,
  allPayments,
  onSuccessMessage,
  onErrorMessage,
}: {
  tenantId: number;
  initialMonth: string;
  existingPayment?: TenantRentPayment;
  allPayments: TenantRentPayment[];
  onSuccessMessage: (title: string) => void;
  onErrorMessage: (title: string) => void;
}) {
  const queryClient = useQueryClient();
  const [billingMonth, setBillingMonth] = useState(initialMonth);
  const currentRecord =
    allPayments.find((p) => p.billing_month === billingMonth) ?? existingPayment;

  const [isPaid, setIsPaid] = useState(currentRecord?.is_paid ?? false);
  const [amountInput, setAmountInput] = useState(
    currentRecord?.amount !== null && currentRecord?.amount !== undefined
      ? String(currentRecord.amount)
      : '',
  );
  const [noteInput, setNoteInput] = useState(currentRecord?.note ?? '');

  const handleMonthChange = (nextMonth: string) => {
    setBillingMonth(nextMonth);
    const matched = allPayments.find((p) => p.billing_month === nextMonth);
    if (matched) {
      setIsPaid(matched.is_paid);
      setAmountInput(matched.amount !== null ? String(matched.amount) : '');
      setNoteInput(matched.note ?? '');
    } else {
      setIsPaid(false);
      setAmountInput('');
      setNoteInput('');
    }
  };

  const rentMutation = useMutation({
    mutationFn: (payload: {
      billing_month: string;
      is_paid: boolean;
      amount?: number | null;
      note?: string | null;
    }) => recordAdminTenantRentPaymentApi(tenantId, payload),
    onSuccess: (res) => {
      void queryClient.invalidateQueries({ queryKey: queryKeys.admin.tenant(tenantId) });
      void queryClient.invalidateQueries({ queryKey: ['admin', 'tenants'] });
      void queryClient.invalidateQueries({ queryKey: ['admin', 'audit-logs'] });
      onSuccessMessage(
        res.rent_payment.is_paid
          ? `تم تأكيد سداد إيجار شهر ${res.rent_payment.billing_month}`
          : `تم تسجيل شهر ${res.rent_payment.billing_month} كغير مدفوع`,
      );
    },
    onError: (error) => {
      onErrorMessage(getFriendlyErrorMessage(error, 'تعذر حفظ حالة سداد الإيجار'));
    },
  });

  return (
    <Card className="p-5 flex flex-col gap-4">
      <div className="flex items-center justify-between gap-2 flex-wrap">
        <div>
          <h3 className="font-headline text-title-md text-on-surface">
            متابعة سداد الإيجار الشهري
          </h3>
          <p className="font-body text-body-sm text-on-surface-subtle">
            حدد ما إذا كانت المنصة قد سددت اشتراك/إيجار الشهر المحدد.
          </p>
        </div>
        <Badge variant={isPaid ? 'success' : 'warning'}>
          {isPaid ? 'تم السداد' : 'لم يُسدد بعد'}
        </Badge>
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
        <div className="flex flex-col gap-1.5">
          <label className="font-label text-label-md text-on-surface" htmlFor="rent-month">
            الشهر المستحق
          </label>
          <input
            id="rent-month"
            type="month"
            dir="ltr"
            value={billingMonth}
            onChange={(e) => handleMonthChange(e.target.value)}
            className="w-full px-3.5 py-2.5 rounded-md bg-surface border border-outline text-on-surface font-body text-body-md focus:outline-none focus:border-primary"
          />
        </div>
        <Input
          label="قيمة الإيجار (اختياري)"
          type="number"
          dir="ltr"
          className="text-start tabular-nums"
          placeholder="مثال: 1500"
          value={amountInput}
          onChange={(e) => setAmountInput(e.target.value)}
        />
      </div>

      <div className="p-3.5 rounded-md bg-surface border border-outline-subtle flex items-center justify-between gap-3">
        <Switch
          label="هل دفعت المنصة إيجار هذا الشهر؟"
          checked={isPaid}
          onCheckedChange={setIsPaid}
        />
        <span className="font-label text-label-md text-on-surface-muted">
          {isPaid ? 'مدفوع' : 'غير مدفوع'}
        </span>
      </div>

      <Textarea
        label="ملاحظات السداد (اختياري)"
        rows={2}
        placeholder="مثال: تم التحويل على إنستاباي أو التحصيل نقداً..."
        value={noteInput}
        onChange={(e) => setNoteInput(e.target.value)}
      />

      <div className="flex justify-end">
        <Button
          type="button"
          isLoading={rentMutation.isPending}
          onClick={() => {
            const parsedAmount = amountInput.trim() ? Number(amountInput) : null;
            rentMutation.mutate({
              billing_month: billingMonth || initialMonth,
              is_paid: isPaid,
              amount: parsedAmount !== null && Number.isFinite(parsedAmount) ? parsedAmount : null,
              note: noteInput.trim() || null,
            });
          }}
        >
          <CheckCircle2 className="w-4 h-4" aria-hidden="true" />
          <span>حفظ حالة السداد</span>
        </Button>
      </div>

      <div className="pt-3 border-t border-outline-subtle flex flex-col gap-2">
        <h4 className="font-headline text-title-sm text-on-surface">
          سجل الشهور المسجلة ({formatNumber(allPayments.length)})
        </h4>
        {allPayments.length === 0 ? (
          <p className="font-body text-body-sm text-on-surface-subtle">
            لم يتم تسجيل مدفوعات إيجار لهذه المنصة بعد.
          </p>
        ) : (
          <div className="border border-outline-subtle rounded-lg divide-y divide-outline-subtle max-h-64 overflow-y-auto">
            {allPayments.map((payment) => (
              <div
                key={payment.id}
                className="p-3 flex items-center justify-between gap-3 bg-surface"
              >
                <div className="flex flex-col gap-0.5 min-w-0">
                  <div className="flex items-center gap-2">
                    <span
                      className="font-headline text-title-sm text-on-surface tabular-nums"
                      dir="ltr"
                    >
                      {payment.billing_month}
                    </span>
                    {payment.amount !== null ? (
                      <span className="font-body text-body-sm text-primary tabular-nums">
                        • {formatCurrency(payment.amount)}
                      </span>
                    ) : null}
                  </div>
                  {payment.note ? (
                    <span className="font-body text-body-sm text-on-surface-muted truncate">
                      {payment.note}
                    </span>
                  ) : null}
                  <span className="font-body text-label-sm text-on-surface-subtle">
                    {payment.paid_at
                      ? `تاريخ السداد: ${formatDateTime(payment.paid_at)}`
                      : `آخر تحديث: ${formatDateTime(payment.updated_at)}`}
                    {payment.recorded_by_name ? ` • بواسطة ${payment.recorded_by_name}` : ''}
                  </span>
                </div>
                <Badge variant={payment.is_paid ? 'success' : 'warning'}>
                  {payment.is_paid ? (
                    <span className="inline-flex items-center gap-1">
                      <CheckCircle2 className="w-3.5 h-3.5" aria-hidden="true" />
                      مدفوع
                    </span>
                  ) : (
                    <span className="inline-flex items-center gap-1">
                      <XCircle className="w-3.5 h-3.5" aria-hidden="true" />
                      غير مدفوع
                    </span>
                  )}
                </Badge>
              </div>
            ))}
          </div>
        )}
      </div>
    </Card>
  );
}

export function AdminTenantProfilePage() {
  const { id } = useParams<{ id: string }>();
  const tenantId = Number(id);
  const { t } = useTranslation();
  const navigate = useNavigate();
  const queryClient = useQueryClient();
  const pushToast = useUiStore((s) => s.pushToast);

  const [suspendOpen, setSuspendOpen] = useState(false);
  const [suspendReason, setSuspendReason] = useState('');
  const [impersonateOpen, setImpersonateOpen] = useState(false);

  const { data, isLoading, isError, refetch } = useQuery({
    queryKey: queryKeys.admin.tenant(Number.isFinite(tenantId) ? tenantId : 'none'),
    queryFn: () => fetchAdminTenantDetailApi(tenantId),
    enabled: Number.isFinite(tenantId) && tenantId > 0,
  });

  const suspendMutation = useMutation({
    mutationFn: () => suspendAdminTenantApi(tenantId, suspendReason.trim() || undefined),
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: queryKeys.admin.tenant(tenantId) });
      void queryClient.invalidateQueries({ queryKey: ['admin', 'tenants'] });
      void queryClient.invalidateQueries({ queryKey: queryKeys.admin.overview });
      setSuspendOpen(false);
      setSuspendReason('');
      pushToast({ tone: 'success', title: 'تم إيقاف المتجر مؤقتاً' });
    },
    onError: (error) => {
      pushToast({
        tone: 'error',
        title: getFriendlyErrorMessage(error, 'تعذر إيقاف المتجر'),
      });
    },
  });

  const activateMutation = useMutation({
    mutationFn: () => activateAdminTenantApi(tenantId),
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: queryKeys.admin.tenant(tenantId) });
      void queryClient.invalidateQueries({ queryKey: ['admin', 'tenants'] });
      void queryClient.invalidateQueries({ queryKey: queryKeys.admin.overview });
      pushToast({ tone: 'success', title: 'تم تفعيل المتجر بنجاح' });
    },
    onError: (error) => {
      pushToast({
        tone: 'error',
        title: getFriendlyErrorMessage(error, 'تعذر تفعيل المتجر'),
      });
    },
  });

  const impersonateMutation = useMutation({
    mutationFn: () => impersonateAdminTenantApi(tenantId),
    onSuccess: (res) => {
      queryClient.setQueryData(queryKeys.auth.me, res.user);
      applyTenantThemeColors(res.impersonated_tenant.colors);
      setImpersonateOpen(false);
      pushToast({
        tone: 'info',
        title: `تم الدخول كـ "${res.impersonated_tenant.app_name}"`,
        description: 'جلسة الانتحال نشطة ومُسجّلة في سجل التدقيق.',
      });
      navigate(resolveHomeRoute(res.user), { replace: true });
    },
    onError: (error) => {
      pushToast({
        tone: 'error',
        title: getFriendlyErrorMessage(error, 'تعذر بدء جلسة الانتحال'),
      });
    },
  });

  const tenant = data?.tenant;
  const stats = data?.stats;
  const rentPayments = data?.rent_payments ?? [];

  return (
    <AppShell
      title={tenant ? `بروفايل المنصة: ${tenant.app_name}` : 'بروفايل المنصة'}
      subtitle="عرض تفاصيل المنصة ومتابعة حالة سداد الإيجار الشهري"
      headerActions={
        <Button type="button" variant="outline" onClick={() => navigate('/admin/tenants')}>
          <ArrowRight className="w-4 h-4" aria-hidden="true" />
          <span>العودة لإدارة التجار</span>
        </Button>
      }
    >
      {!Number.isFinite(tenantId) || tenantId <= 0 ? (
        <ErrorState
          title="معرّف المنصة غير صالح"
          message="يرجى العودة لقائمة التجار واختيار منصة صالحة."
        />
      ) : isLoading ? (
        <PageSkeleton />
      ) : isError || !tenant || !data ? (
        <ErrorState onRetry={() => void refetch()} />
      ) : (
        <div className="flex flex-col gap-5">
          {/* Store Profile Header Card */}
          <Card className="p-6 flex flex-col md:flex-row md:items-center justify-between gap-4">
            <div className="flex items-center gap-4 min-w-0">
              {tenant.logo_thumb_url || tenant.logo_url ? (
                <img
                  src={tenant.logo_thumb_url ?? tenant.logo_url ?? ''}
                  alt={tenant.app_name}
                  className="w-16 h-16 rounded-lg object-cover border border-outline-subtle shrink-0"
                />
              ) : (
                <span className="w-16 h-16 rounded-lg bg-primary text-on-primary flex items-center justify-center font-headline text-headline-sm shrink-0">
                  {tenant.app_name.charAt(0)}
                </span>
              )}
              <div className="flex flex-col gap-1 min-w-0">
                <div className="flex items-center gap-2.5 flex-wrap">
                  <h2 className="font-headline text-title-lg text-on-surface">{tenant.app_name}</h2>
                  <Badge variant={TENANT_STATUS_BADGE[tenant.status]}>
                    {t(`tenantStatus.${tenant.status}`)}
                  </Badge>
                  <Badge variant={tenant.current_month_rent_paid ? 'success' : 'warning'}>
                    {tenant.current_month_rent_paid
                      ? 'إيجار هذا الشهر: مدفوع'
                      : 'إيجار هذا الشهر: غير مدفوع'}
                  </Badge>
                </div>
                <span className="font-body text-body-sm text-on-surface-subtle">
                  {tenant.delivery_area ? `منطقة التوصيل: ${tenant.delivery_area} • ` : ''}
                  تاريخ التأسيس: {formatDateTime(tenant.created_at)}
                </span>
              </div>
            </div>

            <div className="flex items-center gap-2 flex-wrap">
              <Button type="button" variant="secondary" onClick={() => setImpersonateOpen(true)}>
                <ShieldAlert className="w-4 h-4" aria-hidden="true" />
                <span>الدخول كبوابة التاجر (انتحال)</span>
              </Button>
              {tenant.status === 'suspended' ? (
                <Button
                  type="button"
                  variant="primary"
                  isLoading={activateMutation.isPending}
                  onClick={() => activateMutation.mutate()}
                >
                  <CheckCircle2 className="w-4 h-4" aria-hidden="true" />
                  <span>إعادة تفعيل المنصة</span>
                </Button>
              ) : (
                <Button
                  type="button"
                  variant="danger"
                  onClick={() => {
                    setSuspendReason('');
                    setSuspendOpen(true);
                  }}
                >
                  <ShieldBan className="w-4 h-4" aria-hidden="true" />
                  <span>إيقاف مؤقت</span>
                </Button>
              )}
            </div>
          </Card>

          {tenant.suspension_reason ? (
            <div className="p-4 rounded-lg bg-error-container text-on-error-container font-body text-body-md">
              سبب الإيقاف: {tenant.suspension_reason}
            </div>
          ) : null}

          {/* KPI Summary Strip */}
          <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
            <Card className="p-4 flex items-center gap-3">
              <span className="w-10 h-10 rounded-lg bg-ice-surface text-primary flex items-center justify-center shrink-0">
                <Package className="w-5 h-5" aria-hidden="true" />
              </span>
              <div className="flex flex-col">
                <span className="font-body text-body-sm text-on-surface-subtle">
                  المنتجات والأقسام
                </span>
                <span className="font-headline text-title-md text-on-surface tabular-nums">
                  {formatNumber(stats?.products_count ?? tenant.products_count)} منتج /{' '}
                  {formatNumber(stats?.categories_count ?? 0)} قسم
                </span>
              </div>
            </Card>

            <Card className="p-4 flex items-center gap-3">
              <span className="w-10 h-10 rounded-lg bg-ice-surface text-primary flex items-center justify-center shrink-0">
                <ShoppingBag className="w-5 h-5" aria-hidden="true" />
              </span>
              <div className="flex flex-col">
                <span className="font-body text-body-sm text-on-surface-subtle">
                  إجمالي الطلبات
                </span>
                <span className="font-headline text-title-md text-on-surface tabular-nums">
                  {formatNumber(stats?.orders_count ?? tenant.orders_count)}
                </span>
              </div>
            </Card>

            <Card className="p-4 flex items-center gap-3">
              <span className="w-10 h-10 rounded-lg bg-ice-surface text-primary flex items-center justify-center shrink-0">
                <Banknote className="w-5 h-5" aria-hidden="true" />
              </span>
              <div className="flex flex-col">
                <span className="font-body text-body-sm text-on-surface-subtle">
                  إجمالي المبيعات
                </span>
                <span className="font-headline text-title-md text-primary tabular-nums">
                  {formatCurrency(stats?.total_sales ?? tenant.total_sales)}
                </span>
              </div>
            </Card>

            <Card className="p-4 flex items-center gap-3">
              <span className="w-10 h-10 rounded-lg bg-ice-surface text-primary flex items-center justify-center shrink-0">
                <Users className="w-5 h-5" aria-hidden="true" />
              </span>
              <div className="flex flex-col">
                <span className="font-body text-body-sm text-on-surface-subtle">
                  العملاء المسجلون
                </span>
                <span className="font-headline text-title-md text-on-surface tabular-nums">
                  {formatNumber(stats?.customers_count ?? 0)}
                </span>
              </div>
            </Card>
          </div>

          <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
            {/* Monthly Rent Payment Section */}
            <RentPaymentEditor
              key={`${tenantId}:${data.current_month ?? ''}:${rentPayments[0]?.updated_at ?? 'empty'}`}
              tenantId={tenantId}
              initialMonth={data.current_month ?? new Date().toISOString().slice(0, 7)}
              existingPayment={rentPayments.find(
                (p) =>
                  p.billing_month === (data.current_month ?? new Date().toISOString().slice(0, 7)),
              )}
              allPayments={rentPayments}
              onSuccessMessage={(title) => pushToast({ tone: 'success', title })}
              onErrorMessage={(title) => pushToast({ tone: 'error', title })}
            />

            {/* Store Info & Staff */}
            <div className="flex flex-col gap-5">
              <Card className="p-5 flex flex-col gap-3">
                <h3 className="font-headline text-title-md text-on-surface">
                  بيانات التواصل والهوية البصرية
                </h3>
                <div className="flex items-center gap-3">
                  <span
                    className="w-8 h-8 rounded-md border border-outline-subtle"
                    style={{ backgroundColor: tenant.colors.primary }}
                    title={`اللون الأساسي: ${tenant.colors.primary}`}
                  />
                  <span
                    className="w-8 h-8 rounded-md border border-outline-subtle"
                    style={{ backgroundColor: tenant.colors.secondary }}
                    title={`اللون الثانوي: ${tenant.colors.secondary}`}
                  />
                  <span
                    className="w-8 h-8 rounded-md border border-outline-subtle"
                    style={{ backgroundColor: tenant.colors.accent }}
                    title={`لون التمييز: ${tenant.colors.accent}`}
                  />
                </div>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5 font-body text-body-sm text-on-surface-muted pt-1">
                  <div>
                    <span className="text-on-surface-subtle">الهاتف: </span>
                    <span dir="ltr" className="tabular-nums text-on-surface">
                      {tenant.phone || '—'}
                    </span>
                  </div>
                  <div>
                    <span className="text-on-surface-subtle">واتساب: </span>
                    <span dir="ltr" className="tabular-nums text-on-surface">
                      {tenant.whatsapp || '—'}
                    </span>
                  </div>
                  <div className="sm:col-span-2">
                    <span className="text-on-surface-subtle">البريد الإلكتروني: </span>
                    <span dir="ltr" className="text-on-surface">
                      {tenant.email || '—'}
                    </span>
                  </div>
                  <div className="sm:col-span-2">
                    <span className="text-on-surface-subtle">العنوان: </span>
                    <span className="text-on-surface">{tenant.address || '—'}</span>
                  </div>
                  <div className="sm:col-span-2">
                    <span className="text-on-surface-subtle">تاريخ اكتمال الإعداد: </span>
                    <span className="text-on-surface tabular-nums">
                      {tenant.onboarded_at
                        ? formatDateTime(tenant.onboarded_at)
                        : 'لم يكتمل الإعداد بعد'}
                    </span>
                  </div>
                </div>
              </Card>

              <Card className="p-5 flex flex-col gap-3">
                <h3 className="font-headline text-title-md text-on-surface">
                  حسابات الإدارة والموظفين ({formatNumber(data.staff.length)})
                </h3>
                {data.staff.length === 0 ? (
                  <p className="font-body text-body-sm text-on-surface-subtle">
                    لا توجد حسابات إدارية مسجلة.
                  </p>
                ) : (
                  <div className="border border-outline-subtle rounded-lg divide-y divide-outline-subtle bg-surface">
                    {data.staff.map((member) => (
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
                )}
              </Card>
            </div>
          </div>
        </div>
      )}

      {/* Suspend Dialog */}
      <Dialog
        open={suspendOpen}
        onOpenChange={setSuspendOpen}
        title="تأكيد إيقاف المنصة"
        description={tenant ? `هل أنت متأكد من إيقاف منصة "${tenant.app_name}" مؤقتاً؟` : undefined}
        maxWidthClassName="max-w-md"
      >
        <div className="flex flex-col gap-4">
          <Textarea
            label="سبب الإيقاف (اختياري)"
            rows={3}
            placeholder="مثال: تأخر سداد الإيجار الشهري أو مراجعة البيانات..."
            value={suspendReason}
            onChange={(e) => setSuspendReason(e.target.value)}
          />
          <div className="flex items-center justify-end gap-2">
            <Button variant="outline" onClick={() => setSuspendOpen(false)}>
              {t('common.cancel')}
            </Button>
            <Button
              variant="danger"
              isLoading={suspendMutation.isPending}
              onClick={() => suspendMutation.mutate()}
            >
              تأكيد الإيقاف
            </Button>
          </div>
        </div>
      </Dialog>

      {/* Impersonation Confirmation */}
      <ConfirmDialog
        open={impersonateOpen}
        onOpenChange={setImpersonateOpen}
        title="بدء جلسة انتحال مُسجَّلة"
        description={
          tenant
            ? `ستدخل الآن إلى بوابة متجر "${tenant.app_name}" بوضع الانتحال. جميع الإجراءات يتم تسجيلها في سجل التدقيق.`
            : ''
        }
        confirmLabel="متابعة والانتحال"
        destructive={false}
        isLoading={impersonateMutation.isPending}
        onConfirm={() => impersonateMutation.mutate()}
      />
    </AppShell>
  );
}
