import * as Linking from 'expo-linking';
import { Clock, Globe, Mail, MapPin, MessageCircle, Phone } from 'lucide-react-native';
import { Pressable, ScrollView, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { ScreenHeader } from '@/components/ui/ScreenHeader';
import { EmptyState } from '@/components/ui/StateViews';
import { useSessionStore } from '@/stores/sessionStore';
import { useToastStore } from '@/stores/toastStore';
import { useBrandTheme } from '@/theme/BrandThemeProvider';

export default function ContactMerchantScreen() {
  const palette = useBrandTheme();
  const tenantConfig = useSessionStore((s) => s.tenantConfig);
  const showToast = useToastStore((s) => s.showToast);

  const openExternal = async (url: string) => {
    try {
      const supported = await Linking.canOpenURL(url);
      if (supported) {
        await Linking.openURL(url);
      } else {
        showToast('تعذر فتح الرابط على هذا الجهاز.', 'warning');
      }
    } catch {
      showToast('تعذر فتح التطبيق الخارجي.', 'error');
    }
  };

  if (!tenantConfig) {
    return (
      <SafeAreaView className="flex-1 bg-surface" edges={['bottom']}>
        <ScreenHeader title="تواصل معنا" />
        <View className="flex-1 justify-center p-4">
          <EmptyState title="بيانات المتجر غير متوفرة حالياً" />
        </View>
      </SafeAreaView>
    );
  }

  const { contact, app_name, opening_time, closing_time, description } = tenantConfig;
  const whatsappDigits = contact.whatsapp ? contact.whatsapp.replace(/[^0-9]/g, '') : '';

  const socialEntries = Object.entries(contact.social_links ?? {}).filter(
    ([platform, url]) =>
      !['x', 'website'].includes(platform) &&
      typeof url === 'string' &&
      url.trim().length > 0,
  ) as [string, string][];

  return (
    <SafeAreaView className="flex-1 bg-surface" edges={['bottom']}>
      <ScreenHeader title="تواصل معنا" subtitle={app_name} />

      <ScrollView contentContainerClassName="gap-4 px-4 py-4 pb-8">
        {description ? (
          <View className="gap-1.5 rounded-xl border border-outline-subtle bg-surface-card p-4">
            <Text className="font-headline text-sm text-on-surface text-right">عن {app_name}</Text>
            <Text className="font-body text-sm leading-6 text-on-surface-muted text-right">
              {description}
            </Text>
          </View>
        ) : null}

        <View className="overflow-hidden rounded-xl border border-outline-subtle bg-surface-card">
          {contact.phone ? (
            <Pressable
              onPress={() => void openExternal(`tel:${contact.phone}`)}
              accessibilityRole="button"
              className="min-h-[56px] flex-row items-center justify-between border-b border-outline-subtle px-4 py-3"
            >
              <Text className="font-label text-xs text-primary">اتصال</Text>
              <View className="flex-row items-center gap-3">
                <View className="items-end">
                  <Text className="font-title text-sm text-on-surface">الهاتف</Text>
                  <Text className="font-body text-xs text-on-surface-muted">{contact.phone}</Text>
                </View>
                <View className="h-10 w-10 items-center justify-center rounded-full bg-ice-surface">
                  <Phone size={18} color={palette.primary} />
                </View>
              </View>
            </Pressable>
          ) : null}

          {contact.whatsapp ? (
            <Pressable
              onPress={() => void openExternal(`https://wa.me/${whatsappDigits}`)}
              accessibilityRole="button"
              className="min-h-[56px] flex-row items-center justify-between border-b border-outline-subtle px-4 py-3"
            >
              <Text className="font-label text-xs text-primary">مراسلة</Text>
              <View className="flex-row items-center gap-3">
                <View className="items-end">
                  <Text className="font-title text-sm text-on-surface">واتساب</Text>
                  <Text className="font-body text-xs text-on-surface-muted">{contact.whatsapp}</Text>
                </View>
                <View className="h-10 w-10 items-center justify-center rounded-full bg-mint-surface">
                  <MessageCircle size={18} color={palette.onMintSurface} />
                </View>
              </View>
            </Pressable>
          ) : null}

          {contact.email ? (
            <Pressable
              onPress={() => void openExternal(`mailto:${contact.email}`)}
              accessibilityRole="button"
              className="min-h-[56px] flex-row items-center justify-between border-b border-outline-subtle px-4 py-3"
            >
              <Text className="font-label text-xs text-primary">إرسال بريد</Text>
              <View className="flex-row items-center gap-3">
                <View className="items-end">
                  <Text className="font-title text-sm text-on-surface">البريد الإلكتروني</Text>
                  <Text className="font-body text-xs text-on-surface-muted">{contact.email}</Text>
                </View>
                <View className="h-10 w-10 items-center justify-center rounded-full bg-ice-surface">
                  <Mail size={18} color={palette.primary} />
                </View>
              </View>
            </Pressable>
          ) : null}

          {contact.address ? (
            <View className="flex-row items-center justify-end gap-3 border-b border-outline-subtle px-4 py-3.5">
              <View className="flex-1 items-end">
                <Text className="font-title text-sm text-on-surface">العنوان</Text>
                <Text className="font-body text-xs text-on-surface-muted text-right">
                  {contact.address}
                </Text>
              </View>
              <View className="h-10 w-10 items-center justify-center rounded-full bg-surface-subtle">
                <MapPin size={18} color={palette.onSurfaceMuted} />
              </View>
            </View>
          ) : null}

          {opening_time || closing_time ? (
            <View className="flex-row items-center justify-end gap-3 px-4 py-3.5">
              <View className="flex-1 items-end">
                <Text className="font-title text-sm text-on-surface">ساعات العمل</Text>
                <Text className="font-body text-xs text-on-surface-muted">
                  من {opening_time ?? '09:00'} إلى {closing_time ?? '23:00'}
                </Text>
              </View>
              <View className="h-10 w-10 items-center justify-center rounded-full bg-surface-subtle">
                <Clock size={18} color={palette.onSurfaceMuted} />
              </View>
            </View>
          ) : null}
        </View>

        {socialEntries.length > 0 ? (
          <View className="gap-2 rounded-xl border border-outline-subtle bg-surface-card p-4">
            <Text className="font-headline text-sm text-on-surface text-right">
              روابط التواصل الاجتماعي
            </Text>
            <View className="flex-row flex-wrap justify-end gap-2">
              {socialEntries.map(([name, url]) => (
                <Pressable
                  key={name}
                  onPress={() => void openExternal(url)}
                  accessibilityRole="button"
                  className="min-h-[44px] flex-row items-center gap-1.5 rounded-full border border-outline-subtle bg-ice-surface px-4"
                >
                  <Text className="font-label text-xs capitalize text-on-ice-surface">{name}</Text>
                  <Globe size={14} color={palette.primary} />
                </Pressable>
              ))}
            </View>
          </View>
        ) : null}
      </ScrollView>
    </SafeAreaView>
  );
}
