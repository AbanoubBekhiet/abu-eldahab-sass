import { zodResolver } from '@hookform/resolvers/zod';
import { useQueryClient } from '@tanstack/react-query';
import { Link, useRouter } from 'expo-router';
import { Lock, Phone } from 'lucide-react-native';
import { useState } from 'react';
import { Controller, useForm } from 'react-hook-form';
import { KeyboardAvoidingView, Platform, ScrollView, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { fetchCart, loginCustomer, syncCart } from '@/api/storefrontApi';
import { AppButton } from '@/components/ui/AppButton';
import { AppInput } from '@/components/ui/AppInput';
import { ScreenHeader } from '@/components/ui/ScreenHeader';
import { extractErrorMessage } from '@/lib/api';
import { queryKeys } from '@/lib/queryKeys';
import { loginSchema, type LoginValues } from '@/schemas/storefrontSchemas';
import { useCartStore } from '@/stores/cartStore';
import { useSessionStore } from '@/stores/sessionStore';
import { useToastStore } from '@/stores/toastStore';
import { useBrandTheme } from '@/theme/BrandThemeProvider';

export default function CustomerLoginScreen() {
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
    formState: { errors },
  } = useForm<LoginValues>({
    resolver: zodResolver(loginSchema),
    defaultValues: { identifier: '', password: '' },
  });

  const onSubmit = async (values: LoginValues) => {
    setServerError(null);
    setLoading(true);
    try {
      const auth = await loginCustomer({
        identifier: values.identifier,
        password: values.password,
        device_name: `${Platform.OS}-app`,
      });
      await setAuth(auth.user, auth.token);

      if (tenantSlug) {
        const localItems = useCartStore.getState().itemsByTenant[tenantSlug] ?? [];
        const syncedCart =
          localItems.length > 0
            ? await syncCart(
                localItems.map((item) => ({
                  product_id: item.product_id,
                  product_variant_id: item.product_variant_id,
                  quantity: item.quantity,
                })),
              )
            : await fetchCart();

        replaceFromServer(tenantSlug, syncedCart);
        queryClient.setQueryData(queryKeys.cart(tenantSlug), syncedCart);
      }

      showToast(`أهلاً بك يا ${auth.user.name}`, 'success');
      if (router.canGoBack()) {
        router.back();
      } else {
        router.replace('/(tabs)');
      }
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
        subtitle={tenantConfig?.app_name ?? 'حساب العميل'}
      />
      <KeyboardAvoidingView
        behavior={Platform.OS === 'ios' ? 'padding' : undefined}
        className="flex-1"
      >
        <ScrollView
          contentContainerClassName="px-4 py-6"
          keyboardShouldPersistTaps="handled"
        >
          <View className="mx-auto w-full max-w-[420px] gap-4 rounded-xl border border-outline-subtle bg-surface-card p-5">
            <Text className="font-body text-sm text-on-surface-muted text-right">
              سجّل دخولك برقم الهاتف أو البريد الإلكتروني لإتمام الطلبات ومتابعة حالتها.
            </Text>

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
              onPress={handleSubmit(onSubmit)}
              loading={loading}
              fullWidth
            />

            <View className="flex-row items-center justify-center gap-1 pt-2">
              <Link href="/(auth)/register" replace asChild>
                <Text className="font-label text-sm text-primary">إنشاء حساب جديد</Text>
              </Link>
              <Text className="font-body text-sm text-on-surface-muted">ليس لديك حساب؟</Text>
            </View>
          </View>
        </ScrollView>
      </KeyboardAvoidingView>
    </SafeAreaView>
  );
}
