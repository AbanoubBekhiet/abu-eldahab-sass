import { Heart, Minus, Plus, ShoppingBag, ShoppingCart } from 'lucide-react-native';
import { Pressable, Text, View } from 'react-native';
import { AppImage } from '@/components/ui/AppImage';
import { useCartActions } from '@/hooks/useCartActions';
import { useFavoriteToggle } from '@/hooks/useFavoriteToggle';
import { formatCurrency, formatNumber } from '@/lib/format';
import { makeCartItemKey, useCartStore } from '@/stores/cartStore';
import { useSessionStore } from '@/stores/sessionStore';
import { useToastStore } from '@/stores/toastStore';
import { useBrandTheme } from '@/theme/BrandThemeProvider';
import type { ProductItem } from '@/types/storefront';

const EMPTY_CART_ITEMS: never[] = [];

interface ProductCardProps {
  product: ProductItem;
  currency?: string;
  onPress: () => void;
}

export function ProductCard({
  product,
  currency = 'ج.م',
  onPress,
}: ProductCardProps) {
  const palette = useBrandTheme();
  const tenantSlug = useSessionStore((s) => s.tenantSlug) ?? '';
  const cartItems = useCartStore((s) => s.itemsByTenant[tenantSlug] ?? EMPTY_CART_ITEMS);
  const { addItemToCart, setItemQuantity } = useCartActions();
  const { isFavorite, isPending: isFavPending, toggleFavorite } = useFavoriteToggle(product);
  const showToast = useToastStore((s) => s.showToast);

  const defaultVariant =
    product.variants?.find((v) => v.is_default && v.is_active) ??
    product.variants?.find((v) => v.is_active) ??
    null;
  const activePrice = defaultVariant ? Number(defaultVariant.price) : Number(product.price);
  const compareAtPrice = defaultVariant
    ? defaultVariant.compare_at_price
    : product.compare_at_price;
  const activeStock = defaultVariant ? defaultVariant.stock_quantity : product.stock_quantity;
  const isOutOfStock = product.status === 'out_of_stock' || activeStock <= 0;
  const hasDiscount = compareAtPrice !== null && compareAtPrice > activePrice;

  const itemKey = makeCartItemKey(product.id, defaultVariant?.id ?? null);
  const cartItem = cartItems.find((entry) => entry.key === itemKey) ?? null;
  const cartQuantity = cartItem?.quantity ?? 0;

  const primaryImage = product.images[0]?.medium_url ?? product.images[0]?.url;

  const handleIncrement = () => {
    if (isOutOfStock) return;
    if (cartQuantity >= activeStock) {
      showToast(`الكمية المتاحة في المخزون هي ${formatNumber(activeStock)} فقط`, 'warning');
      return;
    }
    if (cartItem) {
      void setItemQuantity(cartItem, cartQuantity + 1);
      return;
    }
    void addItemToCart({
      product_id: product.id,
      product_variant_id: defaultVariant?.id ?? null,
      name: product.name,
      variant_label: defaultVariant?.label ?? null,
      image_url: product.images[0]?.thumb_url ?? product.images[0]?.url ?? null,
      unit_price: activePrice,
      quantity: 1,
    });
  };

  const handleDecrement = () => {
    if (!cartItem || cartQuantity <= 0) return;
    void setItemQuantity(cartItem, cartQuantity - 1);
  };

  return (
    <View className="flex-1 overflow-hidden rounded-lg border border-outline-subtle bg-surface-card p-2.5">
      <Pressable
        onPress={onPress}
        accessibilityRole="button"
        accessibilityLabel={product.name}
      >
        <View className="relative aspect-square w-full items-center justify-center overflow-hidden rounded-md bg-surface-subtle">
          <View className={['h-full w-full', isOutOfStock ? 'opacity-45' : ''].join(' ')}>
            <AppImage
              uri={primaryImage}
              fallbackToStoreLogo
              accessibilityLabel={product.name}
              fallback={<ShoppingBag size={32} color={palette.onSurfaceSubtle} strokeWidth={1.6} />}
            />
          </View>

          {hasDiscount && !isOutOfStock ? (
            <View className="absolute left-1.5 top-1.5 rounded-full bg-error px-2 py-0.5">
              <Text className="font-label text-[10px] text-on-error">عرض</Text>
            </View>
          ) : null}

          <Pressable
            onPress={(e) => {
              e.stopPropagation();
              toggleFavorite();
            }}
            disabled={isFavPending}
            accessibilityRole="button"
            accessibilityLabel={isFavorite ? 'إزالة من المفضلة' : 'إضافة للمفضلة'}
            hitSlop={6}
            className="absolute right-1.5 top-1.5 h-8 w-8 items-center justify-center rounded-full bg-white/90 shadow-sm"
          >
            <Heart
              size={17}
              color={isFavorite ? palette.error : palette.onSurfaceMuted}
              fill={isFavorite ? palette.error : 'transparent'}
            />
          </Pressable>

          {isOutOfStock ? (
            <View className="absolute inset-x-0 top-1/2 -translate-y-4 bg-error px-2 py-1.5">
              <Text className="text-center font-headline text-xs text-on-error">
                نفدت الكمية
              </Text>
            </View>
          ) : null}
        </View>

        <View className="mt-2.5 gap-1">
          <Text
            className="font-body text-xs text-on-surface-subtle text-right"
            numberOfLines={1}
          >
            {product.unit_label || 'قطعة'}
          </Text>
          <Text
            className="min-h-[38px] font-title text-sm leading-5 text-on-surface text-right"
            numberOfLines={2}
          >
            {product.name}
          </Text>
        </View>
      </Pressable>

      <View className="mt-2 gap-2">
        <View className="flex-row items-baseline justify-end gap-1.5">
          {hasDiscount && compareAtPrice !== null ? (
            <Text className="font-body text-[11px] text-on-surface-subtle line-through">
              {formatCurrency(compareAtPrice, currency)}
            </Text>
          ) : null}
          <Text className="font-headline text-sm text-primary">
            {formatCurrency(activePrice, currency)}
          </Text>
        </View>

        {/* Add-to-Cart button when not in cart; + / - stepper when in cart */}
        {isOutOfStock ? (
          <View className="min-h-[40px] items-center justify-center rounded-md bg-error-container px-2">
            <Text className="font-label text-xs text-on-error-container">غير متوفر حالياً</Text>
          </View>
        ) : cartQuantity <= 0 ? (
          <Pressable
            onPress={handleIncrement}
            accessibilityRole="button"
            accessibilityLabel={`إضافة ${product.name} للسلة`}
            className="min-h-[40px] flex-row items-center justify-center gap-1.5 rounded-full bg-primary px-3"
          >
            <Text className="font-label text-xs text-on-primary">إضافة للسلة</Text>
            <ShoppingCart size={15} color={palette.onPrimary} />
          </Pressable>
        ) : (
          <View className="flex-row items-center justify-between rounded-full border border-outline bg-surface px-1 py-0.5">
            <Pressable
              onPress={handleIncrement}
              accessibilityRole="button"
              accessibilityLabel={`زيادة كمية ${product.name}`}
              hitSlop={6}
              className="h-[36px] w-[36px] items-center justify-center rounded-full bg-primary"
            >
              <Plus size={16} color={palette.onPrimary} strokeWidth={2.5} />
            </Pressable>

            <Text className="min-w-[24px] text-center font-headline text-sm text-on-surface">
              {formatNumber(cartQuantity)}
            </Text>

            <Pressable
              onPress={handleDecrement}
              accessibilityRole="button"
              accessibilityLabel={`تقليل كمية ${product.name}`}
              hitSlop={6}
              className="h-[36px] w-[36px] items-center justify-center rounded-full border border-outline-subtle bg-surface-card"
            >
              <Minus size={16} color={palette.onSurface} strokeWidth={2.5} />
            </Pressable>
          </View>
        )}
      </View>
    </View>
  );
}
