import { zodResolver } from '@hookform/resolvers/zod';
import { useQueryClient } from '@tanstack/react-query';
import { useRouter } from 'expo-router';
import { Lock, Phone, UserCheck, UserPlus } from 'lucide-react-native';
import { useState } from 'react';
import { Controller, useForm } from 'react-hook-form';
import { KeyboardAvoidingView, Platform, Pressable, ScrollView, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { unifiedLoginApi } from '@/api/managementApi';
import { fetchCart } from '@/api/storefrontApi';
import { AppButton } from '@/components/ui/AppButton';
import { AppInput } from '@/components/ui/AppInput';
import { AppLogo } from '@/components/ui/AppLogo';
import { ScreenHeader } from '@/components/ui/ScreenHeader';
import { extractErrorMessage } from '@/lib/api';
import { resolvePostLoginRoute } from '@/lib/authRedirect';
import { queryKeys } from '@/lib/queryKeys';
import { loginSchema, type LoginValues } from '@/schemas/storefrontSchemas';
import { useCartStore } from '@/stores/cartStore';
import { useSessionStore } from '@/stores/sessionStore';
import { useToastStore } from '@/stores/toastStore';
import { useBrandTheme } from '@/theme/BrandThemeProvider';

type AuthWindow = 'existing' | 'new';

export default function UnifiedLoginScreen() {
  const router = useRouter();
  const queryClient = useQueryClient();
  const palette = useBrandTheme();
  const tenantSlug = useSessionStore((s) => s.tenantSlug) ?? '';
  const setAuth = useSessionStore((s) => s.setAuth);
  const replaceFromServer = useCartStore((s) => s.replaceFromServer);
  const showToast = useToastStore((s) => s.showToast);

  const [activeWindow, setActiveWindow] = useState<AuthWindow>('existing');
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

  const onSubmitUnified = async (values: LoginValues) => {
    setServerError(null);
    setLoading(true);
    try {
      const auth = await unifiedLoginApi({
        identifier: values.identifier.trim(),
        password: values.password,
        device_name: `${Platform.OS}-app`,
      });

      await setAuth(auth.user, auth.token);
      const targetRoute = resolvePostLoginRoute(auth.user);

      if (targetRoute === '/(tabs)') {
        const resolvedSlug = auth.user.tenant?.slug ?? tenantSlug;
        if (resolvedSlug) {
          queryClient.removeQueries({ queryKey: ['cart'] });
          queryClient.removeQueries({ queryKey: ['favorites'] });
          queryClient.removeQueries({ queryKey: ['addresses'] });
          queryClient.removeQueries({ queryKey: ['orders'] });
          const dbCart = await fetchCart();
          replaceFromServer(resolvedSlug, dbCart);
          queryClient.setQueryData(queryKeys.cart(resolvedSlug), dbCart);
        }
      } else {
        queryClient.clear();
      }

      showToast(`أهلاً بك يا ${auth.user.name}`, 'success');
      router.replace(targetRoute);
    } catch (err) {
      setServerError(extractErrorMessage(err, 'بيانات الدخول غير صحيحة.'));
    } finally {
      setLoading(false);
    }
  };

  return (
    <SafeAreaView className="flex-1 bg-surface" edges={['bottom']}>
      <ScreenHeader
        title="تسجيل الدخول"
        subtitle={activeWindow === 'new' ? 'إنشاء حساب عميل جديد' : 'الدخول إلى حسابك'}
        showBack={false}
      />
      <KeyboardAvoidingView
        behavior={Platform.OS === 'ios' ? 'padding' : undefined}
        className="flex-1"
      >
        <ScrollView contentContainerClassName="px-4 py-6" keyboardShouldPersistTaps="handled">
          <View className="mx-auto w-full max-w-[420px] gap-4 rounded-xl border border-outline-subtle bg-surface-card p-5">
            <View className="items-center gap-1.5 pb-1">
              <AppLogo size={72} roundedClassName="rounded-2xl" />
              <Text className="font-headline text-base text-on-surface">تطبيقي</Text>
            </View>

            {/* Two Windows: Returning Account (All Roles) vs New Customer Sign Up */}
            <View className="flex-row gap-2">
              <Pressable
                onPress={() => {
                  setActiveWindow('new');
                  setServerError(null);
                }}
                accessibilityRole="button"
                className={[
                  'flex-1 min-h-[44px] flex-row items-center justify-center gap-1.5 rounded-lg border px-3',
                  activeWindow === 'new'
                    ? 'border-primary bg-ice-surface'
                    : 'border-outline-subtle bg-surface',
                ].join(' ')}
              >
                <UserPlus
                  size={15}
                  color={activeWindow === 'new' ? palette.primary : palette.onSurfaceMuted}
                />
                <Text
                  className={[
                    'font-label text-xs',
                    activeWindow === 'new' ? 'text-primary' : 'text-on-surface-muted',
                  ].join(' ')}
                >
                  عميل جديد
                </Text>
              </Pressable>

              <Pressable
                onPress={() => {
                  setActiveWindow('existing');
                  setServerError(null);
                }}
                accessibilityRole="button"
                className={[
                  'flex-1 min-h-[44px] flex-row items-center justify-center gap-1.5 rounded-lg border px-3',
                  activeWindow === 'existing'
                    ? 'border-primary bg-ice-surface'
                    : 'border-outline-subtle bg-surface',
                ].join(' ')}
              >
                <UserCheck
                  size={15}
                  color={activeWindow === 'existing' ? palette.primary : palette.onSurfaceMuted}
                />
                <Text
                  className={[
                    'font-label text-xs',
                    activeWindow === 'existing' ? 'text-primary' : 'text-on-surface-muted',
                  ].join(' ')}
                >
                  مسجل قبل كده
                </Text>
              </Pressable>
            </View>

            {activeWindow === 'new' ? (
              <View className="gap-3 rounded-lg border border-outline bg-ice-surface p-4">
                <Text className="font-headline text-sm text-on-ice-surface text-right">
                  إنشاء حساب عميل جديد
                </Text>
                <Text className="font-body text-xs leading-5 text-on-ice-surface text-right">
                  اختر المتجر الذي ترغب في التسجيل به أولاً ثم أدخل بياناتك وعنوان التوصيل على الخريطة.
                </Text>
                <AppButton
                  label="اختيار المتجر وملء البيانات"
                  onPress={() => router.push('/(auth)/store-entry')}
                  fullWidth
                />
              </View>
            ) : (
              <>
                <Text className="font-body text-xs leading-5 text-on-surface-muted text-right">
                  أدخل رقم الهاتف أو البريد الإلكتروني وكلمة المرور، وسيتم توجيهك تلقائياً حسب نوع حسابك.
                </Text>

                <Controller
                  control={control}
                  name="identifier"
                  render={({ field: { onChange, onBlur, value } }) => (
                    <AppInput
                      label="رقم الهاتف أو البريد الإلكتروني"
                      placeholder="+201024589120 أو name@example.com"
                      autoCapitalize="none"
                      value={value}
                      onBlur={onBlur}
                      onChangeText={onChange}
                      error={errors.identifier?.message}
                      leadingIcon={<Phone size={18} color={palette.onSurfaceSubtle} />}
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
                  onPress={handleSubmit(onSubmitUnified)}
                  loading={loading}
                  fullWidth
                />
              </>
            )}
          </View>
        </ScrollView>
      </KeyboardAvoidingView>
    </SafeAreaView>
  );
}
