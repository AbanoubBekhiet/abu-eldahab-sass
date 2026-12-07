import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useRouter } from 'expo-router';
import { ShoppingBag, Trash2 } from 'lucide-react-native';
import { useMemo, useState } from 'react';
import { Controller, useForm } from 'react-hook-form';
import {
  KeyboardAvoidingView,
  Platform,
  Pressable,
  ScrollView,
  Text,
  View,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { checkoutOrder, fetchAddresses } from '@/api/storefrontApi';
import { AppButton } from '@/components/ui/AppButton';
import { AppImage } from '@/components/ui/AppImage';
import { AppInput } from '@/components/ui/AppInput';
import { QuantityStepper } from '@/components/ui/QuantityStepper';
import { ConfirmDialog, EmptyState } from '@/components/ui/StateViews';
import { useCartActions } from '@/hooks/useCartActions';
import { extractErrorMessage } from '@/lib/api';
import { formatCurrency } from '@/lib/format';
import { queryKeys } from '@/lib/queryKeys';
import { computeCartTotals, useCartStore } from '@/stores/cartStore';
import { useSessionStore } from '@/stores/sessionStore';
import { useToastStore } from '@/stores/toastStore';
import { useBrandTheme } from '@/theme/BrandThemeProvider';

const EMPTY_ITEMS: never[] = [];

export default function CartCheckoutScreen() {
  const router = useRouter();
  const queryClient = useQueryClient();
  const palette = useBrandTheme();
  const tenantSlug = useSessionStore((s) => s.tenantSlug) ?? '';
  const tenantConfig = useSessionStore((s) => s.tenantConfig);
  const token = useSessionStore((s) => s.token);
  const showToast = useToastStore((s) => s.showToast);

  const items = useCartStore((s) => s.itemsByTenant[tenantSlug] ?? EMPTY_ITEMS);
  const clearLocalCart = useCartStore((s) => s.clearCart);
  const { setItemQuantity, clearAllItems } = useCartActions();
  const [confirmClearOpen, setConfirmClearOpen] = useState(false);

  const currency = tenantConfig?.currency ?? 'ج.م';
  const baseDeliveryFee = Number(tenantConfig?.delivery_fee ?? 0);
  const freeThreshold = tenantConfig?.free_delivery_threshold ?? null;

  const totals = useMemo(
    () => computeCartTotals(items, baseDeliveryFee, freeThreshold),
    [items, baseDeliveryFee, freeThreshold],
  );

  const addressesQuery = useQuery({
    queryKey: queryKeys.addresses(tenantSlug),
    queryFn: fetchAddresses,
    enabled: Boolean(tenantSlug && token),
  });

  const savedAddresses = useMemo(() => addressesQuery.data ?? [], [addressesQuery.data]);
  const primaryAddress = savedAddresses[0] ?? null;

  const {
    control,
    handleSubmit,
    formState: { errors },
  } = useForm<{ notes: string }>({
    defaultValues: {
      notes: '',
    },
  });

  const checkoutMutation = useMutation({
    mutationFn: async (values: { notes: string }) => {
      return checkoutOrder({
        address_id: primaryAddress?.id ?? undefined,
        delivery_slot: 'instant',
        payment_method: 'cod',
        notes: values.notes?.trim() || undefined,
      });
    },
    onSuccess: async (order) => {
      clearLocalCart(tenantSlug);
      await Promise.all([
        queryClient.invalidateQueries({ queryKey: queryKeys.cart(tenantSlug) }),
        queryClient.invalidateQueries({ queryKey: queryKeys.orders(tenantSlug, 'active') }),
        queryClient.invalidateQueries({ queryKey: queryKeys.orders(tenantSlug, 'all') }),
      ]);
      showToast(`تم تأكيد الطلب #${order.order_number} بنجاح`, 'success');
      router.push(`/order/${order.id}`);
    },
    onError: (err) => {
      showToast(extractErrorMessage(err, 'تعذر إتمام الطلب، يرجى التحقق من البيانات.'), 'error');
    },
  });

  return (
    <SafeAreaView className="flex-1 bg-surface" edges={['top']}>
      <View className="flex-row items-center justify-between border-b border-outline-subtle bg-surface-card px-4 py-3">
        {items.length > 0 ? (
          <Pressable
            onPress={() => setConfirmClearOpen(true)}
            accessibilityRole="button"
            accessibilityLabel="تفريغ السلة"
            className="min-h-[44px] flex-row items-center gap-1 px-2"
          >
            <Text className="font-label text-xs text-error">تفريغ</Text>
            <Trash2 size={15} color={palette.error} />
          </Pressable>
        ) : (
          <View className="w-12" />
        )}
        <Text className="font-headline text-lg text-on-surface">السلة وإتمام الطلب</Text>
      </View>

      {items.length === 0 ? (
        <View className="flex-1 justify-center p-4">
          <EmptyState
            title="سلتك فارغة حالياً"
            description="أضف منتجاتك المفضلة من الأقسام لتبدأ التسوق."
            actionLabel="تصفح الأقسام"
            onAction={() => router.push('/(tabs)/categories')}
            icon={<ShoppingBag size={28} color={palette.primary} />}
          />
        </View>
      ) : (
        <KeyboardAvoidingView
          behavior={Platform.OS === 'ios' ? 'padding' : undefined}
          className="flex-1"
        >
          <ScrollView
            contentContainerClassName="gap-4 px-4 py-4 pb-10"
            keyboardShouldPersistTaps="handled"
          >
            {/* Free Delivery Banner */}
            {freeThreshold !== null && freeThreshold > 0 ? (
              <View className="rounded-lg border border-outline bg-ice-surface px-3.5 py-2.5">
                <Text className="font-title text-xs text-on-ice-surface text-right">
                  {totals.remainingForFreeDelivery === null
                    ? 'حصلت على توصيل مجاني لهذا الطلب!'
                    : `أضف منتجات بقيمة ${formatCurrency(totals.remainingForFreeDelivery, currency)} للحصول على توصيل مجاني`}
                </Text>
              </View>
            ) : null}

            {/* Cart Items List */}
            <View className="gap-3">
              {items.map((item) => (
                <View
                  key={item.key}
                  className="flex-row items-center gap-3 rounded-lg border border-outline-subtle bg-surface-card p-3"
                >
                  <QuantityStepper
                    quantity={item.quantity}
                    allowZeroDelete
                    onIncrement={() => void setItemQuantity(item, item.quantity + 1)}
                    onDecrement={() => void setItemQuantity(item, item.quantity - 1)}
                  />

                  <View className="flex-1 items-end gap-0.5">
                    <Text className="font-title text-sm text-on-surface text-right" numberOfLines={1}>
                      {item.name}
                    </Text>
                    {item.variant_label ? (
                      <Text className="font-body text-xs text-on-surface-muted">
                        {item.variant_label}
                      </Text>
                    ) : null}
                    <Text className="font-headline text-sm text-primary">
                      {formatCurrency(item.unit_price * item.quantity, currency)}
                    </Text>
                  </View>

                  <View className="h-16 w-16 items-center justify-center overflow-hidden rounded-md bg-surface-subtle">
                    <AppImage
                      uri={item.image_url}
                      fallbackToStoreLogo
                      fallback={<ShoppingBag size={22} color={palette.onSurfaceSubtle} />}
                    />
                  </View>
                </View>
              ))}
            </View>

            {/* Auth Gate or Checkout Section */}
            {!token ? (
              <View className="gap-3 rounded-xl border border-outline bg-surface-card p-4">
                <Text className="font-headline text-base text-on-surface text-right">
                  سجّل دخولك لإتمام الطلب
                </Text>
                <Text className="font-body text-sm text-on-surface-muted text-right">
                  سلتك محفوظة بأمان. قم بتسجيل الدخول أو إنشاء حساب لتحديد عنوان التوصيل وتأكيد الطلب.
                </Text>
                <View className="flex-row gap-2.5 pt-1">
                  <View className="flex-1">
                    <AppButton
                      label="حساب جديد"
                      variant="outline"
                      onPress={() => router.push('/(auth)/register')}
                    />
                  </View>
                  <View className="flex-1">
                    <AppButton
                      label="تسجيل الدخول"
                      onPress={() => router.push('/(auth)/login')}
                    />
                  </View>
                </View>
              </View>
            ) : (
              <View className="gap-4 rounded-xl border border-outline-subtle bg-surface-card p-4">
                {/* Notes for Courier Only */}
                <Controller
                  control={control}
                  name="notes"
                  render={({ field: { onChange, value } }) => (
                    <AppInput
                      label="ملاحظات للمندوب (اختياري)"
                      placeholder="مثال: الاتصال عند الوصول"
                      value={value ?? ''}
                      onChangeText={onChange}
                      error={errors.notes?.message}
                    />
                  )}
                />
              </View>
            )}

            {/* Order Totals Card (no promo codes) */}
            <View className="gap-2.5 rounded-xl border border-outline-subtle bg-surface-card p-4">
              <Text className="font-headline text-base text-on-surface text-right">
                ملخص الحساب
              </Text>
              <View className="flex-row items-center justify-between">
                <Text className="font-label text-sm text-on-surface">
                  {formatCurrency(totals.subtotal, currency)}
                </Text>
                <Text className="font-body text-sm text-on-surface-muted">المجموع الفرعي</Text>
              </View>
              <View className="flex-row items-center justify-between">
                <Text className="font-label text-sm text-on-surface">
                  {totals.deliveryFee === 0
                    ? 'مجاني'
                    : formatCurrency(totals.deliveryFee, currency)}
                </Text>
                <Text className="font-body text-sm text-on-surface-muted">رسوم التوصيل</Text>
              </View>
              <View className="mt-1 flex-row items-center justify-between border-t border-outline-subtle pt-3">
                <Text className="font-headline text-lg text-primary">
                  {formatCurrency(totals.total, currency)}
                </Text>
                <Text className="font-headline text-base text-on-surface">الإجمالي</Text>
              </View>

              {token ? (
                <View className="pt-2">
                  <AppButton
                    label={`تأكيد الطلب — ${formatCurrency(totals.total, currency)}`}
                    onPress={handleSubmit((values) => checkoutMutation.mutate(values))}
                    loading={checkoutMutation.isPending}
                    fullWidth
                  />
                </View>
              ) : null}
            </View>
          </ScrollView>
        </KeyboardAvoidingView>
      )}

      <ConfirmDialog
        visible={confirmClearOpen}
        title="تفريغ السلة"
        description="هل تريد حذف جميع المنتجات الموجودة في سلة التسوق؟"
        confirmLabel="نعم، تفريغ"
        destructive
        onCancel={() => setConfirmClearOpen(false)}
        onConfirm={() => {
          setConfirmClearOpen(false);
          void clearAllItems();
        }}
      />
    </SafeAreaView>
  );
}
