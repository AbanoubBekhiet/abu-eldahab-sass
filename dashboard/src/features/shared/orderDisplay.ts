import type { OrderStatus } from '@/types/api';

export const ORDER_STATUS_BADGE: Record<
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

export const ORDER_STATUS_CLASSES: Record<OrderStatus, { badge: string; selectTrigger: string }> = {
  pending: {
    badge: '!bg-amber-100 !text-amber-800 border !border-amber-300',
    selectTrigger: '!bg-amber-100 !text-amber-900 !border-amber-300 font-title',
  },
  confirmed: {
    badge: '!bg-sky-100 !text-sky-800 border !border-sky-300',
    selectTrigger: '!bg-sky-100 !text-sky-900 !border-sky-300 font-title',
  },
  preparing: {
    badge: '!bg-violet-100 !text-violet-800 border !border-violet-300',
    selectTrigger: '!bg-violet-100 !text-violet-900 !border-violet-300 font-title',
  },
  out_for_delivery: {
    badge: '!bg-orange-100 !text-orange-800 border !border-orange-300',
    selectTrigger: '!bg-orange-100 !text-orange-900 !border-orange-300 font-title',
  },
  delivered: {
    badge: '!bg-emerald-100 !text-emerald-800 border !border-emerald-300',
    selectTrigger: '!bg-emerald-100 !text-emerald-900 !border-emerald-300 font-title',
  },
  cancelled: {
    badge: '!bg-rose-100 !text-rose-800 border !border-rose-300',
    selectTrigger: '!bg-rose-100 !text-rose-900 !border-rose-300 font-title',
  },
};

export const ORDER_TRANSITIONS: Record<OrderStatus, OrderStatus[]> = {
  pending: ['confirmed', 'preparing', 'out_for_delivery', 'delivered', 'cancelled'],
  confirmed: ['preparing', 'out_for_delivery', 'delivered', 'cancelled'],
  preparing: ['out_for_delivery', 'delivered', 'cancelled'],
  out_for_delivery: ['delivered', 'cancelled'],
  delivered: [],
  cancelled: [],
};
