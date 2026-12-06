import { useEffect, useState } from 'react';
import { zodResolver } from '@hookform/resolvers/zod';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import { CheckCircle2, Sparkles } from 'lucide-react';
import { useForm } from 'react-hook-form';
import { useTranslation } from 'react-i18next';
import { useNavigate } from 'react-router-dom';
import { AppShell } from '@/components/layout/AppShell';
import { Button, Card, Input, Textarea } from '@/components/ui';
import { useAuthMe } from '@/features/auth/hooks/useAuth';
import { ApiError } from '@/lib/api';
import { queryKeys } from '@/lib/queryKeys';
import { applyTenantThemeColors } from '@/lib/theme';
import { useUiStore } from '@/stores/uiStore';
import type { AuthUser } from '@/types/api';
import { submitOnboardingApi } from '../api/merchantApi';
import { BrandColorsSection, SocialLinksSection } from '../components/BrandIdentityFields';
import { MobileBrandPreview } from '../components/MobileBrandPreview';
import { onboardingSchema, type OnboardingFormValues } from '../schemas/merchantSchemas';

export function MerchantOnboardingPage() {
  const { t } = useTranslation();
  const navigate = useNavigate();
  const queryClient = useQueryClient();
  const pushToast = useUiStore((s) => s.pushToast);
  const { data: user } = useAuthMe();
  const tenant = user?.tenant;

  const [logoFile, setLogoFile] = useState<File | null>(null);
  const [logoPreviewUrl, setLogoPreviewUrl] = useState<string | null>(tenant?.logo_url ?? null);

  const {
    register,
    handleSubmit,
    watch,
    setValue,
    reset,
    formState: { errors },
  } = useForm<OnboardingFormValues>({
    resolver: zodResolver(onboardingSchema),
    defaultValues: {
      app_name: tenant?.app_name ?? '',
      app_name_en: tenant?.app_name_en ?? '',
      primary_color: tenant?.colors.primary ?? '#1B365D',
      secondary_color: tenant?.colors.secondary ?? '#005A9C',
      accent_color: tenant?.colors.accent ?? '#60C1E5',
      phone: tenant?.contact.phone ?? '',
      whatsapp: tenant?.contact.whatsapp ?? '',
      email: tenant?.contact.email ?? user?.email ?? '',
      address: tenant?.contact.address ?? '',
      social_links: {
        facebook: tenant?.contact.social_links?.facebook ?? '',
        instagram: tenant?.contact.social_links?.instagram ?? '',
        tiktok: tenant?.contact.social_links?.tiktok ?? '',
        x: tenant?.contact.social_links?.x ?? '',
        website: tenant?.contact.social_links?.website ?? '',
      },
    },
  });

  useEffect(() => {
    if (!tenant) return;
    reset({
      app_name: tenant.app_name ?? '',
      app_name_en: tenant.app_name_en ?? '',
      primary_color: tenant.colors.primary ?? '#1B365D',
      secondary_color: tenant.colors.secondary ?? '#005A9C',
      accent_color: tenant.colors.accent ?? '#60C1E5',
      phone: tenant.contact.phone ?? '',
      whatsapp: tenant.contact.whatsapp ?? '',
      email: tenant.contact.email ?? user?.email ?? '',
      address: tenant.contact.address ?? '',
      social_links: {
        facebook: tenant.contact.social_links?.facebook ?? '',
        instagram: tenant.contact.social_links?.instagram ?? '',
        tiktok: tenant.contact.social_links?.tiktok ?? '',
        x: tenant.contact.social_links?.x ?? '',
        website: tenant.contact.social_links?.website ?? '',
      },
    });
    if (!logoFile) {
      setLogoPreviewUrl(tenant.logo_url ?? null);
    }
  }, [tenant, user?.email, reset, logoFile]);

  const onboardingMutation = useMutation({
    mutationFn: (values: OnboardingFormValues) => submitOnboardingApi(values, logoFile),
    onSuccess: (updatedTenant) => {
      queryClient.setQueryData<AuthUser | null>(queryKeys.auth.me, (prev) =>
        prev ? { ...prev, tenant: updatedTenant } : prev,
      );
      queryClient.setQueryData(queryKeys.merchant.settings, updatedTenant);
      applyTenantThemeColors(updatedTenant.colors);
      pushToast({
        tone: 'success',
        title: t('merchant.onboarding.successToast'),
      });
      navigate('/merchant', { replace: true });
    },
    onError: (error) => {
      const msg = error instanceof ApiError ? error.message : 'تعذر حفظ بيانات الإعداد الأولي';
      pushToast({ tone: 'error', title: msg });
    },
  });

  const handleLogoSelected = (file: File) => {
    setLogoFile(file);
    const reader = new FileReader();
    reader.onload = () => {
      if (typeof reader.result === 'string') {
        setLogoPreviewUrl(reader.result);
      }
    };
    reader.readAsDataURL(file);
  };

  const appName = watch('app_name');
  const appNameEn = watch('app_name_en');
  const phone = watch('phone');
  const whatsapp = watch('whatsapp');
  const primaryColor = watch('primary_color');
  const secondaryColor = watch('secondary_color');
  const accentColor = watch('accent_color');

  return (
    <AppShell
      title={t('merchant.onboarding.pageTitle')}
      subtitle={t('merchant.onboarding.pageSubtitle')}
      headerActions={
        <Button
          type="button"
          isLoading={onboardingMutation.isPending}
          onClick={handleSubmit((values) => onboardingMutation.mutate(values))}
        >
          <CheckCircle2 className="w-4 h-4" aria-hidden="true" />
          <span>{t('merchant.onboarding.submitButton')}</span>
        </Button>
      }
    >
      <div className="flex flex-col gap-6">
        <div className="rounded-lg bg-ice-surface border border-outline p-4 flex items-start gap-3">
          <Sparkles className="w-5 h-5 text-primary shrink-0 mt-0.5" aria-hidden="true" />
          <div className="flex flex-col gap-0.5">
            <span className="font-headline text-title-sm text-primary-deep">
              مرحباً بك! خطوة واحدة فقط قبل فتح لوحة المتجر
            </span>
            <p className="font-body text-body-sm text-on-ice-surface">
              أكمل هوية التطبيق الأساسية (الشعار، الاسم، الألوان، وبيانات التواصل) ليتم تفعيل تطبيقك
              فوراً لعملائك.
            </p>
          </div>
        </div>

        <form
          onSubmit={handleSubmit((values) => onboardingMutation.mutate(values))}
          className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start"
          noValidate
        >
          {/* Main Form (8 cols) */}
          <Card className="lg:col-span-8 p-6 flex flex-col gap-6">
            <div className="flex flex-col gap-1">
              <h2 className="font-headline text-title-lg text-on-surface">هوية التطبيق</h2>
              <p className="font-body text-body-sm text-on-surface-subtle">
                الاسم الظاهر في الشاشة الرئيسية وإشعارات العملاء.
              </p>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              <Input
                label="اسم التطبيق / المتجر (بالعربية)"
                placeholder="مثال: سوبر ماركت الخير"
                error={errors.app_name?.message}
                {...register('app_name')}
              />
              <Input
                label="الاسم بالإنجليزية (اختياري)"
                dir="ltr"
                className="text-start"
                placeholder="Al-Khair Market"
                error={errors.app_name_en?.message}
                {...register('app_name_en')}
              />
            </div>

            <BrandColorsSection
              register={register}
              watch={watch}
              setValue={setValue}
              errors={errors}
            />

            <div className="flex flex-col gap-4 pt-4 border-t border-outline-subtle">
              <h3 className="font-headline text-title-md text-on-surface">بيانات التواصل</h3>
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                <Input
                  label="رقم الهاتف المباشر"
                  type="tel"
                  dir="ltr"
                  className="text-start tabular-nums"
                  placeholder="+20 100 000 0000"
                  error={errors.phone?.message}
                  {...register('phone')}
                />
                <Input
                  label="رقم الواتساب (اختياري)"
                  type="tel"
                  dir="ltr"
                  className="text-start tabular-nums"
                  placeholder="+20 100 000 0000"
                  error={errors.whatsapp?.message}
                  {...register('whatsapp')}
                />
                <Input
                  label="البريد الإلكتروني للتواصل"
                  type="email"
                  dir="ltr"
                  className="text-start md:col-span-2"
                  placeholder="contact@yourstore.com"
                  error={errors.email?.message}
                  {...register('email')}
                />
              </div>
              <Textarea
                label="عنوان المتجر"
                rows={3}
                placeholder="الشارع، الحي، المدينة..."
                error={errors.address?.message}
                {...register('address')}
              />
            </div>

            <SocialLinksSection register={register} errors={errors} />

            <div className="flex items-center justify-end pt-2">
              <Button type="submit" size="lg" isLoading={onboardingMutation.isPending}>
                <CheckCircle2 className="w-4 h-4" aria-hidden="true" />
                <span>{t('merchant.onboarding.submitButton')}</span>
              </Button>
            </div>
          </Card>

          {/* Live App Preview & Logo Upload (4 cols) */}
          <div className="lg:col-span-4 lg:sticky lg:top-24">
            <MobileBrandPreview
              appName={appName}
              appNameEn={appNameEn ?? ''}
              phone={phone}
              whatsapp={whatsapp ?? ''}
              primaryColor={primaryColor}
              secondaryColor={secondaryColor}
              accentColor={accentColor}
              logoUrl={logoPreviewUrl}
              onSelectLogoFile={handleLogoSelected}
            />
          </div>
        </form>
      </div>
    </AppShell>
  );
}
