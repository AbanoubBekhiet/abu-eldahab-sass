import { useInfiniteQuery, useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { Package, Pencil, Plus, Search, Trash2 } from 'lucide-react-native';
import { useMemo, useState } from 'react';
import {
  ActivityIndicator,
  FlatList,
  Modal,
  Pressable,
  RefreshControl,
  ScrollView,
  Switch,
  Text,
  View,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import {
  createMerchantProductApi,
  deleteMerchantProductApi,
  fetchMerchantCategoriesApi,
  fetchMerchantProductsApi,
  updateMerchantProductApi,
} from '@/api/managementApi';
import { DARK_MODAL_BACKDROP_STYLE } from '@/components/management/ManagementShared';
import { AppBadge } from '@/components/ui/AppBadge';
import { AppButton } from '@/components/ui/AppButton';
import { AppImage } from '@/components/ui/AppImage';
import { AppInput } from '@/components/ui/AppInput';
import { ConfirmDialog, EmptyState, ErrorState, SkeletonBox } from '@/components/ui/StateViews';
import { extractErrorMessage } from '@/lib/api';
import { formatCurrency, formatNumber } from '@/lib/format';
import {
  addHoursToOfferInput,
  formatOfferDateInput,
  isProductOfferActive,
  parseOfferDateInputToIso,
} from '@/lib/productOffer';
import { queryKeys } from '@/lib/queryKeys';
import { useSessionStore } from '@/stores/sessionStore';
import { useToastStore } from '@/stores/toastStore';
import { useBrandTheme } from '@/theme/BrandThemeProvider';
import type { ProductItem, ProductStatus } from '@/types/storefront';

export default function MerchantProductsScreen() {
  const palette = useBrandTheme();
  const queryClient = useQueryClient();
  const user = useSessionStore((s) => s.user);
  const tenantId = user?.tenant?.id ?? null;
  const showToast = useToastStore((s) => s.showToast);

  const [search, setSearch] = useState('');
  const [formOpen, setFormOpen] = useState(false);
  const [editing, setEditing] = useState<ProductItem | null>(null);
  const [deleteTarget, setDeleteTarget] = useState<ProductItem | null>(null);

  const [name, setName] = useState('');
  const [description, setDescription] = useState('');
  const [categoryId, setCategoryId] = useState<number>(0);
  const [price, setPrice] = useState('');
  const [hasOffer, setHasOffer] = useState(false);
  const [offerPrice, setOfferPrice] = useState('');
  const [offerEndsAt, setOfferEndsAt] = useState('');
  const [stockQty, setStockQty] = useState('10');
  const [lowThreshold, setLowThreshold] = useState('3');
  const [unitLabel, setUnitLabel] = useState('قطعة');
  const [status, setStatus] = useState<ProductStatus>('active');
  const [isFeatured, setIsFeatured] = useState(false);

  const categoriesQuery = useQuery({
    queryKey: queryKeys.merchant.categories(tenantId),
    queryFn: () => fetchMerchantCategoriesApi(),
  });

  const queryParams = useMemo(() => ({ search: search.trim() || undefined }), [search]);

  const productsQuery = useInfiniteQuery({
    queryKey: queryKeys.merchant.products(tenantId, queryParams),
    initialPageParam: 1,
    queryFn: ({ pageParam }) => fetchMerchantProductsApi({ ...queryParams, page: pageParam }),
    getNextPageParam: (last) =>
      last.meta && last.meta.current_page < last.meta.last_page
        ? last.meta.current_page + 1
        : undefined,
  });

  const products = useMemo(
    () => productsQuery.data?.pages.flatMap((p) => p.data) ?? [],
    [productsQuery.data],
  );
  const categories = categoriesQuery.data ?? [];

  const openCreate = () => {
    setEditing(null);
    setName('');
    setDescription('');
    setCategoryId(categories[0]?.id ?? 0);
    setPrice('');
    setHasOffer(false);
    setOfferPrice('');
    setOfferEndsAt('');
    setStockQty('10');
    setLowThreshold('3');
    setUnitLabel('قطعة');
    setStatus('active');
    setIsFeatured(false);
    setFormOpen(true);
  };

  const openEdit = (item: ProductItem) => {
    setEditing(item);
    setName(item.name);
    setDescription(item.description ?? '');
    setCategoryId(item.category_id);
    setPrice(String(item.price));
    const itemHasOffer = Boolean(item.offer_price !== null && item.offer_ends_at);
    setHasOffer(itemHasOffer);
    setOfferPrice(item.offer_price !== null ? String(item.offer_price) : '');
    setOfferEndsAt(item.offer_ends_at ? formatOfferDateInput(item.offer_ends_at) : '');
    setStockQty(String(item.stock_quantity));
    setLowThreshold(String(item.low_stock_threshold));
    setUnitLabel(item.unit_label || 'قطعة');
    setStatus(item.status);
    setIsFeatured(item.is_featured);
    setFormOpen(true);
  };

  const saveMutation = useMutation({
    mutationFn: () => {
      const parsedEndsIso = hasOffer ? parseOfferDateInputToIso(offerEndsAt) : null;
      const payload = {
        category_id: categoryId || categories[0]?.id || 0,
        name: name.trim(),
        description: description.trim() || null,
        price: Number(price) || 0,
        offer_price: hasOffer && offerPrice.trim() ? Number(offerPrice) : null,
        offer_ends_at: hasOffer ? parsedEndsIso : null,
        stock_quantity: Math.max(0, Math.round(Number(stockQty) || 0)),
        low_stock_threshold: Math.max(0, Math.round(Number(lowThreshold) || 0)),
        unit_label: unitLabel.trim() || 'قطعة',
        status,
        is_featured: isFeatured,
      };
      return editing
        ? updateMerchantProductApi(editing.id, payload)
        : createMerchantProductApi(payload);
    },
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: ['merchant', 'products'] });
      void queryClient.invalidateQueries({ queryKey: queryKeys.merchant.overview(tenantId) });
      setFormOpen(false);
      showToast(editing ? 'تم تحديث المنتج بنجاح' : 'تمت إضافة المنتج بنجاح', 'success');
    },
    onError: (err) => showToast(extractErrorMessage(err, 'تعذر حفظ المنتج.'), 'error'),
  });

  const deleteMutation = useMutation({
    mutationFn: (id: number) => deleteMerchantProductApi(id),
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: ['merchant', 'products'] });
      setDeleteTarget(null);
      showToast('تم حذف المنتج', 'info');
    },
    onError: (err) => showToast(extractErrorMessage(err, 'تعذر حذف المنتج.'), 'error'),
  });

  const handleSave = () => {
    if (name.trim().length < 2 || !price.trim() || (!categoryId && !categories[0]?.id)) {
      showToast('يرجى إدخال اسم المنتج والسعر واختيار القسم.', 'warning');
      return;
    }
    if (hasOffer) {
      const offerNum = Number(offerPrice);
      const baseNum = Number(price);
      if (!offerPrice.trim() || !Number.isFinite(offerNum) || offerNum < 0 || offerNum >= baseNum) {
        showToast('أدخل سعر عرض صحيحاً أقل من السعر الأساسي للمنتج.', 'warning');
        return;
      }
      if (!parseOfferDateInputToIso(offerEndsAt)) {
        showToast('حدد وقت انتهاء العرض بصيغة صحيحة (YYYY-MM-DD HH:mm).', 'warning');
        return;
      }
    }
    saveMutation.mutate();
  };

  const renderProduct = ({ item }: { item: ProductItem }) => {
    const offerActive = isProductOfferActive(item);

    return (
      <View className="mb-3 rounded-xl border border-outline-subtle bg-surface-card p-3.5 flex-row items-center justify-between gap-3">
        <View className="flex-row gap-1.5">
          <Pressable
            onPress={() => openEdit(item)}
            className="h-10 w-10 items-center justify-center rounded-lg border border-outline-subtle bg-surface"
            accessibilityLabel={`تعديل ${item.name}`}
          >
            <Pencil size={16} color={palette.primary} />
          </Pressable>
          <Pressable
            onPress={() => setDeleteTarget(item)}
            className="h-10 w-10 items-center justify-center rounded-lg border border-outline-subtle bg-surface"
            accessibilityLabel={`حذف ${item.name}`}
          >
            <Trash2 size={16} color={palette.error} />
          </Pressable>
        </View>

        <View className="flex-1 flex-row items-center justify-end gap-3">
          <View className="flex-1 items-end gap-0.5">
            <Text className="font-headline text-sm text-on-surface text-right" numberOfLines={1}>
              {item.name}
            </Text>
            <Text className="font-body text-xs text-primary text-right">
              {offerActive && item.offer_price !== null
                ? `${formatCurrency(item.offer_price)} (بدلاً من ${formatCurrency(item.price)})`
                : formatCurrency(item.price)}{' '}
              • المخزون {formatNumber(item.stock_quantity)}
            </Text>
            <View className="flex-row items-center gap-1.5">
              {offerActive ? <AppBadge label="عرض ساري" tone="warning" /> : null}
              <AppBadge
                label={item.status === 'active' ? 'متاح' : item.status === 'out_of_stock' ? 'نفذ' : 'مسودة'}
                tone={item.status === 'active' ? 'success' : item.status === 'out_of_stock' ? 'danger' : 'neutral'}
              />
            </View>
          </View>
          <View className="h-12 w-12 items-center justify-center overflow-hidden rounded-lg border border-outline-subtle bg-ice-surface">
            <AppImage
              uri={item.images[0]?.thumb_url ?? item.images[0]?.url}
              fallbackToStoreLogo
              fallback={<Package size={20} color={palette.primary} />}
            />
          </View>
        </View>
      </View>
    );
  };

  return (
    <SafeAreaView className="flex-1 bg-surface" edges={['top']}>
      <View className="border-b border-outline-subtle bg-surface-card px-4 py-3 flex-row items-center justify-between">
        <AppButton
          label="إضافة منتج"
          size="sm"
          icon={<Plus size={15} color={palette.onPrimary} />}
          onPress={openCreate}
        />
        <Text className="font-headline text-lg text-on-surface">إدارة المنتجات</Text>
      </View>

      <View className="px-4 pt-3 pb-2">
        <AppInput
          placeholder="ابحث باسم المنتج..."
          value={search}
          onChangeText={setSearch}
          leadingIcon={<Search size={18} color={palette.onSurfaceSubtle} />}
        />
      </View>

      {productsQuery.isLoading ? (
        <View className="px-4 gap-3 pt-2">
          <SkeletonBox className="h-24 rounded-xl" />
          <SkeletonBox className="h-24 rounded-xl" />
        </View>
      ) : productsQuery.isError ? (
        <View className="px-4 pt-4">
          <ErrorState
            description={extractErrorMessage(productsQuery.error)}
            onAction={() => void productsQuery.refetch()}
          />
        </View>
      ) : (
        <FlatList
          data={products}
          keyExtractor={(item) => String(item.id)}
          renderItem={renderProduct}
          contentContainerStyle={{ paddingHorizontal: 16, paddingBottom: 40, paddingTop: 6 }}
          onEndReached={() => {
            if (productsQuery.hasNextPage && !productsQuery.isFetchingNextPage) {
              void productsQuery.fetchNextPage();
            }
          }}
          onEndReachedThreshold={0.4}
          refreshControl={
            <RefreshControl
              refreshing={productsQuery.isRefetching}
              onRefresh={() => void productsQuery.refetch()}
              tintColor={palette.primary}
            />
          }
          ListEmptyComponent={
            <EmptyState
              title="لا توجد منتجات بعد"
              actionLabel="إضافة منتج"
              onAction={openCreate}
            />
          }
          ListFooterComponent={
            productsQuery.isFetchingNextPage ? (
              <ActivityIndicator className="py-4" color={palette.primary} />
            ) : undefined
          }
        />
      )}

      {/* Add / Edit Product Modal */}
      <Modal
        visible={formOpen}
        transparent
        animationType="slide"
        onRequestClose={() => setFormOpen(false)}
      >
        <Pressable
          onPress={() => setFormOpen(false)}
          style={DARK_MODAL_BACKDROP_STYLE}
          className="flex-1 justify-end"
        >
          <Pressable
            onPress={(e) => e.stopPropagation()}
            className="max-h-[88%] rounded-t-2xl border-t border-outline-subtle bg-surface-card p-5"
          >
            <ScrollView contentContainerClassName="gap-3" keyboardShouldPersistTaps="handled">
              <Text className="font-headline text-base text-on-surface text-right">
                {editing ? 'تعديل المنتج' : 'إضافة منتج جديد'}
              </Text>

              <AppInput
                label="اسم المنتج *"
                placeholder="مثال: أرز مصري 1 كجم"
                value={name}
                onChangeText={setName}
              />

              {/* Category selector pills */}
              <View className="gap-1.5">
                <Text className="font-label text-xs text-on-surface text-right">القسم *</Text>
                <ScrollView horizontal showsHorizontalScrollIndicator={false}>
                  <View className="flex-row gap-2">
                    {categories.map((cat) => {
                      const active = categoryId === cat.id;
                      return (
                        <Pressable
                          key={cat.id}
                          onPress={() => setCategoryId(cat.id)}
                          className={[
                            'rounded-full border px-3 py-1.5',
                            active ? 'bg-primary border-primary' : 'bg-surface border-outline-subtle',
                          ].join(' ')}
                        >
                          <Text
                            className={[
                              'font-label text-xs',
                              active ? 'text-on-primary' : 'text-on-surface-muted',
                            ].join(' ')}
                          >
                            {cat.name}
                          </Text>
                        </Pressable>
                      );
                    })}
                  </View>
                </ScrollView>
              </View>

              <AppInput
                label="السعر *"
                keyboardType="numeric"
                value={price}
                onChangeText={setPrice}
              />

              <View className="gap-2.5 rounded-lg border border-outline-subtle bg-surface p-3">
                <View className="flex-row items-center justify-between">
                  <Switch
                    value={hasOffer}
                    onValueChange={(next) => {
                      setHasOffer(next);
                      if (next && !offerEndsAt.trim()) {
                        setOfferEndsAt(addHoursToOfferInput(24));
                      }
                      if (!next) {
                        setOfferPrice('');
                        setOfferEndsAt('');
                      }
                    }}
                  />
                  <Text className="font-title text-sm text-on-surface">تفعيل عرض مؤقت على المنتج</Text>
                </View>
                <Text className="font-body text-[11px] leading-4 text-on-surface-subtle text-right">
                  عند التفعيل يُطبق سعر العرض ويصل إشعار فوري لجميع عملاء المتجر حتى انتهاء الموعد.
                </Text>

                {hasOffer ? (
                  <View className="gap-2.5 pt-1">
                    <AppInput
                      label="سعر العرض *"
                      keyboardType="numeric"
                      value={offerPrice}
                      onChangeText={setOfferPrice}
                    />
                    <AppInput
                      label="ينتهي العرض في (YYYY-MM-DD HH:mm) *"
                      placeholder="2026-12-10 23:59"
                      value={offerEndsAt}
                      onChangeText={setOfferEndsAt}
                    />
                    <ScrollView horizontal showsHorizontalScrollIndicator={false}>
                      <View className="flex-row gap-1.5">
                        {[
                          { label: '+1 ساعة', hours: 1 },
                          { label: '+6 ساعات', hours: 6 },
                          { label: '+24 ساعة', hours: 24 },
                          { label: '+3 أيام', hours: 72 },
                          { label: '+7 أيام', hours: 168 },
                        ].map((preset) => (
                          <Pressable
                            key={preset.hours}
                            onPress={() => setOfferEndsAt(addHoursToOfferInput(preset.hours))}
                            className="rounded-full border border-outline bg-ice-surface px-3 py-1.5"
                          >
                            <Text className="font-label text-[11px] text-primary">
                              {preset.label}
                            </Text>
                          </Pressable>
                        ))}
                      </View>
                    </ScrollView>
                  </View>
                ) : null}
              </View>

              <View className="flex-row gap-2.5">
                <View className="flex-1">
                  <AppInput
                    label="الوحدة"
                    placeholder="كجم / قطعة"
                    value={unitLabel}
                    onChangeText={setUnitLabel}
                  />
                </View>
                <View className="flex-1">
                  <AppInput
                    label="الكمية المتاحة"
                    keyboardType="numeric"
                    value={stockQty}
                    onChangeText={setStockQty}
                  />
                </View>
              </View>

              <AppInput
                label="الوصف (اختياري)"
                placeholder="وصف مختصر للمنتج..."
                value={description}
                onChangeText={setDescription}
              />

              <View className="flex-row items-center justify-between rounded-lg border border-outline-subtle bg-surface p-3">
                <Switch value={isFeatured} onValueChange={setIsFeatured} />
                <Text className="font-title text-sm text-on-surface">منتج مميز في الرئيسية</Text>
              </View>

              <View className="flex-row gap-2.5 pt-2">
                <View className="flex-1">
                  <AppButton
                    label="إلغاء"
                    variant="outline"
                    onPress={() => setFormOpen(false)}
                  />
                </View>
                <View className="flex-1">
                  <AppButton
                    label="حفظ المنتج"
                    loading={saveMutation.isPending}
                    onPress={handleSave}
                  />
                </View>
              </View>
            </ScrollView>
          </Pressable>
        </Pressable>
      </Modal>

      <ConfirmDialog
        visible={Boolean(deleteTarget)}
        title="حذف المنتج"
        description={`هل أنت متأكد من حذف «${deleteTarget?.name ?? ''}»؟`}
        confirmLabel="حذف"
        destructive
        loading={deleteMutation.isPending}
        onCancel={() => setDeleteTarget(null)}
        onConfirm={() => {
          if (deleteTarget) deleteMutation.mutate(deleteTarget.id);
        }}
      />
    </SafeAreaView>
  );
}
