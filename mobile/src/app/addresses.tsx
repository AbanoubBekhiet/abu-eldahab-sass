import { zodResolver } from '@hookform/resolvers/zod';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useRouter } from 'expo-router';
import { MapPin, Pencil, Plus } from 'lucide-react-native';
import { useState } from 'react';
import { Controller, useForm, useWatch } from 'react-hook-form';
import { Modal, Pressable, RefreshControl, ScrollView, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { createAddress, fetchAddresses, updateAddress } from '@/api/storefrontApi';
import { AppBadge } from '@/components/ui/AppBadge';
import { AppButton } from '@/components/ui/AppButton';
import { AppInput } from '@/components/ui/AppInput';
import { DeliveryAreaSelector } from '@/components/ui/DeliveryAreaSelector';
import { MapLocationPicker } from '@/components/ui/MapLocationPicker';
import { ScreenHeader } from '@/components/ui/ScreenHeader';
import { EmptyState, ErrorState, ListSkeleton } from '@/components/ui/StateViews';
import { extractErrorMessage } from '@/lib/api';
import { queryKeys } from '@/lib/queryKeys';
import { addressSchema, type AddressValues } from '@/schemas/storefrontSchemas';
import { useSessionStore } from '@/stores/sessionStore';
import { useToastStore } from '@/stores/toastStore';
import { useBrandTheme } from '@/theme/BrandThemeProvider';
import type { CustomerAddress } from '@/types/storefront';

export default function AddressesScreen() {
  const router = useRouter();
  const queryClient = useQueryClient();
  const palette = useBrandTheme();
  const tenantSlug = useSessionStore((s) => s.tenantSlug);
  const tenantConfig = useSessionStore((s) => s.tenantConfig);
  const token = useSessionStore((s) => s.token);
  const showToast = useToastStore((s) => s.showToast);
  const deliveryAreas = tenantConfig?.delivery_areas ?? [];

  const [formOpen, setFormOpen] = useState(false);
  const [editing, setEditing] = useState<CustomerAddress | null>(null);

  const addressesQuery = useQuery({
    queryKey: queryKeys.addresses(tenantSlug),
    queryFn: fetchAddresses,
    enabled: Boolean(tenantSlug && token),
  });

  const {
    control,
    handleSubmit,
    reset,
    setValue,
    getValues,
    formState: { errors },
  } = useForm<AddressValues>({
    resolver: zodResolver(addressSchema),
    defaultValues: {
      area: '',
      street: '',
      landmark: '',
      latitude: null,
      longitude: null,
    },
  });

  const latValue = useWatch({ control, name: 'latitude' });
  const lngValue = useWatch({ control, name: 'longitude' });

  const openCreate = () => {
    setEditing(null);
    reset({
      area: '',
      street: '',
      landmark: '',
      latitude: null,
      longitude: null,
    });
    setFormOpen(true);
  };

  const openEdit = (addr: CustomerAddress) => {
    setEditing(addr);
    reset({
      area: addr.area,
      street: addr.street,
      landmark: addr.landmark ?? '',
      latitude: addr.latitude ?? null,
      longitude: addr.longitude ?? null,
    });
    setFormOpen(true);
  };

  const saveMutation = useMutation({
    mutationFn: async (values: AddressValues) => {
      const payload = {
        label: 'عنوان التوصيل',
        area: values.area,
        street: values.street,
        landmark: values.landmark || undefined,
        latitude: values.latitude ?? undefined,
        longitude: values.longitude ?? undefined,
      };
      if (editing) {
        return updateAddress(editing.id, payload);
      }
      return createAddress(payload);
    },
    onSuccess: async () => {
      await queryClient.invalidateQueries({ queryKey: queryKeys.addresses(tenantSlug) });
      setFormOpen(false);
      showToast(editing ? 'تم تحديث العنوان' : 'تم حفظ العنوان بنجاح', 'success');
    },
    onError: (err) => {
      showToast(extractErrorMessage(err, 'تعذر حفظ العنوان.'), 'error');
    },
  });

  const primaryAddress = addressesQuery.data?.[0] ?? null;

  return (
    <SafeAreaView className="flex-1 bg-surface" edges={['bottom']}>
      <ScreenHeader
        title="عنوان التوصيل"
        rightAction={
          token && !primaryAddress ? (
            <Pressable
              onPress={openCreate}
              accessibilityRole="button"
              accessibilityLabel="إضافة عنوان التوصيل"
              className="h-[44px] w-[44px] items-center justify-center rounded-full bg-primary"
            >
              <Plus size={20} color={palette.onPrimary} />
            </Pressable>
          ) : undefined
        }
      />

      {!token ? (
        <View className="flex-1 justify-center p-4">
          <EmptyState
            title="سجّل دخولك لعرض عنوان التوصيل"
            description="عرض وتعديل عنوان التوصيل الوحيد الخاص بحسابك."
            actionLabel="تسجيل الدخول"
            onAction={() => router.push('/(auth)/login')}
            icon={<MapPin size={26} color={palette.primary} />}
          />
        </View>
      ) : addressesQuery.isLoading ? (
        <View className="p-4">
          <ListSkeleton rows={2} />
        </View>
      ) : addressesQuery.isError ? (
        <View className="p-4">
          <ErrorState onAction={() => void addressesQuery.refetch()} />
        </View>
      ) : (
        <ScrollView
          contentContainerClassName="gap-3 px-4 py-4 pb-8"
          refreshControl={
            <RefreshControl
              refreshing={addressesQuery.isRefetching}
              onRefresh={() => void addressesQuery.refetch()}
              tintColor={palette.primary}
            />
          }
        >
          {!primaryAddress ? (
            <EmptyState
              title="لم يتم حفظ عنوان التوصيل بعد"
              description="أضف عنوان التوصيل الخاص بك لاستخدامه في طلباتك."
              actionLabel="إضافة العنوان"
              onAction={openCreate}
            />
          ) : (
            <View className="gap-2.5 rounded-xl border border-outline-subtle bg-surface-card p-4">
              <View className="flex-row items-center justify-between">
                <AppBadge label="عنوان التوصيل الأساسي" tone="mint" />
                <Text className="font-headline text-base text-on-surface">
                  {primaryAddress.area}
                </Text>
              </View>

              <Text className="font-body text-sm text-on-surface-muted text-right">
                {primaryAddress.street}
              </Text>

              <View className="flex-row items-center justify-end border-t border-outline-subtle pt-2.5">
                <Pressable
                  onPress={() => openEdit(primaryAddress)}
                  accessibilityRole="button"
                  accessibilityLabel="تعديل عنوان التوصيل"
                  className="min-h-[44px] flex-row items-center gap-1 rounded-md border border-outline-subtle bg-surface px-3"
                >
                  <Text className="font-label text-xs text-primary">تعديل العنوان</Text>
                  <Pencil size={14} color={palette.primary} />
                </Pressable>
              </View>
            </View>
          )}
        </ScrollView>
      )}

      {/* Address Form Modal */}
      <Modal
        visible={formOpen}
        transparent
        animationType="slide"
        onRequestClose={() => setFormOpen(false)}
      >
        <Pressable
          onPress={() => setFormOpen(false)}
          style={{ backgroundColor: 'rgba(31, 41, 55, 0.88)' }}
          className="flex-1 justify-end"
        >
          <Pressable
            onPress={(e) => e.stopPropagation()}
            className="max-h-[85%] rounded-t-2xl border-t border-outline-subtle bg-surface-card p-5"
          >
            <ScrollView contentContainerClassName="gap-3" keyboardShouldPersistTaps="handled">
              <Text className="font-headline text-base text-on-surface text-right">
                {editing ? 'تعديل العنوان' : 'إضافة عنوان جديد'}
              </Text>

              <MapLocationPicker
                latitude={latValue ?? null}
                longitude={lngValue ?? null}
                onChange={(coords, hint) => {
                  setValue('latitude', coords.latitude, { shouldValidate: true });
                  setValue('longitude', coords.longitude, { shouldValidate: true });
                  if (
                    hint?.area &&
                    !getValues('area') &&
                    (deliveryAreas.length === 0 || deliveryAreas.includes(hint.area))
                  ) {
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
                render={({ field: { onChange, value } }) => (
                  <DeliveryAreaSelector
                    areas={deliveryAreas}
                    value={value}
                    onChange={onChange}
                    error={errors.area?.message}
                  />
                )}
              />

              <Controller
                control={control}
                name="street"
                render={({ field: { onChange, value } }) => (
                  <AppInput
                    label="العنوان بالتفصيل *"
                    placeholder="مثال: 14 شارع فوزي معاذ، عمارة 4، الدور 2"
                    value={value}
                    onChangeText={onChange}
                    error={errors.street?.message}
                  />
                )}
              />

              <View className="flex-row gap-2.5 pt-2">
                <View className="flex-1">
                  <AppButton
                    label="إلغاء"
                    variant="outline"
                    onPress={() => setFormOpen(false)}
                  />
                </View>
                <View className="flex-1">
                  <AppButton
                    label="حفظ العنوان"
                    loading={saveMutation.isPending}
                    onPress={handleSubmit((values) => saveMutation.mutate(values))}
                  />
                </View>
              </View>
            </ScrollView>
          </Pressable>
        </Pressable>
      </Modal>
    </SafeAreaView>
  );
}
