import { useEffect, useState } from 'react';
import { zodResolver } from '@hookform/resolvers/zod';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import {
  ArrowDown,
  ArrowUp,
  FolderPlus,
  FolderTree,
  Pencil,
  Plus,
  Trash2,
  Upload,
} from 'lucide-react';
import { useForm } from 'react-hook-form';
import { useTranslation } from 'react-i18next';
import { AppShell } from '@/components/layout/AppShell';
import {
  Badge,
  Button,
  Card,
  CardSkeleton,
  ConfirmDialog,
  Drawer,
  EmptyState,
  ErrorState,
  Input,
  Select,
  Switch,
  Textarea,
} from '@/components/ui';
import { ApiError } from '@/lib/api';
import { formatNumber } from '@/lib/format';
import { queryKeys } from '@/lib/queryKeys';
import { useUiStore } from '@/stores/uiStore';
import type { CategoryItem } from '@/types/api';
import {
  createCategoryApi,
  deleteCategoryApi,
  fetchCategoriesApi,
  reorderCategoriesApi,
  updateCategoryApi,
} from '../api/merchantApi';
import { categorySchema, type CategoryFormValues } from '../schemas/merchantSchemas';

export function MerchantCategoriesPage() {
  const { t } = useTranslation();
  const queryClient = useQueryClient();
  const pushToast = useUiStore((s) => s.pushToast);

  const [search, setSearch] = useState('');
  const [drawerOpen, setDrawerOpen] = useState(false);
  const [editingCategory, setEditingCategory] = useState<CategoryItem | null>(null);
  const [deletingCategory, setDeletingCategory] = useState<CategoryItem | null>(null);
  const [imageFile, setImageFile] = useState<File | null>(null);
  const [imagePreview, setImagePreview] = useState<string | null>(null);

  const {
    data: categories = [],
    isLoading,
    isError,
    refetch,
  } = useQuery({
    queryKey: queryKeys.merchant.categories({ search }),
    queryFn: () => fetchCategoriesApi({ search: search.trim() || undefined }),
  });

  const { data: flatCategories = [] } = useQuery({
    queryKey: queryKeys.merchant.categories({ flat: true }),
    queryFn: () => fetchCategoriesApi({ flat: true }),
  });

  const {
    register,
    handleSubmit,
    watch,
    setValue,
    reset,
    formState: { errors },
  } = useForm<CategoryFormValues>({
    resolver: zodResolver(categorySchema),
    defaultValues: {
      parent_id: null,
      name: '',
      name_en: '',
      description: '',
      sort_order: 0,
      is_active: true,
    },
  });

  useEffect(() => {
    if (!drawerOpen) {
      setImageFile(null);
      setImagePreview(null);
    }
  }, [drawerOpen]);

  const openCreateDrawer = (parentId: number | null = null) => {
    setEditingCategory(null);
    reset({
      parent_id: parentId,
      name: '',
      name_en: '',
      description: '',
      sort_order: categories.length + 1,
      is_active: true,
    });
    setImageFile(null);
    setImagePreview(null);
    setDrawerOpen(true);
  };

  const openEditDrawer = (cat: CategoryItem) => {
    setEditingCategory(cat);
    reset({
      parent_id: cat.parent_id ?? null,
      name: cat.name,
      name_en: cat.name_en ?? '',
      description: cat.description ?? '',
      sort_order: cat.sort_order ?? 0,
      is_active: cat.is_active,
    });
    setImageFile(null);
    setImagePreview(cat.image_thumb_url ?? cat.image_url ?? null);
    setDrawerOpen(true);
  };

  const invalidateCategories = () => {
    void queryClient.invalidateQueries({ queryKey: ['merchant', 'categories'] });
    void queryClient.invalidateQueries({ queryKey: queryKeys.merchant.overview });
  };

  const saveMutation = useMutation({
    mutationFn: (values: CategoryFormValues) =>
      editingCategory
        ? updateCategoryApi(editingCategory.id, values, imageFile)
        : createCategoryApi(values, imageFile),
    onSuccess: () => {
      invalidateCategories();
      setDrawerOpen(false);
      pushToast({
        tone: 'success',
        title: editingCategory ? 'تم تحديث القسم بنجاح' : 'تم إنشاء القسم بنجاح',
      });
    },
    onError: (error) => {
      const msg = error instanceof ApiError ? error.message : 'تعذر حفظ بيانات القسم';
      pushToast({ tone: 'error', title: msg });
    },
  });

  const deleteMutation = useMutation({
    mutationFn: (categoryId: number) => deleteCategoryApi(categoryId),
    onSuccess: () => {
      invalidateCategories();
      setDeletingCategory(null);
      pushToast({ tone: 'success', title: 'تم حذف القسم بنجاح' });
    },
    onError: (error) => {
      const msg = error instanceof ApiError ? error.message : 'تعذر حذف القسم';
      pushToast({ tone: 'error', title: msg });
    },
  });

  const reorderMutation = useMutation({
    mutationFn: reorderCategoriesApi,
    onSuccess: () => {
      invalidateCategories();
      pushToast({ tone: 'success', title: 'تم تحديث ترتيب الأقسام' });
    },
    onError: (error) => {
      const msg = error instanceof ApiError ? error.message : 'تعذر إعادة ترتيب الأقسام';
      pushToast({ tone: 'error', title: msg });
    },
  });

  const moveCategory = (index: number, direction: -1 | 1) => {
    const targetIdx = index + direction;
    if (targetIdx < 0 || targetIdx >= categories.length) return;
    const updated = [...categories];
    const [moved] = updated.splice(index, 1);
    if (!moved) return;
    updated.splice(targetIdx, 0, moved);
    const items = updated.map((cat, idx) => ({
      id: cat.id,
      sort_order: idx + 1,
      parent_id: cat.parent_id,
    }));
    reorderMutation.mutate(items);
  };

  const parentOptions = [
    { value: '0', label: 'قسم رئيسي (بدون قسم أب)' },
    ...flatCategories
      .filter((c) => c.parent_id === null && c.id !== editingCategory?.id)
      .map((c) => ({ value: String(c.id), label: c.name })),
  ];

  const handleImagePick = (file: File) => {
    setImageFile(file);
    const reader = new FileReader();
    reader.onload = () => {
      if (typeof reader.result === 'string') {
        setImagePreview(reader.result);
      }
    };
    reader.readAsDataURL(file);
  };

  const parentIdValue = watch('parent_id');
  const isActiveValue = watch('is_active');

  return (
    <AppShell
      title={t('merchant.categories.pageTitle')}
      subtitle={t('merchant.categories.pageSubtitle')}
      searchValue={search}
      onSearchChange={setSearch}
      searchPlaceholder="ابحث باسم القسم..."
      headerActions={
        <Button type="button" onClick={() => openCreateDrawer(null)}>
          <FolderPlus className="w-4 h-4" aria-hidden="true" />
          <span>{t('merchant.categories.addAction')}</span>
        </Button>
      }
    >
      {isLoading ? (
        <CardSkeleton count={6} />
      ) : isError ? (
        <ErrorState onRetry={() => void refetch()} />
      ) : categories.length === 0 ? (
        <Card className="p-6">
          <EmptyState
            title="لا توجد أقسام بعد"
            subtitle="أضف الأقسام الرئيسية والفرعية لتنظيم منتجات متجرك أمام العملاء."
            action={
              <Button onClick={() => openCreateDrawer(null)}>
                <Plus className="w-4 h-4" aria-hidden="true" />
                <span>{t('merchant.categories.addAction')}</span>
              </Button>
            }
          />
        </Card>
      ) : (
        <section
          aria-label="أقسام التاجر"
          className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-5 items-stretch"
        >
          {categories.map((cat, idx) => (
            <Card key={cat.id} className="p-5 flex flex-col justify-between gap-4">
              <div className="flex flex-col gap-3">
                {/* Header */}
                <div className="flex items-start justify-between gap-3">
                  <div className="flex items-center gap-3 min-w-0">
                    {cat.image_thumb_url || cat.image_url ? (
                      <img
                        src={cat.image_thumb_url ?? cat.image_url ?? ''}
                        alt={cat.name}
                        loading="lazy"
                        decoding="async"
                        className="w-12 h-12 rounded-md object-cover border border-outline-subtle bg-surface shrink-0"
                      />
                    ) : (
                      <div className="w-12 h-12 rounded-md bg-ice-surface text-primary flex items-center justify-center shrink-0">
                        <FolderTree className="w-5 h-5" aria-hidden="true" />
                      </div>
                    )}
                    <div className="flex flex-col min-w-0">
                      <h2 className="font-headline text-title-md text-on-surface truncate">
                        {cat.name}
                      </h2>
                      {cat.name_en ? (
                        <span
                          className="font-body text-body-sm text-on-surface-subtle truncate"
                          dir="ltr"
                        >
                          {cat.name_en}
                        </span>
                      ) : null}
                      <span className="font-body text-body-sm text-on-surface-subtle tabular-nums">
                        {formatNumber(cat.products_count ?? 0)} منتج • ترتيب #{cat.sort_order}
                      </span>
                    </div>
                  </div>
                  <Badge variant={cat.is_active ? 'success' : 'neutral'}>
                    {cat.is_active ? t('common.enabled') : t('common.hidden')}
                  </Badge>
                </div>

                {cat.description ? (
                  <p className="font-body text-body-sm text-on-surface-muted line-clamp-2">
                    {cat.description}
                  </p>
                ) : null}

                {/* Nested Subcategories */}
                {cat.children && cat.children.length > 0 ? (
                  <div className="p-3 rounded-md bg-surface border border-outline-subtle flex flex-col gap-2">
                    <span className="font-label text-label-sm text-on-surface-subtle">
                      الأقسام الفرعية ({formatNumber(cat.children.length)})
                    </span>
                    <div className="flex flex-col gap-1.5">
                      {cat.children.map((child) => (
                        <div
                          key={child.id}
                          className="flex items-center justify-between gap-2 bg-surface-card border border-outline-subtle rounded-sm px-2.5 py-1.5"
                        >
                          <div className="flex items-center gap-2 min-w-0">
                            <span className="font-title text-title-sm text-on-surface truncate">
                              {child.name}
                            </span>
                            <Badge variant={child.is_active ? 'primary' : 'neutral'}>
                              {formatNumber(child.products_count ?? 0)}
                            </Badge>
                          </div>
                          <div className="flex items-center gap-1 shrink-0">
                            <button
                              type="button"
                              aria-label={`تعديل ${child.name}`}
                              onClick={() => openEditDrawer(child)}
                              className="p-1 text-primary hover:bg-ice-surface rounded cursor-pointer"
                            >
                              <Pencil className="w-3.5 h-3.5" aria-hidden="true" />
                            </button>
                            <button
                              type="button"
                              aria-label={`حذف ${child.name}`}
                              onClick={() => setDeletingCategory(child)}
                              className="p-1 text-error hover:bg-error-container rounded cursor-pointer"
                            >
                              <Trash2 className="w-3.5 h-3.5" aria-hidden="true" />
                            </button>
                          </div>
                        </div>
                      ))}
                    </div>
                  </div>
                ) : null}
              </div>

              {/* Footer Controls */}
              <div className="pt-3 border-t border-outline-subtle flex items-center justify-between gap-2">
                <div className="flex items-center gap-1">
                  {search === '' ? (
                    <>
                      <Button
                        type="button"
                        variant="icon"
                        aria-label={`نقل ${cat.name} للأعلى`}
                        disabled={idx === 0 || reorderMutation.isPending}
                        onClick={() => moveCategory(idx, -1)}
                      >
                        <ArrowUp className="w-4 h-4" />
                      </Button>
                      <Button
                        type="button"
                        variant="icon"
                        aria-label={`نقل ${cat.name} للأسفل`}
                        disabled={idx === categories.length - 1 || reorderMutation.isPending}
                        onClick={() => moveCategory(idx, 1)}
                      >
                        <ArrowDown className="w-4 h-4" />
                      </Button>
                    </>
                  ) : null}
                  {cat.parent_id === null ? (
                    <Button
                      type="button"
                      size="sm"
                      variant="ghost"
                      onClick={() => openCreateDrawer(cat.id)}
                    >
                      <Plus className="w-3.5 h-3.5" aria-hidden="true" />
                      <span>قسم فرعي</span>
                    </Button>
                  ) : null}
                </div>

                <div className="flex items-center gap-1.5">
                  <Button
                    type="button"
                    variant="icon"
                    aria-label={`تعديل ${cat.name}`}
                    onClick={() => openEditDrawer(cat)}
                  >
                    <Pencil className="w-4 h-4 text-primary" />
                  </Button>
                  <Button
                    type="button"
                    variant="icon"
                    aria-label={`حذف ${cat.name}`}
                    onClick={() => setDeletingCategory(cat)}
                  >
                    <Trash2 className="w-4 h-4 text-error" />
                  </Button>
                </div>
              </div>
            </Card>
          ))}
        </section>
      )}

      {/* Create / Edit Category Drawer */}
      <Drawer
        open={drawerOpen}
        onOpenChange={setDrawerOpen}
        title={editingCategory ? `تعديل القسم: ${editingCategory.name}` : 'إضافة قسم جديد'}
        subtitle="أدخل اسم القسم وصورته وموقعه في شجرة الأقسام."
      >
        <form
          onSubmit={handleSubmit((values) => saveMutation.mutate(values))}
          className="flex flex-col gap-4"
          noValidate
        >
          {/* Image Preview & Upload */}
          <div className="flex items-center gap-4 p-3 rounded-md bg-surface border border-outline-subtle">
            {imagePreview ? (
              <img
                src={imagePreview}
                alt="معاينة القسم"
                className="w-16 h-16 rounded-md object-cover border border-outline-subtle shrink-0"
              />
            ) : (
              <div className="w-16 h-16 rounded-md bg-ice-surface text-primary flex items-center justify-center shrink-0">
                <FolderTree className="w-6 h-6" aria-hidden="true" />
              </div>
            )}
            <label className="flex flex-col gap-1 cursor-pointer">
              <span className="inline-flex items-center gap-2 px-3 py-1.5 rounded-md bg-secondary text-on-secondary font-label text-label-sm w-fit">
                <Upload className="w-3.5 h-3.5" aria-hidden="true" />
                رفع صورة القسم
              </span>
              <span className="font-body text-body-sm text-on-surface-subtle">
                PNG / JPG / WebP بحد أقصى 5 ميجا
              </span>
              <input
                type="file"
                accept="image/png,image/jpeg,image/webp"
                className="sr-only"
                onChange={(e) => {
                  const file = e.target.files?.[0];
                  if (file) handleImagePick(file);
                }}
              />
            </label>
          </div>

          <Select
            label="القسم الرئيسي (الأب)"
            value={parentIdValue ? String(parentIdValue) : '0'}
            onValueChange={(val) =>
              setValue('parent_id', val === '0' ? null : Number(val), { shouldDirty: true })
            }
            options={parentOptions}
          />

          <Input
            label="اسم القسم (بالعربية)"
            placeholder="مثال: خضار وفواكه"
            error={errors.name?.message}
            {...register('name')}
          />

          <Input
            label="الاسم بالإنجليزية (اختياري)"
            dir="ltr"
            className="text-start"
            placeholder="Fresh Produce"
            error={errors.name_en?.message}
            {...register('name_en')}
          />

          <Textarea
            label="وصف مختصر (اختياري)"
            rows={2}
            error={errors.description?.message}
            {...register('description')}
          />

          <Input
            label="ترتيب الظهور"
            type="number"
            min="0"
            className="tabular-nums"
            error={errors.sort_order?.message}
            {...register('sort_order', { valueAsNumber: true })}
          />

          <div className="p-3 rounded-md bg-surface border border-outline-subtle flex flex-col gap-1">
            <Switch
              label="ظاهر للعملاء في التطبيق"
              checked={isActiveValue}
              onCheckedChange={(checked) => setValue('is_active', checked, { shouldDirty: true })}
            />
            <span className="font-body text-body-sm text-on-surface-subtle">
              عند الإيقاف يُخفى القسم مؤقتاً دون حذف منتجاته.
            </span>
          </div>

          <div className="flex items-center justify-end gap-2 pt-3 border-t border-outline-subtle">
            <Button type="button" variant="outline" onClick={() => setDrawerOpen(false)}>
              {t('common.cancel')}
            </Button>
            <Button type="submit" isLoading={saveMutation.isPending}>
              {editingCategory ? t('common.saveChanges') : 'إنشاء القسم'}
            </Button>
          </div>
        </form>
      </Drawer>

      {/* Delete Confirmation */}
      <ConfirmDialog
        open={Boolean(deletingCategory)}
        onOpenChange={(open) => {
          if (!open) setDeletingCategory(null);
        }}
        title={t('merchant.categories.deleteTitle')}
        description={
          deletingCategory
            ? `هل أنت متأكد من حذف القسم "${deletingCategory.name}"؟`
            : t('merchant.categories.deleteConfirm')
        }
        confirmLabel={t('common.delete')}
        isLoading={deleteMutation.isPending}
        onConfirm={() => {
          if (deletingCategory) deleteMutation.mutate(deletingCategory.id);
        }}
      />
    </AppShell>
  );
}
