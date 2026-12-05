import * as DialogPrimitive from '@radix-ui/react-dialog';
import { X } from 'lucide-react';
import type { ReactNode } from 'react';

export interface DrawerProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  title: string;
  subtitle?: string;
  children: ReactNode;
}

export function Drawer({ open, onOpenChange, title, subtitle, children }: DrawerProps) {
  return (
    <DialogPrimitive.Root open={open} onOpenChange={onOpenChange}>
      <DialogPrimitive.Portal>
        <DialogPrimitive.Overlay className="fixed inset-0 z-50 bg-on-surface/40" />
        <DialogPrimitive.Content
          dir="rtl"
          className="fixed z-50 inset-y-0 end-0 w-full max-w-lg bg-surface-card border-s border-outline-subtle shadow-elevated flex flex-col focus:outline-none"
        >
          <div className="px-6 py-4 border-b border-outline-subtle flex items-start justify-between gap-4 bg-surface">
            <div className="flex flex-col gap-0.5 min-w-0">
              <DialogPrimitive.Title className="font-headline text-title-lg text-on-surface truncate">
                {title}
              </DialogPrimitive.Title>
              {subtitle ? (
                <DialogPrimitive.Description className="font-body text-body-sm text-on-surface-subtle">
                  {subtitle}
                </DialogPrimitive.Description>
              ) : null}
            </div>
            <DialogPrimitive.Close asChild>
              <button
                type="button"
                aria-label="إغلاق"
                className="w-9 h-9 rounded-md bg-surface-card border border-outline-subtle text-on-surface-muted hover:text-on-surface flex items-center justify-center shrink-0 cursor-pointer"
              >
                <X className="w-4 h-4" aria-hidden="true" />
              </button>
            </DialogPrimitive.Close>
          </div>
          <div className="flex-1 overflow-y-auto p-6">{children}</div>
        </DialogPrimitive.Content>
      </DialogPrimitive.Portal>
    </DialogPrimitive.Root>
  );
}
