import { zodResolver } from '@hookform/resolvers/zod';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import { useForm } from 'react-hook-form';
import { useTranslation } from 'react-i18next';
import { Button, Dialog, Input } from '@/components/ui';
import { ApiError } from '@/lib/api';
import { queryKeys } from '@/lib/queryKeys';
import { useUiStore } from '@/stores/uiStore';
import { createAdminTenantApi } from '../api/adminApi';
import { createTenantSchema, type CreateTenantFormValues } from '../schemas/adminSchemas';

interface CreateTenantDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
}

export function CreateTenantDialog({ open, onOpenChange }: CreateTenantDialogProps) {
  const { t } = useTranslation();
  const queryClient = useQueryClient();
  const pushToast = useUiStore((s) => s.pushToast);

  const {
    register,
    handleSubmit,
    reset,
    formState: { errors },
  } = useForm<CreateTenantFormValues>({
    resolver: zodResolver(createTenantSchema),
    defaultValues: {
      app_name: '',
      app_name_en: '',
      slug: '',
      admin_name: '',
      admin_email: '',
      admin_phone: '',
      admin_password: '',
      primary_color: '#1B365D',
      secondary_color: '#005A9C',
      accent_color: '#60C1E5',
    },
  });

  const createMutation = useMutation({
    mutationFn: createAdminTenantApi,
    onSuccess: (tenant) => {
      void queryClient.invalidateQueries({ queryKey: ['admin', 'tenants'] });
      void queryClient.invalidateQueries({ queryKey: queryKeys.admin.overview });
      void queryClient.invalidateQueries({ queryKey: ['admin', 'audit-logs'] });
      reset();
      onOpenChange(false);
      pushToast({
        tone: 'success',
        title: `تم إنشاء المتجر "${tenant.app_name}" بنجاح`,
        description: 'المتجر الآن بانتظار إكمال التاجر لإعداد التطبيق الأولي.',
      });
    },
    onError: (error) => {
      const msg = error instanceof ApiError ? error.message : 'تعذر إنشاء المتجر';
      pushToast({ tone: 'error', title: msg });
    },
  });

  return (
    <Dialog
      open={open}
      onOpenChange={onOpenChange}
      title="إضافة تاجر ومتجر جديد"
      description="ينشئ المشرف العام حساب التاجر ومتجره، ثم يبدأ التاجر بإعداد هوية تطبيقه عند أول تسجيل دخول."
      maxWidthClassName="max-w-xl"
    >
      <form
        onSubmit={handleSubmit((values) => createMutation.mutate(values))}
        className="flex flex-col gap-4"
        noValidate
      >
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
          <Input
            label="اسم المتجر (بالعربية)"
            placeholder="مثال: أسواق السلام"
            error={errors.app_name?.message}
            {...register('app_name')}
          />
          <Input
            label="الاسم بالإنجليزية (اختياري)"
            dir="ltr"
            className="text-start"
            placeholder="Al-Salam Market"
            error={errors.app_name_en?.message}
            {...register('app_name_en')}
          />
        </div>

        <Input
          label="المعرّف الفريد Slug (اختياري — يُولّد تلقائياً)"
          dir="ltr"
          className="text-start"
          placeholder="alsalam-market"
          error={errors.slug?.message}
          {...register('slug')}
        />

        <div className="pt-2 border-t border-outline-subtle flex flex-col gap-3">
          <h3 className="font-headline text-title-sm text-on-surface">
            بيانات مدير المتجر (التاجر)
          </h3>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <Input
              label="اسم التاجر"
              placeholder="مثال: محمود حسن"
              error={errors.admin_name?.message}
              {...register('admin_name')}
            />
            <Input
              label="رقم الهاتف (اختياري)"
              type="tel"
              dir="ltr"
              className="text-start tabular-nums"
              placeholder="+20 100 000 0000"
              error={errors.admin_phone?.message}
              {...register('admin_phone')}
            />
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <Input
              label="البريد الإلكتروني لتسجيل الدخول"
              type="email"
              dir="ltr"
              className="text-start"
              placeholder="owner@store.com"
              error={errors.admin_email?.message}
              {...register('admin_email')}
            />
            <Input
              label="كلمة المرور المبدئية"
              type="password"
              dir="ltr"
              className="text-start"
              placeholder="8 أحرف على الأقل"
              error={errors.admin_password?.message}
              {...register('admin_password')}
            />
          </div>
        </div>

        <div className="flex items-center justify-end gap-2 pt-3 border-t border-outline-subtle">
          <Button type="button" variant="outline" onClick={() => onOpenChange(false)}>
            {t('common.cancel')}
          </Button>
          <Button type="submit" isLoading={createMutation.isPending}>
            إنشاء التاجر
          </Button>
        </div>
      </form>
    </Dialog>
  );
}
