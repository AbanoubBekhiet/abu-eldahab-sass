import { FlashList } from '@shopify/flash-list';
import { useInfiniteQuery, useQuery } from '@tanstack/react-query';
import { useLocalSearchParams, useRouter } from 'expo-router';
import { LayoutGrid } from 'lucide-react-native';
import { useMemo, useState } from 'react';
import {
  ActivityIndicator,
  Pressable,
  RefreshControl,
  ScrollView,
  Text,
  View,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { fetchCategories, fetchProducts } from '@/api/storefrontApi';
import { AppImage } from '@/components/ui/AppImage';
import { ProductCard } from '@/components/ui/ProductCard';
import { EmptyState, ErrorState, ProductGridSkeleton } from '@/components/ui/StateViews';
import { queryKeys } from '@/lib/queryKeys';
import { useSessionStore } from '@/stores/sessionStore';
import { useBrandTheme } from '@/theme/BrandThemeProvider';
import type { CategoryItem, ProductItem } from '@/types/storefront';

type SortOption = 'newest' | 'price_asc' | 'price_desc';

const SORT_LABELS: { key: SortOption; label: string }[] = [
  { key: 'newest', label: 'الأحدث' },
  { key: 'price_asc', label: 'الأقل سعراً' },
  { key: 'price_desc', label: 'الأعلى سعراً' },
];

export default function CategoriesScreen() {
  const router = useRouter();
  const { categoryId } = useLocalSearchParams<{ categoryId?: string }>();
  const palette = useBrandTheme();
  const tenantSlug = useSessionStore((s) => s.tenantSlug);
  const currency = useSessionStore((s) => s.tenantConfig?.currency) ?? 'ج.م';

  const paramParentId =
    categoryId && !Number.isNaN(Number(categoryId)) && Number(categoryId) > 0
      ? Number(categoryId)
      : null;
  const currentParamKey = categoryId ?? '';
  const [selection, setSelection] = useState<{
    paramKey: string;
    categoryId: number | null;
  } | null>(null);
  const selectedCategoryId =
    selection && selection.paramKey === currentParamKey ? selection.categoryId : paramParentId;
  const [sort, setSort] = useState<SortOption>('newest');

  const categoriesQuery = useQuery({
    queryKey: queryKeys.categories(tenantSlug),
    queryFn: fetchCategories,
    enabled: Boolean(tenantSlug),
  });

  const categories = useMemo<CategoryItem[]>(
    () => categoriesQuery.data ?? [],
    [categoriesQuery.data],
  );

  const activeCategory = useMemo(
    () => categories.find((cat) => cat.id === selectedCategoryId) ?? null,
    [categories, selectedCategoryId],
  );

  const effectiveCategoryId = selectedCategoryId ?? undefined;

  const productsQuery = useInfiniteQuery({
    queryKey: queryKeys.products(tenantSlug, {
      category_id: effectiveCategoryId ?? 'all',
      sort,
    }),
    queryFn: ({ pageParam }) =>
      fetchProducts({
        category_id: effectiveCategoryId,
        sort,
        cursor: pageParam ?? undefined,
      }),
    initialPageParam: null as string | null,
    getNextPageParam: (lastPage) => lastPage.meta.next_cursor ?? undefined,
    enabled: Boolean(tenantSlug),
  });

  const products = useMemo<ProductItem[]>(
    () => productsQuery.data?.pages.flatMap((page) => page.data) ?? [],
    [productsQuery.data],
  );

  const renderHeader = () => (
    <View className="gap-4 pb-4">
      {/* 3-Column Category Grid */}
      <View className="gap-2">
        <View className="flex-row items-center justify-between">
          {selectedCategoryId !== null ? (
            <Pressable
              onPress={() => setSelection({ paramKey: currentParamKey, categoryId: null })}
              accessibilityRole="button"
              className="min-h-[44px] justify-center px-2"
            >
              <Text className="font-label text-xs text-primary">كل الأقسام</Text>
            </Pressable>
          ) : (
            <View />
          )}
          <Text className="font-headline text-base text-on-surface">تصفح الأقسام</Text>
        </View>

        {categories.length > 0 ? (
          <View className="flex-row flex-wrap gap-2">
            {categories.map((cat) => {
              const selected = cat.id === selectedCategoryId;
              return (
                <Pressable
                  key={cat.id}
                  onPress={() =>
                    setSelection({
                      paramKey: currentParamKey,
                      categoryId: selected ? null : cat.id,
                    })
                  }
                  accessibilityRole="button"
                  accessibilityState={{ selected }}
                  className={[
                    'w-[31.5%] min-h-[88px] items-center justify-center gap-1.5 rounded-lg border p-2',
                    selected
                      ? 'border-2 border-primary bg-mint-surface'
                      : 'border-outline-subtle bg-surface-card',
                  ].join(' ')}
                >
                  <View className="h-11 w-11 items-center justify-center overflow-hidden rounded-xl bg-ice-surface">
                    <AppImage
                      uri={cat.image_thumb_url ?? cat.image_url}
                      fallbackToStoreLogo
                      fallback={<LayoutGrid size={18} color={palette.primary} />}
                    />
                  </View>
                  <Text
                    className={[
                      'text-center text-xs',
                      selected ? 'font-label text-on-mint-surface' : 'font-title text-on-surface',
                    ].join(' ')}
                    numberOfLines={1}
                  >
                    {cat.name}
                  </Text>
                </Pressable>
              );
            })}
          </View>
        ) : null}
      </View>

      {/* Sort Bar */}
      <View className="flex-row items-center justify-between gap-2">
        <View className="flex-row gap-1.5">
          {SORT_LABELS.map((option) => {
            const active = sort === option.key;
            return (
              <Pressable
                key={option.key}
                onPress={() => setSort(option.key)}
                accessibilityRole="button"
                accessibilityState={{ selected: active }}
                className={[
                  'min-h-[44px] items-center justify-center rounded-md border px-3',
                  active
                    ? 'border-primary bg-ice-surface'
                    : 'border-outline-subtle bg-surface-card',
                ].join(' ')}
              >
                <Text
                  className={[
                    'text-xs',
                    active ? 'font-label text-primary' : 'font-body text-on-surface-muted',
                  ].join(' ')}
                >
                  {option.label}
                </Text>
              </Pressable>
            );
          })}
        </View>

        <Text className="font-headline text-sm text-on-surface">
          {activeCategory ? activeCategory.name : 'كل المنتجات'}
        </Text>
      </View>
    </View>
  );

  return (
    <SafeAreaView className="flex-1 bg-surface" edges={['top']}>
      <View className="border-b border-outline-subtle bg-surface-card px-4 py-3">
        <Text className="font-headline text-lg text-on-surface text-right">الأقسام والمنتجات</Text>
      </View>

      {productsQuery.isLoading && products.length === 0 ? (
        <ScrollView contentContainerClassName="px-4 py-4">
          {renderHeader()}
          <ProductGridSkeleton count={6} />
        </ScrollView>
      ) : productsQuery.isError ? (
        <ScrollView contentContainerClassName="px-4 py-4">
          {renderHeader()}
          <ErrorState onAction={() => void productsQuery.refetch()} />
        </ScrollView>
      ) : (
        <FlashList
          data={products}
          numColumns={2}
          keyExtractor={(item) => String(item.id)}
          contentContainerStyle={{ paddingHorizontal: 16, paddingVertical: 14 }}
          ListHeaderComponent={renderHeader}
          ListEmptyComponent={
            <EmptyState
              title="لا توجد منتجات في هذا القسم"
              description="جرب اختيار قسم آخر أو عرض كل الأقسام."
              actionLabel="عرض كل المنتجات"
              onAction={() => setSelection({ paramKey: currentParamKey, categoryId: null })}
            />
          }
          ListFooterComponent={
            productsQuery.isFetchingNextPage ? (
              <View className="py-4">
                <ActivityIndicator size="small" color={palette.primary} />
              </View>
            ) : null
          }
          onEndReached={() => {
            if (productsQuery.hasNextPage && !productsQuery.isFetchingNextPage) {
              void productsQuery.fetchNextPage();
            }
          }}
          onEndReachedThreshold={0.4}
          refreshControl={
            <RefreshControl
              refreshing={productsQuery.isRefetching && !productsQuery.isFetchingNextPage}
              onRefresh={() => {
                void categoriesQuery.refetch();
                void productsQuery.refetch();
              }}
              tintColor={palette.primary}
            />
          }
          renderItem={({ item, index }) => (
            <View className={['mb-3 flex-1', index % 2 === 0 ? 'pl-1.5' : 'pr-1.5'].join(' ')}>
              <ProductCard
                product={item}
                currency={currency}
                onPress={() => router.push(`/product/${item.id}`)}
              />
            </View>
          )}
        />
      )}
    </SafeAreaView>
  );
}
