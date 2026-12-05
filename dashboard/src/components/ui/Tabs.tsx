import * as TabsPrimitive from '@radix-ui/react-tabs';
import type { ReactNode } from 'react';

export const Tabs = TabsPrimitive.Root;

export function TabsList({
  children,
  className = '',
  ariaLabel,
}: {
  children: ReactNode;
  className?: string;
  ariaLabel?: string;
}) {
  return (
    <TabsPrimitive.List
      aria-label={ariaLabel}
      className={`inline-flex items-center gap-1 p-1 bg-surface-subtle border border-outline-subtle rounded-md ${className}`}
    >
      {children}
    </TabsPrimitive.List>
  );
}

export function TabsTrigger({
  value,
  children,
  className = '',
}: {
  value: string;
  children: ReactNode;
  className?: string;
}) {
  return (
    <TabsPrimitive.Trigger
      value={value}
      className={`px-3.5 py-1.5 rounded-sm font-label text-label-md text-on-surface-muted hover:text-on-surface data-[state=active]:bg-surface-card data-[state=active]:text-primary data-[state=active]:border data-[state=active]:border-outline-subtle transition-colors duration-state-change cursor-pointer ${className}`}
    >
      {children}
    </TabsPrimitive.Trigger>
  );
}

export const TabsContent = TabsPrimitive.Content;
