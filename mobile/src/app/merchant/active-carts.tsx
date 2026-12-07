import { useInfiniteQuery } from '@tanstack/react-query';
import { useRouter } from 'expo-router';
import { ChevronDown, ChevronUp, MapPin, User } from 'lucide-react-native';
import { useMemo, useState } from 'react';
import {
  ActivityIndicator,
  FlatList,
  Pressable,
  RefreshControl,
  Text,
  View,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { fetchMerchantActiveCartsApi } from '@/api/managementApi';
import {
  CustomerContactActions,
  OrderOrCartItemCard,
} from '@/components/management/CustomerActionRow';
import { AppButton } from '@/components/ui/AppButton';
import { ScreenHeader } from '@/components/ui/ScreenHeader';
import { EmptyState, ErrorState, SkeletonBox } from '@/components/ui/StateViews';
import { extractErrorMessage } from '@/lib/api';
import { formatCurrency, formatDateTime, formatNumber } from '@/lib/format';
import { queryKeys } from '@/lib/queryKeys';
import { useSessionStore } from '@/stores/sessionStore';
import { useBrandTheme } from '@/theme/BrandThemeProvider';
import type { ActiveCart } from '@/types/storefront';

export default function MerchantActiveCartsScreen() {
  const router = useRouter();
  const palette = useBrandTheme();
  const user = useSessionStore((s) => s.user);
  const tenantId = user?.tenant?.id ?? null;

  const [expandedCartId, setExpandedCartId] = useState<number | null>(null);

  const cartsQuery = useInfiniteQuery({
    queryKey: queryKeys.merchant.activeCarts(tenantId),
    initialPageParam: 1,
    queryFn: ({ pageParam }) => fetchMerchantActiveCartsApi({ page: pageParam }),
    getNextPageParam: (last) =>
      last.meta && last.meta.current_page < last.meta.last_page
        ? last.meta.current_page + 1
        : undefined,
  });

  const carts = useMemo(
    () => cartsQuery.data?.pages.flatMap((p) => p.data) ?? [],
    [cartsQuery.data],
  );

  const renderCart = ({ item }: { item: ActiveCart }) => {
    const isExpanded = expandedCartId === item.id;
    const customer = item.customer;
    const addr = customer?.default_address ?? null;
    const addressText = addr
      ? [addr.area, addr.street, addr.landmark].filter(Boolean).join(' - ')
      : null;

    return (
      <View className="mb-3 rounded-xl border border-outline-subtle bg-surface-card overflow-hidden">
        <Pressable
          onPress={() => setExpandedCartId(isExpanded ? null : item.id)}
          className="p-4 gap-1.5"
        >
          <View className="flex-row items-center justify-between gap-2">
            <View className="flex-row items-center gap-2">
              {isExpanded ? (
                <ChevronUp size={18} color={palette.primary} />
              ) : (
                <ChevronDown size={18} color={palette.onSurfaceSubtle} />
              )}
              <Text className="font-headline text-sm text-primary">
                {formatCurrency(item.subtotal)}
              </Text>
            </View>
            <Text className="font-headline text-sm text-on-surface">
              {customer?.name ?? 'عميل'}
            </Text>
          </View>
          <Text className="font-body text-xs text-on-surface-muted text-right">
            {customer?.phone ? `${customer.phone} • ` : ''}
            {formatNumber(item.items_count)} منتج في السلة
          </Text>
          {item.last_activity_at ? (
            <Text className="font-body text-[11px] text-on-surface-subtle text-right">
              آخر تحديث: {formatDateTime(item.last_activity_at)}
            </Text>
          ) : null}
        </Pressable>

        {isExpanded ? (
          <View className="border-t border-outline-subtle bg-surface p-3.5 gap-3">
            {item.items && item.items.length > 0 ? (
              <View className="gap-2">
                {item.items.map((entry) => (
                  <OrderOrCartItemCard
                    key={entry.id}
                    name={entry.name}
                    variantLabel={entry.variant_label}
                    imageUrl={entry.image_url}
                    storeLogoUri={item.tenant_logo_url ?? null}
                    quantity={entry.quantity}
                    unitPrice={entry.unit_price}
                    lineTotal={entry.line_total}
                  />
                ))}
              </View>
            ) : (
              <Text className="font-body text-xs text-on-surface-subtle text-right">
                لا توجد تفاصيل منتجات محفوظة.
              </Text>
            )}

            {addressText ? (
              <View className="flex-row items-center justify-end gap-1.5 pt-1">
                <Text className="font-body text-xs text-on-surface-muted text-right flex-1">
                  {addressText}
                </Text>
                <MapPin size={14} color={palette.primary} />
              </View>
            ) : null}

            <CustomerContactActions
              phone={customer?.phone}
              latitude={addr?.latitude ?? null}
              longitude={addr?.longitude ?? null}
              addressText={addressText}
            />

            {customer?.id ? (
              <AppButton
                label="عرض بروفايل العميل"
                size="sm"
                variant="outline"
                icon={<User size={14} color={palette.primary} />}
                onPress={() => router.push(`/merchant/customer/${customer.id}`)}
                fullWidth
              />
            ) : null}
          </View>
        ) : null}
      </View>
    );
  };

  return (
    <SafeAreaView className="flex-1 bg-surface" edges={['bottom']}>
      <ScreenHeader
        title="السلال النشطة"
        subtitle="اضغط على أي سلة لعرض منتجاتها والتواصل مع العميل"
        onBack={() =>
          router.canGoBack() ? router.back() : router.replace('/merchant/more')
        }
      />
      {cartsQuery.isLoading ? (
        <View className="p-4 gap-3">
          <SkeletonBox className="h-24 rounded-xl" />
          <SkeletonBox className="h-24 rounded-xl" />
        </View>
      ) : cartsQuery.isError ? (
        <View className="p-4">
          <ErrorState
            description={extractErrorMessage(cartsQuery.error)}
            onAction={() => void cartsQuery.refetch()}
          />
        </View>
      ) : (
        <FlatList
          data={carts}
          keyExtractor={(item) => String(item.id)}
          renderItem={renderCart}
          contentContainerStyle={{ padding: 16, paddingBottom: 40 }}
          onEndReached={() => {
            if (cartsQuery.hasNextPage && !cartsQuery.isFetchingNextPage) {
              void cartsQuery.fetchNextPage();
            }
          }}
          onEndReachedThreshold={0.4}
          refreshControl={
            <RefreshControl
              refreshing={cartsQuery.isRefetching}
              onRefresh={() => void cartsQuery.refetch()}
              tintColor={palette.primary}
            />
          }
          ListEmptyComponent={<EmptyState title="لا توجد سلال نشطة" />}
          ListFooterComponent={
            cartsQuery.isFetchingNextPage ? (
              <ActivityIndicator className="py-4" color={palette.primary} />
            ) : undefined
          }
        />
      )}
    </SafeAreaView>
  );
}
