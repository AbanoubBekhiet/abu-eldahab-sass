import { useQuery } from '@tanstack/react-query';
import {
  Banknote,
  FolderTree,
  Package,
  ShoppingBag,
  ShoppingCart,
  Truck,
  Users,
} from 'lucide-react';
import { useTranslation } from 'react-i18next';
import { Link } from 'react-router-dom';
import { Bar, BarChart, CartesianGrid, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts';
import { AppShell } from '@/components/layout/AppShell';
import { Badge, Card, EmptyState, ErrorState, PageSkeleton } from '@/components/ui';
import { useAuthMe } from '@/features/auth/hooks/useAuth';
import { formatCurrency, formatNumber, formatRelativeTime } from '@/lib/format';
import { queryKeys } from '@/lib/queryKeys';
import type { OrderStatus } from '@/types/api';
import { fetchMerchantOverviewApi } from '../api/merchantApi';

const ORDER_STATUS_BADGE: Record<
  OrderStatus,
  'warning' | 'primary' | 'success' | 'danger' | 'neutral'
> = {
  pending: 'warning',
  confirmed: 'primary',
  preparing: 'primary',
  out_for_delivery: 'primary',
  delivered: 'success',
  cancelled: 'danger',
};

const BREAKDOWN_BAR_CLASSES = [
  'bg-primary',
  'bg-secondary',
  'bg-soft-accent',
  'bg-mint-surface',
  'bg-outline',
];

export function MerchantOverviewPage() {
  const { t } = useTranslation();
  const { data: user } = useAuthMe();
  const currency = user?.tenant?.currency ?? 'ج.م';

  const { data, isLoading, isError, refetch } = useQuery({
    queryKey: queryKeys.merchant.overview,
    queryFn: fetchMerchantOverviewApi,
  });

  const weeklyTotal = data?.weekly_revenue.reduce((sum, d) => sum + d.revenue, 0) ?? 0;

  return (
    <AppShell
      title={t('merchant.overview.pageTitle')}
      subtitle={t('merchant.overview.pageSubtitle')}
    >
      {isLoading ? (
        <PageSkeleton />
      ) : isError || !data ? (
        <ErrorState onRetry={() => void refetch()} />
      ) : (
        <div className="flex flex-col gap-6">
          {/* Primary 3 KPI Cards (web_admin_overview layout) */}
          <section aria-label="ملخص الأداء" className="grid grid-cols-1 md:grid-cols-3 gap-5">
            <Card className="p-5 flex flex-col justify-between gap-3">
              <div className="flex items-center justify-between">
                <span className="font-title text-title-sm text-on-surface-muted">
                  إجمالي الإيرادات
                </span>
                <span className="w-10 h-10 rounded-md bg-mint-surface text-primary flex items-center justify-center">
                  <Banknote className="w-5 h-5" aria-hidden="true" />
                </span>
              </div>
              <div className="flex items-baseline justify-between gap-2">
                <span className="font-headline text-display-lg-mobile text-on-surface tabular-nums">
                  {formatCurrency(data.kpis.total_revenue, currency)}
                </span>
                <Badge variant="success">الطلبات غير الملغاة</Badge>
              </div>
              <span className="font-body text-body-sm text-on-surface-subtle">
                صافي مبيعات المتجر التراكمي
              </span>
            </Card>

            <Card className="p-5 flex flex-col justify-between gap-3">
              <div className="flex items-center justify-between">
                <span className="font-title text-title-sm text-on-surface-muted">
                  الطلبات النشطة
                </span>
                <span className="w-10 h-10 rounded-md bg-mint-surface text-primary flex items-center justify-center">
                  <Truck className="w-5 h-5" aria-hidden="true" />
                </span>
              </div>
              <div className="flex items-baseline justify-between gap-2">
                <span className="font-headline text-display-lg-mobile text-on-surface tabular-nums">
                  {formatNumber(data.kpis.active_orders_count)}
                </span>
                <Badge variant="warning">
                  {formatNumber(data.kpis.pending_orders_count)} قيد الانتظار
                </Badge>
              </div>
              <span className="font-body text-body-sm text-on-surface-subtle">
                سلات تسوق مفتوحة حالياً: {formatNumber(data.kpis.active_carts_count)}
              </span>
            </Card>

            <Card className="p-5 flex flex-col justify-between gap-3">
              <div className="flex items-center justify-between">
                <span className="font-title text-title-sm text-on-surface-muted">
                  إجمالي المنتجات
                </span>
                <span className="w-10 h-10 rounded-md bg-mint-surface text-primary flex items-center justify-center">
                  <Package className="w-5 h-5" aria-hidden="true" />
                </span>
              </div>
              <div className="flex items-baseline justify-between gap-2">
                <span className="font-headline text-display-lg-mobile text-on-surface tabular-nums">
                  {formatNumber(data.kpis.total_products_count)}
                </span>
                <Badge variant={data.kpis.low_stock_count > 0 ? 'danger' : 'success'}>
                  {formatNumber(data.kpis.low_stock_count)} مخزون منخفض
                </Badge>
              </div>
              <span className="font-body text-body-sm text-on-surface-subtle">
                {formatNumber(data.kpis.total_categories_count)} أقسام •{' '}
                {formatNumber(data.kpis.total_customers_count)} عميل مسجل
              </span>
            </Card>
          </section>

          {/* Compact Secondary Metrics Strip */}
          <section className="grid grid-cols-2 lg:grid-cols-4 gap-4">
            <Card className="p-4 flex items-center justify-between">
              <div className="flex flex-col gap-0.5">
                <span className="font-body text-body-sm text-on-surface-subtle">الأقسام</span>
                <span className="font-headline text-headline-md text-on-surface tabular-nums">
                  {formatNumber(data.kpis.total_categories_count)}
                </span>
              </div>
              <span className="w-9 h-9 rounded-md bg-ice-surface text-primary flex items-center justify-center">
                <FolderTree className="w-4 h-4" aria-hidden="true" />
              </span>
            </Card>
            <Card className="p-4 flex items-center justify-between">
              <div className="flex flex-col gap-0.5">
                <span className="font-body text-body-sm text-on-surface-subtle">العملاء</span>
                <span className="font-headline text-headline-md text-on-surface tabular-nums">
                  {formatNumber(data.kpis.total_customers_count)}
                </span>
              </div>
              <span className="w-9 h-9 rounded-md bg-ice-surface text-primary flex items-center justify-center">
                <Users className="w-4 h-4" aria-hidden="true" />
              </span>
            </Card>
            <Card className="p-4 flex items-center justify-between">
              <div className="flex flex-col gap-0.5">
                <span className="font-body text-body-sm text-on-surface-subtle">السلات النشطة</span>
                <span className="font-headline text-headline-md text-on-surface tabular-nums">
                  {formatNumber(data.kpis.active_carts_count)}
                </span>
              </div>
              <span className="w-9 h-9 rounded-md bg-ice-surface text-primary flex items-center justify-center">
                <ShoppingCart className="w-4 h-4" aria-hidden="true" />
              </span>
            </Card>
            <Card className="p-4 flex items-center justify-between">
              <div className="flex flex-col gap-0.5">
                <span className="font-body text-body-sm text-on-surface-subtle">
                  بانتظار التأكيد
                </span>
                <span className="font-headline text-headline-md text-on-surface tabular-nums">
                  {formatNumber(data.kpis.pending_orders_count)}
                </span>
              </div>
              <span className="w-9 h-9 rounded-md bg-warning-container text-on-warning-container flex items-center justify-center">
                <ShoppingBag className="w-4 h-4" aria-hidden="true" />
              </span>
            </Card>
          </section>

          {/* Financial Charts Row (8 cols + 4 cols) */}
          <section className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-stretch">
            <Card className="lg:col-span-8 p-5 flex flex-col gap-4">
              <header className="flex items-center justify-between gap-3 pb-3 border-b border-outline-subtle">
                <div className="flex flex-col gap-0.5">
                  <h2 className="font-headline text-title-lg text-on-surface">
                    تحليل الإيرادات الأسبوعية
                  </h2>
                  <span className="font-body text-body-sm text-on-surface-subtle tabular-nums">
                    إجمالي مبيعات آخر 7 أيام: {formatCurrency(weeklyTotal, currency)}
                  </span>
                </div>
                <Badge variant="primary">آخر 7 أيام</Badge>
              </header>

              <div className="w-full h-60" dir="ltr">
                <ResponsiveContainer width="100%" height="100%">
                  <BarChart
                    data={data.weekly_revenue}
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
                      tick={{ fill: 'var(--token-on-surface-subtle)', fontSize: 12 }}
                      axisLine={false}
                      tickLine={false}
                      width={52}
                    />
                    <Tooltip
                      cursor={{ fill: 'var(--token-ice-surface)', opacity: 0.45 }}
                      contentStyle={{
                        backgroundColor: 'var(--token-surface-card)',
                        borderColor: 'var(--token-outline-subtle)',
                        borderRadius: '10px',
                        direction: 'rtl',
                        textAlign: 'right',
                      }}
                      formatter={(value) => [
                        formatCurrency(Number(value ?? 0), currency),
                        'الإيرادات',
                      ]}
                    />
                    <Bar
                      dataKey="revenue"
                      fill="var(--token-primary)"
                      radius={[8, 8, 0, 0]}
                      maxBarSize={42}
                    />
                  </BarChart>
                </ResponsiveContainer>
              </div>
            </Card>

            <Card className="lg:col-span-4 p-5 flex flex-col justify-between gap-4">
              <header className="pb-3 border-b border-outline-subtle">
                <h2 className="font-headline text-title-lg text-on-surface">
                  توزيع المبيعات حسب القسم
                </h2>
              </header>
              {data.category_breakdown.length === 0 ? (
                <EmptyState
                  title="لا توجد مبيعات مسجلة بعد"
                  subtitle="ستظهر نسب توزيع المبيعات حسب الأقسام فور إتمام أول طلب."
                />
              ) : (
                <div className="flex flex-col gap-4 my-auto">
                  {data.category_breakdown.map((cat, idx) => (
                    <div key={cat.category_id} className="flex flex-col gap-1.5">
                      <div className="flex items-center justify-between gap-2">
                        <span className="font-title text-title-sm text-on-surface truncate">
                          {cat.name}
                        </span>
                        <span className="font-label text-label-sm text-primary tabular-nums shrink-0">
                          {cat.percentage}%
                        </span>
                      </div>
                      <div className="w-full h-2.5 rounded-full bg-surface-subtle overflow-hidden">
                        <div
                          className={`h-full rounded-full ${BREAKDOWN_BAR_CLASSES[idx % BREAKDOWN_BAR_CLASSES.length]}`}
                          style={{ width: `${Math.max(4, Math.min(100, cat.percentage))}%` }}
                        />
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </Card>
          </section>

          {/* Bottom Grid: Recent Orders + Top Selling Products */}
          <section className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-start">
            <Card className="lg:col-span-7 p-5 flex flex-col gap-4">
              <header className="flex items-center justify-between pb-3 border-b border-outline-subtle">
                <h2 className="font-headline text-title-lg text-on-surface">
                  أحدث الطلبات والأنشطة
                </h2>
                <Link
                  to="/merchant/orders"
                  className="font-label text-label-md text-primary hover:underline"
                >
                  عرض كل الطلبات
                </Link>
              </header>

              {data.recent_orders.length === 0 ? (
                <EmptyState
                  title="لا توجد طلبات حديثة"
                  subtitle="عند استلام طلبات جديدة من تطبيق العملاء ستظهر هنا."
                />
              ) : (
                <div className="divide-y divide-outline-subtle">
                  {data.recent_orders.map((order) => (
                    <div
                      key={order.id}
                      className="py-3 flex items-center justify-between gap-3 flex-wrap"
                    >
                      <div className="flex items-center gap-3 min-w-0">
                        <span className="w-9 h-9 rounded-full bg-mint-surface text-primary flex items-center justify-center shrink-0">
                          <ShoppingBag className="w-4 h-4" aria-hidden="true" />
                        </span>
                        <div className="flex flex-col min-w-0">
                          <span className="font-title text-title-sm text-on-surface truncate">
                            طلب #{order.order_number} — {order.customer_name}
                          </span>
                          <span className="font-body text-body-sm text-on-surface-subtle tabular-nums">
                            {formatNumber(order.items_count ?? 0)} منتجات •{' '}
                            {formatCurrency(order.total, currency)}
                          </span>
                        </div>
                      </div>
                      <div className="flex items-center gap-2 shrink-0">
                        <Badge variant={ORDER_STATUS_BADGE[order.status]}>
                          {t(`orderStatus.${order.status}`)}
                        </Badge>
                        <span className="font-body text-body-sm text-on-surface-subtle tabular-nums">
                          {formatRelativeTime(order.placed_at)}
                        </span>
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </Card>

            <Card className="lg:col-span-5 p-5 flex flex-col gap-4">
              <header className="flex items-center justify-between pb-3 border-b border-outline-subtle">
                <h2 className="font-headline text-title-lg text-on-surface">الأكثر مبيعاً</h2>
                <Link
                  to="/merchant/products"
                  className="font-label text-label-md text-primary hover:underline"
                >
                  إدارة المنتجات
                </Link>
              </header>

              {data.top_products.length === 0 ? (
                <EmptyState
                  title="لا توجد منتجات مباعة بعد"
                  subtitle="ستظهر قائمة المنتجات الأعلى مبيعاً بعد تسجيل الطلبات."
                />
              ) : (
                <div className="flex flex-col gap-3">
                  {data.top_products.map((prod) => (
                    <div
                      key={prod.product_id}
                      className="flex items-center justify-between gap-3 py-1.5"
                    >
                      <div className="flex items-center gap-3 min-w-0">
                        <div className="w-10 h-10 rounded-md bg-ice-surface text-primary flex items-center justify-center shrink-0">
                          <Package className="w-5 h-5" aria-hidden="true" />
                        </div>
                        <div className="flex flex-col min-w-0">
                          <span className="font-title text-title-sm text-on-surface truncate">
                            {prod.name}
                          </span>
                          <span className="font-body text-body-sm text-on-surface-subtle tabular-nums">
                            {formatNumber(Number(prod.total_qty))} وحدة مباعة
                          </span>
                        </div>
                      </div>
                      <span className="font-headline text-title-sm text-primary tabular-nums shrink-0">
                        {formatCurrency(Number(prod.total_revenue), currency)}
                      </span>
                    </div>
                  ))}
                </div>
              )}
            </Card>
          </section>
        </div>
      )}
    </AppShell>
  );
}
