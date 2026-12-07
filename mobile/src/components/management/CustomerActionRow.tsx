import { MapPin, MessageCircle, Package, Phone } from 'lucide-react-native';
import { Pressable, Text, View } from 'react-native';
import { AppImage } from '@/components/ui/AppImage';
import {
  buildGoogleMapsUrl,
  buildTelUrl,
  buildWhatsAppUrl,
  openExternalUrl,
} from '@/lib/contactActions';
import { formatCurrency, formatNumber } from '@/lib/format';
import { useToastStore } from '@/stores/toastStore';
import { useBrandTheme } from '@/theme/BrandThemeProvider';

export function CustomerContactActions({
  phone,
  latitude,
  longitude,
  addressText,
}: {
  phone?: string | null;
  latitude?: number | null;
  longitude?: number | null;
  addressText?: string | null;
}) {
  const palette = useBrandTheme();
  const showToast = useToastStore((s) => s.showToast);

  const mapsUrl = buildGoogleMapsUrl({ latitude, longitude, addressText });
  const hasPhone = Boolean(phone && phone.trim().length > 3);

  const handlePress = async (url: string | null, unavailableMsg: string) => {
    if (!url) {
      showToast(unavailableMsg, 'warning');
      return;
    }
    const ok = await openExternalUrl(url);
    if (!ok) {
      showToast('تعذر فتح التطبيق المطلوب على جهازك.', 'error');
    }
  };

  return (
    <View className="flex-row gap-2">
      <Pressable
        onPress={() => void handlePress(mapsUrl, 'لا يوجد موقع مسجل لهذا العميل.')}
        accessibilityRole="button"
        accessibilityLabel="فتح الموقع في خرائط جوجل"
        className={[
          'flex-1 min-h-[42px] flex-row items-center justify-center gap-1.5 rounded-lg border px-2.5',
          mapsUrl ? 'border-outline bg-ice-surface' : 'border-outline-subtle bg-surface opacity-50',
        ].join(' ')}
      >
        <Text className="font-label text-xs text-on-ice-surface">الموقع</Text>
        <MapPin size={15} color={palette.primary} />
      </Pressable>

      <Pressable
        onPress={() =>
          void handlePress(hasPhone ? buildWhatsAppUrl(phone!) : null, 'لا يوجد رقم هاتف للعميل.')
        }
        accessibilityRole="button"
        accessibilityLabel="التواصل عبر واتساب"
        className={[
          'flex-1 min-h-[42px] flex-row items-center justify-center gap-1.5 rounded-lg border px-2.5',
          hasPhone
            ? 'border-emerald-300 bg-emerald-50'
            : 'border-outline-subtle bg-surface opacity-50',
        ].join(' ')}
      >
        <Text className="font-label text-xs text-emerald-800">واتساب</Text>
        <MessageCircle size={15} color="#065F46" />
      </Pressable>

      <Pressable
        onPress={() =>
          void handlePress(hasPhone ? buildTelUrl(phone!) : null, 'لا يوجد رقم هاتف للعميل.')
        }
        accessibilityRole="button"
        accessibilityLabel="اتصال هاتفي"
        className={[
          'flex-1 min-h-[42px] flex-row items-center justify-center gap-1.5 rounded-lg border px-2.5',
          hasPhone
            ? 'border-outline bg-mint-surface'
            : 'border-outline-subtle bg-surface opacity-50',
        ].join(' ')}
      >
        <Text className="font-label text-xs text-on-mint-surface">اتصال</Text>
        <Phone size={15} color={palette.primary} />
      </Pressable>
    </View>
  );
}

export function OrderOrCartItemCard({
  name,
  variantLabel,
  imageUrl,
  storeLogoUri,
  quantity,
  unitPrice,
  lineTotal,
}: {
  name: string;
  variantLabel?: string | null;
  imageUrl?: string | null;
  storeLogoUri?: string | null;
  quantity: number;
  unitPrice: number;
  lineTotal: number;
}) {
  const palette = useBrandTheme();

  return (
    <View className="flex-row items-center justify-between gap-3 rounded-lg border border-outline-subtle bg-surface-card p-2.5">
      <Text className="font-headline text-xs text-primary">{formatCurrency(lineTotal)}</Text>

      <View className="flex-1 flex-row items-center justify-end gap-2.5">
        <View className="flex-1 items-end gap-0.5">
          <Text className="font-title text-xs text-on-surface text-right" numberOfLines={2}>
            {name}
          </Text>
          {variantLabel ? (
            <Text className="font-body text-[11px] text-on-surface-subtle text-right">
              {variantLabel}
            </Text>
          ) : null}
          <Text className="font-body text-xs text-on-surface-muted text-right">
            {formatNumber(quantity)} × {formatCurrency(unitPrice)}
          </Text>
        </View>

        <View className="h-12 w-12 items-center justify-center overflow-hidden rounded-lg border border-outline-subtle bg-ice-surface">
          <AppImage
            uri={imageUrl ?? null}
            fallbackToStoreLogo
            storeLogoUri={storeLogoUri}
            fallback={<Package size={18} color={palette.primary} />}
          />
        </View>
      </View>
    </View>
  );
}
