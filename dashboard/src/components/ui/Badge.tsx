import type { ReactNode } from 'react';

export type BadgeVariant =
  'primary' | 'mint' | 'ice' | 'success' | 'warning' | 'danger' | 'neutral' | 'numeric';

export interface BadgeProps {
  variant?: BadgeVariant;
  children: ReactNode;
  className?: string;
}

const BADGE_CLASSES: Record<BadgeVariant, string> = {
  primary: 'bg-primary text-on-primary rounded-sm px-2 py-0.5 font-label text-label-sm',
  mint: 'bg-mint-surface text-on-mint-surface rounded-sm px-2 py-0.5 font-label text-label-sm',
  ice: 'bg-ice-surface text-on-ice-surface rounded-sm px-2 py-0.5 font-label text-label-sm',
  success:
    'bg-success-container text-on-success-container rounded-sm px-2 py-0.5 font-label text-label-sm',
  warning:
    'bg-warning-container text-on-warning-container rounded-sm px-2 py-0.5 font-label text-label-sm',
  danger:
    'bg-error-container text-on-error-container rounded-sm px-2 py-0.5 font-label text-label-sm',
  neutral:
    'bg-surface-subtle text-on-surface-muted rounded-sm px-2 py-0.5 font-label text-label-sm',
  numeric:
    'bg-mint-surface border border-outline text-on-mint-surface rounded-full min-w-5 h-5 px-1.5 font-label text-label-sm inline-flex items-center justify-center',
};

export function Badge({ variant = 'ice', children, className = '' }: BadgeProps) {
  return (
    <span
      className={`inline-flex items-center gap-1 tabular-nums ${BADGE_CLASSES[variant]} ${className}`}
    >
      {children}
    </span>
  );
}
