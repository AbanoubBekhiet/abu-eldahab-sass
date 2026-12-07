import { MapPin, Plus, X } from 'lucide-react-native';
import { useState } from 'react';
import { Pressable, Text, View } from 'react-native';
import { AppButton } from '@/components/ui/AppButton';
import { AppInput } from '@/components/ui/AppInput';
import { useBrandTheme } from '@/theme/BrandThemeProvider';

interface DeliveryAreasEditorProps {
  areas: string[];
  onChange: (next: string[]) => void;
}

export function DeliveryAreasEditor({ areas, onChange }: DeliveryAreasEditorProps) {
  const palette = useBrandTheme();
  const [draft, setDraft] = useState('');

  const handleAdd = () => {
    const trimmed = draft.trim();
    if (!trimmed) return;
    if (!areas.includes(trimmed)) {
      onChange([...areas, trimmed]);
    }
    setDraft('');
  };

  return (
    <View className="gap-2.5 rounded-xl border border-outline-subtle bg-surface p-3.5">
      <View className="flex-row items-center justify-end gap-1.5">
        <Text className="font-title text-sm text-on-surface text-right">
          مناطق البيع والتوصيل المتاحة
        </Text>
        <MapPin size={16} color={palette.primary} />
      </View>
      <Text className="font-body text-xs leading-5 text-on-surface-subtle text-right">
        أضف الأحياء أو المناطق التي يخدمها متجرك ليختار العميل منها عند إنشاء الحساب أو تعديل العنوان.
      </Text>

      <View className="flex-row items-end gap-2">
        <AppButton
          label="إضافة"
          size="sm"
          icon={<Plus size={14} color={palette.onPrimary} />}
          onPress={handleAdd}
          disabled={!draft.trim()}
        />
        <View className="flex-1">
          <AppInput
            placeholder="مثال: سموحة، رشدي..."
            value={draft}
            onChangeText={setDraft}
            returnKeyType="done"
            onSubmitEditing={handleAdd}
          />
        </View>
      </View>

      {areas.length > 0 ? (
        <View className="flex-row flex-wrap justify-end gap-2 pt-1">
          {areas.map((area) => (
            <Pressable
              key={area}
              onPress={() => onChange(areas.filter((item) => item !== area))}
              className="flex-row items-center gap-1.5 rounded-full border border-outline-subtle bg-surface-card px-3 py-1.5"
            >
              <X size={13} color={palette.error} />
              <Text className="font-label text-xs text-on-surface">{area}</Text>
            </Pressable>
          ))}
        </View>
      ) : (
        <Text className="font-body text-xs text-on-surface-subtle text-right">
          لم يتم إضافة مناطق بعد (سيكتب العميل المنطقة يدوياً عند خلو القائمة).
        </Text>
      )}
    </View>
  );
}
