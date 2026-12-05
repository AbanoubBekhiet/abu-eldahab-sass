import * as DropdownMenuPrimitive from '@radix-ui/react-dropdown-menu';
import type { ReactNode } from 'react';

export const DropdownMenu = DropdownMenuPrimitive.Root;
export const DropdownMenuTrigger = DropdownMenuPrimitive.Trigger;

export function DropdownMenuContent({
  children,
  align = 'end',
  className = '',
}: {
  children: ReactNode;
  align?: 'start' | 'center' | 'end';
  className?: string;
}) {
  return (
    <DropdownMenuPrimitive.Portal>
      <DropdownMenuPrimitive.Content
        align={align}
        sideOffset={6}
        className={`z-50 min-w-48 bg-surface-card border border-outline-subtle rounded-md shadow-elevated p-1 ${className}`}
      >
        {children}
      </DropdownMenuPrimitive.Content>
    </DropdownMenuPrimitive.Portal>
  );
}

export function DropdownMenuItem({
  children,
  onSelect,
  danger = false,
  className = '',
}: {
  children: ReactNode;
  onSelect?: () => void;
  danger?: boolean;
  className?: string;
}) {
  return (
    <DropdownMenuPrimitive.Item
      onSelect={onSelect}
      className={`flex items-center gap-2 px-3 py-2 rounded-sm font-body text-body-md outline-none cursor-pointer select-none ${
        danger
          ? 'text-error data-[highlighted]:bg-error-container data-[highlighted]:text-on-error-container'
          : 'text-on-surface data-[highlighted]:bg-ice-surface data-[highlighted]:text-primary-deep'
      } ${className}`}
    >
      {children}
    </DropdownMenuPrimitive.Item>
  );
}
