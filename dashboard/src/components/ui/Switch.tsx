import * as SwitchPrimitive from '@radix-ui/react-switch';

export interface SwitchProps {
  checked: boolean;
  onCheckedChange: (checked: boolean) => void;
  label?: string;
  disabled?: boolean;
}

export function Switch({ checked, onCheckedChange, label, disabled }: SwitchProps) {
  return (
    <label className="inline-flex items-center gap-2.5 cursor-pointer select-none">
      <SwitchPrimitive.Root
        checked={checked}
        onCheckedChange={onCheckedChange}
        disabled={disabled}
        className="w-11 h-6 rounded-full bg-surface-subtle border border-outline-subtle data-[state=checked]:bg-primary data-[state=checked]:border-primary transition-colors duration-state-change focus:outline-none focus-visible:ring-2 focus-visible:ring-primary disabled:opacity-50 relative shrink-0"
      >
        <SwitchPrimitive.Thumb className="block w-5 h-5 rounded-full bg-surface-card shadow-sm transition-transform duration-state-change translate-x-0.5 data-[state=checked]:-translate-x-5" />
      </SwitchPrimitive.Root>
      {label ? <span className="font-body text-body-md text-on-surface">{label}</span> : null}
    </label>
  );
}
