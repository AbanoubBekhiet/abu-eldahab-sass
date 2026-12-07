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

export function formatNumber(value: number | string | null | undefined): string {
  const numeric = typeof value === 'number' ? value : Number(value);
  const safe = Number.isFinite(numeric) ? numeric : 0;
  return toEnglishDigits(new Intl.NumberFormat('en-US').format(safe));
}

export function formatCurrency(
  amount: number | string | null | undefined,
  currency = 'ج.م',
): string {
  const numeric = typeof amount === 'number' ? amount : Number(amount);
  const safe = Number.isFinite(numeric) ? numeric : 0;
  const formatted = toEnglishDigits(
    new Intl.NumberFormat('en-US', {
      minimumFractionDigits: 0,
      maximumFractionDigits: 2,
    }).format(safe),
  );
  return `${formatted} ${currency === 'EGP' ? 'ج.م' : currency}`;
}

export function formatDateTime(iso: string | null | undefined): string {
  if (!iso) return '—';
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return '—';
  return toEnglishDigits(format(date, 'd MMMM، hh:mm a', { locale: ar }));
}

export function formatRelativeTime(iso: string | null | undefined): string {
  if (!iso) return '—';
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return '—';
  return toEnglishDigits(formatDistanceToNow(date, { addSuffix: true, locale: ar }));
}
