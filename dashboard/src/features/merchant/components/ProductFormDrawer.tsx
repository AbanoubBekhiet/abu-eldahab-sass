import { useEffect, useState } from 'react';
import { zodResolver } from '@hookform/resolvers/zod';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import { ImagePlus, Plus, Trash2 } from 'lucide-react';
import { useFieldArray, useForm } from 'react-hook-form';
import { useTranslation } from 'react-i18next';
import { Button, Drawer, Input, Select, Switch, Textarea } from '@/components/ui';
import { ApiError } from '@/lib/api';
import { useUiStore } from '@/stores/uiStore';
import type { CategoryItem, ProductItem, ProductStatus } from '@/types/api';
import {
  createProductApi,
  deleteProductMediaApi,
  updateProductApi,
  uploadProductMediaApi,
} from '../api/merchantApi';
import { productSchema, type ProductFormValues } from '../schemas/merchantSchemas';

interface ProductFormDrawerProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  product: ProductItem | null;
  categories: CategoryItem[];
}

export function ProductFormDrawer({
  open,
  onOpenChange,
  product,
  categories,
}: ProductFormDrawerProps) {
  const { t } = useTranslation();
  const queryClient = useQueryClient();
  const pushToast = useUiStore((s) => s.pushToast);

  const [pendingFiles, setPendingFiles] = useState<File[]>([]);
  const [activeProduct, setActiveProduct] = useState<ProductItem | null>(product);

  useEffect(() => {
    setActiveProduct(product);
    setPendingFiles([]);
  }, [product, open]);

  const defaultCategoryId = categories[0]?.id ?? 0;

  const {
    register,
    control,
    handleSubmit,
    watch,
    setValue,
    reset,
    formState: { errors },
  } = useForm<ProductFormValues>({
    resolver: zodResolver(productSchema),
    defaultValues: {
      category_id: defaultCategoryId,
      name: '',
      name_en: '',
      sku: '',
      barcode: '',
      description: '',
      price: 0,
      compare_at_price: null,
      stock_quantity: 0,
      low_stock_threshold: 5,
      unit_label: 'قطعة',
      status: 'active',
      is_featured: false,
      variants: [],
    },
  });

  const { fields, append, remove } = useFieldArray({
    control,
    name: 'variants',
  });

  useEffect(() => {
    if (!open) return;
    if (product) {
      reset({
        category_id: product.category_id,
        name: product.name,
        name_en: product.name_en ?? '',
        sku: product.sku ?? '',
        barcode: product.barcode ?? '',
        description: product.description ?? '',
        price: product.price,
        compare_at_price: product.compare_at_price,
        stock_quantity: product.stock_quantity,
        low_stock_threshold: product.low_stock_threshold,
        unit_label: product.unit_label || 'قطعة',
        status: product.status,
        is_featured: product.is_featured,
        variants: (product.variants ?? []).map((v) => ({
          id: v.id,
          label: v.label,
          label_en: v.label_en ?? '',
          sku: v.sku ?? '',
          price: v.price,
          compare_at_price: v.compare_at_price,
          stock_quantity: v.stock_quantity,
          is_default: v.is_default,
          is_active: v.is_active,
        })),
      });
    } else {
      reset({
        category_id: defaultCategoryId,
        name: '',
        name_en: '',
        sku: '',
        barcode: '',
        description: '',
        price: 0,
        compare_at_price: null,
        stock_quantity: 10,
        low_stock_threshold: 5,
        unit_label: 'قطعة',
        status: 'active',
        is_featured: false,
        variants: [],
      });
    }
  }, [open, product, defaultCategoryId, reset]);

  const invalidateProducts = () => {
    void queryClient.invalidateQueries({ queryKey: ['merchant', 'products'] });
    void queryClient.invalidateQueries({ queryKey: ['merchant', 'overview'] });
  };

  const saveMutation = useMutation({
    mutationFn: async (values: ProductFormValues) => {
      if (activeProduct) {
        return updateProductApi(activeProduct.id, values);
      }
      const created = await createProductApi(values);
      if (pendingFiles.length > 0) {
        return uploadProductMediaApi(created.id, pendingFiles);
      }
      return created;
    },
    onSuccess: () => {
      invalidateProducts();
      onOpenChange(false);
      pushToast({
        tone: 'success',
        title: activeProduct ? 'تم تحديث المنتج بنجاح' : 'تم إضافة المنتج بنجاح',
      });
    },
    onError: (error) => {
      const msg = error instanceof ApiError ? error.message : 'تعذر حفظ بيانات المنتج';
      pushToast({ tone: 'error', title: msg });
    },
  });

  const uploadMediaMutation = useMutation({
    mutationFn: ({ productId, files }: { productId: number; files: File[] }) =>
      uploadProductMediaApi(productId, files),
    onSuccess: (updated) => {
      setActiveProduct(updated);
      invalidateProducts();
      pushToast({ tone: 'success', title: 'تم رفع الصور بنجاح' });
    },
    onError: (error) => {
      const msg = error instanceof ApiError ? error.message : 'تعذر رفع صور المنتج';
      pushToast({ tone: 'error', title: msg });
    },
  });

  const deleteMediaMutation = useMutation({
    mutationFn: ({ productId, mediaId }: { productId: number; mediaId: number }) =>
      deleteProductMediaApi(productId, mediaId),
    onSuccess: (_, vars) => {
      setActiveProduct((prev) =>
        prev ? { ...prev, images: prev.images.filter((img) => img.id !== vars.mediaId) } : prev,
      );
      invalidateProducts();
      pushToast({ tone: 'success', title: 'تم حذف الصورة' });
    },
    onError: (error) => {
      const msg = error instanceof ApiError ? error.message : 'تعذر حذف الصورة';
      pushToast({ tone: 'error', title: msg });
    },
  });

  const categoryIdValue = watch('category_id');
  const statusValue = watch('status');
  const isFeaturedValue = watch('is_featured');

  return (
    <Drawer
      open={open}
      onOpenChange={onOpenChange}
      title={activeProduct ? `تعديل المنتج: ${activeProduct.name}` : 'إضافة منتج جديد'}
      subtitle="أدخل التفاصيل الأساسية والأسعار والمخزون والمتغيرات والصور."
    >
      <form
        onSubmit={handleSubmit((values) => saveMutation.mutate(values))}
        className="flex flex-col gap-5"
        noValidate
      >
        {/* Images Gallery */}
        <div className="flex flex-col gap-2 p-3.5 rounded-md bg-surface border border-outline-subtle">
          <div className="flex items-center justify-between gap-2">
            <span className="font-label text-label-md text-on-surface">صور المنتج (حتى 8 صور)</span>
            <label className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-md bg-secondary text-on-secondary font-label text-label-sm cursor-pointer">
              <ImagePlus className="w-3.5 h-3.5" aria-hidden="true" />
              <span>رفع صور</span>
              <input
                type="file"
                multiple
                accept="image/png,image/jpeg,image/webp"
                className="sr-only"
                onChange={(e) => {
                  const files = Array.from(e.target.files ?? []);
                  if (files.length === 0) return;
                  if (activeProduct) {
                    uploadMediaMutation.mutate({ productId: activeProduct.id, files });
                  } else {
                    setPendingFiles((prev) => [...prev, ...files].slice(0, 8));
                  }
                  e.target.value = '';
                }}
              />
            </label>
          </div>

          {activeProduct && activeProduct.images.length > 0 ? (
            <div className="flex items-center gap-2.5 flex-wrap pt-1">
              {activeProduct.images.map((img) => (
                <div
                  key={img.id}
                  className="relative w-16 h-16 rounded-md overflow-hidden border border-outline-subtle group"
                >
                  <img
                    src={img.thumb_url || img.url}
                    alt={activeProduct.name}
                    loading="lazy"
                    decoding="async"
                    className="w-full h-full object-cover"
                  />
                  <button
                    type="button"
                    aria-label="حذف الصورة"
                    disabled={deleteMediaMutation.isPending}
                    onClick={() =>
                      deleteMediaMutation.mutate({
                        productId: activeProduct.id,
                        mediaId: img.id,
                      })
                    }
                    className="absolute top-1 end-1 w-6 h-6 rounded bg-error text-on-error flex items-center justify-center opacity-90 hover:opacity-100 cursor-pointer"
                  >
                    <Trash2 className="w-3.5 h-3.5" aria-hidden="true" />
                  </button>
                </div>
              ))}
            </div>
          ) : null}

          {!activeProduct && pendingFiles.length > 0 ? (
            <div className="flex flex-wrap gap-2 pt-1">
              {pendingFiles.map((file, idx) => (
                <div
                  key={`${file.name}-${idx}`}
                  className="inline-flex items-center gap-2 px-2.5 py-1 rounded-sm bg-ice-surface text-on-ice-surface font-body text-body-sm"
                >
                  <span className="truncate max-w-36">{file.name}</span>
                  <button
                    type="button"
                    aria-label="إزالة الصورة"
                    onClick={() => setPendingFiles((prev) => prev.filter((_, i) => i !== idx))}
                    className="text-error cursor-pointer"
                  >
                    <Trash2 className="w-3.5 h-3.5" aria-hidden="true" />
                  </button>
                </div>
              ))}
            </div>
          ) : null}
        </div>

        {/* Category & Status */}
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <div className="flex flex-col gap-1">
            <Select
              label="القسم"
              value={categoryIdValue > 0 ? String(categoryIdValue) : ''}
              placeholder="اختر القسم"
              onValueChange={(val) =>
                setValue('category_id', Number(val), { shouldValidate: true, shouldDirty: true })
              }
              options={categories.map((c) => ({ value: String(c.id), label: c.name }))}
            />
            {errors.category_id?.message ? (
              <span role="alert" className="font-body text-body-sm text-error">
                {errors.category_id.message}
              </span>
            ) : null}
          </div>

          <Select
            label="حالة المنتج"
            value={statusValue}
            onValueChange={(val) => setValue('status', val as ProductStatus, { shouldDirty: true })}
            options={[
              { value: 'active', label: t('productStatus.active') },
              { value: 'draft', label: t('productStatus.draft') },
              { value: 'out_of_stock', label: t('productStatus.out_of_stock') },
              { value: 'archived', label: t('productStatus.archived') },
            ]}
          />
        </div>

        <Input
          label="اسم المنتج (بالعربية)"
          placeholder="مثال: طماطم بلدي طازجة"
          error={errors.name?.message}
          {...register('name')}
        />

        <Input
          label="الاسم بالإنجليزية (اختياري)"
          dir="ltr"
          className="text-start"
          placeholder="Fresh Local Tomatoes"
          error={errors.name_en?.message}
          {...register('name_en')}
        />

        <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
          <Input
            label="السعر"
            type="number"
            step="0.01"
            min="0"
            className="tabular-nums"
            error={errors.price?.message}
            {...register('price', { valueAsNumber: true })}
          />
          <Input
            label="السعر قبل الخصم"
            type="number"
            step="0.01"
            min="0"
            className="tabular-nums"
            error={errors.compare_at_price?.message}
            {...register('compare_at_price', {
              setValueAs: (v) => (v === '' || v === null || v === undefined ? null : Number(v)),
            })}
          />
          <Input
            label="وحدة البيع"
            placeholder="كجم / عبوة / قطعة"
            error={errors.unit_label?.message}
            {...register('unit_label')}
          />
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
          <Input
            label="الكمية بالمخزون"
            type="number"
            min="0"
            className="tabular-nums"
            error={errors.stock_quantity?.message}
            {...register('stock_quantity', { valueAsNumber: true })}
          />
          <Input
            label="تنبيه انخفاض المخزون"
            type="number"
            min="0"
            className="tabular-nums"
            error={errors.low_stock_threshold?.message}
            {...register('low_stock_threshold', { valueAsNumber: true })}
          />
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
          <Input
            label="رمز SKU (اختياري)"
            dir="ltr"
            className="text-start tabular-nums"
            placeholder="SKU-1001"
            error={errors.sku?.message}
            {...register('sku')}
          />
          <Input
            label="الباركود (اختياري)"
            dir="ltr"
            className="text-start tabular-nums"
            error={errors.barcode?.message}
            {...register('barcode')}
          />
        </div>

        <Textarea
          label="وصف المنتج (اختياري)"
          rows={3}
          error={errors.description?.message}
          {...register('description')}
        />

        <div className="p-3 rounded-md bg-surface border border-outline-subtle flex flex-col gap-1">
          <Switch
            label="منتج مميز في الرئيسية"
            checked={isFeaturedValue}
            onCheckedChange={(checked) => setValue('is_featured', checked, { shouldDirty: true })}
          />
          <span className="font-body text-body-sm text-on-surface-subtle">
            يظهر ضمن قسم المنتجات المميزة في تطبيق العملاء.
          </span>
        </div>

        {/* Product Variants / Weights */}
        <div className="flex flex-col gap-3 pt-2 border-t border-outline-subtle">
          <div className="flex items-center justify-between gap-2">
            <div>
              <h3 className="font-headline text-title-sm text-on-surface">
                المتغيرات والأوزان (اختياري)
              </h3>
              <p className="font-body text-body-sm text-on-surface-subtle">
                مثال: 500 جم، 1 كجم، عبوة عائلية.
              </p>
            </div>
            <Button
              type="button"
              size="sm"
              variant="soft"
              onClick={() =>
                append({
                  label: '',
                  label_en: '',
                  sku: '',
                  price: watch('price') || 0,
                  compare_at_price: null,
                  stock_quantity: watch('stock_quantity') || 10,
                  is_default: fields.length === 0,
                  is_active: true,
                })
              }
            >
              <Plus className="w-3.5 h-3.5" aria-hidden="true" />
              <span>إضافة متغير</span>
            </Button>
          </div>

          {fields.map((field, index) => (
            <div
              key={field.id}
              className="p-3 rounded-md bg-surface border border-outline-subtle flex flex-col gap-3"
            >
              <div className="flex items-center justify-between gap-2">
                <span className="font-label text-label-sm text-primary">متغير #{index + 1}</span>
                <button
                  type="button"
                  onClick={() => remove(index)}
                  aria-label="حذف المتغير"
                  className="text-error hover:bg-error-container p-1 rounded cursor-pointer"
                >
                  <Trash2 className="w-4 h-4" aria-hidden="true" />
                </button>
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
                <Input
                  label="الاسم"
                  placeholder="1 كجم"
                  error={errors.variants?.[index]?.label?.message}
                  {...register(`variants.${index}.label`)}
                />
                <Input
                  label="السعر"
                  type="number"
                  step="0.01"
                  min="0"
                  className="tabular-nums"
                  error={errors.variants?.[index]?.price?.message}
                  {...register(`variants.${index}.price`, { valueAsNumber: true })}
                />
                <Input
                  label="المخزون"
                  type="number"
                  min="0"
                  className="tabular-nums"
                  error={errors.variants?.[index]?.stock_quantity?.message}
                  {...register(`variants.${index}.stock_quantity`, { valueAsNumber: true })}
                />
              </div>
            </div>
          ))}
        </div>

        <div className="flex items-center justify-end gap-2 pt-3 border-t border-outline-subtle">
          <Button type="button" variant="outline" onClick={() => onOpenChange(false)}>
            {t('common.cancel')}
          </Button>
          <Button type="submit" isLoading={saveMutation.isPending}>
            {activeProduct ? t('common.saveChanges') : 'إضافة المنتج'}
          </Button>
        </div>
      </form>
    </Drawer>
  );
}
