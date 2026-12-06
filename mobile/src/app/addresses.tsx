import { zodResolver } from '@hookform/resolvers/zod';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useRouter } from 'expo-router';
import { MapPin, Pencil, Plus, Trash2 } from 'lucide-react-native';
import { useState } from 'react';
import { Controller, useForm } from 'react-hook-form';
import { Modal, Pressable, RefreshControl, ScrollView, Switch, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import {
  createAddress,
  deleteAddress,
  fetchAddresses,
  updateAddress,
} from '@/api/storefrontApi';
import { AppBadge } from '@/components/ui/AppBadge';
import { AppButton } from '@/components/ui/AppButton';
import { AppInput } from '@/components/ui/AppInput';
import { ScreenHeader } from '@/components/ui/ScreenHeader';
import {
  ConfirmDialog,
  EmptyState,
  ErrorState,
  ListSkeleton,
} from '@/components/ui/StateViews';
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
  const token = useSessionStore((s) => s.token);
  const showToast = useToastStore((s) => s.showToast);

  const [formOpen, setFormOpen] = useState(false);
  const [editing, setEditing] = useState<CustomerAddress | null>(null);
  const [deleteTarget, setDeleteTarget] = useState<CustomerAddress | null>(null);

  const addressesQuery = useQuery({
    queryKey: queryKeys.addresses(tenantSlug),
    queryFn: fetchAddresses,
    enabled: Boolean(tenantSlug && token),
  });

  const {
    control,
    handleSubmit,
    reset,
    formState: { errors },
  } = useForm<AddressValues>({
    resolver: zodResolver(addressSchema),
    defaultValues: {
      label: '',
      city: '',
      area: '',
      street: '',
      building: '',
      floor: '',
      apartment: '',
      landmark: '',
      is_default: false,
    },
  });

  const openCreate = () => {
    setEditing(null);
    reset({
      label: 'المنزل',
      city: '',
      area: '',
      street: '',
      building: '',
      floor: '',
      apartment: '',
      landmark: '',
      is_default: (addressesQuery.data?.length ?? 0) === 0,
    });
    setFormOpen(true);
  };

  const openEdit = (addr: CustomerAddress) => {
    setEditing(addr);
    reset({
      label: addr.label,
      city: addr.city ?? '',
      area: addr.area,
      street: addr.street,
      building: addr.building ?? '',
      floor: addr.floor ?? '',
      apartment: addr.apartment ?? '',
      landmark: addr.landmark ?? '',
      is_default: addr.is_default,
    });
    setFormOpen(true);
  };

  const saveMutation = useMutation({
    mutationFn: async (values: AddressValues) => {
      const payload = {
        label: values.label,
        city: values.city || undefined,
        area: values.area,
        street: values.street,
        building: values.building || undefined,
        floor: values.floor || undefined,
        apartment: values.apartment || undefined,
        landmark: values.landmark || undefined,
        is_default: values.is_default,
      };
      if (editing) {
        return updateAddress(editing.id, payload);
      }
      return createAddress(payload);
    },
    onSuccess: async () => {
      await queryClient.invalidateQueries({ queryKey: queryKeys.addresses(tenantSlug) });
      setFormOpen(false);
      showToast(editing ? 'تم تحديث العنوان' : 'تمت إضافة العنوان بنجاح', 'success');
    },
    onError: (err) => {
      showToast(extractErrorMessage(err, 'تعذر حفظ العنوان.'), 'error');
    },
  });

  const deleteMutation = useMutation({
    mutationFn: (id: number) => deleteAddress(id),
    onSuccess: async () => {
      await queryClient.invalidateQueries({ queryKey: queryKeys.addresses(tenantSlug) });
      setDeleteTarget(null);
      showToast('تم حذف العنوان', 'info');
    },
    onError: (err) => {
      showToast(extractErrorMessage(err, 'تعذر حذف العنوان.'), 'error');
    },
  });

  const addresses = addressesQuery.data ?? [];

  return (
    <SafeAreaView className="flex-1 bg-surface" edges={['bottom']}>
      <ScreenHeader
        title="العناوين المحفوظة"
        rightAction={
          token ? (
            <Pressable
              onPress={openCreate}
              accessibilityRole="button"
              accessibilityLabel="إضافة عنوان جديد"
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
            title="سجّل دخولك لإدارة عناوينك"
            description="احفظ عنوان المنزل والعمل لسهولة إتمام الطلبات."
            actionLabel="تسجيل الدخول"
            onAction={() => router.push('/(auth)/login')}
            icon={<MapPin size={26} color={palette.primary} />}
          />
        </View>
      ) : addressesQuery.isLoading ? (
        <View className="p-4">
          <ListSkeleton rows={3} />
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
          {addresses.length === 0 ? (
            <EmptyState
              title="لا توجد عناوين محفوظة"
              description="أضف عنوان التوصيل الأول لتسريع طلباتك القادمة."
              actionLabel="إضافة عنوان"
              onAction={openCreate}
            />
          ) : (
            addresses.map((addr) => (
              <View
                key={addr.id}
                className="gap-2.5 rounded-xl border border-outline-subtle bg-surface-card p-4"
              >
                <View className="flex-row items-center justify-between">
                  {addr.is_default ? <AppBadge label="افتراضي" tone="mint" /> : <View />}
                  <Text className="font-headline text-base text-on-surface">{addr.label}</Text>
                </View>

                <Text className="font-body text-sm text-on-surface-muted text-right">
                  {[
                    addr.area,
                    addr.street,
                    addr.building ? `عقار ${addr.building}` : null,
                    addr.floor ? `الدور ${addr.floor}` : null,
                    addr.apartment ? `شقة ${addr.apartment}` : null,
                    addr.city,
                  ]
                    .filter(Boolean)
                    .join('، ')}
                </Text>

                <View className="flex-row items-center justify-end gap-2 border-t border-outline-subtle pt-2.5">
                  <Pressable
                    onPress={() => setDeleteTarget(addr)}
                    accessibilityRole="button"
                    accessibilityLabel={`حذف ${addr.label}`}
                    className="min-h-[44px] flex-row items-center gap-1 rounded-md border border-error-container bg-error-container px-3"
                  >
                    <Text className="font-label text-xs text-on-error-container">حذف</Text>
                    <Trash2 size={14} color={palette.onErrorContainer} />
                  </Pressable>

                  <Pressable
                    onPress={() => openEdit(addr)}
                    accessibilityRole="button"
                    accessibilityLabel={`تعديل ${addr.label}`}
                    className="min-h-[44px] flex-row items-center gap-1 rounded-md border border-outline-subtle bg-surface px-3"
                  >
                    <Text className="font-label text-xs text-primary">تعديل</Text>
                    <Pencil size={14} color={palette.primary} />
                  </Pressable>
                </View>
              </View>
            ))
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
          className="flex-1 justify-end bg-primary-deep/45"
        >
          <Pressable
            onPress={(e) => e.stopPropagation()}
            className="max-h-[85%] rounded-t-2xl border-t border-outline-subtle bg-surface-card p-5"
          >
            <ScrollView contentContainerClassName="gap-3" keyboardShouldPersistTaps="handled">
              <Text className="font-headline text-base text-on-surface text-right">
                {editing ? 'تعديل العنوان' : 'إضافة عنوان جديد'}
              </Text>

              <Controller
                control={control}
                name="label"
                render={({ field: { onChange, value } }) => (
                  <AppInput
                    label="تسمية العنوان"
                    placeholder="المنزل / العمل"
                    value={value}
                    onChangeText={onChange}
                    error={errors.label?.message}
                  />
                )}
              />

              <Controller
                control={control}
                name="city"
                render={({ field: { onChange, value } }) => (
                  <AppInput
                    label="المدينة / المحافظة"
                    placeholder="القاهرة / الإسكندرية"
                    value={value ?? ''}
                    onChangeText={onChange}
                    error={errors.city?.message}
                  />
                )}
              />

              <Controller
                control={control}
                name="area"
                render={({ field: { onChange, value } }) => (
                  <AppInput
                    label="المنطقة / الحي"
                    placeholder="سموحة"
                    value={value}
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
                    label="الشارع"
                    placeholder="14 شارع فوزي معاذ"
                    value={value}
                    onChangeText={onChange}
                    error={errors.street?.message}
                  />
                )}
              />

              <View className="flex-row gap-2">
                <View className="flex-1">
                  <Controller
                    control={control}
                    name="floor"
                    render={({ field: { onChange, value } }) => (
                      <AppInput
                        label="الدور"
                        placeholder="3"
                        value={value ?? ''}
                        onChangeText={onChange}
                      />
                    )}
                  />
                </View>
                <View className="flex-1">
                  <Controller
                    control={control}
                    name="building"
                    render={({ field: { onChange, value } }) => (
                      <AppInput
                        label="العقار"
                        placeholder="12"
                        value={value ?? ''}
                        onChangeText={onChange}
                      />
                    )}
                  />
                </View>
              </View>

              <Controller
                control={control}
                name="is_default"
                render={({ field: { onChange, value } }) => (
                  <View className="flex-row items-center justify-between py-1">
                    <Switch
                      value={Boolean(value)}
                      onValueChange={onChange}
                      trackColor={{ false: palette.outlineSubtle, true: palette.mintSurface }}
                      thumbColor={value ? palette.primary : palette.surfaceCard}
                    />
                    <Text className="font-title text-sm text-on-surface">
                      تعيين كعنوان افتراضي
                    </Text>
                  </View>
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

      <ConfirmDialog
        visible={Boolean(deleteTarget)}
        title="حذف العنوان"
        description={`هل أنت متأكد من حذف عنوان "${deleteTarget?.label ?? ''}"؟`}
        confirmLabel="حذف"
        destructive
        loading={deleteMutation.isPending}
        onCancel={() => setDeleteTarget(null)}
        onConfirm={() => {
          if (deleteTarget) deleteMutation.mutate(deleteTarget.id);
        }}
      />
    </SafeAreaView>
  );
}
