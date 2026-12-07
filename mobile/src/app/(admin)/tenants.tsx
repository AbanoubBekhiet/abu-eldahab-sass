import { useInfiniteQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { useRouter } from 'expo-router';
import { Plus, Search, Store } from 'lucide-react-native';
import { useMemo, useState } from 'react';
import {
  ActivityIndicator,
  FlatList,
  Modal,
  Pressable,
  RefreshControl,
  ScrollView,
  Text,
  View,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { createAdminTenantApi, fetchAdminTenantsApi } from '@/api/managementApi';
import {
  DARK_MODAL_BACKDROP_STYLE,
  FilterChipStrip,
  TENANT_STATUS_DISPLAY,
} from '@/components/management/ManagementShared';
import { AppBadge } from '@/components/ui/AppBadge';
import { AppButton } from '@/components/ui/AppButton';
import { AppImage } from '@/components/ui/AppImage';
import { AppInput } from '@/components/ui/AppInput';
import { EmptyState, ErrorState, SkeletonBox } from '@/components/ui/StateViews';
import { extractErrorMessage } from '@/lib/api';
import { formatCurrency, formatNumber } from '@/lib/format';
import { queryKeys } from '@/lib/queryKeys';
import { useToastStore } from '@/stores/toastStore';
import { useBrandTheme } from '@/theme/BrandThemeProvider';
import type { TenantSummary } from '@/types/storefront';

export default function AdminTenantsScreen() {
  const router = useRouter();
  const palette = useBrandTheme();
  const queryClient = useQueryClient();
  const showToast = useToastStore((s) => s.showToast);

  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState('all');
  const [createOpen, setCreateOpen] = useState(false);

  const [appName, setAppName] = useState('');
  const [adminName, setAdminName] = useState('');
  const [adminEmail, setAdminEmail] = useState('');
  const [adminPhone, setAdminPhone] = useState('');
  const [adminPassword, setAdminPassword] = useState('');

  const queryParams = useMemo(
    () => ({
      search: search.trim() || undefined,
      status: statusFilter !== 'all' ? statusFilter : undefined,
    }),
    [search, statusFilter],
  );

  const tenantsQuery = useInfiniteQuery({
    queryKey: queryKeys.admin.tenants(queryParams),
    initialPageParam: 1,
    queryFn: ({ pageParam }) => fetchAdminTenantsApi({ ...queryParams, page: pageParam }),
    getNextPageParam: (last) =>
      last.meta && last.meta.current_page < last.meta.last_page
        ? last.meta.current_page + 1
        : undefined,
  });

  const tenants = useMemo(
    () => tenantsQuery.data?.pages.flatMap((p) => p.data) ?? [],
    [tenantsQuery.data],
  );

  const createMutation = useMutation({
    mutationFn: createAdminTenantApi,
    onSuccess: (created) => {
      void queryClient.invalidateQueries({ queryKey: ['admin', 'tenants'] });
      void queryClient.invalidateQueries({ queryKey: queryKeys.admin.overview });
      setCreateOpen(false);
      setAppName('');
      setAdminName('');
      setAdminEmail('');
      setAdminPhone('');
      setAdminPassword('');
      showToast(`تم إنشاء منصة "${created.app_name}" بنجاح`, 'success');
    },
    onError: (err) => {
      showToast(extractErrorMessage(err, 'تعذر إنشاء المتجر.'), 'error');
    },
  });

  const handleCreate = () => {
    if (appName.trim().length < 2 || adminName.trim().length < 2 || !adminEmail.trim() || adminPassword.length < 8) {
      showToast('يرجى إكمال اسم المتجر وبيانات المدير وكلمة مرور من 8 أحرف على الأقل.', 'warning');
      return;
    }
    createMutation.mutate({
      app_name: appName.trim(),
      admin_name: adminName.trim(),
      admin_email: adminEmail.trim(),
      admin_phone: adminPhone.trim() || null,
      admin_password: adminPassword,
      primary_color: '#1B365D',
      secondary_color: '#005A9C',
      accent_color: '#60C1E5',
    });
  };

  const renderTenantItem = ({ item }: { item: TenantSummary }) => {
    const st = TENANT_STATUS_DISPLAY[item.status];
    return (
      <Pressable
        onPress={() => router.push(`/(admin)/tenant/${item.id}`)}
        className="mb-3 rounded-xl border border-outline-subtle bg-surface-card p-4 gap-3"
      >
        <View className="flex-row items-center justify-between gap-3">
          <View className="items-start gap-1">
            <AppBadge label={st.label} tone={st.tone} />
            <AppBadge
              label={item.current_month_rent_paid ? 'الإيجار: مدفوع' : 'الإيجار: غير مدفوع'}
              tone={item.current_month_rent_paid ? 'success' : 'warning'}
            />
          </View>
          <View className="flex-1 flex-row items-center justify-end gap-3">
            <View className="flex-1 items-end">
              <Text className="font-headline text-base text-on-surface text-right" numberOfLines={1}>
                {item.app_name}
              </Text>
              <Text className="font-body text-xs text-on-surface-muted text-right">
                {formatNumber(item.orders_count)} طلب • {formatCurrency(item.total_sales)}
              </Text>
            </View>
            <View
              style={{ backgroundColor: item.colors.primary }}
              className="h-12 w-12 items-center justify-center overflow-hidden rounded-xl border border-outline-subtle"
            >
              <AppImage
                uri={item.logo_thumb_url ?? item.logo_url}
                fallback={<Store size={20} color={palette.onPrimary} />}
              />
            </View>
          </View>
        </View>
      </Pressable>
    );
  };

  return (
    <SafeAreaView className="flex-1 bg-surface" edges={['top']}>
      <View className="border-b border-outline-subtle bg-surface-card px-4 py-3 flex-row items-center justify-between">
        <AppButton
          label="منصة جديدة"
          size="sm"
          icon={<Plus size={15} color={palette.onPrimary} />}
          onPress={() => setCreateOpen(true)}
        />
        <Text className="font-headline text-lg text-on-surface">إدارة المنصات والتجار</Text>
      </View>

      <View className="gap-3 px-4 pt-3 pb-2">
        <AppInput
          placeholder="ابحث باسم المتجر أو الهاتف أو البريد..."
          value={search}
          onChangeText={setSearch}
          leadingIcon={<Search size={18} color={palette.onSurfaceSubtle} />}
        />
        <FilterChipStrip
          selected={statusFilter}
          onSelect={setStatusFilter}
          items={[
            { value: 'all', label: 'الكل' },
            { value: 'active', label: 'نشط' },
            { value: 'pending_onboarding', label: 'قيد الإعداد' },
            { value: 'suspended', label: 'موقوف' },
          ]}
        />
      </View>

      {tenantsQuery.isLoading ? (
        <View className="px-4 gap-3 pt-2">
          <SkeletonBox className="h-24 rounded-xl" />
          <SkeletonBox className="h-24 rounded-xl" />
        </View>
      ) : tenantsQuery.isError ? (
        <View className="px-4 pt-4">
          <ErrorState
            description={extractErrorMessage(tenantsQuery.error)}
            onAction={() => void tenantsQuery.refetch()}
          />
        </View>
      ) : (
        <FlatList
          data={tenants}
          keyExtractor={(item) => String(item.id)}
          renderItem={renderTenantItem}
          contentContainerStyle={{ paddingHorizontal: 16, paddingBottom: 40, paddingTop: 6 }}
          onEndReached={() => {
            if (tenantsQuery.hasNextPage && !tenantsQuery.isFetchingNextPage) {
              void tenantsQuery.fetchNextPage();
            }
          }}
          onEndReachedThreshold={0.4}
          refreshControl={
            <RefreshControl
              refreshing={tenantsQuery.isRefetching}
              onRefresh={() => void tenantsQuery.refetch()}
              tintColor={palette.primary}
            />
          }
          ListEmptyComponent={
            <EmptyState title="لا توجد منصات مطابقة" description="أضف منصة جديدة لبدء التاجر." />
          }
          ListFooterComponent={
            tenantsQuery.isFetchingNextPage ? (
              <ActivityIndicator className="py-4" color={palette.primary} />
            ) : undefined
          }
        />
      )}

      {/* Create Store Modal */}
      <Modal
        visible={createOpen}
        transparent
        animationType="slide"
        onRequestClose={() => setCreateOpen(false)}
      >
        <Pressable
          onPress={() => setCreateOpen(false)}
          style={DARK_MODAL_BACKDROP_STYLE}
          className="flex-1 justify-end"
        >
          <Pressable
            onPress={(e) => e.stopPropagation()}
            className="max-h-[88%] rounded-t-2xl border-t border-outline-subtle bg-surface-card p-5"
          >
            <ScrollView contentContainerClassName="gap-3" keyboardShouldPersistTaps="handled">
              <Text className="font-headline text-base text-on-surface text-right">
                إضافة تاجر ومتجر جديد
              </Text>
              <AppInput
                label="اسم المتجر *"
                placeholder="مثال: أسواق السلام"
                value={appName}
                onChangeText={setAppName}
              />
              <AppInput
                label="اسم مدير المتجر *"
                placeholder="محمود حسن"
                value={adminName}
                onChangeText={setAdminName}
              />
              <AppInput
                label="البريد الإلكتروني للمدير *"
                placeholder="merchant@store.com"
                autoCapitalize="none"
                keyboardType="email-address"
                value={adminEmail}
                onChangeText={setAdminEmail}
              />
              <AppInput
                label="رقم الهاتف (اختياري)"
                placeholder="+2010..."
                keyboardType="phone-pad"
                value={adminPhone}
                onChangeText={setAdminPhone}
              />
              <AppInput
                label="كلمة المرور *"
                placeholder="8 أحرف على الأقل"
                secureTextEntry
                value={adminPassword}
                onChangeText={setAdminPassword}
              />
              <View className="flex-row gap-2.5 pt-2">
                <View className="flex-1">
                  <AppButton
                    label="إلغاء"
                    variant="outline"
                    onPress={() => setCreateOpen(false)}
                  />
                </View>
                <View className="flex-1">
                  <AppButton
                    label="إنشاء المتجر"
                    loading={createMutation.isPending}
                    onPress={handleCreate}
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
