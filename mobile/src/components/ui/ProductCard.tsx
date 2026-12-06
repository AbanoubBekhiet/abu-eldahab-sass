import { Image } from 'expo-image';
import { Plus, ShoppingBag } from 'lucide-react-native';
import { Pressable, Text, View } from 'react-native';
import { formatCurrency } from '@/lib/format';
import { useBrandTheme } from '@/theme/BrandThemeProvider';
import type { ProductItem } from '@/types/storefront';

interface ProductCardProps {
  product: ProductItem;
  currency?: string;
  onPress: () => void;
  onQuickAdd: () => void;
  adding?: boolean;
}

export function ProductCard({
  product,
  currency = 'ج.م',
  onPress,
  onQuickAdd,
  adding = false,
}: ProductCardProps) {
  const palette = useBrandTheme();
  const primaryImage = product.images[0]?.medium_url ?? product.images[0]?.url ?? null;
  const isOutOfStock = product.status === 'out_of_stock' || product.stock_quantity <= 0;
  const hasDiscount =
    product.compare_at_price !== null && product.compare_at_price > product.price;

  return (
    <Pressable
      onPress={onPress}
      accessibilityRole="button"
      accessibilityLabel={product.name}
      className="flex-1 overflow-hidden rounded-lg border border-outline-subtle bg-surface-card p-2.5"
    >
      <View className="relative aspect-square w-full items-center justify-center overflow-hidden rounded-md bg-surface-subtle">
        {primaryImage ? (
          <Image
            source={{ uri: primaryImage }}
            contentFit="cover"
            transition={150}
            className="h-full w-full"
            accessibilityLabel={product.name}
          />
        ) : (
          <ShoppingBag size={32} color={palette.onSurfaceSubtle} strokeWidth={1.6} />
        )}

        {hasDiscount ? (
          <View className="absolute right-1.5 top-1.5 rounded-full bg-error px-2 py-0.5">
            <Text className="font-label text-[10px] text-on-error">عرض</Text>
          </View>
        ) : null}

        {isOutOfStock ? (
          <View className="absolute inset-x-0 bottom-0 bg-error-container px-2 py-1">
            <Text className="text-center font-label text-[11px] text-on-error-container">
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

      <View className="mt-2 flex-row items-end justify-between gap-2">
        <View className="flex-1">
          <Text className="font-headline text-sm text-primary text-right">
            {formatCurrency(product.price, currency)}
          </Text>
          {hasDiscount && product.compare_at_price !== null ? (
            <Text className="font-body text-[11px] text-on-surface-subtle line-through text-right">
              {formatCurrency(product.compare_at_price, currency)}
            </Text>
          ) : null}
        </View>

        <Pressable
          onPress={onQuickAdd}
          disabled={isOutOfStock || adding}
          accessibilityRole="button"
          accessibilityLabel={`إضافة ${product.name} للسلة`}
          className={[
            'h-[44px] w-[44px] items-center justify-center rounded-full bg-primary',
            isOutOfStock || adding ? 'opacity-40' : '',
          ].join(' ')}
        >
          <Plus size={20} color={palette.onPrimary} strokeWidth={2.4} />
        </Pressable>
      </View>
    </Pressable>
  );
}
