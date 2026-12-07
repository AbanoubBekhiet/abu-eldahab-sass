import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useRouter } from 'expo-router';
import { Save } from 'lucide-react-native';
import { useState } from 'react';
import { KeyboardAvoidingView, Platform, ScrollView, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import {
  fetchAuthMeApi,
  fetchMerchantSettingsApi,
  updateMerchantSettingsApi,
} from '@/api/managementApi';
import { DeliveryAreasEditor } from '@/components/management/DeliveryAreasEditor';
import { AppButton } from '@/components/ui/AppButton';
import { AppInput } from '@/components/ui/AppInput';
import { ScreenHeader } from '@/components/ui/ScreenHeader';
import { ErrorState, SkeletonBox } from '@/components/ui/StateViews';
import { extractErrorMessage } from '@/lib/api';
import { queryKeys } from '@/lib/queryKeys';
import { useSessionStore } from '@/stores/sessionStore';
import { useToastStore } from '@/stores/toastStore';
import { useBrandTheme } from '@/theme/BrandThemeProvider';

import type { TenantConfig } from '@/types/storefront';

function MerchantSettingsForm({
  tenantId,
  initialSettings,
}: {
  tenantId: number | null;
  initialSettings: TenantConfig;
}) {
  const palette = useBrandTheme();
  const queryClient = useQueryClient();
  const setUser = useSessionStore((s) => s.setUser);
  const showToast = useToastStore((s) => s.showToast);

  const [appName, setAppName] = useState(initialSettings.app_name);
  const [phone, setPhone] = useState(initialSettings.contact.phone ?? '');
  const [whatsapp, setWhatsapp] = useState(initialSettings.contact.whatsapp ?? '');
  const [email, setEmail] = useState(initialSettings.contact.email ?? '');
  const [address, setAddress] = useState(initialSettings.contact.address ?? '');
  const [deliveryArea, setDeliveryArea] = useState(initialSettings.contact.delivery_area ?? '');
  const [deliveryAreas, setDeliveryAreas] = useState<string[]>(initialSettings.delivery_areas ?? []);
  const [deliveryFee, setDeliveryFee] = useState(String(initialSettings.delivery_fee));
  const [freeThreshold, setFreeThreshold] = useState(
    initialSettings.free_delivery_threshold !== null
      ? String(initialSettings.free_delivery_threshold)
      : '',
  );
  const [primaryColor, setPrimaryColor] = useState(initialSettings.colors.primary);

  const updateMutation = useMutation({
    mutationFn: () =>
      updateMerchantSettingsApi({
        app_name: appName.trim(),
        primary_color: primaryColor,
        secondary_color: initialSettings.colors.secondary ?? '#005A9C',
        accent_color: initialSettings.colors.accent ?? '#60C1E5',
        phone: phone.trim(),
        whatsapp: whatsapp.trim() || null,
        email: email.trim(),
        address: address.trim(),
        delivery_area: deliveryArea.trim() || null,
        delivery_areas: deliveryAreas,
        delivery_fee: Math.max(0, Number(deliveryFee) || 0),
        free_delivery_threshold: freeThreshold.trim() ? Number(freeThreshold) : null,
      }),
    onSuccess: async (updated) => {
      queryClient.setQueryData(queryKeys.merchant.settings(tenantId), updated);
      try {
        const fresh = await fetchAuthMeApi();
        setUser(fresh);
      } catch {
        // Ignore refresh error
      }
      showToast('تم حفظ إعدادات المتجر بنجاح', 'success');
    },
    onError: (err) => showToast(extractErrorMessage(err, 'تعذر حفظ الإعدادات.'), 'error'),
  });

  return (
    <View className="rounded-xl border border-outline-subtle bg-surface-card p-4 gap-3">
      <Text className="font-headline text-base text-on-surface text-right">
        بيانات التطبيق والمتجر
      </Text>
      <AppInput label="اسم المتجر *" value={appName} onChangeText={setAppName} />
      <AppInput label="الهاتف *" keyboardType="phone-pad" value={phone} onChangeText={setPhone} />
      <AppInput
        label="واتساب"
        keyboardType="phone-pad"
        value={whatsapp}
        onChangeText={setWhatsapp}
      />
      <AppInput
        label="البريد الإلكتروني *"
        autoCapitalize="none"
        keyboardType="email-address"
        value={email}
        onChangeText={setEmail}
      />
      <AppInput label="العنوان *" value={address} onChangeText={setAddress} />
      <AppInput label="وصف نطاق التوصيل" value={deliveryArea} onChangeText={setDeliveryArea} />
      <DeliveryAreasEditor areas={deliveryAreas} onChange={setDeliveryAreas} />
      <View className="flex-row gap-2.5">
        <View className="flex-1">
          <AppInput
            label="حد الشحن المجاني"
            keyboardType="numeric"
            value={freeThreshold}
            onChangeText={setFreeThreshold}
          />
        </View>
        <View className="flex-1">
          <AppInput
            label="رسوم التوصيل"
            keyboardType="numeric"
            value={deliveryFee}
            onChangeText={setDeliveryFee}
          />
        </View>
      </View>
      <AppInput
        label="اللون الرئيسي (#RRGGBB)"
        autoCapitalize="none"
        value={primaryColor}
        onChangeText={setPrimaryColor}
      />
      <AppButton
        label="حفظ التغييرات"
        loading={updateMutation.isPending}
        icon={<Save size={16} color={palette.onPrimary} />}
        onPress={() => updateMutation.mutate()}
        fullWidth
      />
    </View>
  );
}

export default function MerchantSettingsScreen() {
  const router = useRouter();
  const user = useSessionStore((s) => s.user);
  const tenantId = user?.tenant?.id ?? null;

  const settingsQuery = useQuery({
    queryKey: queryKeys.merchant.settings(tenantId),
    queryFn: fetchMerchantSettingsApi,
  });

  return (
    <SafeAreaView className="flex-1 bg-surface" edges={['bottom']}>
      <ScreenHeader
        title="إعدادات المتجر"
        subtitle="بيانات المتجر والألوان ورسوم التوصيل"
        onBack={() =>
          router.canGoBack() ? router.back() : router.replace('/merchant/more')
        }
      />

      <KeyboardAvoidingView
        behavior={Platform.OS === 'ios' ? 'padding' : undefined}
        className="flex-1"
      >
        <ScrollView contentContainerClassName="gap-4 px-4 py-4 pb-10" keyboardShouldPersistTaps="handled">
          {settingsQuery.isLoading ? (
            <SkeletonBox className="h-64 rounded-xl" />
          ) : settingsQuery.isError ? (
            <ErrorState
              description={extractErrorMessage(settingsQuery.error)}
              onAction={() => void settingsQuery.refetch()}
            />
          ) : settingsQuery.data ? (
            <MerchantSettingsForm
              key={`${settingsQuery.data.id}:${settingsQuery.data.app_name}:${settingsQuery.data.colors.primary}`}
              tenantId={tenantId}
              initialSettings={settingsQuery.data}
            />
          ) : null}
        </ScrollView>
      </KeyboardAvoidingView>
    </SafeAreaView>
  );
}
