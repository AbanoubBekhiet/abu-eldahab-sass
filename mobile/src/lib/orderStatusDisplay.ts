import type { OrderStatus } from '@/types/storefront';

export const ORDER_STATUS_DISPLAY: Record<
  OrderStatus,
  { label: string; badgeClassName: string; textClassName: string }
> = {
  pending: {
    label: 'قيد الانتظار',
    badgeClassName: 'bg-amber-100 border-amber-300',
    textClassName: 'text-amber-800',
  },
  confirmed: {
    label: 'مؤكد',
    badgeClassName: 'bg-sky-100 border-sky-300',
    textClassName: 'text-sky-800',
  },
  preparing: {
    label: 'جاري التجهيز',
    badgeClassName: 'bg-violet-100 border-violet-300',
    textClassName: 'text-violet-800',
  },
  out_for_delivery: {
    label: 'في الطريق للتوصيل',
    badgeClassName: 'bg-orange-100 border-orange-300',
    textClassName: 'text-orange-800',
  },
  delivered: {
    label: 'تم التوصيل',
    badgeClassName: 'bg-emerald-100 border-emerald-300',
    textClassName: 'text-emerald-800',
  },
  cancelled: {
    label: 'ملغي',
    badgeClassName: 'bg-rose-100 border-rose-300',
    textClassName: 'text-rose-800',
  },
};

export const ORDER_STATUS_OPTIONS: {
  value: OrderStatus;
  label: string;
  badgeClassName: string;
  textClassName: string;
}[] = (
  ['pending', 'confirmed', 'preparing', 'out_for_delivery', 'delivered', 'cancelled'] as const
).map((status) => ({
  value: status,
  ...ORDER_STATUS_DISPLAY[status],
}));

export const ORDER_STATUS_FILTER_OPTIONS: {
  value: OrderStatus | 'all';
  label: string;
  badgeClassName?: string;
  textClassName?: string;
}[] = [{ value: 'all', label: 'كل الحالات' }, ...ORDER_STATUS_OPTIONS];
