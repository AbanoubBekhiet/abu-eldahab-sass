import { useEffect } from 'react';
import { zodResolver } from '@hookform/resolvers/zod';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { Save } from 'lucide-react';
import { useForm } from 'react-hook-form';
import { useTranslation } from 'react-i18next';
import { AppShell } from '@/components/layout/AppShell';
import { Button, Card, ErrorState, Input, PageSkeleton, Textarea } from '@/components/ui';
import { ApiError } from '@/lib/api';
import { queryKeys } from '@/lib/queryKeys';
import { applyTenantThemeColors } from '@/lib/theme';
import { useUiStore } from '@/stores/uiStore';
import type { AuthUser, TenantConfig } from '@/types/api';
import {
  fetchMerchantSettingsApi,
  updateMerchantSettingsApi,
  uploadMerchantLogoApi,
} from '../api/merchantApi';
import { BrandColorsSection, SocialLinksSection } from '../components/BrandIdentityFields';
import { MobileBrandPreview } from '../components/MobileBrandPreview';
import { settingsSchema, type SettingsFormValues } from '../schemas/merchantSchemas';

function mapTenantToForm(tenant: TenantConfig): SettingsFormValues {
  return {
    app_name: tenant.app_name ?? '',
    app_name_en: tenant.app_name_en ?? '',
    primary_color: tenant.colors.primary ?? '#1B365D',
    secondary_color: tenant.colors.secondary ?? '#005A9C',
    accent_color: tenant.colors.accent ?? '#60C1E5',
    phone: tenant.contact.phone ?? '',
    whatsapp: tenant.contact.whatsapp ?? '',
    email: tenant.contact.email ?? '',
    address: tenant.contact.address ?? '',
    delivery_area: tenant.contact.delivery_area ?? '',
    description: tenant.description ?? '',
    currency: tenant.currency ?? 'ج.م',
    delivery_fee: tenant.delivery_fee ?? 0,
    free_delivery_threshold: tenant.free_delivery_threshold ?? null,
    opening_time: tenant.opening_time ?? '',
    closing_time: tenant.closing_time ?? '',
    social_links: {
      facebook: tenant.contact.social_links?.facebook ?? '',
      instagram: tenant.contact.social_links?.instagram ?? '',
      tiktok: tenant.contact.social_links?.tiktok ?? '',
      x: tenant.contact.social_links?.x ?? '',
      website: tenant.contact.social_links?.website ?? '',
    },
  };
}

export function MerchantSettingsPage() {
  const { t } = useTranslation();
  const queryClient = useQueryClient();
  const pushToast = useUiStore((s) => s.pushToast);

  const {
    data: tenant,
    isLoading,
    isError,
    refetch,
  } = useQuery({
    queryKey: queryKeys.merchant.settings,
    queryFn: fetchMerchantSettingsApi,
  });

  const {
    register,
    handleSubmit,
    watch,
    setValue,
    reset,
    formState: { errors },
  } = useForm<SettingsFormValues>({
    resolver: zodResolver(settingsSchema),
    defaultValues: {
      app_name: '',
      app_name_en: '',
      primary_color: '#1B365D',
      secondary_color: '#005A9C',
      accent_color: '#60C1E5',
      phone: '',
      whatsapp: '',
      email: '',
      address: '',
      delivery_area: '',
      description: '',
      currency: 'ج.م',
      delivery_fee: 0,
      free_delivery_threshold: null,
      opening_time: '',
      closing_time: '',
      social_links: { facebook: '', instagram: '', tiktok: '', x: '', website: '' },
    },
  });

  useEffect(() => {
    if (tenant) {
      reset(mapTenantToForm(tenant));
    }
  }, [tenant, reset]);

  const syncTenantEverywhere = (updatedTenant: TenantConfig) => {
    queryClient.setQueryData(queryKeys.merchant.settings, updatedTenant);
    queryClient.setQueryData<AuthUser | null>(queryKeys.auth.me, (prev) =>
      prev ? { ...prev, tenant: updatedTenant } : prev,
    );
    applyTenantThemeColors(updatedTenant.colors);
  };

  const updateMutation = useMutation({
    mutationFn: updateMerchantSettingsApi,
    onSuccess: (updatedTenant) => {
      syncTenantEverywhere(updatedTenant);
      pushToast({ tone: 'success', title: t('merchant.settings.successToast') });
    },
    onError: (error) => {
      const msg = error instanceof ApiError ? error.message : 'تعذر حفظ إعدادات التطبيق';
      pushToast({ tone: 'error', title: msg });
    },
  });

  const logoMutation = useMutation({
    mutationFn: uploadMerchantLogoApi,
    onSuccess: (updatedTenant) => {
      syncTenantEverywhere(updatedTenant);
      pushToast({ tone: 'success', title: t('merchant.settings.logoSuccessToast') });
    },
    onError: (error) => {
      const msg = error instanceof ApiError ? error.message : 'تعذر رفع شعار التطبيق';
      pushToast({ tone: 'error', title: msg });
    },
  });

  const appName = watch('app_name');
  const appNameEn = watch('app_name_en');
  const phone = watch('phone');
  const whatsapp = watch('whatsapp');
  const deliveryArea = watch('delivery_area');
  const primaryColor = watch('primary_color');
  const secondaryColor = watch('secondary_color');
  const accentColor = watch('accent_color');

  return (
    <AppShell
      title={t('merchant.settings.pageTitle')}
      subtitle={t('merchant.settings.pageSubtitle')}
      headerActions={
        <Button
          type="button"
          isLoading={updateMutation.isPending}
          disabled={!tenant}
          onClick={handleSubmit((values) => updateMutation.mutate(values))}
        >
          <Save className="w-4 h-4" aria-hidden="true" />
          <span>{t('common.saveChanges')}</span>
        </Button>
      }
    >
      {isLoading ? (
        <PageSkeleton />
      ) : isError || !tenant ? (
        <ErrorState onRetry={() => void refetch()} />
      ) : (
        <form
          onSubmit={handleSubmit((values) => updateMutation.mutate(values))}
          className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start"
          noValidate
        >
          {/* Main Settings Form (8 cols, vendor_profile layout) */}
          <Card className="lg:col-span-8 p-6 flex flex-col gap-6">
            <h2 className="font-headline text-title-lg text-on-surface">المعلومات الأساسية</h2>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              <Input
                label="اسم المتجر (بالعربية)"
                error={errors.app_name?.message}
                {...register('app_name')}
              />
              <Input
                label="الاسم بالإنجليزية"
                dir="ltr"
                className="text-start"
                error={errors.app_name_en?.message}
                {...register('app_name_en')}
              />
              <Input
                label="رقم التواصل المباشر"
                type="tel"
                dir="ltr"
                className="text-start tabular-nums"
                error={errors.phone?.message}
                {...register('phone')}
              />
              <Input
                label="رقم الواتساب"
                type="tel"
                dir="ltr"
                className="text-start tabular-nums"
                error={errors.whatsapp?.message}
                {...register('whatsapp')}
              />
              <Input
                label="البريد الإلكتروني للإدارة"
                type="email"
                dir="ltr"
                className="text-start"
                error={errors.email?.message}
                {...register('email')}
              />
              <Input
                label="نطاق التوصيل"
                placeholder="سموحة، رشدي، سيدي جابر..."
                error={errors.delivery_area?.message}
                {...register('delivery_area')}
              />
            </div>

            <Textarea
              label="عنوان المتجر التفصيلي"
              rows={2}
              error={errors.address?.message}
              {...register('address')}
            />

            <Textarea
              label="وصف المتجر للعملاء"
              rows={3}
              error={errors.description?.message}
              {...register('description')}
            />

            <BrandColorsSection
              register={register}
              watch={watch}
              setValue={setValue}
              errors={errors}
            />

            {/* Operations & Delivery Fees */}
            <div className="flex flex-col gap-4 pt-4 border-t border-outline-subtle">
              <h3 className="font-headline text-title-md text-on-surface">
                ساعات العمل ورسوم التوصيل
              </h3>
              <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                <Input
                  label="العملة"
                  placeholder="ج.م"
                  error={errors.currency?.message}
                  {...register('currency')}
                />
                <Input
                  label="رسوم التوصيل"
                  type="number"
                  step="0.01"
                  min="0"
                  className="tabular-nums"
                  error={errors.delivery_fee?.message}
                  {...register('delivery_fee', { valueAsNumber: true })}
                />
                <Input
                  label="حد التوصيل المجاني (اختياري)"
                  type="number"
                  step="0.01"
                  min="0"
                  className="tabular-nums"
                  error={errors.free_delivery_threshold?.message}
                  {...register('free_delivery_threshold', {
                    setValueAs: (v) =>
                      v === '' || v === null || v === undefined ? null : Number(v),
                  })}
                />
              </div>

              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                <Input
                  label="وقت فتح المتجر"
                  type="time"
                  className="tabular-nums"
                  error={errors.opening_time?.message}
                  {...register('opening_time')}
                />
                <Input
                  label="وقت الإغلاق"
                  type="time"
                  className="tabular-nums"
                  error={errors.closing_time?.message}
                  {...register('closing_time')}
                />
              </div>
            </div>

            <SocialLinksSection register={register} errors={errors} />
          </Card>

          {/* Application Icon Upload & Live Preview (4 cols) */}
          <div className="lg:col-span-4 lg:sticky lg:top-24">
            <MobileBrandPreview
              appName={appName}
              appNameEn={appNameEn ?? ''}
              phone={phone}
              whatsapp={whatsapp ?? ''}
              deliveryArea={deliveryArea ?? ''}
              primaryColor={primaryColor}
              secondaryColor={secondaryColor}
              accentColor={accentColor}
              logoUrl={tenant.logo_url}
              isUploadingLogo={logoMutation.isPending}
              onSelectLogoFile={(file) => logoMutation.mutate(file)}
            />
          </div>
        </form>
      )}
    </AppShell>
  );
}
