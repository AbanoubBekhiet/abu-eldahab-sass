import { FlashList } from '@shopify/flash-list';
import { useQuery } from '@tanstack/react-query';
import { Image } from 'expo-image';
import { useRouter } from 'expo-router';
import { Bell, LayoutGrid, MapPin, Search, Store, X } from 'lucide-react-native';
import { useMemo, useState } from 'react';
import {
  Pressable,
  RefreshControl,
  ScrollView,
  Text,
  TextInput,
  View,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import {
  fetchCategories,
  fetchNotifications,
  fetchProducts,
} from '@/api/storefrontApi';
import { ProductCard } from '@/components/ui/ProductCard';
import { EmptyState, ErrorState, ProductGridSkeleton } from '@/components/ui/StateViews';
import { useCartActions } from '@/hooks/useCartActions';
import { useSessionSync } from '@/hooks/useSessionSync';
import { formatNumber } from '@/lib/format';
import { queryKeys } from '@/lib/queryKeys';
import { useSessionStore } from '@/stores/sessionStore';
import { useBrandTheme } from '@/theme/BrandThemeProvider';
import type { CategoryItem, ProductItem } from '@/types/storefront';

export default function HomeScreen() {
  const router = useRouter();
  const palette = useBrandTheme();
  const tenantSlug = useSessionStore((s) => s.tenantSlug);
  const tenantConfig = useSessionStore((s) => s.tenantConfig);
  const token = useSessionStore((s) => s.token);
  const [searchText, setSearchText] = useState('');
  const { configQuery } = useSessionSync();
  const { addItemToCart, busyKey } = useCartActions();

  const categoriesQuery = useQuery({
    queryKey: queryKeys.categories(tenantSlug),
    queryFn: fetchCategories,
    enabled: Boolean(tenantSlug),
  });

  const featuredQuery = useQuery({
    queryKey: queryKeys.products(tenantSlug, { featured: true }),
    queryFn: () => fetchProducts({ featured: true }),
    enabled: Boolean(tenantSlug),
  });

  const latestQuery = useQuery({
    queryKey: queryKeys.products(tenantSlug, { sort: 'newest' }),
    queryFn: () => fetchProducts({ sort: 'newest' }),
    enabled: Boolean(tenantSlug),
  });

  const normalizedSearch = searchText.trim();
  const searchQuery = useQuery({
    queryKey: queryKeys.products(tenantSlug, { search: normalizedSearch }),
    queryFn: () => fetchProducts({ search: normalizedSearch }),
    enabled: Boolean(tenantSlug) && normalizedSearch.length >= 2,
  });

  const notificationsQuery = useQuery({
    queryKey: queryKeys.notifications(tenantSlug),
    queryFn: fetchNotifications,
    enabled: Boolean(tenantSlug) && Boolean(token),
  });

  const unreadCount = notificationsQuery.data?.unread_count ?? 0;
  const currency = tenantConfig?.currency ?? 'ج.م';

  const topCategories = useMemo<CategoryItem[]>(
    () => categoriesQuery.data ?? [],
    [categoriesQuery.data],
  );

  const featuredProducts = featuredQuery.data?.data ?? [];
  const latestProducts = latestQuery.data?.data ?? [];
  const searchResults = searchQuery.data?.data ?? [];

  const isRefreshing =
    configQuery.isRefetching ||
    categoriesQuery.isRefetching ||
    featuredQuery.isRefetching ||
    latestQuery.isRefetching;

  const onRefresh = () => {
    void Promise.all([
      configQuery.refetch(),
      categoriesQuery.refetch(),
      featuredQuery.refetch(),
      latestQuery.refetch(),
      token ? notificationsQuery.refetch() : Promise.resolve(),
    ]);
  };

  const handleQuickAdd = (product: ProductItem) => {
    const defaultVariant =
      product.variants?.find((v) => v.is_default && v.is_active) ??
      product.variants?.find((v) => v.is_active) ??
      null;
    const price = defaultVariant ? Number(defaultVariant.price) : Number(product.price);
    void addItemToCart({
      product_id: product.id,
      product_variant_id: defaultVariant?.id ?? null,
      name: product.name,
      variant_label: defaultVariant?.label ?? null,
      image_url: product.images[0]?.thumb_url ?? product.images[0]?.url ?? null,
      unit_price: price,
      quantity: 1,
    });
  };

  const isLoadingHome =
    categoriesQuery.isLoading || featuredQuery.isLoading || latestQuery.isLoading;
  const hasHomeError =
    (categoriesQuery.isError && latestQuery.isError) || configQuery.isError;

  const renderProductRows = (products: ProductItem[]) => {
    const pairs: ProductItem[][] = [];
    for (let i = 0; i < products.length; i += 2) {
      pairs.push(products.slice(i, i + 2));
    }
    return (
      <View className="gap-3">
        {pairs.map((pair, idx) => (
          <View key={pair.map((p) => p.id).join('-') || idx} className="flex-row gap-3">
            {pair.map((product) => (
              <ProductCard
                key={product.id}
                product={product}
                currency={currency}
                onPress={() => router.push(`/product/${product.id}`)}
                onQuickAdd={() => handleQuickAdd(product)}
                adding={busyKey?.startsWith(`${product.id}:`) ?? false}
              />
            ))}
            {pair.length === 1 ? <View className="flex-1" /> : null}
          </View>
        ))}
      </View>
    );
  };

  return (
    <SafeAreaView className="flex-1 bg-surface" edges={['top']}>
      {/* Top Merchant Header */}
      <View className="border-b border-outline-subtle bg-surface-card px-4 pb-3 pt-2">
        <View className="flex-row items-center justify-between gap-3">
          <View className="flex-1 flex-row items-center gap-2.5">
            {tenantConfig?.logo_thumb_url || tenantConfig?.logo_url ? (
              <Image
                source={{ uri: tenantConfig.logo_thumb_url ?? tenantConfig.logo_url ?? undefined }}
                contentFit="cover"
                className="h-11 w-11 rounded-xl border border-outline-subtle bg-ice-surface"
                accessibilityLabel={tenantConfig.app_name}
              />
            ) : (
              <View className="h-11 w-11 items-center justify-center rounded-xl bg-primary">
                <Store size={20} color={palette.onPrimary} />
              </View>
            )}
            <View className="flex-1">
              <Text className="font-headline text-base text-on-surface text-right" numberOfLines={1}>
                {tenantConfig?.app_name ?? 'المتجر'}
              </Text>
              <View className="flex-row items-center justify-end gap-1">
                <Text
                  className="font-body text-xs text-on-surface-muted text-right"
                  numberOfLines={1}
                >
                  {tenantConfig?.contact.delivery_area ||
                    tenantConfig?.contact.address ||
                    'توصيل سريع للمنزل'}
                </Text>
                <MapPin size={12} color={palette.primary} />
              </View>
            </View>
          </View>

          <Pressable
            onPress={() => router.push('/notifications')}
            accessibilityRole="button"
            accessibilityLabel="الإشعارات"
            className="relative h-[44px] w-[44px] items-center justify-center rounded-full border border-outline-subtle bg-ice-surface"
          >
            <Bell size={20} color={palette.primary} />
            {unreadCount > 0 ? (
              <View className="absolute -left-1 -top-1 min-w-[18px] items-center justify-center rounded-full bg-error px-1 py-0.5">
                <Text className="font-label text-[10px] leading-none text-on-error">
                  {formatNumber(unreadCount)}
                </Text>
              </View>
            ) : null}
          </Pressable>
        </View>

        {/* Inline Search Bar */}
        <View className="mt-3 min-h-[46px] flex-row items-center gap-2 rounded-lg border border-outline-subtle bg-surface px-3">
          <Search size={18} color={palette.onSurfaceSubtle} />
          <TextInput
            value={searchText}
            onChangeText={setSearchText}
            placeholder="ابحث عن منتج..."
            placeholderTextColor={palette.onSurfaceSubtle}
            textAlign="right"
            returnKeyType="search"
            className="min-h-[44px] flex-1 font-body text-sm text-on-surface"
            style={{ writingDirection: 'rtl' }}
          />
          {searchText.length > 0 ? (
            <Pressable
              onPress={() => setSearchText('')}
              accessibilityRole="button"
              accessibilityLabel="مسح البحث"
              className="h-9 w-9 items-center justify-center rounded-full"
            >
              <X size={16} color={palette.onSurfaceSubtle} />
            </Pressable>
          ) : null}
        </View>
      </View>

      <ScrollView
        contentContainerClassName="gap-5 px-4 py-4 pb-8"
        refreshControl={
          <RefreshControl
            refreshing={isRefreshing}
            onRefresh={onRefresh}
            tintColor={palette.primary}
          />
        }
      >
        {hasHomeError ? (
          <ErrorState onAction={onRefresh} />
        ) : normalizedSearch.length >= 2 ? (
          <View className="gap-3">
            <Text className="font-headline text-base text-on-surface text-right">
              نتائج البحث عن &quot;{normalizedSearch}&quot;
            </Text>
            {searchQuery.isLoading ? (
              <ProductGridSkeleton count={4} />
            ) : searchQuery.isError ? (
              <ErrorState onAction={() => void searchQuery.refetch()} />
            ) : searchResults.length === 0 ? (
              <EmptyState
                title="لا توجد منتجات مطابقة"
                description="جرب البحث بكلمات مختلفة أو تصفح الأقسام."
                actionLabel="تصفح الأقسام"
                onAction={() => router.push('/(tabs)/categories')}
              />
            ) : (
              renderProductRows(searchResults)
            )}
          </View>
        ) : isLoadingHome ? (
          <ProductGridSkeleton count={6} />
        ) : (
          <>
            {/* Horizontal Categories Strip */}
            {topCategories.length > 0 ? (
              <View className="gap-2.5">
                <View className="flex-row items-center justify-between">
                  <Pressable
                    onPress={() => router.push('/(tabs)/categories')}
                    accessibilityRole="button"
                    className="min-h-[44px] justify-center px-1"
                  >
                    <Text className="font-label text-xs text-primary">عرض الكل</Text>
                  </Pressable>
                  <Text className="font-headline text-base text-on-surface">الأقسام</Text>
                </View>

                <View className="h-[104px]">
                  <FlashList
                    horizontal
                    showsHorizontalScrollIndicator={false}
                    data={topCategories}
                    keyExtractor={(item) => String(item.id)}
                    ItemSeparatorComponent={() => <View className="w-2.5" />}
                    renderItem={({ item }) => (
                      <Pressable
                        onPress={() =>
                          router.push({
                            pathname: '/(tabs)/categories',
                            params: { categoryId: String(item.id) },
                          })
                        }
                        accessibilityRole="button"
                        accessibilityLabel={item.name}
                        className="w-[82px] items-center gap-1.5"
                      >
                        <View className="h-16 w-16 items-center justify-center overflow-hidden rounded-2xl border border-outline-subtle bg-ice-surface">
                          {item.image_thumb_url || item.image_url ? (
                            <Image
                              source={{ uri: item.image_thumb_url ?? item.image_url ?? undefined }}
                              contentFit="cover"
                              className="h-full w-full"
                            />
                          ) : (
                            <LayoutGrid size={22} color={palette.primary} />
                          )}
                        </View>
                        <Text
                          className="font-title text-xs text-on-surface text-center"
                          numberOfLines={1}
                        >
                          {item.name}
                        </Text>
                      </Pressable>
                    )}
                  />
                </View>
              </View>
            ) : null}

            {/* Featured Products */}
            {featuredProducts.length > 0 ? (
              <View className="gap-3">
                <View className="flex-row items-center justify-between">
                  <Pressable
                    onPress={() => router.push('/(tabs)/categories')}
                    accessibilityRole="button"
                    className="min-h-[44px] justify-center px-1"
                  >
                    <Text className="font-label text-xs text-primary">المزيد</Text>
                  </Pressable>
                  <Text className="font-headline text-base text-on-surface">منتجات مميزة</Text>
                </View>
                {renderProductRows(featuredProducts.slice(0, 6))}
              </View>
            ) : null}

            {/* Latest Products */}
            <View className="gap-3">
              <Text className="font-headline text-base text-on-surface text-right">
                وصل حديثاً
              </Text>
              {latestProducts.length === 0 ? (
                <EmptyState
                  title="لا توجد منتجات بعد"
                  description="لم يقم التاجر بإضافة منتجات متاحة حالياً."
                />
              ) : (
                renderProductRows(latestProducts)
              )}
            </View>
          </>
        )}
      </ScrollView>
    </SafeAreaView>
  );
}
