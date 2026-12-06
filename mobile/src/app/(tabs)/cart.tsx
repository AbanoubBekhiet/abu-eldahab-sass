import { zodResolver } from '@hookform/resolvers/zod';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { Image } from 'expo-image';
import { Link, useRouter } from 'expo-router';
import {
  Clock,
  Home,
  ShoppingBag,
  Trash2,
  Zap,
} from 'lucide-react-native';
import { useEffect, useMemo, useState } from 'react';
import { Controller, useForm, useWatch } from 'react-hook-form';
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
import { AppInput } from '@/components/ui/AppInput';
import { QuantityStepper } from '@/components/ui/QuantityStepper';
import { ConfirmDialog, EmptyState } from '@/components/ui/StateViews';
import { useCartActions } from '@/hooks/useCartActions';
import { extractErrorMessage } from '@/lib/api';
import { formatCurrency } from '@/lib/format';
import { queryKeys } from '@/lib/queryKeys';
import { checkoutSchema, type CheckoutValues } from '@/schemas/storefrontSchemas';
import { computeCartTotals, useCartStore } from '@/stores/cartStore';
import { useSessionStore } from '@/stores/sessionStore';
import { useToastStore } from '@/stores/toastStore';
import { useBrandTheme } from '@/theme/BrandThemeProvider';
import type { PaymentMethod } from '@/types/storefront';

const EMPTY_ITEMS: never[] = [];

const PAYMENT_OPTIONS: { key: PaymentMethod; label: string }[] = [
  { key: 'cod', label: 'عند الاستلام' },
  { key: 'card', label: 'بطاقة بنكية' },
  { key: 'wallet', label: 'محفظة إلكترونية' },
];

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
  const { setItemQuantity, clearAllItems, busyKey } = useCartActions();
  const [confirmClearOpen, setConfirmClearOpen] = useState(false);
  const [useInlineAddress, setUseInlineAddress] = useState(false);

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

  const {
    control,
    handleSubmit,
    setValue,
    formState: { errors },
  } = useForm<CheckoutValues>({
    resolver: zodResolver(checkoutSchema),
    defaultValues: {
      address_id: null,
      area: '',
      street: '',
      building: '',
      city: '',
      label: 'المنزل',
      delivery_slot: 'instant',
      scheduled_at: '',
      payment_method: 'cod',
      notes: '',
    },
  });

  const selectedAddressId = useWatch({ control, name: 'address_id' });
  const deliverySlot = useWatch({ control, name: 'delivery_slot' });
  const paymentMethod = useWatch({ control, name: 'payment_method' });

  const showInlineAddress = savedAddresses.length === 0 || useInlineAddress;

  useEffect(() => {
    if (savedAddresses.length > 0 && !selectedAddressId && !useInlineAddress) {
      const def = savedAddresses.find((a) => a.is_default) ?? savedAddresses[0];
      setValue('address_id', def.id);
    } else if (savedAddresses.length === 0 && selectedAddressId !== null) {
      setValue('address_id', null);
    }
  }, [savedAddresses, selectedAddressId, useInlineAddress, setValue]);

  const checkoutMutation = useMutation({
    mutationFn: async (values: CheckoutValues) => {
      return checkoutOrder({
        address_id: values.address_id ?? undefined,
        shipping_address: values.address_id
          ? undefined
          : {
              label: values.label?.trim() || 'عنوان التوصيل',
              city: values.city?.trim() || undefined,
              area: values.area?.trim() ?? '',
              street: values.street?.trim() ?? '',
              building: values.building?.trim() || undefined,
            },
        delivery_slot: values.delivery_slot,
        scheduled_at:
          values.delivery_slot === 'scheduled' ? values.scheduled_at?.trim() : null,
        payment_method: values.payment_method,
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
                    disabled={busyKey === item.key}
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
                    {item.image_url ? (
                      <Image
                        source={{ uri: item.image_url }}
                        contentFit="cover"
                        className="h-full w-full"
                      />
                    ) : (
                      <ShoppingBag size={22} color={palette.onSurfaceSubtle} />
                    )}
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
                {/* Address Picker */}
                <View className="gap-2.5 border-b border-outline-subtle pb-4">
                  <View className="flex-row items-center justify-between">
                    <Link href="/addresses" asChild>
                      <Pressable accessibilityRole="button" className="min-h-[44px] justify-center">
                        <Text className="font-label text-xs text-primary">إدارة العناوين</Text>
                      </Pressable>
                    </Link>
                    <View className="flex-row items-center gap-1.5">
                      <Text className="font-headline text-sm text-on-surface">عنوان التوصيل</Text>
                      <Home size={16} color={palette.primary} />
                    </View>
                  </View>

                  {savedAddresses.length > 0 ? (
                    <View className="gap-2">
                      {savedAddresses.map((addr) => {
                        const selected = !showInlineAddress && selectedAddressId === addr.id;
                        return (
                          <Pressable
                            key={addr.id}
                            onPress={() => {
                              setUseInlineAddress(false);
                              setValue('address_id', addr.id);
                            }}
                            accessibilityRole="button"
                            className={[
                              'min-h-[48px] rounded-md border p-3',
                              selected
                                ? 'border-2 border-primary bg-mint-surface'
                                : 'border-outline-subtle bg-surface',
                            ].join(' ')}
                          >
                            <Text className="font-title text-sm text-on-surface text-right">
                              {addr.label}
                            </Text>
                            <Text className="font-body text-xs text-on-surface-muted text-right">
                              {addr.area}، {addr.street}
                              {addr.building ? `، عقار ${addr.building}` : ''}
                            </Text>
                          </Pressable>
                        );
                      })}

                      <Pressable
                        onPress={() => {
                          setUseInlineAddress((prev) => !prev);
                          setValue('address_id', useInlineAddress ? savedAddresses[0].id : null);
                        }}
                        accessibilityRole="button"
                        className="min-h-[44px] justify-center"
                      >
                        <Text className="font-label text-xs text-primary text-right">
                          {useInlineAddress ? 'العودة للعناوين المحفوظة' : '+ التوصيل لعنوان آخر'}
                        </Text>
                      </Pressable>
                    </View>
                  ) : null}

                  {showInlineAddress ? (
                    <View className="gap-3">
                      <Controller
                        control={control}
                        name="area"
                        render={({ field: { onChange, value } }) => (
                          <AppInput
                            label="المنطقة / الحي"
                            placeholder="مثال: سموحة"
                            value={value ?? ''}
                            onChangeText={onChange}
                            error={errors.area?.message}
                          />
                        )}
                      />
                      <Controller
                        control={control}
                        name="street"
                        render={({ field: { onChange, value } }) => (
                          <AppInput
                            label="اسم الشارع ورقم العقار"
                            placeholder="مثال: 14 شارع فوزي معاذ"
                            value={value ?? ''}
                            onChangeText={onChange}
                            error={errors.street?.message}
                          />
                        )}
                      />
                    </View>
                  ) : null}
                </View>

                {/* Delivery Slot */}
                <View className="gap-2">
                  <Text className="font-title text-sm text-on-surface text-right">وقت التوصيل</Text>
                  <View className="flex-row gap-2">
                    <Pressable
                      onPress={() => setValue('delivery_slot', 'scheduled')}
                      accessibilityRole="button"
                      className={[
                        'min-h-[46px] flex-1 flex-row items-center justify-center gap-1.5 rounded-md border px-3',
                        deliverySlot === 'scheduled'
                          ? 'border-2 border-primary bg-mint-surface'
                          : 'border-outline-subtle bg-surface',
                      ].join(' ')}
                    >
                      <Text
                        className={[
                          'font-label text-xs',
                          deliverySlot === 'scheduled'
                            ? 'text-on-mint-surface'
                            : 'text-on-surface-muted',
                        ].join(' ')}
                      >
                        توصيل مجدول
                      </Text>
                      <Clock
                        size={16}
                        color={
                          deliverySlot === 'scheduled' ? palette.primary : palette.onSurfaceMuted
                        }
                      />
                    </Pressable>

                    <Pressable
                      onPress={() => setValue('delivery_slot', 'instant')}
                      accessibilityRole="button"
                      className={[
                        'min-h-[46px] flex-1 flex-row items-center justify-center gap-1.5 rounded-md border px-3',
                        deliverySlot === 'instant'
                          ? 'border-2 border-primary bg-mint-surface'
                          : 'border-outline-subtle bg-surface',
                      ].join(' ')}
                    >
                      <Text
                        className={[
                          'font-label text-xs',
                          deliverySlot === 'instant'
                            ? 'text-on-mint-surface'
                            : 'text-on-surface-muted',
                        ].join(' ')}
                      >
                        توصيل فوري
                      </Text>
                      <Zap
                        size={16}
                        color={
                          deliverySlot === 'instant' ? palette.primary : palette.onSurfaceMuted
                        }
                      />
                    </Pressable>
                  </View>

                  {deliverySlot === 'scheduled' ? (
                    <Controller
                      control={control}
                      name="scheduled_at"
                      render={({ field: { onChange, value } }) => (
                        <AppInput
                          label="موعد التوصيل المطلوب"
                          placeholder="مثال: غداً 5:00 مساءً"
                          value={value ?? ''}
                          onChangeText={onChange}
                          error={errors.scheduled_at?.message}
                        />
                      )}
                    />
                  ) : null}
                </View>

                {/* Payment Method */}
                <View className="gap-2">
                  <Text className="font-title text-sm text-on-surface text-right">طريقة الدفع</Text>
                  <View className="flex-row gap-2">
                    {PAYMENT_OPTIONS.map((option) => {
                      const active = paymentMethod === option.key;
                      return (
                        <Pressable
                          key={option.key}
                          onPress={() => setValue('payment_method', option.key)}
                          accessibilityRole="button"
                          className={[
                            'min-h-[46px] flex-1 items-center justify-center rounded-md border px-2',
                            active
                              ? 'border-2 border-primary bg-mint-surface'
                              : 'border-outline-subtle bg-surface',
                          ].join(' ')}
                        >
                          <Text
                            className={[
                              'text-center font-label text-xs',
                              active ? 'text-on-mint-surface' : 'text-on-surface-muted',
                            ].join(' ')}
                            numberOfLines={1}
                          >
                            {option.label}
                          </Text>
                        </Pressable>
                      );
                    })}
                  </View>
                </View>

                {/* Optional Notes */}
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
