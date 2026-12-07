import { zodResolver } from '@hookform/resolvers/zod';
import { useQueryClient } from '@tanstack/react-query';
import { useRouter } from 'expo-router';
import { Lock, Mail, Phone, Shield, Store } from 'lucide-react-native';
import { useState } from 'react';
import { Controller, useForm } from 'react-hook-form';
import { KeyboardAvoidingView, Platform, Pressable, ScrollView, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { loginManagementApi } from '@/api/managementApi';
import { fetchCart, loginCustomer } from '@/api/storefrontApi';
import { AppButton } from '@/components/ui/AppButton';
import { AppImage } from '@/components/ui/AppImage';
import { AppInput } from '@/components/ui/AppInput';
import { ScreenHeader } from '@/components/ui/ScreenHeader';
import { extractErrorMessage } from '@/lib/api';
import { queryKeys } from '@/lib/queryKeys';
import { loginSchema, type LoginValues } from '@/schemas/storefrontSchemas';
import { useCartStore } from '@/stores/cartStore';
import { useSessionStore } from '@/stores/sessionStore';
import { useToastStore } from '@/stores/toastStore';
import { useBrandTheme } from '@/theme/BrandThemeProvider';

type LoginMode = 'customer' | 'management';

export default function UnifiedLoginScreen() {
  const router = useRouter();
  const queryClient = useQueryClient();
  const palette = useBrandTheme();
  const tenantSlug = useSessionStore((s) => s.tenantSlug) ?? '';
  const tenantConfig = useSessionStore((s) => s.tenantConfig);
  const setAuth = useSessionStore((s) => s.setAuth);
  const replaceFromServer = useCartStore((s) => s.replaceFromServer);
  const showToast = useToastStore((s) => s.showToast);

  const [mode, setMode] = useState<LoginMode>('customer');
  const [serverError, setServerError] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);

  const {
    control,
    handleSubmit,
    formState: { errors },
  } = useForm<LoginValues>({
    resolver: zodResolver(loginSchema),
    defaultValues: { identifier: '', password: '' },
  });

  const onSubmitCustomer = async (values: LoginValues) => {
    if (!tenantSlug) {
      setServerError('يرجى اختيار المتجر أولاً لإنشاء حساب أو تسجيل الدخول كعميل.');
      return;
    }

    setServerError(null);
    setLoading(true);
    try {
      const auth = await loginCustomer({
        identifier: values.identifier,
        password: values.password,
        device_name: `${Platform.OS}-customer-app`,
      });
      await setAuth(auth.user, auth.token);

      queryClient.removeQueries({ queryKey: ['cart'] });
      queryClient.removeQueries({ queryKey: ['favorites'] });
      queryClient.removeQueries({ queryKey: ['addresses'] });
      queryClient.removeQueries({ queryKey: ['orders'] });
      const dbCart = await fetchCart();
      replaceFromServer(tenantSlug, dbCart);
      queryClient.setQueryData(queryKeys.cart(tenantSlug), dbCart);

      showToast(`أهلاً بك يا ${auth.user.name}`, 'success');
      router.replace('/(tabs)');
    } catch (err) {
      setServerError(extractErrorMessage(err, 'بيانات الدخول غير صحيحة.'));
    } finally {
      setLoading(false);
    }
  };

  const onSubmitManagement = async (values: LoginValues) => {
    setServerError(null);
    setLoading(true);
    try {
      const auth = await loginManagementApi({
        email: values.identifier.trim(),
        password: values.password,
        device_name: `${Platform.OS}-management-app`,
      });
      await setAuth(auth.user, auth.token);
      queryClient.clear();

      showToast(`أهلاً بك يا ${auth.user.name}`, 'success');

      if (auth.user.role === 'super_admin' && !auth.user.impersonating) {
        router.replace('/(admin)');
      } else if (auth.user.tenant && !auth.user.tenant.onboarded_at) {
        router.replace('/(merchant)/onboarding');
      } else {
        router.replace('/(merchant)');
      }
    } catch (err) {
      setServerError(extractErrorMessage(err, 'بيانات دخول الإدارة غير صحيحة.'));
    } finally {
      setLoading(false);
    }
  };

  return (
    <SafeAreaView className="flex-1 bg-surface" edges={['bottom']}>
      <ScreenHeader
        title="تسجيل الدخول"
        subtitle={
          mode === 'management'
            ? 'بوابة المشرف العام والتاجر والموظفين'
            : tenantConfig?.app_name ?? 'بوابة العميل'
        }
        showBack={false}
      />
      <KeyboardAvoidingView
        behavior={Platform.OS === 'ios' ? 'padding' : undefined}
        className="flex-1"
      >
        <ScrollView contentContainerClassName="px-4 py-6" keyboardShouldPersistTaps="handled">
          <View className="mx-auto w-full max-w-[420px] gap-4 rounded-xl border border-outline-subtle bg-surface-card p-5">
            {/* Mode Switcher: Customer vs Admin / Merchant / Sub-Admin */}
            <View className="flex-row gap-2 rounded-lg bg-surface p-1">
              <Pressable
                onPress={() => {
                  setMode('management');
                  setServerError(null);
                }}
                accessibilityRole="button"
                className={[
                  'flex-1 min-h-[44px] flex-row items-center justify-center gap-1.5 rounded-md px-3',
                  mode === 'management' ? 'bg-primary' : '',
                ].join(' ')}
              >
                <Shield
                  size={15}
                  color={mode === 'management' ? palette.onPrimary : palette.onSurfaceMuted}
                />
                <Text
                  className={[
                    'font-label text-xs',
                    mode === 'management' ? 'text-on-primary' : 'text-on-surface-muted',
                  ].join(' ')}
                >
                  الإدارة والتجار
                </Text>
              </Pressable>

              <Pressable
                onPress={() => {
                  setMode('customer');
                  setServerError(null);
                }}
                accessibilityRole="button"
                className={[
                  'flex-1 min-h-[44px] flex-row items-center justify-center gap-1.5 rounded-md px-3',
                  mode === 'customer' ? 'bg-primary' : '',
                ].join(' ')}
              >
                <Store
                  size={15}
                  color={mode === 'customer' ? palette.onPrimary : palette.onSurfaceMuted}
                />
                <Text
                  className={[
                    'font-label text-xs',
                    mode === 'customer' ? 'text-on-primary' : 'text-on-surface-muted',
                  ].join(' ')}
                >
                  حساب عميل
                </Text>
              </Pressable>
            </View>

            {mode === 'customer' ? (
              tenantConfig ? (
                <View className="flex-row items-center justify-end gap-3 rounded-lg border border-outline bg-ice-surface p-3">
                  <Text className="flex-1 font-headline text-sm text-on-ice-surface text-right">
                    {tenantConfig.app_name}
                  </Text>
                  <View
                    style={{ backgroundColor: tenantConfig.colors.primary }}
                    className="h-10 w-10 items-center justify-center overflow-hidden rounded-xl border border-outline-subtle"
                  >
                    <AppImage
                      uri={tenantConfig.logo_thumb_url ?? tenantConfig.logo_url}
                      fallback={<Store size={18} color={palette.onPrimary} />}
                    />
                  </View>
                </View>
              ) : (
                <View className="gap-3 rounded-lg border border-outline bg-ice-surface p-4">
                  <Text className="font-body text-xs leading-5 text-on-ice-surface text-right">
                    إذا كنت عميلاً جديداً، اختر المتجر الذي ترغب بالشراء منه لإنشاء حسابك لأول مرة.
                  </Text>
                  <AppButton
                    label="اختيار المتجر والتسجيل"
                    variant="secondary"
                    size="sm"
                    onPress={() => router.push('/(auth)/store-entry')}
                    fullWidth
                  />
                </View>
              )
            ) : (
              <Text className="font-body text-xs leading-5 text-on-surface-muted text-right">
                سجّل دخولك بحساب المشرف العام أو التاجر أو الموظف (السب أدمن) لإدارة المنصة والمتجر من التطبيق.
              </Text>
            )}

            <Controller
              control={control}
              name="identifier"
              render={({ field: { onChange, onBlur, value } }) => (
                <AppInput
                  label={
                    mode === 'management'
                      ? 'البريد الإلكتروني الإداري'
                      : 'رقم الهاتف أو البريد الإلكتروني'
                  }
                  placeholder={mode === 'management' ? 'admin@example.com' : '+201024589120'}
                  autoCapitalize="none"
                  keyboardType={mode === 'management' ? 'email-address' : 'default'}
                  value={value}
                  onBlur={onBlur}
                  onChangeText={onChange}
                  error={errors.identifier?.message}
                  leadingIcon={
                    mode === 'management' ? (
                      <Mail size={18} color={palette.onSurfaceSubtle} />
                    ) : (
                      <Phone size={18} color={palette.onSurfaceSubtle} />
                    )
                  }
                />
              )}
            />

            <Controller
              control={control}
              name="password"
              render={({ field: { onChange, onBlur, value } }) => (
                <AppInput
                  label="كلمة المرور"
                  placeholder="••••••••"
                  secureTextEntry
                  value={value}
                  onBlur={onBlur}
                  onChangeText={onChange}
                  error={errors.password?.message}
                  leadingIcon={<Lock size={18} color={palette.onSurfaceSubtle} />}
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
              label="تسجيل الدخول"
              onPress={handleSubmit(mode === 'management' ? onSubmitManagement : onSubmitCustomer)}
              loading={loading}
              fullWidth
            />

            {mode === 'customer' ? (
              <View className="flex-row items-center justify-center gap-1 pt-2">
                <Pressable
                  onPress={() => {
                    if (tenantSlug) {
                      router.push('/(auth)/register');
                    } else {
                      router.push('/(auth)/store-entry');
                    }
                  }}
                >
                  <Text className="font-label text-sm text-primary">إنشاء حساب جديد</Text>
                </Pressable>
                <Text className="font-body text-sm text-on-surface-muted">ليس لديك حساب؟</Text>
              </View>
            ) : null}
          </View>
        </ScrollView>
      </KeyboardAvoidingView>
    </SafeAreaView>
  );
}
