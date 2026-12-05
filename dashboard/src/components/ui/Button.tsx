import type { ButtonHTMLAttributes, ReactNode } from 'react';
import { Loader2 } from 'lucide-react';

export type ButtonVariant =
  'primary' | 'secondary' | 'soft' | 'ice' | 'outline' | 'ghost' | 'danger' | 'icon';

export type ButtonSize = 'sm' | 'md' | 'lg';

export interface ButtonProps extends ButtonHTMLAttributes<HTMLButtonElement> {
  variant?: ButtonVariant;
  size?: ButtonSize;
  isLoading?: boolean;
  children: ReactNode;
}

const VARIANT_CLASSES: Record<ButtonVariant, string> = {
  primary: 'bg-primary hover:bg-primary-hover text-on-primary border border-transparent',
  secondary: 'bg-secondary hover:bg-primary text-on-secondary border border-transparent',
  soft: 'bg-mint-surface hover:bg-soft-accent text-on-mint-surface border border-outline',
  ice: 'bg-ice-surface hover:bg-mint-surface text-on-ice-surface border border-outline-subtle',
  outline: 'bg-surface-card hover:border-primary text-on-surface border border-outline-subtle',
  ghost:
    'bg-transparent hover:bg-ice-surface text-on-surface-muted hover:text-primary border border-transparent',
  danger:
    'bg-surface-card hover:bg-error-container text-error border border-outline-subtle hover:border-error',
  icon: 'bg-surface border border-outline-subtle text-on-surface hover:bg-ice-surface rounded-full',
};

const SIZE_CLASSES: Record<ButtonSize, string> = {
  sm: 'px-3 py-1.5 text-label-md rounded-md',
  md: 'px-4 py-2 text-label-md rounded-md',
  lg: 'px-5 py-2.5 text-label-lg rounded-md',
};

export function Button({
  variant = 'primary',
  size = 'md',
  isLoading = false,
  disabled,
  className = '',
  children,
  type = 'button',
  ...props
}: ButtonProps) {
  const isDisabled = Boolean(disabled) || isLoading;
  const sizeClass = variant === 'icon' ? 'w-10 h-10 p-0' : SIZE_CLASSES[size];

  return (
    <button
      type={type}
      disabled={isDisabled}
      className={`inline-flex items-center justify-center gap-2 font-label transition-colors duration-state-change focus:outline-none focus-visible:ring-2 focus-visible:ring-primary focus-visible:ring-offset-1 disabled:opacity-50 disabled:cursor-not-allowed cursor-pointer ${VARIANT_CLASSES[variant]} ${sizeClass} ${className}`}
      {...props}
    >
      {isLoading ? <Loader2 className="w-4 h-4 animate-spin shrink-0" aria-hidden="true" /> : null}
      {children}
    </button>
  );
}
