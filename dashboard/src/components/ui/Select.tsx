import * as SelectPrimitive from '@radix-ui/react-select';
import { Check, ChevronDown } from 'lucide-react';

export interface SelectOption {
  value: string;
  label: string;
}

export interface SelectProps {
  value: string;
  onValueChange: (value: string) => void;
  options: SelectOption[];
  placeholder?: string;
  label?: string;
  ariaLabel?: string;
  disabled?: boolean;
  className?: string;
  triggerClassName?: string;
}

export function Select({
  value,
  onValueChange,
  options,
  placeholder,
  label,
  ariaLabel,
  disabled,
  className = '',
  triggerClassName = '',
}: SelectProps) {
  return (
    <div className={`flex flex-col gap-1.5 min-w-0 ${className}`}>
      {label ? <span className="font-label text-label-md text-on-surface">{label}</span> : null}
      <SelectPrimitive.Root
        dir="rtl"
        value={value}
        onValueChange={onValueChange}
        disabled={disabled}
      >
        <SelectPrimitive.Trigger
          aria-label={ariaLabel ?? label ?? placeholder}
          className={`inline-flex items-center justify-between gap-2 w-full bg-surface-card border border-outline-subtle rounded-md px-3.5 py-2.5 font-body text-body-md text-on-surface focus:outline-none focus-visible:ring-2 focus-visible:ring-primary disabled:opacity-50 cursor-pointer ${triggerClassName}`}
        >
          <SelectPrimitive.Value placeholder={placeholder} />
          <SelectPrimitive.Icon>
            <ChevronDown className="w-4 h-4 text-on-surface-subtle" aria-hidden="true" />
          </SelectPrimitive.Icon>
        </SelectPrimitive.Trigger>

        <SelectPrimitive.Portal>
          <SelectPrimitive.Content
            position="popper"
            sideOffset={4}
            className="z-50 min-w-[var(--radix-select-trigger-width)] bg-surface-card border border-outline-subtle rounded-md shadow-elevated overflow-hidden"
          >
            <SelectPrimitive.Viewport className="p-1">
              {options.map((opt) => (
                <SelectPrimitive.Item
                  key={opt.value}
                  value={opt.value}
                  className="relative flex items-center justify-between gap-2 px-3 py-2 rounded-sm font-body text-body-md text-on-surface cursor-pointer select-none outline-none data-[highlighted]:bg-ice-surface data-[highlighted]:text-primary-deep data-[state=checked]:font-title"
                >
                  <SelectPrimitive.ItemText>{opt.label}</SelectPrimitive.ItemText>
                  <SelectPrimitive.ItemIndicator>
                    <Check className="w-4 h-4 text-primary" aria-hidden="true" />
                  </SelectPrimitive.ItemIndicator>
                </SelectPrimitive.Item>
              ))}
            </SelectPrimitive.Viewport>
          </SelectPrimitive.Content>
        </SelectPrimitive.Portal>
      </SelectPrimitive.Root>
    </div>
  );
}
