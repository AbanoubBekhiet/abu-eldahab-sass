import { format, formatDistanceToNow } from 'date-fns';
import { ar } from 'date-fns/locale';

export function formatNumber(value: number): string {
  return new Intl.NumberFormat('ar-EG').format(value);
}

export function formatCurrency(amount: number, currency = 'ج.م'): string {
  const formatted = new Intl.NumberFormat('ar-EG', {
    minimumFractionDigits: 0,
    maximumFractionDigits: 2,
  }).format(amount);
  return `${formatted} ${currency === 'EGP' ? 'ج.م' : currency}`;
}

export function formatDateTime(iso: string | null | undefined): string {
  if (!iso) return '—';
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return '—';
  return format(date, 'd MMMM yyyy، hh:mm a', { locale: ar });
}

export function formatRelativeTime(iso: string | null | undefined): string {
  if (!iso) return '—';
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return '—';
  return formatDistanceToNow(date, { addSuffix: true, locale: ar });
}
