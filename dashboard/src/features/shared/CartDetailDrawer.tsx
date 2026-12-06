import { Package, Phone, ShoppingCart, User } from 'lucide-react';
import { Badge, Drawer, EmptyState } from '@/components/ui';
import { formatCurrency, formatDateTime, formatNumber } from '@/lib/format';
import type { ActiveCart } from '@/types/api';

interface CartDetailDrawerProps {
  cart: ActiveCart | null;
  onClose: () => void;
  currency?: string;
}

export function CartDetailDrawer({ cart, onClose, currency = 'ج.م' }: CartDetailDrawerProps) {
  return (
    <Drawer
      open={cart !== null}
      onOpenChange={(open) => {
        if (!open) onClose();
      }}
      title={cart ? `تفاصيل السلة #${cart.id}` : 'تفاصيل السلة'}
      subtitle={cart?.tenant_name ? `المتجر: ${cart.tenant_name}` : 'محتويات سلة العميل الحالية'}
    >
      {cart ? (
        <div className="flex flex-col gap-5">
          <div className="p-4 rounded-lg bg-surface border border-outline-subtle flex items-center justify-between gap-3 flex-wrap">
            <div className="flex flex-col gap-1">
              <span className="inline-flex items-center gap-2 font-title text-title-md text-on-surface">
                <User className="w-4 h-4 text-primary" aria-hidden="true" />
                {cart.customer?.name ?? 'عميل'}
              </span>
              {cart.customer?.phone ? (
                <span
                  className="inline-flex items-center gap-1.5 font-body text-body-sm text-on-surface-muted tabular-nums"
                  dir="ltr"
                >
                  <Phone className="w-3.5 h-3.5 text-primary" aria-hidden="true" />
                  {cart.customer.phone}
                </span>
              ) : null}
            </div>
            <div className="flex flex-col items-end gap-1">
              <Badge variant="primary">
                <ShoppingCart className="w-3.5 h-3.5 me-1" aria-hidden="true" />
                {formatNumber(cart.items_count)} منتجات
              </Badge>
              <span className="font-headline text-title-md text-primary tabular-nums">
                {formatCurrency(cart.subtotal, currency)}
              </span>
            </div>
          </div>

          <div className="text-body-sm font-body text-on-surface-subtle">
            آخر نشاط: <span className="tabular-nums">{formatDateTime(cart.last_activity_at)}</span>
          </div>

          <div className="flex flex-col gap-2">
            <h3 className="font-headline text-title-sm text-on-surface">الأصناف داخل السلة</h3>
            {!cart.items || cart.items.length === 0 ? (
              <EmptyState
                title="لا توجد تفاصيل للأصناف"
                subtitle="السلة لا تحتوي على عناصر ظاهرة حالياً."
              />
            ) : (
              <div className="border border-outline-subtle rounded-lg divide-y divide-outline-subtle bg-surface overflow-hidden">
                {cart.items.map((item) => (
                  <div key={item.id} className="p-3 flex items-center justify-between gap-3">
                    <div className="flex items-center gap-3 min-w-0">
                      {item.image_url ? (
                        <img
                          src={item.image_url}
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
                        <span className="font-title text-title-sm text-on-surface truncate">
                          {item.name}
                        </span>
                        <span className="font-body text-body-sm text-on-surface-subtle tabular-nums">
                          {item.variant_label ? `${item.variant_label} • ` : ''}
                          {formatNumber(item.quantity)} ×{' '}
                          {formatCurrency(item.unit_price, currency)}
                        </span>
                      </div>
                    </div>
                    <span className="font-headline text-title-sm text-primary tabular-nums shrink-0">
                      {formatCurrency(item.line_total, currency)}
                    </span>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>
      ) : null}
    </Drawer>
  );
}
