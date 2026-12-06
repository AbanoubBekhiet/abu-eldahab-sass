import { Clock, CreditCard, MapPin, Phone, Truck, User } from 'lucide-react';
import { useTranslation } from 'react-i18next';
import { Badge } from '@/components/ui';
import { formatCurrency, formatDateTime, formatNumber } from '@/lib/format';
import type { OrderSummary } from '@/types/api';
import { ORDER_STATUS_BADGE } from './orderDisplay';

interface OrderDetailContentProps {
  order: OrderSummary;
  currency?: string;
}

export function OrderDetailContent({ order, currency = 'ج.م' }: OrderDetailContentProps) {
  const { t } = useTranslation();

  return (
    <div className="flex flex-col gap-5">
      {/* Status & Dates Header */}
      <div className="p-4 rounded-lg bg-surface border border-outline-subtle flex items-center justify-between gap-3 flex-wrap">
        <div className="flex flex-col gap-1">
          <div className="flex items-center gap-2">
            <span className="font-headline text-title-md text-on-surface tabular-nums">
              #{order.order_number}
            </span>
            <Badge variant={ORDER_STATUS_BADGE[order.status]}>
              {t(`orderStatus.${order.status}`)}
            </Badge>
          </div>
          <span className="font-body text-body-sm text-on-surface-subtle tabular-nums">
            {formatDateTime(order.placed_at)}
          </span>
        </div>
        <div className="flex flex-col items-end gap-1">
          <Badge variant={order.payment_status === 'paid' ? 'success' : 'neutral'}>
            {t(`paymentStatus.${order.payment_status}`)}
          </Badge>
          <span className="font-body text-body-sm text-on-surface-subtle">
            {t(`paymentMethod.${order.payment_method}`)} •{' '}
            {t(`deliverySlot.${order.delivery_slot}`)}
          </span>
        </div>
      </div>

      {/* Customer & Address Snapshot */}
      <div className="p-4 rounded-lg bg-surface border border-outline-subtle flex flex-col gap-2.5">
        <div className="flex items-center justify-between gap-2 flex-wrap">
          <span className="inline-flex items-center gap-2 font-title text-title-sm text-on-surface">
            <User className="w-4 h-4 text-primary" aria-hidden="true" />
            {order.customer_name}
          </span>
          <span
            className="inline-flex items-center gap-1.5 font-body text-body-sm text-on-surface-muted tabular-nums"
            dir="ltr"
          >
            <Phone className="w-3.5 h-3.5 text-primary" aria-hidden="true" />
            {order.customer_phone}
          </span>
        </div>
        {order.shipping_address ? (
          <div className="flex items-start gap-2 font-body text-body-sm text-on-surface-muted">
            <MapPin className="w-4 h-4 text-primary shrink-0 mt-0.5" aria-hidden="true" />
            <span>
              {[
                order.shipping_address.label,
                order.shipping_address.city,
                order.shipping_address.area,
                order.shipping_address.street,
                order.shipping_address.building,
              ]
                .filter(Boolean)
                .join(' — ')}
            </span>
          </div>
        ) : null}
        {order.notes ? (
          <div className="p-2.5 rounded-sm bg-ice-surface text-on-ice-surface font-body text-body-sm">
            ملاحظات العميل: {order.notes}
          </div>
        ) : null}
        {order.cancellation_reason ? (
          <div className="p-2.5 rounded-sm bg-error-container text-on-error-container font-body text-body-sm">
            سبب الإلغاء: {order.cancellation_reason}
          </div>
        ) : null}
      </div>

      {/* Order Items */}
      <div className="flex flex-col gap-2">
        <h3 className="font-headline text-title-sm text-on-surface">
          الأصناف المطلوبة ({formatNumber(order.items?.length ?? order.items_count ?? 0)})
        </h3>
        <div className="border border-outline-subtle rounded-lg divide-y divide-outline-subtle bg-surface overflow-hidden">
          {(order.items ?? []).map((item) => (
            <div key={item.id} className="p-3 flex items-center justify-between gap-3">
              <div className="flex flex-col min-w-0">
                <span className="font-title text-title-sm text-on-surface truncate">
                  {item.name}
                </span>
                <span className="font-body text-body-sm text-on-surface-subtle tabular-nums">
                  {item.variant_label ? `${item.variant_label} • ` : ''}
                  {formatNumber(item.quantity)} × {formatCurrency(item.unit_price, currency)}
                </span>
              </div>
              <span className="font-headline text-title-sm text-primary tabular-nums shrink-0">
                {formatCurrency(item.line_total, currency)}
              </span>
            </div>
          ))}
        </div>
      </div>

      {/* Financial Totals */}
      <div className="p-4 rounded-lg bg-surface border border-outline-subtle flex flex-col gap-2">
        <div className="flex items-center justify-between font-body text-body-sm text-on-surface-muted">
          <span>المجموع الفرعي</span>
          <span className="tabular-nums">{formatCurrency(order.subtotal, currency)}</span>
        </div>
        <div className="flex items-center justify-between font-body text-body-sm text-on-surface-muted">
          <span className="inline-flex items-center gap-1.5">
            <Truck className="w-3.5 h-3.5" aria-hidden="true" />
            رسوم التوصيل
          </span>
          <span className="tabular-nums">{formatCurrency(order.delivery_fee, currency)}</span>
        </div>
        {order.discount_amount > 0 ? (
          <div className="flex items-center justify-between font-body text-body-sm text-success">
            <span>الخصم</span>
            <span className="tabular-nums">-{formatCurrency(order.discount_amount, currency)}</span>
          </div>
        ) : null}
        <div className="pt-2 border-t border-outline-subtle flex items-center justify-between font-headline text-title-md text-on-surface">
          <span className="inline-flex items-center gap-1.5">
            <CreditCard className="w-4 h-4 text-primary" aria-hidden="true" />
            الإجمالي النهائي
          </span>
          <span className="text-primary tabular-nums">{formatCurrency(order.total, currency)}</span>
        </div>
      </div>

      {/* Status Timeline */}
      {order.status_history && order.status_history.length > 0 ? (
        <div className="flex flex-col gap-2">
          <h3 className="font-headline text-title-sm text-on-surface">سجل تحديثات الحالة</h3>
          <div className="flex flex-col gap-2">
            {order.status_history.map((entry) => (
              <div
                key={entry.id}
                className="p-3 rounded-md bg-surface border border-outline-subtle flex items-start justify-between gap-2"
              >
                <div className="flex items-start gap-2 min-w-0">
                  <Clock className="w-4 h-4 text-primary shrink-0 mt-0.5" aria-hidden="true" />
                  <div className="flex flex-col gap-0.5">
                    <span className="font-title text-title-sm text-on-surface">
                      {t(`orderStatus.${entry.to_status}`)}
                    </span>
                    {entry.note ? (
                      <span className="font-body text-body-sm text-on-surface-muted">
                        {entry.note}
                      </span>
                    ) : null}
                    {entry.changed_by_name ? (
                      <span className="font-body text-body-sm text-on-surface-subtle">
                        بواسطة: {entry.changed_by_name}
                      </span>
                    ) : null}
                  </div>
                </div>
                <span className="font-body text-body-sm text-on-surface-subtle tabular-nums shrink-0">
                  {formatDateTime(entry.created_at)}
                </span>
              </div>
            ))}
          </div>
        </div>
      ) : null}
    </div>
  );
}
