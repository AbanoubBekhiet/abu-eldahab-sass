import { useQuery } from '@tanstack/react-query';
import { useRouter } from 'expo-router';
import { Search, Store } from 'lucide-react-native';
import { useEffect, useMemo, useState } from 'react';
import {
  KeyboardAvoidingView,
  Platform,
  Pressable,
  RefreshControl,
  ScrollView,
  Text,
  View,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { fetchPublicStores } from '@/api/storefrontApi';
import { AppImage } from '@/components/ui/AppImage';
import { AppInput } from '@/components/ui/AppInput';
import { ScreenHeader } from '@/components/ui/ScreenHeader';
import { EmptyState, ErrorState, SkeletonBox } from '@/components/ui/StateViews';
import { API_BASE_URL, extractErrorMessage } from '@/lib/api';
import { queryKeys } from '@/lib/queryKeys';
import { useSessionStore } from '@/stores/sessionStore';
import { useToastStore } from '@/stores/toastStore';
import { useBrandTheme } from '@/theme/BrandThemeProvider';
import type { TenantConfig } from '@/types/storefront';

export default function StoreEntryScreen() {
  const router = useRouter();
  const palette = useBrandTheme();
  const setTenantSlug = useSessionStore((s) => s.setTenantSlug);
  const setTenantConfig = useSessionStore((s) => s.setTenantConfig);
  const clearTenantSuspended = useSessionStore((s) => s.clearTenantSuspended);
  const showToast = useToastStore((s) => s.showToast);
  const [searchQuery, setSearchQuery] = useState('');

  useEffect(() => {
    clearTenantSuspended();
  }, [clearTenantSuspended]);

  const storesQuery = useQuery({
    queryKey: queryKeys.publicStores,
    queryFn: fetchPublicStores,
    staleTime: 60_000,
  });

  const handleSelectStore = (config: TenantConfig) => {
    setTenantSlug(config.slug);
    setTenantConfig(config);
    showToast(`تم اختيار متجر ${config.app_name}`, 'success');
    router.replace('/(auth)/register');
  };

  const filteredStores = useMemo(() => {
    const stores = storesQuery.data ?? [];
    const term = searchQuery.trim().toLowerCase();
    if (!term) return stores;
    return stores.filter((store) => store.app_name.toLowerCase().includes(term));
  }, [storesQuery.data, searchQuery]);

  return (
    <SafeAreaView className="flex-1 bg-surface" edges={['bottom']}>
      <ScreenHeader
        title="اختيار المتجر"
        subtitle="اختر المتجر الذي ترغب في التسجيل به"
        onBack={() => router.replace('/(auth)/login')}
      />
      <KeyboardAvoidingView
        behavior={Platform.OS === 'ios' ? 'padding' : undefined}
        className="flex-1"
      >
        <ScrollView
          contentContainerClassName="px-4 py-6 pb-10"
          keyboardShouldPersistTaps="handled"
          refreshControl={
            <RefreshControl
              refreshing={storesQuery.isRefetching}
              onRefresh={() => void storesQuery.refetch()}
              tintColor={palette.primary}
            />
          }
        >
          <View className="mx-auto w-full max-w-[460px] gap-5">
            <View className="items-center gap-2">
              <View className="h-14 w-14 items-center justify-center rounded-2xl bg-primary">
                <Store size={28} color={palette.onPrimary} strokeWidth={2} />
              </View>
              <Text className="font-headline text-xl text-on-surface text-center">
                اختر متجرك للتسجيل
              </Text>
              <Text className="font-body text-sm leading-6 text-on-surface-muted text-center">
                تختار متجرك لأول مرة فقط عند إنشاء الحساب، وسيتم حفظه تلقائياً لحسابك.
              </Text>
            </View>

            <AppInput
              placeholder="ابحث باسم المتجر..."
              value={searchQuery}
              onChangeText={setSearchQuery}
              leadingIcon={<Search size={18} color={palette.onSurfaceSubtle} />}
            />

            <View className="gap-3">
              {storesQuery.isLoading ? (
                <View className="flex-row flex-wrap gap-3">
                  {[1, 2, 3, 4].map((idx) => (
                    <View
                      key={idx}
                      className="w-[48%] items-center gap-2.5 rounded-xl border border-outline-subtle bg-surface-card p-4"
                    >
                      <SkeletonBox className="h-16 w-16 rounded-2xl" />
                      <SkeletonBox className="h-4 w-24" />
                    </View>
                  ))}
                </View>
              ) : storesQuery.isError ? (
                <ErrorState
                  title="تعذر تحميل المتاجر"
                  description={`${extractErrorMessage(storesQuery.error, 'تأكد من تشغيل الخادم واتصال الشبكة.')}\n(${API_BASE_URL})`}
                  onAction={() => void storesQuery.refetch()}
                />
              ) : filteredStores.length === 0 ? (
                <EmptyState
                  title={
                    searchQuery.trim()
                      ? 'لا يوجد متجر مطابق للبحث'
                      : 'لا توجد متاجر متاحة حالياً'
                  }
                  description={
                    searchQuery.trim()
                      ? 'جرّب البحث باسم مختلف.'
                      : 'تأكد من توفر متاجر نشطة على المنصة.'
                  }
                />
              ) : (
                <View className="flex-row flex-wrap gap-3">
                  {filteredStores.map((store) => (
                    <Pressable
                      key={store.id}
                      onPress={() => handleSelectStore(store)}
                      accessibilityRole="button"
                      accessibilityLabel={`اختيار ${store.app_name}`}
                      className="w-[48%] min-h-[126px] items-center justify-center gap-2.5 rounded-xl border border-outline-subtle bg-surface-card p-3.5"
                    >
                      <View
                        style={{ backgroundColor: store.colors.primary }}
                        className="h-16 w-16 items-center justify-center overflow-hidden rounded-2xl border border-outline-subtle"
                      >
                        <AppImage
                          uri={store.logo_thumb_url ?? store.logo_url}
                          fallback={<Store size={28} color={palette.onPrimary} />}
                        />
                      </View>
                      <Text
                        className="font-headline text-sm text-on-surface text-center"
                        numberOfLines={2}
                      >
                        {store.app_name}
                      </Text>
                    </Pressable>
                  ))}
                </View>
              )}
            </View>
          </View>
        </ScrollView>
      </KeyboardAvoidingView>
    </SafeAreaView>
  );
}
