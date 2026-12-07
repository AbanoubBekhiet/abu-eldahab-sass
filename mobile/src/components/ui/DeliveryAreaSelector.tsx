import { MapPin } from 'lucide-react-native';
import { Text, View } from 'react-native';
import { AppInput } from '@/components/ui/AppInput';
import { DropdownSelect } from '@/components/ui/DropdownSelect';
import { useBrandTheme } from '@/theme/BrandThemeProvider';

interface DeliveryAreaSelectorProps {
  areas?: string[] | null;
  value: string;
  onChange: (value: string) => void;
  error?: string;
  label?: string;
}

export function DeliveryAreaSelector({
  areas,
  value,
  onChange,
  error,
  label = 'المنطقة / الحي *',
}: DeliveryAreaSelectorProps) {
  const palette = useBrandTheme();
  const normalizedAreas = Array.isArray(areas) ? areas.filter((a) => a.trim() !== '') : [];

  if (normalizedAreas.length === 0) {
    return (
      <AppInput
        label={label}
        placeholder="مثال: سموحة"
        value={value}
        onChangeText={onChange}
        error={error}
        leadingIcon={<MapPin size={18} color={palette.onSurfaceSubtle} />}
      />
    );
  }

  return (
    <View className="gap-1.5">
      <Text className="font-label text-xs text-on-surface-muted text-right">{label}</Text>
      <DropdownSelect
        title="اختر المنطقة"
        value={value}
        options={[
          { value: '', label: 'اختر المنطقة التي تسكن بها' },
          ...normalizedAreas.map((item) => ({ value: item, label: item })),
        ]}
        onSelect={onChange}
      />
      {error ? <Text className="font-body text-xs text-error text-right">{error}</Text> : null}
    </View>
  );
}
