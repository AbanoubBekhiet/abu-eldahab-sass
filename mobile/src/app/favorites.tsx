import { FlashList } from '@shopify/flash-list';
import { useQuery } from '@tanstack/react-query';
import { useRouter } from 'expo-router';
import { Heart } from 'lucide-react-native';
import { RefreshControl, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { fetchFavorites } from '@/api/storefrontApi';
import { ProductCard } from '@/components/ui/ProductCard';
import { ScreenHeader } from '@/components/ui/ScreenHeader';
import { EmptyState, ErrorState, ProductGridSkeleton } from '@/components/ui/StateViews';
import { queryKeys } from '@/lib/queryKeys';
import { useSessionStore } from '@/stores/sessionStore';
import { useBrandTheme } from '@/theme/BrandThemeProvider';

export default function FavoritesScreen() {
  const router = useRouter();
  const palette = useBrandTheme();
  const tenantSlug = useSessionStore((s) => s.tenantSlug);
  const token = useSessionStore((s) => s.token);
  const currency = useSessionStore((s) => s.tenantConfig?.currency) ?? 'ج.م';

  const favoritesQuery = useQuery({
    queryKey: queryKeys.favorites(tenantSlug),
    queryFn: fetchFavorites,
    enabled: Boolean(tenantSlug && token),
  });

  const products = favoritesQuery.data ?? [];

  return (
    <SafeAreaView className="flex-1 bg-surface" edges={['bottom']}>
      <ScreenHeader title="المفضلة" subtitle="المنتجات المحفوظة" />

      {!token ? (
        <View className="flex-1 justify-center p-4">
          <EmptyState
            title="سجّل دخولك لعرض المفضلة"
            description="احتفظ بمنتجاتك المفضلة للوصول إليها بسرعة."
            actionLabel="تسجيل الدخول"
            onAction={() => router.push('/(auth)/login')}
            icon={<Heart size={26} color={palette.primary} />}
          />
        </View>
      ) : favoritesQuery.isLoading ? (
        <View className="p-4">
          <ProductGridSkeleton count={4} />
        </View>
      ) : favoritesQuery.isError ? (
        <View className="p-4">
          <ErrorState onAction={() => void favoritesQuery.refetch()} />
        </View>
      ) : (
        <FlashList
          data={products}
          numColumns={2}
          keyExtractor={(item) => String(item.id)}
          contentContainerStyle={{ padding: 16 }}
          refreshControl={
            <RefreshControl
              refreshing={favoritesQuery.isRefetching}
              onRefresh={() => void favoritesQuery.refetch()}
              tintColor={palette.primary}
            />
          }
          ListEmptyComponent={
            <EmptyState
              title="قائمة المفضلة فارغة"
              description="اضغط على أيقونة القلب داخل صفحة أي منتج لحفظه هنا."
              actionLabel="تصفح المنتجات"
              onAction={() => router.push('/(tabs)/categories')}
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
