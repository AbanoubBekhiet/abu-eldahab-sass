import { useMutation, useQueryClient } from '@tanstack/react-query';
import { useRouter } from 'expo-router';
import { CheckCircle2 } from 'lucide-react-native';
import { useState } from 'react';
import { KeyboardAvoidingView, Platform, ScrollView, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { fetchAuthMeApi, submitMerchantOnboardingApi } from '@/api/managementApi';
import { DeliveryAreasEditor } from '@/components/management/DeliveryAreasEditor';
import { AppButton } from '@/components/ui/AppButton';
import { AppInput } from '@/components/ui/AppInput';
import { ScreenHeader } from '@/components/ui/ScreenHeader';
import { extractErrorMessage } from '@/lib/api';
import { useSessionStore } from '@/stores/sessionStore';
import { useToastStore } from '@/stores/toastStore';
import { useBrandTheme } from '@/theme/BrandThemeProvider';

export default function MerchantOnboardingScreen() {
  const router = useRouter();
  const queryClient = useQueryClient();
  const palette = useBrandTheme();
  const user = useSessionStore((s) => s.user);
  const setUser = useSessionStore((s) => s.setUser);
  const showToast = useToastStore((s) => s.showToast);

  const [appName, setAppName] = useState(user?.tenant?.app_name ?? '');
  const [phone, setPhone] = useState(user?.tenant?.contact?.phone ?? user?.phone ?? '');
  const [whatsapp, setWhatsapp] = useState(user?.tenant?.contact?.whatsapp ?? '');
  const [email, setEmail] = useState(user?.tenant?.contact?.email ?? user?.email ?? '');
  const [address, setAddress] = useState(user?.tenant?.contact?.address ?? '');
  const [deliveryAreas, setDeliveryAreas] = useState<string[]>(user?.tenant?.delivery_areas ?? []);
  const [primaryColor, setPrimaryColor] = useState(user?.tenant?.colors?.primary ?? '#1B365D');

  const submitMutation = useMutation({
    mutationFn: () =>
      submitMerchantOnboardingApi({
        app_name: appName.trim(),
        primary_color: primaryColor,
        secondary_color: user?.tenant?.colors?.secondary ?? '#005A9C',
        accent_color: user?.tenant?.colors?.accent ?? '#60C1E5',
        phone: phone.trim(),
        whatsapp: whatsapp.trim() || null,
        email: email.trim(),
        address: address.trim(),
        delivery_areas: deliveryAreas,
      }),
    onSuccess: async () => {
      try {
        const fresh = await fetchAuthMeApi();
        setUser(fresh);
      } catch {
        // Fallback below
      }
      queryClient.clear();
      showToast('تم تفعيل متجرك بنجاح وأصبح نشطاً الآن!', 'success');
      router.replace('/merchant');
    },
    onError: (err) => showToast(extractErrorMessage(err, 'تعذر إكمال إعداد المتجر.'), 'error'),
  });

  const handleSubmit = () => {
    if (appName.trim().length < 2 || !phone.trim() || !email.trim() || !address.trim()) {
      showToast('يرجى إدخال اسم المتجر ورقم الهاتف والبريد والعنوان.', 'warning');
      return;
    }
    submitMutation.mutate();
  };

  return (
    <SafeAreaView className="flex-1 bg-surface" edges={['bottom']}>
      <ScreenHeader
        title="إعداد المتجر لأول مرة"
        subtitle="أكمل البيانات لتفعيل المتجر وتحويل حالته إلى نشط"
        showBack={false}
      />
      <KeyboardAvoidingView
        behavior={Platform.OS === 'ios' ? 'padding' : undefined}
        className="flex-1"
      >
        <ScrollView contentContainerClassName="gap-4 px-4 py-5 pb-10" keyboardShouldPersistTaps="handled">
          <View className="rounded-xl border border-outline-subtle bg-surface-card p-5 gap-3.5">
            <Text className="font-body text-xs leading-5 text-on-surface-muted text-right">
              بمجرد حفظ هذه البيانات يتحول المتجر من «قيد الإعداد» إلى «نشط» ويظهر للعملاء في التطبيق.
            </Text>

            <AppInput label="اسم المتجر *" value={appName} onChangeText={setAppName} />
            <AppInput
              label="رقم هاتف التواصل *"
              keyboardType="phone-pad"
              value={phone}
              onChangeText={setPhone}
            />
            <AppInput
              label="رقم الواتساب (اختياري)"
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
            <AppInput label="عنوان المتجر *" value={address} onChangeText={setAddress} />
            <DeliveryAreasEditor areas={deliveryAreas} onChange={setDeliveryAreas} />
            <AppInput
              label="اللون الرئيسي (#RRGGBB)"
              autoCapitalize="none"
              value={primaryColor}
              onChangeText={setPrimaryColor}
            />

            <AppButton
              label="تفعيل المتجر الآن"
              loading={submitMutation.isPending}
              icon={<CheckCircle2 size={16} color={palette.onPrimary} />}
              onPress={handleSubmit}
              fullWidth
            />
          </View>
        </ScrollView>
      </KeyboardAvoidingView>
    </SafeAreaView>
  );
}
