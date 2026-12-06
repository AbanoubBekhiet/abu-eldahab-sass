import { zodResolver } from '@hookform/resolvers/zod';
import { useQueryClient } from '@tanstack/react-query';
import { Link, useRouter } from 'expo-router';
import { Home, Lock, Mail, MapPin, Phone, Store, User } from 'lucide-react-native';
import { useState } from 'react';
import { Controller, useForm, useWatch } from 'react-hook-form';
import { KeyboardAvoidingView, Platform, Pressable, ScrollView, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { fetchCart, registerCustomer } from '@/api/storefrontApi';
import { AppButton } from '@/components/ui/AppButton';
import { AppImage } from '@/components/ui/AppImage';
import { AppInput } from '@/components/ui/AppInput';
import { MapLocationPicker } from '@/components/ui/MapLocationPicker';
import { ScreenHeader } from '@/components/ui/ScreenHeader';
import { extractErrorMessage } from '@/lib/api';
import { queryKeys } from '@/lib/queryKeys';
import { registerSchema, type RegisterValues } from '@/schemas/storefrontSchemas';
import { useCartStore } from '@/stores/cartStore';
import { useSessionStore } from '@/stores/sessionStore';
import { useToastStore } from '@/stores/toastStore';
import { useBrandTheme } from '@/theme/BrandThemeProvider';

export default function CustomerRegisterScreen() {
  const router = useRouter();
  const queryClient = useQueryClient();
  const palette = useBrandTheme();
  const tenantSlug = useSessionStore((s) => s.tenantSlug) ?? '';
  const tenantConfig = useSessionStore((s) => s.tenantConfig);
  const setAuth = useSessionStore((s) => s.setAuth);
  const replaceFromServer = useCartStore((s) => s.replaceFromServer);
  const showToast = useToastStore((s) => s.showToast);
  const [serverError, setServerError] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);

  const {
    control,
    handleSubmit,
    setValue,
    getValues,
    formState: { errors },
  } = useForm<RegisterValues>({
    resolver: zodResolver(registerSchema),
    defaultValues: {
      name: '',
      phone: '',
      email: '',
      password: '',
      password_confirmation: '',
      area: '',
      street: '',
      landmark: '',
      latitude: null,
      longitude: null,
    },
  });

  const latValue = useWatch({ control, name: 'latitude' });
  const lngValue = useWatch({ control, name: 'longitude' });

  const onSubmit = async (values: RegisterValues) => {
    setServerError(null);
    setLoading(true);
    try {
      const auth = await registerCustomer({
        name: values.name,
        phone: values.phone,
        email: values.email || null,
        password: values.password,
        password_confirmation: values.password_confirmation,
        area: values.area,
        street: values.street,
        landmark: values.landmark || null,
        latitude: values.latitude as number,
        longitude: values.longitude as number,
        locale: 'ar',
      });
      await setAuth(auth.user, auth.token);

      if (tenantSlug) {
        queryClient.removeQueries({ queryKey: ['cart'] });
        queryClient.removeQueries({ queryKey: ['favorites'] });
        queryClient.removeQueries({ queryKey: ['addresses'] });
        queryClient.removeQueries({ queryKey: ['orders'] });
        const dbCart = await fetchCart();
        replaceFromServer(tenantSlug, dbCart);
        queryClient.setQueryData(queryKeys.cart(tenantSlug), dbCart);
      }

      showToast('تم إنشاء حسابك وحفظ عنوانك بنجاح', 'success');
      if (router.canGoBack()) {
        router.back();
      } else {
        router.replace('/(tabs)');
      }
    } catch (err) {
      setServerError(extractErrorMessage(err, 'تعذر إنشاء الحساب.'));
    } finally {
      setLoading(false);
    }
  };

  return (
    <SafeAreaView className="flex-1 bg-surface" edges={['bottom']}>
      <ScreenHeader
        title="حساب جديد"
        subtitle={tenantConfig?.app_name ?? 'التسجيل في المتجر'}
      />
      <KeyboardAvoidingView
        behavior={Platform.OS === 'ios' ? 'padding' : undefined}
        className="flex-1"
      >
        <ScrollView
          contentContainerClassName="px-4 py-6 pb-10"
          keyboardShouldPersistTaps="handled"
        >
          <View className="mx-auto w-full max-w-[440px] gap-4 rounded-xl border border-outline-subtle bg-surface-card p-5">
            {tenantConfig ? (
              <View className="flex-row items-center justify-between gap-3 rounded-lg border border-outline bg-ice-surface p-3">
                <Pressable
                  onPress={() => router.replace('/(auth)/store-entry')}
                  accessibilityRole="button"
                  className="min-h-[44px] justify-center px-2"
                >
                  <Text className="font-label text-xs text-primary">تغيير التطبيق</Text>
                </Pressable>
                <View className="flex-1 flex-row items-center justify-end gap-2.5">
                  <Text className="font-headline text-sm text-on-ice-surface text-right" numberOfLines={1}>
                    {tenantConfig.app_name}
                  </Text>
                  <View className="h-10 w-10 items-center justify-center overflow-hidden rounded-xl border border-outline-subtle bg-primary">
                    <AppImage
                      uri={tenantConfig.logo_thumb_url ?? tenantConfig.logo_url}
                      fallback={<Store size={18} color={palette.onPrimary} />}
                    />
                  </View>
                </View>
              </View>
            ) : null}

            <Controller
              control={control}
              name="name"
              render={({ field: { onChange, onBlur, value } }) => (
                <AppInput
                  label="الاسم الكامل"
                  placeholder="أحمد محمد"
                  value={value}
                  onBlur={onBlur}
                  onChangeText={onChange}
                  error={errors.name?.message}
                  leadingIcon={<User size={18} color={palette.onSurfaceSubtle} />}
                />
              )}
            />

            <Controller
              control={control}
              name="phone"
              render={({ field: { onChange, onBlur, value } }) => (
                <AppInput
                  label="رقم الهاتف"
                  placeholder="+201024589120"
                  keyboardType="phone-pad"
                  value={value}
                  onBlur={onBlur}
                  onChangeText={onChange}
                  error={errors.phone?.message}
                  leadingIcon={<Phone size={18} color={palette.onSurfaceSubtle} />}
                />
              )}
            />

            <Controller
              control={control}
              name="email"
              render={({ field: { onChange, onBlur, value } }) => (
                <AppInput
                  label="البريد الإلكتروني (اختياري)"
                  placeholder="name@example.com"
                  autoCapitalize="none"
                  keyboardType="email-address"
                  value={value ?? ''}
                  onBlur={onBlur}
                  onChangeText={onChange}
                  error={errors.email?.message}
                  leadingIcon={<Mail size={18} color={palette.onSurfaceSubtle} />}
                />
              )}
            />

            <Controller
              control={control}
              name="password"
              render={({ field: { onChange, onBlur, value } }) => (
                <AppInput
                  label="كلمة المرور"
                  placeholder="8 أحرف على الأقل"
                  secureTextEntry
                  value={value}
                  onBlur={onBlur}
                  onChangeText={onChange}
                  error={errors.password?.message}
                  leadingIcon={<Lock size={18} color={palette.onSurfaceSubtle} />}
                />
              )}
            />

            <Controller
              control={control}
              name="password_confirmation"
              render={({ field: { onChange, onBlur, value } }) => (
                <AppInput
                  label="تأكيد كلمة المرور"
                  placeholder="أعد كتابة كلمة المرور"
                  secureTextEntry
                  value={value}
                  onBlur={onBlur}
                  onChangeText={onChange}
                  error={errors.password_confirmation?.message}
                  leadingIcon={<Lock size={18} color={palette.onSurfaceSubtle} />}
                />
              )}
            />

            {/* Mandatory Address & Map Location Picker */}
            <View className="gap-3 border-t border-outline-subtle pt-3">
              <Text className="font-headline text-sm text-on-surface text-right">
                عنوان التوصيل الأساسي (إلزامي)
              </Text>

              <MapLocationPicker
                latitude={latValue ?? null}
                longitude={lngValue ?? null}
                onChange={(coords, hint) => {
                  setValue('latitude', coords.latitude, { shouldValidate: true });
                  setValue('longitude', coords.longitude, { shouldValidate: true });
                  if (hint?.area && !getValues('area')) {
                    setValue('area', hint.area, { shouldValidate: true });
                  }
                  if (hint?.street && !getValues('street')) {
                    setValue('street', hint.street, { shouldValidate: true });
                  }
                }}
                error={errors.latitude?.message ?? errors.longitude?.message}
              />

              <Controller
                control={control}
                name="area"
                render={({ field: { onChange, onBlur, value } }) => (
                  <AppInput
                    label="المنطقة / الحي *"
                    placeholder="مثال: سموحة"
                    value={value}
                    onBlur={onBlur}
                    onChangeText={onChange}
                    error={errors.area?.message}
                    leadingIcon={<MapPin size={18} color={palette.onSurfaceSubtle} />}
                  />
                )}
              />

              <Controller
                control={control}
                name="street"
                render={({ field: { onChange, onBlur, value } }) => (
                  <AppInput
                    label="اسم الشارع *"
                    placeholder="مثال: 14 شارع فوزي معاذ"
                    value={value}
                    onBlur={onBlur}
                    onChangeText={onChange}
                    error={errors.street?.message}
                    leadingIcon={<Home size={18} color={palette.onSurfaceSubtle} />}
                  />
                )}
              />
            </View>

            {serverError ? (
              <View className="rounded-md bg-error-container px-3.5 py-2.5">
                <Text className="font-body text-xs text-on-error-container text-right">
                  {serverError}
                </Text>
              </View>
            ) : null}

            <AppButton
              label="إنشاء الحساب"
              onPress={handleSubmit(onSubmit)}
              loading={loading}
              fullWidth
            />

            <View className="flex-row items-center justify-center gap-1 pt-2">
              <Link href="/(auth)/login" replace asChild>
                <Text className="font-label text-sm text-primary">تسجيل الدخول</Text>
              </Link>
              <Text className="font-body text-sm text-on-surface-muted">لديك حساب بالفعل؟</Text>
            </View>

            <AppButton
              label="تصفح المتجر أولاً كزائر"
              variant="ghost"
              size="sm"
              onPress={() => router.replace('/(tabs)')}
            />
          </View>
        </ScrollView>
      </KeyboardAvoidingView>
    </SafeAreaView>
  );
}
