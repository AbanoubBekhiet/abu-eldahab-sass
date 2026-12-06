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

export const ORDER_TRANSITIONS: Record<OrderStatus, OrderStatus[]> = {
  pending: ['confirmed', 'preparing', 'cancelled'],
  confirmed: ['preparing', 'out_for_delivery', 'cancelled'],
  preparing: ['out_for_delivery', 'delivered', 'cancelled'],
  out_for_delivery: ['delivered', 'cancelled'],
  delivered: [],
  cancelled: [],
};
