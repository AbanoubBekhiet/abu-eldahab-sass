import { Check, ChevronDown } from 'lucide-react-native';
import { useState } from 'react';
import { Modal, Pressable, ScrollView, Text, View } from 'react-native';
import { useBrandTheme } from '@/theme/BrandThemeProvider';

export interface DropdownOption<T extends string> {
  value: T;
  label: string;
  badgeClassName?: string;
  textClassName?: string;
}

export function DropdownSelect<T extends string>({
  value,
  options,
  onSelect,
  title = 'اختر الحالة',
  disabled = false,
  compact = false,
}: {
  value: T;
  options: DropdownOption<T>[];
  onSelect: (nextValue: T) => void;
  title?: string;
  disabled?: boolean;
  compact?: boolean;
}) {
  const palette = useBrandTheme();
  const [open, setOpen] = useState(false);

  const selectedOption = options.find((opt) => opt.value === value) ?? options[0];

  return (
    <>
      <Pressable
        onPress={() => {
          if (!disabled) setOpen(true);
        }}
        disabled={disabled}
        accessibilityRole="button"
        accessibilityLabel={`${title}: ${selectedOption?.label ?? ''}`}
        className={[
          'flex-row items-center justify-between gap-2 rounded-lg border px-3',
          compact ? 'min-h-[38px] py-1.5' : 'min-h-[44px] py-2',
          selectedOption?.badgeClassName ?? 'border-outline-subtle bg-surface-card',
          disabled ? 'opacity-60' : '',
        ].join(' ')}
      >
        <ChevronDown
          size={16}
          color={palette.onSurfaceMuted}
        />
        <Text
          className={[
            'font-label text-xs text-right',
            selectedOption?.textClassName ?? 'text-on-surface',
          ].join(' ')}
          numberOfLines={1}
        >
          {selectedOption?.label ?? ''}
        </Text>
      </Pressable>

      <Modal
        visible={open}
        transparent
        animationType="fade"
        onRequestClose={() => setOpen(false)}
      >
        <Pressable
          onPress={() => setOpen(false)}
          style={{ backgroundColor: 'rgba(31, 41, 55, 0.88)' }}
          className="flex-1 items-center justify-center px-6"
        >
          <Pressable
            onPress={(e) => e.stopPropagation()}
            className="w-full max-w-[360px] rounded-2xl border border-outline-subtle bg-surface-card p-4 gap-2"
          >
            <Text className="font-headline text-base text-on-surface text-right pb-2 border-b border-outline-subtle">
              {title}
            </Text>

            <ScrollView style={{ maxHeight: 360 }}>
              <View className="gap-1.5 py-1">
                {options.map((opt) => {
                  const isSelected = opt.value === value;
                  return (
                    <Pressable
                      key={opt.value}
                      onPress={() => {
                        setOpen(false);
                        if (!isSelected) {
                          onSelect(opt.value);
                        }
                      }}
                      accessibilityRole="button"
                      className={[
                        'min-h-[46px] flex-row items-center justify-between rounded-xl border px-3.5 py-2',
                        isSelected
                          ? 'border-primary bg-ice-surface'
                          : 'border-outline-subtle bg-surface',
                      ].join(' ')}
                    >
                      {isSelected ? (
                        <Check size={16} color={palette.primary} />
                      ) : (
                        <View className="w-4" />
                      )}

                      <View className="flex-row items-center gap-2">
                        {opt.badgeClassName ? (
                          <View
                            className={['rounded-full border px-2.5 py-0.5', opt.badgeClassName].join(
                              ' ',
                            )}
                          >
                            <Text
                              className={['font-label text-xs', opt.textClassName ?? ''].join(' ')}
                            >
                              {opt.label}
                            </Text>
                          </View>
                        ) : (
                          <Text className="font-title text-sm text-on-surface text-right">
                            {opt.label}
                          </Text>
                        )}
                      </View>
                    </Pressable>
                  );
                })}
              </View>
            </ScrollView>
          </Pressable>
        </Pressable>
      </Modal>
    </>
  );
}
