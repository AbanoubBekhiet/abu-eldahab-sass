import { zodResolver } from '@hookform/resolvers/zod';
import { useRouter } from 'expo-router';
import { ArrowLeft, Store } from 'lucide-react-native';
import { useState } from 'react';
import { Controller, useForm } from 'react-hook-form';
import { KeyboardAvoidingView, Platform, Pressable, ScrollView, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { fetchStorefrontConfig } from '@/api/storefrontApi';
import { AppButton } from '@/components/ui/AppButton';
import { AppInput } from '@/components/ui/AppInput';
import { extractErrorMessage } from '@/lib/api';
import { storeSlugSchema, type StoreSlugValues } from '@/schemas/storefrontSchemas';
import { useSessionStore } from '@/stores/sessionStore';
import { useToastStore } from '@/stores/toastStore';
import { useBrandTheme } from '@/theme/BrandThemeProvider';

export default function StoreEntryScreen() {
  const router = useRouter();
  const palette = useBrandTheme();
  const currentSlug = useSessionStore((s) => s.tenantSlug);
  const setTenantSlug = useSessionStore((s) => s.setTenantSlug);
  const setTenantConfig = useSessionStore((s) => s.setTenantConfig);
  const showToast = useToastStore((s) => s.showToast);
  const [serverError, setServerError] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);

  const {
    control,
    handleSubmit,
    setValue,
    formState: { errors },
  } = useForm<StoreSlugValues>({
    resolver: zodResolver(storeSlugSchema),
    defaultValues: { slug: currentSlug ?? '' },
  });

  const enterStore = async (slugValue: string) => {
    setServerError(null);
    setLoading(true);
    try {
      const normalized = slugValue.trim().toLowerCase();
      const config = await fetchStorefrontConfig(normalized);
      setTenantSlug(config.slug);
      setTenantConfig(config);
      showToast(`مرحباً بك في ${config.app_name}`, 'success');
      router.replace('/(tabs)');
    } catch (err) {
      setServerError(extractErrorMessage(err, 'تعذر العثور على المتجر بهذا الرمز.'));
    } finally {
      setLoading(false);
    }
  };

  const onSubmit = (values: StoreSlugValues) => {
    void enterStore(values.slug);
  };

  return (
    <SafeAreaView className="flex-1 bg-surface">
      <KeyboardAvoidingView
        behavior={Platform.OS === 'ios' ? 'padding' : undefined}
        className="flex-1"
      >
        <ScrollView
          contentContainerClassName="flex-grow justify-center px-5 py-8"
          keyboardShouldPersistTaps="handled"
        >
          <View className="mx-auto w-full max-w-[420px] gap-6">
            <View className="items-center gap-3">
              <View className="h-16 w-16 items-center justify-center rounded-2xl bg-primary">
                <Store size={32} color={palette.onPrimary} strokeWidth={2} />
              </View>
              <Text className="font-headline text-2xl text-on-surface text-center">
                اختر المتجر للتسوق
              </Text>
              <Text className="font-body text-sm leading-6 text-on-surface-muted text-center">
                أدخل رمز المتجر (Slug) الخاص بالتاجر لتحميل هويته وألوانه ومنتجاته فوراً.
              </Text>
            </View>

            <View className="gap-4 rounded-xl border border-outline-subtle bg-surface-card p-5">
              <Controller
                control={control}
                name="slug"
                render={({ field: { onChange, onBlur, value } }) => (
                  <AppInput
                    label="رمز المتجر"
                    placeholder="مثال: alkhair-market"
                    autoCapitalize="none"
                    autoCorrect={false}
                    value={value}
                    onBlur={onBlur}
                    onChangeText={onChange}
                    error={errors.slug?.message}
                    leadingIcon={<Store size={18} color={palette.onSurfaceSubtle} />}
                  />
                )}
              />

              {serverError ? (
                <View className="rounded-md bg-error-container px-3.5 py-2.5">
                  <Text className="font-body text-xs text-on-error-container text-right">
                    {serverError}
                  </Text>
                </View>
              ) : null}

              <AppButton
                label="دخول إلى المتجر"
                onPress={handleSubmit(onSubmit)}
                loading={loading}
                fullWidth
                icon={<ArrowLeft size={18} color={palette.onPrimary} />}
              />

              <View className="border-t border-outline-subtle pt-3">
                <Text className="mb-2 font-body text-xs text-on-surface-subtle text-right">
                  متاجر تجريبية سريعة:
                </Text>
                <View className="flex-row flex-wrap justify-end gap-2">
                  <Pressable
                    onPress={() => {
                      setValue('slug', 'alnil-store');
                      void enterStore('alnil-store');
                    }}
                    disabled={loading}
                    accessibilityRole="button"
                    accessibilityLabel="فتح أسواق النيل المركزية التجريبي"
                    className="min-h-[44px] items-center justify-center rounded-full border border-outline bg-surface px-4"
                  >
                    <Text className="font-label text-xs text-on-surface">
                      أسواق النيل (alnil-store)
                    </Text>
                  </Pressable>
                  <Pressable
                    onPress={() => {
                      setValue('slug', 'alkhair-market');
                      void enterStore('alkhair-market');
                    }}
                    disabled={loading}
                    accessibilityRole="button"
                    accessibilityLabel="فتح سوبر ماركت الخير الطازج التجريبي"
                    className="min-h-[44px] items-center justify-center rounded-full border border-outline bg-ice-surface px-4"
                  >
                    <Text className="font-label text-xs text-on-ice-surface">
                      الخير الطازج (alkhair-market)
                    </Text>
                  </Pressable>
                </View>
              </View>
            </View>
          </View>
        </ScrollView>
      </KeyboardAvoidingView>
    </SafeAreaView>
  );
}
