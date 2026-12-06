import { zodResolver } from '@hookform/resolvers/zod';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import { useRouter } from 'expo-router';
import {
  Bell,
  ChevronLeft,
  Headphones,
  Heart,
  LogOut,
  MapPin,
  Pencil,
  Store,
  User,
} from 'lucide-react-native';
import { useState } from 'react';
import { Controller, useForm } from 'react-hook-form';
import { Modal, Pressable, ScrollView, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { logoutCustomer, updateProfile } from '@/api/storefrontApi';
import { AppButton } from '@/components/ui/AppButton';
import { AppInput } from '@/components/ui/AppInput';
import { ConfirmDialog } from '@/components/ui/StateViews';
import { extractErrorMessage } from '@/lib/api';
import { queryKeys } from '@/lib/queryKeys';
import { profileSchema, type ProfileValues } from '@/schemas/storefrontSchemas';
import { useCartStore } from '@/stores/cartStore';
import { useSessionStore } from '@/stores/sessionStore';
import { useToastStore } from '@/stores/toastStore';
import { useBrandTheme } from '@/theme/BrandThemeProvider';

export default function ProfileScreen() {
  const router = useRouter();
  const queryClient = useQueryClient();
  const palette = useBrandTheme();
  const tenantSlug = useSessionStore((s) => s.tenantSlug);
  const tenantConfig = useSessionStore((s) => s.tenantConfig);
  const user = useSessionStore((s) => s.user);
  const token = useSessionStore((s) => s.token);
  const setUser = useSessionStore((s) => s.setUser);
  const clearAuth = useSessionStore((s) => s.clearAuth);
  const showToast = useToastStore((s) => s.showToast);

  const [editModalOpen, setEditModalOpen] = useState(false);
  const [logoutConfirmOpen, setLogoutConfirmOpen] = useState(false);
  const [loggingOut, setLoggingOut] = useState(false);

  const {
    control,
    handleSubmit,
    reset,
    formState: { errors },
  } = useForm<ProfileValues>({
    resolver: zodResolver(profileSchema),
    defaultValues: {
      name: user?.name ?? '',
      phone: user?.phone ?? '',
      email: user?.email ?? '',
    },
  });

  const openEditModal = () => {
    reset({
      name: user?.name ?? '',
      phone: user?.phone ?? '',
      email: user?.email ?? '',
    });
    setEditModalOpen(true);
  };

  const updateProfileMutation = useMutation({
    mutationFn: (values: ProfileValues) =>
      updateProfile({
        name: values.name,
        phone: values.phone,
        email: values.email || null,
      }),
    onSuccess: (updated) => {
      setUser(updated);
      queryClient.setQueryData(queryKeys.profile(tenantSlug), updated);
      setEditModalOpen(false);
      showToast('تم تحديث بياناتك بنجاح', 'success');
    },
    onError: (err) => {
      showToast(extractErrorMessage(err, 'تعذر تحديث البيانات.'), 'error');
    },
  });

  const handleLogout = async () => {
    setLoggingOut(true);
    try {
      await logoutCustomer();
    } catch {
      // Ignore network errors on logout and clear local session
    } finally {
      await clearAuth();
      useCartStore.getState().clearAll();
      queryClient.removeQueries({ queryKey: ['cart'] });
      queryClient.removeQueries({ queryKey: queryKeys.profile(tenantSlug) });
      queryClient.removeQueries({ queryKey: queryKeys.orders(tenantSlug) });
      queryClient.removeQueries({ queryKey: queryKeys.addresses(tenantSlug) });
      queryClient.removeQueries({ queryKey: queryKeys.favorites(tenantSlug) });
      setLoggingOut(false);
      setLogoutConfirmOpen(false);
      showToast('تم تسجيل الخروج', 'info');
    }
  };

  const menuRows = [
    {
      title: 'عنوان التوصيل',
      subtitle: 'عرض وتعديل عنوان التوصيل',
      Icon: MapPin,
      onPress: () => router.push('/addresses'),
    },
    {
      title: 'المفضلة',
      subtitle: 'المنتجات التي قمت بحفظها',
      Icon: Heart,
      onPress: () => router.push('/favorites'),
    },
    {
      title: 'الإشعارات والتنبيهات',
      subtitle: 'تحديثات الطلبات والعروض',
      Icon: Bell,
      onPress: () => router.push('/notifications'),
    },
    {
      title: 'تواصل معنا / الدعم الفني',
      subtitle: tenantConfig?.contact.whatsapp || tenantConfig?.contact.phone || 'بيانات المتجر',
      Icon: Headphones,
      onPress: () => router.push('/contact'),
    },
    {
      title: 'تبديل المتجر',
      subtitle: `المتجر الحالي: ${tenantConfig?.app_name ?? tenantSlug ?? '—'}`,
      Icon: Store,
      onPress: () => router.push('/(auth)/store-entry'),
    },
  ];

  return (
    <SafeAreaView className="flex-1 bg-surface" edges={['top']}>
      <View className="border-b border-outline-subtle bg-surface-card px-4 py-3">
        <Text className="font-headline text-lg text-on-surface text-right">حسابي</Text>
      </View>

      <ScrollView contentContainerClassName="gap-4 px-4 py-4 pb-10">
        {/* Identity Card */}
        <View className="rounded-xl border border-outline-subtle bg-surface-card p-4">
          {token && user ? (
            <View className="flex-row items-center justify-between gap-3">
              <Pressable
                onPress={openEditModal}
                accessibilityRole="button"
                accessibilityLabel="تعديل البيانات الشخصية"
                className="min-h-[44px] flex-row items-center gap-1 rounded-md border border-outline-subtle bg-surface px-3"
              >
                <Text className="font-label text-xs text-primary">تعديل</Text>
                <Pencil size={14} color={palette.primary} />
              </Pressable>

              <View className="flex-1 flex-row items-center justify-end gap-3">
                <View className="items-end">
                  <Text className="font-headline text-base text-on-surface">{user.name}</Text>
                  <Text className="font-body text-xs text-on-surface-muted">
                    {user.phone || user.email}
                  </Text>
                </View>
                <View className="h-12 w-12 items-center justify-center rounded-full bg-mint-surface">
                  <Text className="font-headline text-lg text-on-mint-surface">
                    {user.name.trim().charAt(0) || 'ع'}
                  </Text>
                </View>
              </View>
            </View>
          ) : (
            <View className="gap-3">
              <View className="flex-row items-center justify-end gap-3">
                <View className="items-end">
                  <Text className="font-headline text-base text-on-surface">زائر</Text>
                  <Text className="font-body text-xs text-on-surface-muted">
                    سجّل دخولك لحفظ عناوينك ومتابعة طلباتك
                  </Text>
                </View>
                <View className="h-12 w-12 items-center justify-center rounded-full bg-ice-surface">
                  <User size={22} color={palette.primary} />
                </View>
              </View>
              <View className="flex-row gap-2.5">
                <View className="flex-1">
                  <AppButton
                    label="حساب جديد"
                    variant="outline"
                    size="sm"
                    onPress={() => router.push('/(auth)/register')}
                  />
                </View>
                <View className="flex-1">
                  <AppButton
                    label="تسجيل الدخول"
                    size="sm"
                    onPress={() => router.push('/(auth)/login')}
                  />
                </View>
              </View>
            </View>
          )}
        </View>

        {/* Grouped Menu Card */}
        <View className="overflow-hidden rounded-xl border border-outline-subtle bg-surface-card">
          {menuRows.map((row, idx) => {
            const Icon = row.Icon;
            return (
              <Pressable
                key={row.title}
                onPress={row.onPress}
                accessibilityRole="button"
                accessibilityLabel={row.title}
                className={[
                  'min-h-[56px] flex-row items-center justify-between px-4 py-3',
                  idx > 0 ? 'border-t border-outline-subtle' : '',
                ].join(' ')}
              >
                <ChevronLeft size={18} color={palette.onSurfaceSubtle} />

                <View className="flex-1 flex-row items-center justify-end gap-3">
                  <View className="flex-1 items-end">
                    <Text className="font-title text-sm text-on-surface text-right">
                      {row.title}
                    </Text>
                    <Text
                      className="font-body text-xs text-on-surface-muted text-right"
                      numberOfLines={1}
                    >
                      {row.subtitle}
                    </Text>
                  </View>
                  <View className="h-10 w-10 items-center justify-center rounded-full bg-ice-surface">
                    <Icon size={18} color={palette.primary} />
                  </View>
                </View>
              </Pressable>
            );
          })}
        </View>

        {/* Isolated Logout Button */}
        {token ? (
          <AppButton
            label="تسجيل الخروج"
            variant="danger"
            fullWidth
            icon={<LogOut size={16} color={palette.onError} />}
            onPress={() => setLogoutConfirmOpen(true)}
          />
        ) : null}
      </ScrollView>

      {/* Edit Profile Modal */}
      <Modal
        visible={editModalOpen}
        transparent
        animationType="slide"
        onRequestClose={() => setEditModalOpen(false)}
      >
        <Pressable
          onPress={() => setEditModalOpen(false)}
          className="flex-1 justify-end bg-primary-deep/45"
        >
          <Pressable
            onPress={(e) => e.stopPropagation()}
            className="gap-4 rounded-t-2xl border-t border-outline-subtle bg-surface-card p-5"
          >
            <Text className="font-headline text-base text-on-surface text-right">
              تعديل البيانات الشخصية
            </Text>

            <Controller
              control={control}
              name="name"
              render={({ field: { onChange, value } }) => (
                <AppInput
                  label="الاسم"
                  value={value}
                  onChangeText={onChange}
                  error={errors.name?.message}
                />
              )}
            />

            <Controller
              control={control}
              name="phone"
              render={({ field: { onChange, value } }) => (
                <AppInput
                  label="رقم الهاتف"
                  keyboardType="phone-pad"
                  value={value}
                  onChangeText={onChange}
                  error={errors.phone?.message}
                />
              )}
            />

            <Controller
              control={control}
              name="email"
              render={({ field: { onChange, value } }) => (
                <AppInput
                  label="البريد الإلكتروني (اختياري)"
                  autoCapitalize="none"
                  keyboardType="email-address"
                  value={value ?? ''}
                  onChangeText={onChange}
                  error={errors.email?.message}
                />
              )}
            />

            <View className="flex-row gap-2.5 pt-2">
              <View className="flex-1">
                <AppButton
                  label="إلغاء"
                  variant="outline"
                  onPress={() => setEditModalOpen(false)}
                />
              </View>
              <View className="flex-1">
                <AppButton
                  label="حفظ التعديلات"
                  loading={updateProfileMutation.isPending}
                  onPress={handleSubmit((values) => updateProfileMutation.mutate(values))}
                />
              </View>
            </View>
          </Pressable>
        </Pressable>
      </Modal>

      <ConfirmDialog
        visible={logoutConfirmOpen}
        title="تسجيل الخروج"
        description="هل تريد تسجيل الخروج من حسابك في هذا المتجر؟"
        confirmLabel="تسجيل الخروج"
        destructive
        loading={loggingOut}
        onCancel={() => setLogoutConfirmOpen(false)}
        onConfirm={() => void handleLogout()}
      />
    </SafeAreaView>
  );
}
