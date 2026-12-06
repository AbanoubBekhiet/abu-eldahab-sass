import { useQuery } from '@tanstack/react-query';
import { Activity, Banknote, ShieldCheck, ShoppingCart, Store, Truck, Users } from 'lucide-react';
import { useTranslation } from 'react-i18next';
import { Link } from 'react-router-dom';
import { Bar, BarChart, CartesianGrid, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts';
import { AppShell } from '@/components/layout/AppShell';
import { Badge, Card, EmptyState, ErrorState, PageSkeleton } from '@/components/ui';
import { formatCurrency, formatNumber, formatRelativeTime } from '@/lib/format';
import { queryKeys } from '@/lib/queryKeys';
import type { TenantStatus } from '@/types/api';
import { fetchAdminOverviewApi } from '../api/adminApi';

const TENANT_STATUS_BADGE: Record<TenantStatus, 'success' | 'warning' | 'danger'> = {
  active: 'success',
  pending_onboarding: 'warning',
  suspended: 'danger',
};

const AUDIT_ACTION_LABELS: Record<string, string> = {
  'tenant.created': 'إنشاء متجر جديد',
  'tenant.suspended': 'إيقاف متجر مؤقتاً',
  'tenant.activated': 'تفعيل متجر',
  'impersonation.started': 'بدء جلسة انتحال تاجر',
  'impersonation.ended': 'إنهاء جلسة انتحال تاجر',
  'platform_settings.updated': 'تحديث إعدادات المنصة',
  'merchant.onboarding_completed': 'اكتمال إعداد متجر (أثناء الانتحال)',
  'merchant.settings_updated': 'تحديث إعدادات متجر (أثناء الانتحال)',
  'merchant.order_status_updated': 'تحديث حالة طلب (أثناء الانتحال)',
};

export function AdminOverviewPage() {
  const { t } = useTranslation();

  const { data, isLoading, isError, refetch } = useQuery({
    queryKey: queryKeys.admin.overview,
    queryFn: fetchAdminOverviewApi,
  });

  const tenantsTotal = Math.max(data?.kpis.tenants_total ?? 0, 1);
  const activePct = Math.round(((data?.kpis.tenants_active ?? 0) / tenantsTotal) * 100);
  const pendingPct = Math.round(((data?.kpis.tenants_pending ?? 0) / tenantsTotal) * 100);
  const suspendedPct = Math.round(((data?.kpis.tenants_suspended ?? 0) / tenantsTotal) * 100);

  return (
    <AppShell title={t('admin.overview.pageTitle')} subtitle={t('admin.overview.pageSubtitle')}>
      {isLoading ? (
        <PageSkeleton />
      ) : isError || !data ? (
        <ErrorState onRetry={() => void refetch()} />
      ) : (
        <div className="flex flex-col gap-6">
          {/* 4-Col KPI Strip (super_admin_overview) */}
          <section
            aria-label="مؤشرات المنصة الرئيسية"
            className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-5"
          >
            <Card className="p-5 flex flex-col justify-between gap-3">
              <div className="flex items-center justify-between">
                <span className="font-title text-title-sm text-on-surface-muted">
                  إجمالي الإيرادات
                </span>
                <span className="w-10 h-10 rounded-md bg-ice-surface text-primary flex items-center justify-center">
                  <Banknote className="w-5 h-5" aria-hidden="true" />
                </span>
              </div>
              <div className="flex items-center justify-between gap-2">
                <span className="font-headline text-headline-md text-on-surface tabular-nums">
                  {formatCurrency(data.kpis.total_revenue)}
                </span>
                <Badge variant="success">عبر كافة المتاجر</Badge>
              </div>
              <span className="font-body text-body-sm text-on-surface-subtle">
                مبيعات الطلبات غير الملغاة
              </span>
            </Card>

            <Card className="p-5 flex flex-col justify-between gap-3">
              <div className="flex items-center justify-between">
                <span className="font-title text-title-sm text-on-surface-muted">
                  الطلبات النشطة
                </span>
                <span className="w-10 h-10 rounded-md bg-ice-surface text-secondary flex items-center justify-center">
                  <Truck className="w-5 h-5" aria-hidden="true" />
                </span>
              </div>
              <div className="flex items-center justify-between gap-2">
                <span className="font-headline text-headline-md text-on-surface tabular-nums">
                  {formatNumber(data.kpis.active_orders_count)}
                </span>
                <Badge variant="primary">
                  <ShoppingCart className="w-3.5 h-3.5 me-1" aria-hidden="true" />
                  {formatNumber(data.kpis.active_carts_count)} سلة نشطة
                </Badge>
              </div>
              <span className="font-body text-body-sm text-on-surface-subtle">
                قيد المعالجة والتوصيل حالياً
              </span>
            </Card>

            <Card className="p-5 flex flex-col justify-between gap-3">
              <div className="flex items-center justify-between">
                <span className="font-title text-title-sm text-on-surface-muted">عملاء المنصة</span>
                <span className="w-10 h-10 rounded-md bg-ice-surface text-secondary flex items-center justify-center">
                  <Users className="w-5 h-5" aria-hidden="true" />
                </span>
              </div>
              <div className="flex items-center justify-between gap-2">
                <span className="font-headline text-headline-md text-on-surface tabular-nums">
                  {formatNumber(data.kpis.total_customers_count)}
                </span>
                <Badge variant="neutral">مسجلين بالتطبيقات</Badge>
              </div>
              <span className="font-body text-body-sm text-on-surface-subtle">
                إجمالي حسابات العملاء عبر جميع المتاجر
              </span>
            </Card>

            <Card className="p-5 flex flex-col justify-between gap-3">
              <div className="flex items-center justify-between">
                <span className="font-title text-title-sm text-on-surface-muted">
                  المتاجر المسجلة
                </span>
                <span className="w-10 h-10 rounded-md bg-ice-surface text-primary flex items-center justify-center">
                  <Store className="w-5 h-5" aria-hidden="true" />
                </span>
              </div>
              <div className="flex items-center justify-between gap-2">
                <span className="font-headline text-headline-md text-on-surface tabular-nums">
                  {formatNumber(data.kpis.tenants_total)}
                </span>
                <Badge variant="warning">
                  {formatNumber(data.kpis.tenants_pending)} قيد الإعداد
                </Badge>
              </div>
              <span className="font-body text-body-sm text-on-surface-subtle">
                {formatNumber(data.kpis.tenants_active)} نشط •{' '}
                {formatNumber(data.kpis.tenants_suspended)} موقوف
              </span>
            </Card>
          </section>

          {/* Analytics Row (7 cols + 5 cols) */}
          <section className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-stretch">
            <Card className="lg:col-span-7 p-5 flex flex-col gap-4">
              <div className="flex items-center justify-between gap-3 flex-wrap pb-3 border-b border-outline-subtle">
                <div className="flex flex-col gap-0.5">
                  <h2 className="font-headline text-title-lg text-on-surface">
                    تحليل الإيرادات والطلبات الأسبوعية
                  </h2>
                  <span className="font-body text-body-sm text-on-surface-subtle">
                    أداء المبيعات وعدد الطلبات عبر جميع المتاجر خلال آخر 7 أيام
                  </span>
                </div>
                <div className="flex items-center gap-3">
                  <span className="inline-flex items-center gap-1.5 font-body text-body-sm text-on-surface-muted">
                    <span className="w-3 h-3 rounded-sm bg-primary inline-block" /> الإيرادات
                  </span>
                  <span className="inline-flex items-center gap-1.5 font-body text-body-sm text-on-surface-muted">
                    <span className="w-3 h-3 rounded-sm bg-soft-accent inline-block" /> الطلبات
                  </span>
                </div>
              </div>

              <div className="w-full h-64" dir="ltr">
                <ResponsiveContainer width="100%" height="100%">
                  <BarChart
                    data={data.weekly_series}
                    margin={{ top: 10, right: 12, left: 4, bottom: 0 }}
                  >
                    <CartesianGrid strokeDasharray="3 3" stroke="var(--token-outline-subtle)" />
                    <XAxis
                      dataKey="label"
                      tick={{ fill: 'var(--token-on-surface-subtle)', fontSize: 12 }}
                      axisLine={{ stroke: 'var(--token-outline-subtle)' }}
                      tickLine={false}
                    />
                    <YAxis
                      yAxisId="revenue"
                      tick={{ fill: 'var(--token-on-surface-subtle)', fontSize: 12 }}
                      axisLine={false}
                      tickLine={false}
                      width={52}
                    />
                    <YAxis yAxisId="orders" orientation="right" hide />
                    <Tooltip
                      cursor={{ fill: 'var(--token-ice-surface)', opacity: 0.45 }}
                      contentStyle={{
                        backgroundColor: 'var(--token-surface-card)',
                        borderColor: 'var(--token-outline-subtle)',
                        borderRadius: '10px',
                        direction: 'rtl',
                        textAlign: 'right',
                      }}
                      formatter={(value, name) =>
                        name === 'revenue'
                          ? [formatCurrency(Number(value ?? 0)), 'الإيرادات']
                          : [formatNumber(Number(value ?? 0)), 'الطلبات']
                      }
                    />
                    <Bar
                      yAxisId="revenue"
                      dataKey="revenue"
                      fill="var(--token-primary)"
                      radius={[6, 6, 0, 0]}
                      maxBarSize={28}
                    />
                    <Bar
                      yAxisId="orders"
                      dataKey="orders_count"
                      fill="var(--token-soft-accent)"
                      radius={[6, 6, 0, 0]}
                      maxBarSize={28}
                    />
                  </BarChart>
                </ResponsiveContainer>
              </div>
            </Card>

            <Card className="lg:col-span-5 p-5 flex flex-col justify-between gap-4">
              <div className="flex items-center justify-between pb-3 border-b border-outline-subtle">
                <h2 className="font-headline text-title-lg text-on-surface">
                  حالة المتاجر على المنصة
                </h2>
                <Badge variant="primary">إجمالي {formatNumber(data.kpis.tenants_total)}</Badge>
              </div>

              <div className="flex flex-col gap-4 my-auto">
                <div className="flex flex-col gap-1.5">
                  <div className="flex items-center justify-between">
                    <span className="font-title text-title-sm text-on-surface">متاجر نشطة</span>
                    <span className="font-label text-label-md text-primary tabular-nums">
                      {activePct}% ({formatNumber(data.kpis.tenants_active)})
                    </span>
                  </div>
                  <div className="w-full h-2.5 rounded-full bg-surface-subtle overflow-hidden">
                    <div
                      className="h-full bg-primary rounded-full"
                      style={{ width: `${Math.max(4, activePct)}%` }}
                    />
                  </div>
                </div>

                <div className="flex flex-col gap-1.5">
                  <div className="flex items-center justify-between">
                    <span className="font-title text-title-sm text-on-surface">
                      متاجر قيد الإعداد
                    </span>
                    <span className="font-label text-label-md text-secondary tabular-nums">
                      {pendingPct}% ({formatNumber(data.kpis.tenants_pending)})
                    </span>
                  </div>
                  <div className="w-full h-2.5 rounded-full bg-surface-subtle overflow-hidden">
                    <div
                      className="h-full bg-secondary rounded-full"
                      style={{ width: `${Math.max(pendingPct > 0 ? 4 : 0, pendingPct)}%` }}
                    />
                  </div>
                </div>

                <div className="flex flex-col gap-1.5">
                  <div className="flex items-center justify-between">
                    <span className="font-title text-title-sm text-on-surface">متاجر موقوفة</span>
                    <span className="font-label text-label-md text-on-surface-muted tabular-nums">
                      {suspendedPct}% ({formatNumber(data.kpis.tenants_suspended)})
                    </span>
                  </div>
                  <div className="w-full h-2.5 rounded-full bg-surface-subtle overflow-hidden">
                    <div
                      className="h-full bg-soft-accent rounded-full"
                      style={{ width: `${Math.max(suspendedPct > 0 ? 4 : 0, suspendedPct)}%` }}
                    />
                  </div>
                </div>
              </div>

              <div className="p-3.5 rounded-md bg-surface border border-outline-subtle flex items-center justify-between">
                <span className="inline-flex items-center gap-2 font-body text-body-sm text-on-surface-muted">
                  <ShieldCheck className="w-4 h-4 text-primary" aria-hidden="true" />
                  إجراءات الإدارة تخضع للتدقيق الكامل
                </span>
                <Link
                  to="/admin/audit-logs"
                  className="font-label text-label-sm text-primary hover:underline"
                >
                  سجل التدقيق
                </Link>
              </div>
            </Card>
          </section>

          {/* Bottom Row: Top Tenants (7 cols) + Recent Platform Audit Activity (5 cols) */}
          <section className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-stretch">
            <Card className="lg:col-span-7 p-5 flex flex-col gap-4">
              <div className="flex items-center justify-between pb-3 border-b border-outline-subtle">
                <h2 className="font-headline text-title-lg text-on-surface">أعلى المتاجر مبيعاً</h2>
                <Link
                  to="/admin/tenants"
                  className="font-label text-label-md text-secondary hover:underline"
                >
                  عرض كل المتاجر
                </Link>
              </div>

              {data.top_tenants.length === 0 ? (
                <EmptyState
                  title="لا توجد متاجر مسجلة بعد"
                  subtitle="أنشئ أول تاجر من صفحة إدارة التجار."
                />
              ) : (
                <div className="overflow-x-auto">
                  <table className="w-full text-start border-collapse">
                    <thead>
                      <tr className="border-b border-outline-subtle text-on-surface-subtle">
                        <th className="pb-2.5 font-label text-label-md">المتجر</th>
                        <th className="pb-2.5 font-label text-label-md">المنتجات</th>
                        <th className="pb-2.5 font-label text-label-md">الطلبات</th>
                        <th className="pb-2.5 font-label text-label-md">المبيعات</th>
                        <th className="pb-2.5 font-label text-label-md">الحالة</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-outline-subtle">
                      {data.top_tenants.map((tenant) => (
                        <tr key={tenant.id}>
                          <td className="py-3">
                            <div className="flex items-center gap-2.5">
                              {tenant.logo_thumb_url ? (
                                <img
                                  src={tenant.logo_thumb_url}
                                  alt={tenant.app_name}
                                  loading="lazy"
                                  decoding="async"
                                  className="w-8 h-8 rounded-md object-cover border border-outline-subtle shrink-0"
                                />
                              ) : (
                                <span className="w-8 h-8 rounded-md bg-primary text-on-primary flex items-center justify-center font-headline text-title-sm shrink-0">
                                  {tenant.app_name.charAt(0)}
                                </span>
                              )}
                              <span className="font-title text-title-sm text-on-surface">
                                {tenant.app_name}
                              </span>
                            </div>
                          </td>
                          <td className="py-3 font-body text-body-md text-on-surface tabular-nums">
                            {formatNumber(tenant.products_count)}
                          </td>
                          <td className="py-3 font-body text-body-md text-on-surface tabular-nums">
                            {formatNumber(tenant.orders_count)}
                          </td>
                          <td className="py-3 font-headline text-title-sm text-primary tabular-nums">
                            {formatCurrency(tenant.total_sales)}
                          </td>
                          <td className="py-3">
                            <Badge variant={TENANT_STATUS_BADGE[tenant.status]}>
                              {t(`tenantStatus.${tenant.status}`)}
                            </Badge>
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )}
            </Card>

            <Card className="lg:col-span-5 p-5 flex flex-col gap-4">
              <div className="flex items-center justify-between pb-3 border-b border-outline-subtle">
                <h2 className="font-headline text-title-lg text-on-surface">أحدث نشاط المنصة</h2>
                <Link
                  to="/admin/audit-logs"
                  className="font-label text-label-md text-primary hover:underline"
                >
                  السجل الكامل
                </Link>
              </div>

              {data.recent_activity.length === 0 ? (
                <EmptyState
                  title="لا يوجد نشاط مسجل بعد"
                  subtitle="ستظهر أحدث العمليات الإدارية هنا تلقائياً."
                />
              ) : (
                <ul className="flex flex-col divide-y divide-outline-subtle">
                  {data.recent_activity.map((entry) => (
                    <li key={entry.id} className="py-3 flex items-start gap-3">
                      <span className="w-9 h-9 rounded-full bg-ice-surface text-primary flex items-center justify-center shrink-0">
                        <Activity className="w-4 h-4" aria-hidden="true" />
                      </span>
                      <div className="flex flex-col gap-0.5 min-w-0">
                        <span className="font-title text-title-sm text-on-surface">
                          {AUDIT_ACTION_LABELS[entry.action] ?? entry.action}
                        </span>
                        <span className="font-body text-body-sm text-on-surface-subtle truncate">
                          {entry.actor?.name ?? 'النظام'}
                          {entry.tenant ? ` • ${entry.tenant.app_name}` : ''} •{' '}
                          {formatRelativeTime(entry.created_at)}
                        </span>
                      </div>
                    </li>
                  ))}
                </ul>
              )}
            </Card>
          </section>
        </div>
      )}
    </AppShell>
  );
}
