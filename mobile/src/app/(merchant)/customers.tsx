import { useInfiniteQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { useRouter } from 'expo-router';
import { Search } from 'lucide-react-native';
import { useMemo, useState } from 'react';
import { ActivityIndicator, FlatList, Pressable, RefreshControl, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { fetchMerchantCustomersApi, updateMerchantCustomerStatusApi } from '@/api/managementApi';
import { AppBadge } from '@/components/ui/AppBadge';
import { AppButton } from '@/components/ui/AppButton';
import { AppInput } from '@/components/ui/AppInput';
import { ScreenHeader } from '@/components/ui/ScreenHeader';
import { EmptyState, ErrorState, SkeletonBox } from '@/components/ui/StateViews';
import { extractErrorMessage } from '@/lib/api';
import { formatCurrency, formatNumber } from '@/lib/format';
import { queryKeys } from '@/lib/queryKeys';
import { useSessionStore } from '@/stores/sessionStore';
import { useToastStore } from '@/stores/toastStore';
import { useBrandTheme } from '@/theme/BrandThemeProvider';
import type { CustomerListItem } from '@/types/storefront';

export default function MerchantCustomersScreen() {
  const router = useRouter();
  const palette = useBrandTheme();
  const queryClient = useQueryClient();
  const user = useSessionStore((s) => s.user);
  const tenantId = user?.tenant?.id ?? null;
  const showToast = useToastStore((s) => s.showToast);

  const [search, setSearch] = useState('');
  const queryParams = useMemo(() => ({ search: search.trim() || undefined }), [search]);

  const customersQuery = useInfiniteQuery({
    queryKey: queryKeys.merchant.customers(tenantId, queryParams),
    initialPageParam: 1,
    queryFn: ({ pageParam }) => fetchMerchantCustomersApi({ ...queryParams, page: pageParam }),
    getNextPageParam: (last) =>
      last.meta && last.meta.current_page < last.meta.last_page
        ? last.meta.current_page + 1
        : undefined,
  });

  const statusMutation = useMutation({
    mutationFn: ({ id, status }: { id: number; status: 'active' | 'suspended' }) =>
      updateMerchantCustomerStatusApi(id, status),
    onSuccess: (updated) => {
      void queryClient.invalidateQueries({ queryKey: ['merchant', 'customers'] });
      showToast(
        updated.status === 'active' ? 'تم تفعيل حساب العميل' : 'تم إيقاف حساب العميل',
        'info',
      );
    },
    onError: (err) => showToast(extractErrorMessage(err, 'تعذر تغيير الحالة.'), 'error'),
  });

  const customers = useMemo(
    () => customersQuery.data?.pages.flatMap((p) => p.data) ?? [],
    [customersQuery.data],
  );

  const renderCustomer = ({ item }: { item: CustomerListItem }) => (
    <View className="mb-3 rounded-xl border border-outline-subtle bg-surface-card p-4 gap-2.5">
      <Pressable
        onPress={() => router.push(`/(merchant)/customer/${item.id}`)}
        className="flex-row items-center justify-between gap-2"
      >
        <AppBadge
          label={item.status === 'active' ? 'نشط' : 'موقوف'}
          tone={item.status === 'active' ? 'success' : 'danger'}
        />
        <View className="items-end flex-1">
          <Text className="font-headline text-sm text-on-surface">{item.name}</Text>
          <Text className="font-body text-xs text-on-surface-muted">
            {item.phone || item.email || '—'}
          </Text>
        </View>
      </Pressable>

      <View className="flex-row items-center justify-between border-t border-outline-subtle pt-2.5 gap-2">
        <View className="flex-row gap-2">
          <AppButton
            label={item.status === 'active' ? 'إيقاف الحساب' : 'تفعيل الحساب'}
            size="sm"
            variant={item.status === 'active' ? 'outline' : 'primary'}
            loading={statusMutation.isPending}
            onPress={() =>
              statusMutation.mutate({
                id: item.id,
                status: item.status === 'active' ? 'suspended' : 'active',
              })
            }
          />
          <AppButton
            label="بروفايل العميل"
            size="sm"
            variant="secondary"
            onPress={() => router.push(`/(merchant)/customer/${item.id}`)}
          />
        </View>
        <Text className="font-body text-xs text-on-surface-subtle">
          {formatNumber(item.orders_count)} طلب • {formatCurrency(item.total_spent)}
        </Text>
      </View>
    </View>
  );

  return (
    <SafeAreaView className="flex-1 bg-surface" edges={['bottom']}>
      <ScreenHeader
        title="عملاء المتجر"
        subtitle="إدارة حسابات العملاء المسجلين"
        onBack={() =>
          router.canGoBack() ? router.back() : router.replace('/(merchant)/(tabs)/more')
        }
      />

      <View className="px-4 pt-3 pb-2">
        <AppInput
          placeholder="ابحث باسم العميل أو رقم الهاتف..."
          value={search}
          onChangeText={setSearch}
          leadingIcon={<Search size={18} color={palette.onSurfaceSubtle} />}
        />
      </View>

      {customersQuery.isLoading ? (
        <View className="p-4 gap-3">
          <SkeletonBox className="h-24 rounded-xl" />
          <SkeletonBox className="h-24 rounded-xl" />
        </View>
      ) : customersQuery.isError ? (
        <View className="p-4">
          <ErrorState
            description={extractErrorMessage(customersQuery.error)}
            onAction={() => void customersQuery.refetch()}
          />
        </View>
      ) : (
        <FlatList
          data={customers}
          keyExtractor={(item) => String(item.id)}
          renderItem={renderCustomer}
          contentContainerStyle={{ paddingHorizontal: 16, paddingBottom: 40, paddingTop: 6 }}
          onEndReached={() => {
            if (customersQuery.hasNextPage && !customersQuery.isFetchingNextPage) {
              void customersQuery.fetchNextPage();
            }
          }}
          onEndReachedThreshold={0.4}
          refreshControl={
            <RefreshControl
              refreshing={customersQuery.isRefetching}
              onRefresh={() => void customersQuery.refetch()}
              tintColor={palette.primary}
            />
          }
          ListEmptyComponent={<EmptyState title="لا يوجد عملاء بعد" />}
          ListFooterComponent={
            customersQuery.isFetchingNextPage ? (
              <ActivityIndicator className="py-4" color={palette.primary} />
            ) : undefined
          }
        />
      )}
    </SafeAreaView>
  );
}
