import { format, formatDistanceToNow } from 'date-fns';
import { ar } from 'date-fns/locale';

const ARABIC_INDIC_MAP: Record<string, string> = {
  '٠': '0',
  '١': '1',
  '٢': '2',
  '٣': '3',
  '٤': '4',
  '٥': '5',
  '٦': '6',
  '٧': '7',
  '٨': '8',
  '٩': '9',
  '۰': '0',
  '۱': '1',
  '۲': '2',
  '۳': '3',
  '۴': '4',
  '۵': '5',
  '۶': '6',
  '۷': '7',
  '۸': '8',
  '۹': '9',
};

export function toEnglishDigits(input: string): string {
  return input.replace(/[٠-٩۰-۹]/g, (ch) => ARABIC_INDIC_MAP[ch] ?? ch);
}

export function formatNumber(value: number): string {
  return toEnglishDigits(new Intl.NumberFormat('en-US').format(value));
}

export function formatCurrency(amount: number, currency = 'ج.م'): string {
  const formatted = toEnglishDigits(
    new Intl.NumberFormat('en-US', {
      minimumFractionDigits: 0,
      maximumFractionDigits: 2,
    }).format(amount),
  );
  return `${formatted} ${currency === 'EGP' ? 'ج.م' : currency}`;
}

export function formatDateTime(iso: string | null | undefined): string {
  if (!iso) return '—';
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return '—';
  return toEnglishDigits(format(date, 'd MMMM yyyy، hh:mm a', { locale: ar }));
}

export function formatRelativeTime(iso: string | null | undefined): string {
  if (!iso) return '—';
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return '—';
  return toEnglishDigits(formatDistanceToNow(date, { addSuffix: true, locale: ar }));
}
