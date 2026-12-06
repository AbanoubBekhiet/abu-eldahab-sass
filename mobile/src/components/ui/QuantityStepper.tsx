import { Minus, Plus, Trash2 } from 'lucide-react-native';
import { Pressable, Text, View } from 'react-native';
import { formatNumber } from '@/lib/format';
import { useBrandTheme } from '@/theme/BrandThemeProvider';

interface QuantityStepperProps {
  quantity: number;
  onIncrement: () => void;
  onDecrement: () => void;
  max?: number;
  allowZeroDelete?: boolean;
  disabled?: boolean;
}

export function QuantityStepper({
  quantity,
  onIncrement,
  onDecrement,
  max = 99,
  allowZeroDelete = false,
  disabled = false,
}: QuantityStepperProps) {
  const palette = useBrandTheme();
  const canDecrement = allowZeroDelete ? quantity >= 1 : quantity > 1;
  const canIncrement = quantity < max;

  return (
    <View className="flex-row items-center gap-1 rounded-full border border-outline bg-surface px-1 py-0.5">
      <Pressable
        onPress={onIncrement}
        disabled={disabled || !canIncrement}
        accessibilityRole="button"
        accessibilityLabel="زيادة الكمية"
        hitSlop={6}
        className={[
          'h-[36px] w-[36px] min-h-[36px] items-center justify-center rounded-full bg-mint-surface',
          disabled || !canIncrement ? 'opacity-40' : '',
        ].join(' ')}
      >
        <Plus size={16} color={palette.primary} strokeWidth={2.4} />
      </Pressable>

      <Text className="min-w-[26px] text-center font-headline text-sm text-on-surface">
        {formatNumber(quantity)}
      </Text>

      <Pressable
        onPress={onDecrement}
        disabled={disabled || !canDecrement}
        accessibilityRole="button"
        accessibilityLabel={allowZeroDelete && quantity === 1 ? 'حذف من السلة' : 'تقليل الكمية'}
        hitSlop={6}
        className={[
          'h-[36px] w-[36px] min-h-[36px] items-center justify-center rounded-full border border-outline-subtle bg-surface-card',
          disabled || !canDecrement ? 'opacity-40' : '',
        ].join(' ')}
      >
        {allowZeroDelete && quantity === 1 ? (
          <Trash2 size={15} color={palette.error} strokeWidth={2.2} />
        ) : (
          <Minus size={16} color={palette.onSurface} strokeWidth={2.4} />
        )}
      </Pressable>
    </View>
  );
}
