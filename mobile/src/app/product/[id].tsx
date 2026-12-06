import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useLocalSearchParams, useRouter } from 'expo-router';
import { Heart, ShoppingBag } from 'lucide-react-native';
import { useMemo, useState } from 'react';
import { Pressable, ScrollView, Text, useWindowDimensions, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import {
  addFavorite,
  fetchFavorites,
  fetchProduct,
  removeFavorite,
} from '@/api/storefrontApi';
import { AppBadge } from '@/components/ui/AppBadge';
import { AppButton } from '@/components/ui/AppButton';
import { AppImage } from '@/components/ui/AppImage';
import { QuantityStepper } from '@/components/ui/QuantityStepper';
import { ScreenHeader } from '@/components/ui/ScreenHeader';
import { ErrorState, SkeletonBox } from '@/components/ui/StateViews';
import { useCartActions } from '@/hooks/useCartActions';
import { extractErrorMessage } from '@/lib/api';
import { formatCurrency } from '@/lib/format';
import { queryKeys } from '@/lib/queryKeys';
import { useSessionStore } from '@/stores/sessionStore';
import { useToastStore } from '@/stores/toastStore';
import { useBrandTheme } from '@/theme/BrandThemeProvider';
import type { ProductVariantItem } from '@/types/storefront';

export default function ProductDetailScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const router = useRouter();
  const queryClient = useQueryClient();
  const { width } = useWindowDimensions();
  const palette = useBrandTheme();
  const tenantSlug = useSessionStore((s) => s.tenantSlug);
  const token = useSessionStore((s) => s.token);
  const currency = useSessionStore((s) => s.tenantConfig?.currency) ?? 'ج.م';
  const showToast = useToastStore((s) => s.showToast);
  const { addItemToCart } = useCartActions();

  const [selectedVariantId, setSelectedVariantId] = useState<number | null>(null);
  const [quantity, setQuantity] = useState(1);
  const [activeSlide, setActiveSlide] = useState(0);
  const [adding, setAdding] = useState(false);

  const productQuery = useQuery({
    queryKey: queryKeys.product(tenantSlug, id ?? ''),
    queryFn: () => fetchProduct(id ?? ''),
    enabled: Boolean(tenantSlug && id),
  });

  const favoritesQuery = useQuery({
    queryKey: queryKeys.favorites(tenantSlug),
    queryFn: fetchFavorites,
    enabled: Boolean(tenantSlug && token),
  });

  const product = productQuery.data;
  const activeVariants = useMemo<ProductVariantItem[]>(
    () => (product?.variants ?? []).filter((v) => v.is_active),
    [product?.variants],
  );

  const selectedVariant = useMemo(() => {
    if (activeVariants.length === 0) return null;
    return (
      activeVariants.find((v) => v.id === selectedVariantId) ??
      activeVariants.find((v) => v.is_default) ??
      activeVariants[0]
    );
  }, [activeVariants, selectedVariantId]);

  const isFavorite = useMemo(
    () => Boolean(favoritesQuery.data?.some((fav) => fav.id === product?.id)),
    [favoritesQuery.data, product?.id],
  );

  const toggleFavoriteMutation = useMutation({
    mutationFn: async () => {
      if (!product) return;
      if (isFavorite) {
        await removeFavorite(product.id);
      } else {
        await addFavorite(product.id);
      }
    },
    onSuccess: async () => {
      await queryClient.invalidateQueries({ queryKey: queryKeys.favorites(tenantSlug) });
      showToast(isFavorite ? 'تمت الإزالة من المفضلة' : 'تمت الإضافة للمفضلة', 'info');
    },
    onError: (err) => {
      showToast(extractErrorMessage(err), 'error');
    },
  });

  const handleToggleFavorite = () => {
    if (!token) {
      showToast('سجّل دخولك لحفظ المنتجات في المفضلة.', 'warning');
      router.push('/(auth)/login');
      return;
    }
    toggleFavoriteMutation.mutate();
  };

  const activePrice = selectedVariant
    ? Number(selectedVariant.price)
    : Number(product?.price ?? 0);
  const compareAtPrice = selectedVariant
    ? selectedVariant.compare_at_price
    : product?.compare_at_price ?? null;
  const activeStock = selectedVariant
    ? selectedVariant.stock_quantity
    : product?.stock_quantity ?? 0;
  const isOutOfStock = product?.status === 'out_of_stock' || activeStock <= 0;

  const handleAdd = async () => {
    if (!product || isOutOfStock) return;
    setAdding(true);
    try {
      await addItemToCart({
        product_id: product.id,
        product_variant_id: selectedVariant?.id ?? null,
        name: product.name,
        variant_label: selectedVariant?.label ?? null,
        image_url: product.images[0]?.thumb_url ?? product.images[0]?.url ?? null,
        unit_price: activePrice,
        quantity,
      });
    } finally {
      setAdding(false);
    }
  };

  const galleryWidth = Math.min(width, 480) - 32;

  return (
    <SafeAreaView className="flex-1 bg-surface" edges={['bottom']}>
      <ScreenHeader
        title={product?.name ?? 'تفاصيل المنتج'}
        rightAction={
          <Pressable
            onPress={handleToggleFavorite}
            disabled={toggleFavoriteMutation.isPending || !product}
            accessibilityRole="button"
            accessibilityLabel={isFavorite ? 'إزالة من المفضلة' : 'إضافة للمفضلة'}
            className="h-[44px] w-[44px] items-center justify-center rounded-full border border-outline-subtle bg-surface"
          >
            <Heart
              size={20}
              color={isFavorite ? palette.error : palette.onSurfaceMuted}
              fill={isFavorite ? palette.error : 'transparent'}
            />
          </Pressable>
        }
      />

      {productQuery.isLoading ? (
        <ScrollView contentContainerClassName="gap-4 p-4">
          <SkeletonBox className="aspect-square w-full rounded-xl" />
          <SkeletonBox className="h-6 w-24 rounded-full self-end" />
          <SkeletonBox className="h-7 w-3/4 self-end" />
          <SkeletonBox className="h-24 w-full rounded-xl" />
        </ScrollView>
      ) : productQuery.isError || !product ? (
        <View className="p-4">
          <ErrorState onAction={() => void productQuery.refetch()} />
        </View>
      ) : (
        <>
          <ScrollView contentContainerClassName="gap-4 px-4 py-4 pb-28">
            {/* Image Gallery */}
            <View className="overflow-hidden rounded-xl border border-outline-subtle bg-surface-card">
              {product.images.length > 0 ? (
                <>
                  <ScrollView
                    horizontal
                    pagingEnabled
                    showsHorizontalScrollIndicator={false}
                    onMomentumScrollEnd={(e) => {
                      const nextIndex = Math.round(
                        e.nativeEvent.contentOffset.x / Math.max(1, galleryWidth),
                      );
                      setActiveSlide(nextIndex);
                    }}
                  >
                    {product.images.map((img) => (
                      <View
                        key={img.id}
                        style={{ width: galleryWidth }}
                        className="aspect-square items-center justify-center overflow-hidden bg-surface-subtle"
                      >
                        <AppImage
                          uri={img.url || img.medium_url}
                          fallback={<ShoppingBag size={52} color={palette.onSurfaceSubtle} strokeWidth={1.5} />}
                        />
                      </View>
                    ))}
                  </ScrollView>
                  {product.images.length > 1 ? (
                    <View className="flex-row items-center justify-center gap-1.5 py-2.5">
                      {product.images.map((img, idx) => (
                        <View
                          key={img.id}
                          className={[
                            'h-2 rounded-full',
                            idx === activeSlide ? 'w-5 bg-primary' : 'w-2 bg-outline-subtle',
                          ].join(' ')}
                        />
                      ))}
                    </View>
                  ) : null}
                </>
              ) : (
                <View className="aspect-square items-center justify-center bg-surface-subtle">
                  <ShoppingBag size={52} color={palette.onSurfaceSubtle} strokeWidth={1.5} />
                </View>
              )}
            </View>

            {/* Title, Stock Badge & Price */}
            <View className="gap-2 rounded-xl border border-outline-subtle bg-surface-card p-4">
              <View className="flex-row items-center justify-between gap-2">
                <AppBadge
                  label={
                    isOutOfStock
                      ? 'نفدت الكمية'
                      : activeStock <= product.low_stock_threshold
                        ? 'كمية محدودة'
                        : 'متوفر في المخزون'
                  }
                  tone={
                    isOutOfStock
                      ? 'danger'
                      : activeStock <= product.low_stock_threshold
                        ? 'warning'
                        : 'success'
                  }
                />
                {product.category_name ? (
                  <Text className="font-body text-xs text-on-surface-muted">
                    {product.category_name}
                  </Text>
                ) : null}
              </View>

              <Text className="font-headline text-xl text-on-surface text-right">
                {product.name}
              </Text>

              <View className="flex-row items-baseline justify-end gap-2 pt-1">
                {compareAtPrice && compareAtPrice > activePrice ? (
                  <Text className="font-body text-sm text-on-surface-subtle line-through">
                    {formatCurrency(compareAtPrice, currency)}
                  </Text>
                ) : null}
                <Text className="font-headline text-xl text-primary">
                  {formatCurrency(activePrice, currency)}
                </Text>
              </View>
            </View>

            {/* Variants Grid */}
            {activeVariants.length > 0 ? (
              <View className="gap-2.5 rounded-xl border border-outline-subtle bg-surface-card p-4">
                <Text className="font-title text-sm text-on-surface text-right">
                  اختر الخيار / الحجم
                </Text>
                <View className="flex-row flex-wrap gap-2">
                  {activeVariants.map((variant) => {
                    const selected = variant.id === selectedVariant?.id;
                    const disabled = variant.stock_quantity <= 0;
                    return (
                      <Pressable
                        key={variant.id}
                        disabled={disabled}
                        onPress={() => setSelectedVariantId(variant.id)}
                        accessibilityRole="button"
                        accessibilityState={{ selected, disabled }}
                        className={[
                          'min-h-[48px] w-[31.5%] items-center justify-center rounded-md border px-2 py-2',
                          selected
                            ? 'border-2 border-primary bg-mint-surface'
                            : 'border-outline-subtle bg-surface',
                          disabled ? 'opacity-40' : '',
                        ].join(' ')}
                      >
                        <Text
                          className={[
                            'text-center text-xs',
                            selected ? 'font-label text-on-mint-surface' : 'font-title text-on-surface',
                          ].join(' ')}
                          numberOfLines={1}
                        >
                          {variant.label}
                        </Text>
                        <Text className="mt-0.5 font-body text-[11px] text-primary">
                          {formatCurrency(variant.price, currency)}
                        </Text>
                      </Pressable>
                    );
                  })}
                </View>
              </View>
            ) : null}

            {/* Description Card */}
            {product.description ? (
              <View className="gap-1.5 rounded-xl border border-outline-subtle bg-surface-card p-4">
                <Text className="font-title text-sm text-on-surface text-right">عن المنتج</Text>
                <Text className="font-body text-sm leading-6 text-on-surface-muted text-right">
                  {product.description}
                </Text>
              </View>
            ) : null}
          </ScrollView>

          {/* Sticky Bottom Footer */}
          <View className="border-t border-outline-subtle bg-surface-card px-4 py-3">
            <View className="flex-row items-center gap-3">
              <QuantityStepper
                quantity={quantity}
                max={Math.max(1, activeStock)}
                disabled={isOutOfStock || adding}
                onIncrement={() => setQuantity((q) => Math.min(Math.max(1, activeStock), q + 1))}
                onDecrement={() => setQuantity((q) => Math.max(1, q - 1))}
              />
              <View className="flex-1">
                <AppButton
                  label={
                    isOutOfStock
                      ? 'غير متوفر حالياً'
                      : `إضافة للسلة — ${formatCurrency(activePrice * quantity, currency)}`
                  }
                  onPress={() => void handleAdd()}
                  disabled={isOutOfStock}
                  loading={adding}
                  fullWidth
                />
              </View>
            </View>
          </View>
        </>
      )}
    </SafeAreaView>
  );
}
