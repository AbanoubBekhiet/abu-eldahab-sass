import { zodResolver } from '@hookform/resolvers/zod';
import { useQuery } from '@tanstack/react-query';
import { useRouter } from 'expo-router';
import { ArrowLeft, Store } from 'lucide-react-native';
import { useEffect, useState } from 'react';
import { Controller, useForm } from 'react-hook-form';
import {
  KeyboardAvoidingView,
  Platform,
  Pressable,
  RefreshControl,
  ScrollView,
  Text,
  View,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { fetchPublicStores, fetchStorefrontConfig } from '@/api/storefrontApi';
import { AppButton } from '@/components/ui/AppButton';
import { AppImage } from '@/components/ui/AppImage';
import { AppInput } from '@/components/ui/AppInput';
import { EmptyState, ErrorState, SkeletonBox } from '@/components/ui/StateViews';
import { API_BASE_URL, extractErrorMessage } from '@/lib/api';
import { queryKeys } from '@/lib/queryKeys';
import { storeSlugSchema, type StoreSlugValues } from '@/schemas/storefrontSchemas';
import { useSessionStore } from '@/stores/sessionStore';
import { useToastStore } from '@/stores/toastStore';
import { useBrandTheme } from '@/theme/BrandThemeProvider';
import type { TenantConfig } from '@/types/storefront';

export default function StoreEntryScreen() {
  const router = useRouter();
  const palette = useBrandTheme();
  const currentSlug = useSessionStore((s) => s.tenantSlug);
  const token = useSessionStore((s) => s.token);
  const setTenantSlug = useSessionStore((s) => s.setTenantSlug);
  const setTenantConfig = useSessionStore((s) => s.setTenantConfig);
  const clearTenantSuspended = useSessionStore((s) => s.clearTenantSuspended);
  const showToast = useToastStore((s) => s.showToast);
  const [serverError, setServerError] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);

  useEffect(() => {
    clearTenantSuspended();
  }, [clearTenantSuspended]);

  const storesQuery = useQuery({
    queryKey: queryKeys.publicStores,
    queryFn: fetchPublicStores,
    staleTime: 60_000,
  });

  const {
    control,
    handleSubmit,
    formState: { errors },
  } = useForm<StoreSlugValues>({
    resolver: zodResolver(storeSlugSchema),
    defaultValues: { slug: currentSlug ?? '' },
  });

  const openStoreConfig = (config: TenantConfig) => {
    setTenantSlug(config.slug);
    setTenantConfig(config);
    showToast(`مرحباً بك في ${config.app_name}`, 'success');
    if (token) {
      router.replace('/(tabs)');
    } else {
      router.replace('/(auth)/register');
    }
  };

  const enterStoreBySlug = async (slugValue: string) => {
    setServerError(null);
    setLoading(true);
    try {
      const normalized = slugValue.trim().toLowerCase();
      const config = await fetchStorefrontConfig(normalized);
      openStoreConfig(config);
    } catch (err) {
      setServerError(extractErrorMessage(err, 'تعذر العثور على المتجر بهذا الرمز.'));
    } finally {
      setLoading(false);
    }
  };

  const onSubmit = (values: StoreSlugValues) => {
    void enterStoreBySlug(values.slug);
  };

  const stores = storesQuery.data ?? [];

  return (
    <SafeAreaView className="flex-1 bg-surface">
      <KeyboardAvoidingView
        behavior={Platform.OS === 'ios' ? 'padding' : undefined}
        className="flex-1"
      >
        <ScrollView
          contentContainerClassName="px-4 py-6 pb-10"
          keyboardShouldPersistTaps="handled"
          refreshControl={
            <RefreshControl
              refreshing={storesQuery.isRefetching}
              onRefresh={() => void storesQuery.refetch()}
              tintColor={palette.primary}
            />
          }
        >
          <View className="mx-auto w-full max-w-[460px] gap-6">
            <View className="items-center gap-2.5">
              <View className="h-16 w-16 items-center justify-center rounded-2xl bg-primary">
                <Store size={32} color={palette.onPrimary} strokeWidth={2} />
              </View>
              <Text className="font-headline text-2xl text-on-surface text-center">
                اختر التطبيق للتسجيل والتسوق
              </Text>
              <Text className="font-body text-sm leading-6 text-on-surface-muted text-center">
                اختر المتجر من التطبيقات المسجلة أدناه لإظهار بيانات التسجيل الخاصة بك فوراً.
              </Text>
            </View>

            {/* Registered Stores Directory (Logos + App Names) */}
            <View className="gap-3">
              <Text className="font-headline text-base text-on-surface text-right">
                التطبيقات المتاحة
              </Text>

              {storesQuery.isLoading ? (
                <View className="flex-row flex-wrap gap-3">
                  {[1, 2, 3, 4].map((idx) => (
                    <View
                      key={idx}
                      className="w-[48%] items-center gap-2.5 rounded-xl border border-outline-subtle bg-surface-card p-4"
                    >
                      <SkeletonBox className="h-16 w-16 rounded-2xl" />
                      <SkeletonBox className="h-4 w-24" />
                    </View>
                  ))}
                </View>
              ) : storesQuery.isError ? (
                <ErrorState
                  title="تعذر تحميل التطبيقات"
                  description={`${extractErrorMessage(storesQuery.error, 'تأكد من تشغيل الخادم واتصال الشبكة.')}\n(${API_BASE_URL})`}
                  onAction={() => void storesQuery.refetch()}
                />
              ) : stores.length === 0 ? (
                <EmptyState
                  title="لا توجد تطبيقات مسجلة حالياً"
                  description="يمكنك إدخال رمز المتجر يدوياً أدناه."
                />
              ) : (
                <View className="flex-row flex-wrap gap-3">
                  {stores.map((store) => (
                    <Pressable
                      key={store.id}
                      onPress={() => openStoreConfig(store)}
                      accessibilityRole="button"
                      accessibilityLabel={`الدخول إلى ${store.app_name}`}
                      className="w-[48%] min-h-[126px] items-center justify-center gap-2.5 rounded-xl border border-outline-subtle bg-surface-card p-3.5"
                    >
                      <View
                        style={{ backgroundColor: store.colors.primary }}
                        className="h-16 w-16 items-center justify-center overflow-hidden rounded-2xl border border-outline-subtle"
                      >
                        <AppImage
                          uri={store.logo_thumb_url ?? store.logo_url}
                          fallback={<Store size={28} color={palette.onPrimary} />}
                        />
                      </View>
                      <Text
                        className="font-headline text-sm text-on-surface text-center"
                        numberOfLines={2}
                      >
                        {store.app_name}
                      </Text>
                    </Pressable>
                  ))}
                </View>
              )}
            </View>

            {/* Fallback Manual Slug Entry */}
            <View className="gap-3.5 rounded-xl border border-outline-subtle bg-surface-card p-4">
              <Text className="font-title text-sm text-on-surface text-right">
                أو أدخل رمز المتجر مباشرة
              </Text>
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
                label="دخول برمز المتجر"
                variant="outline"
                onPress={handleSubmit(onSubmit)}
                loading={loading}
                fullWidth
                icon={<ArrowLeft size={18} color={palette.onSurface} />}
              />
            </View>
          </View>
        </ScrollView>
      </KeyboardAvoidingView>
    </SafeAreaView>
  );
}
