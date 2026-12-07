import { zodResolver } from '@hookform/resolvers/zod';
import { useQueryClient } from '@tanstack/react-query';
import { useRouter } from 'expo-router';
import { Lock, Mail, Phone, Shield, Store, UserPlus } from 'lucide-react-native';
import { useState } from 'react';
import { Controller, useForm } from 'react-hook-form';
import { KeyboardAvoidingView, Platform, Pressable, ScrollView, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { loginManagementApi } from '@/api/managementApi';
import { fetchCart, loginCustomer, loginCustomerDirect } from '@/api/storefrontApi';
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
type CustomerKind = 'existing' | 'new';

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
  const [customerKind, setCustomerKind] = useState<CustomerKind>('existing');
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
    setServerError(null);
    setLoading(true);
    try {
      const payload = {
        identifier: values.identifier.trim(),
        password: values.password,
        device_name: `${Platform.OS}-customer-app`,
      };
      const auth = tenantSlug
        ? await loginCustomer(payload).catch(() => loginCustomerDirect(payload))
        : await loginCustomerDirect(payload);

      await setAuth(auth.user, auth.token);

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
        router.replace('/(admin)/(tabs)');
      } else if (auth.user.tenant && !auth.user.tenant.onboarded_at) {
        router.replace('/(merchant)/onboarding');
      } else {
        router.replace('/(merchant)/(tabs)');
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
            ? 'بوابة الإدارة والتجار والسب أدمن'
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
            {/* Primary Portal Switcher: Customer (Default) vs Management */}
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
                  حساب العميل
                </Text>
              </Pressable>
            </View>

            {mode === 'customer' ? (
              <>
                {/* Returning vs New Customer Two-Button Choice */}
                <View className="flex-row gap-2">
                  <Pressable
                    onPress={() => {
                      setCustomerKind('new');
                      setServerError(null);
                    }}
                    accessibilityRole="button"
                    className={[
                      'flex-1 min-h-[44px] flex-row items-center justify-center gap-1.5 rounded-lg border px-3',
                      customerKind === 'new'
                        ? 'border-primary bg-ice-surface'
                        : 'border-outline-subtle bg-surface',
                    ].join(' ')}
                  >
                    <UserPlus
                      size={15}
                      color={customerKind === 'new' ? palette.primary : palette.onSurfaceMuted}
                    />
                    <Text
                      className={[
                        'font-label text-xs',
                        customerKind === 'new' ? 'text-primary' : 'text-on-surface-muted',
                      ].join(' ')}
                    >
                      عميل جديد
                    </Text>
                  </Pressable>

                  <Pressable
                    onPress={() => {
                      setCustomerKind('existing');
                      setServerError(null);
                    }}
                    accessibilityRole="button"
                    className={[
                      'flex-1 min-h-[44px] flex-row items-center justify-center gap-1.5 rounded-lg border px-3',
                      customerKind === 'existing'
                        ? 'border-primary bg-ice-surface'
                        : 'border-outline-subtle bg-surface',
                    ].join(' ')}
                  >
                    <Phone
                      size={15}
                      color={customerKind === 'existing' ? palette.primary : palette.onSurfaceMuted}
                    />
                    <Text
                      className={[
                        'font-label text-xs',
                        customerKind === 'existing' ? 'text-primary' : 'text-on-surface-muted',
                      ].join(' ')}
                    >
                      مسجل قبل كده
                    </Text>
                  </Pressable>
                </View>

                {customerKind === 'new' ? (
                  <View className="gap-3 rounded-lg border border-outline bg-ice-surface p-4">
                    <Text className="font-headline text-sm text-on-ice-surface text-right">
                      إنشاء حساب عميل جديد
                    </Text>
                    <Text className="font-body text-xs leading-5 text-on-ice-surface text-right">
                      اختر المتجر الذي ترغب في التسجيل به أولاً ثم أدخل بياناتك وعنوان التوصيل على الخريطة.
                    </Text>
                    {tenantConfig ? (
                      <View className="gap-2">
                        <AppButton
                          label={`التسجيل في ${tenantConfig.app_name}`}
                          onPress={() => router.push('/(auth)/register')}
                          fullWidth
                        />
                        <AppButton
                          label="اختيار متجر آخر"
                          variant="outline"
                          size="sm"
                          onPress={() => router.push('/(auth)/store-entry')}
                          fullWidth
                        />
                      </View>
                    ) : (
                      <AppButton
                        label="اختيار المتجر وملء البيانات"
                        onPress={() => router.push('/(auth)/store-entry')}
                        fullWidth
                      />
                    )}
                  </View>
                ) : (
                  <>
                    {tenantConfig ? (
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
                    ) : null}

                    <Controller
                      control={control}
                      name="identifier"
                      render={({ field: { onChange, onBlur, value } }) => (
                        <AppInput
                          label="رقم الهاتف أو البريد الإلكتروني"
                          placeholder="+201024589120"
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
                      onPress={handleSubmit(onSubmitCustomer)}
                      loading={loading}
                      fullWidth
                    />
                  </>
                )}
              </>
            ) : (
              <>
                <Text className="font-body text-xs leading-5 text-on-surface-muted text-right">
                  سجّل دخولك بحساب المشرف العام أو التاجر أو الموظف (السب أدمن) لإدارة المنصة والمتجر من التطبيق.
                </Text>

                <Controller
                  control={control}
                  name="identifier"
                  render={({ field: { onChange, onBlur, value } }) => (
                    <AppInput
                      label="البريد الإلكتروني الإداري"
                      placeholder="admin@example.com"
                      autoCapitalize="none"
                      keyboardType="email-address"
                      value={value}
                      onBlur={onBlur}
                      onChangeText={onChange}
                      error={errors.identifier?.message}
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
                  onPress={handleSubmit(onSubmitManagement)}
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
