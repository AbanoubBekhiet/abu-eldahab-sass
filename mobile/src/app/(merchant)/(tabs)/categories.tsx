import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { FolderTree, Pencil, Plus, Trash2 } from 'lucide-react-native';
import { useState } from 'react';
import {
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
  createMerchantCategoryApi,
  deleteMerchantCategoryApi,
  fetchMerchantCategoriesApi,
  updateMerchantCategoryApi,
} from '@/api/managementApi';
import { DARK_MODAL_BACKDROP_STYLE } from '@/components/management/ManagementShared';
import { AppBadge } from '@/components/ui/AppBadge';
import { AppButton } from '@/components/ui/AppButton';
import { AppImage } from '@/components/ui/AppImage';
import { AppInput } from '@/components/ui/AppInput';
import { ConfirmDialog, EmptyState, ErrorState, SkeletonBox } from '@/components/ui/StateViews';
import { extractErrorMessage } from '@/lib/api';
import { formatNumber } from '@/lib/format';
import { queryKeys } from '@/lib/queryKeys';
import { useSessionStore } from '@/stores/sessionStore';
import { useToastStore } from '@/stores/toastStore';
import { useBrandTheme } from '@/theme/BrandThemeProvider';
import type { CategoryItem } from '@/types/storefront';

export default function MerchantCategoriesScreen() {
  const palette = useBrandTheme();
  const queryClient = useQueryClient();
  const user = useSessionStore((s) => s.user);
  const tenantId = user?.tenant?.id ?? null;
  const showToast = useToastStore((s) => s.showToast);

  const [formOpen, setFormOpen] = useState(false);
  const [editing, setEditing] = useState<CategoryItem | null>(null);
  const [deleteTarget, setDeleteTarget] = useState<CategoryItem | null>(null);

  const [name, setName] = useState('');
  const [description, setDescription] = useState('');
  const [sortOrder, setSortOrder] = useState('0');
  const [isActive, setIsActive] = useState(true);

  const categoriesQuery = useQuery({
    queryKey: queryKeys.merchant.categories(tenantId),
    queryFn: () => fetchMerchantCategoriesApi(),
  });

  const openCreate = () => {
    setEditing(null);
    setName('');
    setDescription('');
    setSortOrder('0');
    setIsActive(true);
    setFormOpen(true);
  };

  const openEdit = (cat: CategoryItem) => {
    setEditing(cat);
    setName(cat.name);
    setDescription(cat.description ?? '');
    setSortOrder(String(cat.sort_order));
    setIsActive(cat.is_active);
    setFormOpen(true);
  };

  const saveMutation = useMutation({
    mutationFn: () => {
      const payload = {
        name: name.trim(),
        description: description.trim() || null,
        sort_order: Number(sortOrder) || 0,
        is_active: isActive,
      };
      return editing
        ? updateMerchantCategoryApi(editing.id, payload)
        : createMerchantCategoryApi(payload);
    },
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: queryKeys.merchant.categories(tenantId) });
      setFormOpen(false);
      showToast(editing ? 'تم تحديث القسم بنجاح' : 'تمت إضافة القسم بنجاح', 'success');
    },
    onError: (err) => showToast(extractErrorMessage(err, 'تعذر حفظ القسم.'), 'error'),
  });

  const deleteMutation = useMutation({
    mutationFn: (id: number) => deleteMerchantCategoryApi(id),
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: queryKeys.merchant.categories(tenantId) });
      setDeleteTarget(null);
      showToast('تم حذف القسم', 'info');
    },
    onError: (err) => showToast(extractErrorMessage(err, 'تعذر حذف القسم.'), 'error'),
  });

  const categories = categoriesQuery.data ?? [];

  return (
    <SafeAreaView className="flex-1 bg-surface" edges={['top']}>
      <View className="border-b border-outline-subtle bg-surface-card px-4 py-3 flex-row items-center justify-between">
        <AppButton
          label="قسم جديد"
          size="sm"
          icon={<Plus size={15} color={palette.onPrimary} />}
          onPress={openCreate}
        />
        <Text className="font-headline text-lg text-on-surface">إدارة الأقسام</Text>
      </View>

      <ScrollView
        contentContainerClassName="gap-3 px-4 py-4 pb-10"
        refreshControl={
          <RefreshControl
            refreshing={categoriesQuery.isRefetching}
            onRefresh={() => void categoriesQuery.refetch()}
            tintColor={palette.primary}
          />
        }
      >
        {categoriesQuery.isLoading ? (
          <>
            <SkeletonBox className="h-20 rounded-xl" />
            <SkeletonBox className="h-20 rounded-xl" />
          </>
        ) : categoriesQuery.isError ? (
          <ErrorState
            description={extractErrorMessage(categoriesQuery.error)}
            onAction={() => void categoriesQuery.refetch()}
          />
        ) : categories.length === 0 ? (
          <EmptyState
            title="لا توجد أقسام بعد"
            actionLabel="إضافة قسم"
            onAction={openCreate}
          />
        ) : (
          categories.map((cat) => (
            <View
              key={cat.id}
              className="rounded-xl border border-outline-subtle bg-surface-card p-4 flex-row items-center justify-between gap-3"
            >
              <View className="flex-row gap-1.5">
                <Pressable
                  onPress={() => openEdit(cat)}
                  className="h-10 w-10 items-center justify-center rounded-lg border border-outline-subtle bg-surface"
                  accessibilityLabel={`تعديل ${cat.name}`}
                >
                  <Pencil size={16} color={palette.primary} />
                </Pressable>
                <Pressable
                  onPress={() => setDeleteTarget(cat)}
                  className="h-10 w-10 items-center justify-center rounded-lg border border-outline-subtle bg-surface"
                  accessibilityLabel={`حذف ${cat.name}`}
                >
                  <Trash2 size={16} color={palette.error} />
                </Pressable>
              </View>

              <View className="flex-1 flex-row items-center justify-end gap-3">
                <View className="flex-1 items-end gap-0.5">
                  <Text className="font-headline text-sm text-on-surface text-right">
                    {cat.name}
                  </Text>
                  <Text className="font-body text-xs text-on-surface-subtle text-right">
                    {formatNumber(cat.products_count ?? 0)} منتج
                  </Text>
                  <AppBadge
                    label={cat.is_active ? 'مفعّل' : 'مخفي'}
                    tone={cat.is_active ? 'success' : 'neutral'}
                  />
                </View>
                <View className="h-12 w-12 items-center justify-center overflow-hidden rounded-xl border border-outline-subtle bg-ice-surface">
                  <AppImage
                    uri={cat.image_thumb_url ?? cat.image_url}
                    fallbackToStoreLogo
                    fallback={<FolderTree size={20} color={palette.primary} />}
                  />
                </View>
              </View>
            </View>
          ))
        )}
      </ScrollView>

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
            className="rounded-t-2xl border-t border-outline-subtle bg-surface-card p-5 gap-3"
          >
            <Text className="font-headline text-base text-on-surface text-right">
              {editing ? 'تعديل القسم' : 'إضافة قسم جديد'}
            </Text>
            <AppInput
              label="اسم القسم *"
              placeholder="مثال: منتجات الألبان"
              value={name}
              onChangeText={setName}
            />
            <AppInput
              label="الوصف (اختياري)"
              placeholder="وصف مختصر للقسم..."
              value={description}
              onChangeText={setDescription}
            />
            <AppInput
              label="ترتيب العرض"
              keyboardType="numeric"
              value={sortOrder}
              onChangeText={setSortOrder}
            />
            <View className="flex-row items-center justify-between rounded-lg border border-outline-subtle bg-surface p-3">
              <Switch value={isActive} onValueChange={setIsActive} />
              <Text className="font-title text-sm text-on-surface">عرض القسم في التطبيق</Text>
            </View>
            <View className="flex-row gap-2.5 pt-2">
              <View className="flex-1">
                <AppButton label="إلغاء" variant="outline" onPress={() => setFormOpen(false)} />
              </View>
              <View className="flex-1">
                <AppButton
                  label="حفظ"
                  loading={saveMutation.isPending}
                  onPress={() => {
                    if (name.trim().length < 2) {
                      showToast('أدخل اسم القسم (حرفان على الأقل).', 'warning');
                      return;
                    }
                    saveMutation.mutate();
                  }}
                />
              </View>
            </View>
          </Pressable>
        </Pressable>
      </Modal>

      <ConfirmDialog
        visible={Boolean(deleteTarget)}
        title="حذف القسم"
        description={`هل أنت متأكد من حذف قسم «${deleteTarget?.name ?? ''}»؟`}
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
