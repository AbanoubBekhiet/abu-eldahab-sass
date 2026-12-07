import { zodResolver } from '@hookform/resolvers/zod';
import { Lock, Mail } from 'lucide-react';
import { useForm } from 'react-hook-form';
import { useTranslation } from 'react-i18next';
import { z } from 'zod';
import { Button, Card, CardContent, Input } from '@/components/ui';
import { useLoginMutation } from '../hooks/useAuth';

const adminLoginSchema = z.object({
  email: z.string().trim().email('يرجى إدخال بريد إلكتروني صحيح'),
  password: z.string().min(6, 'كلمة المرور يجب أن تكون 6 أحرف على الأقل'),
});

type AdminFormValues = z.infer<typeof adminLoginSchema>;

export function LoginPage() {
  const { t } = useTranslation();
  const loginMutation = useLoginMutation();

  const {
    register,
    handleSubmit,
    formState: { errors },
  } = useForm<AdminFormValues>({
    resolver: zodResolver(adminLoginSchema),
    defaultValues: { email: '', password: '' },
  });

  return (
    <div className="min-h-screen bg-surface flex items-center justify-center p-4 py-8">
      <div className="w-full max-w-md flex flex-col gap-6">
        {/* Platform Brand Header */}
        <div className="flex flex-col items-center text-center gap-3">
          <img
            src="/app-logo.png"
            alt={t('common.brandName')}
            className="w-20 h-20 rounded-2xl object-cover border border-outline-subtle bg-surface-card shadow-card"
          />
          <div className="flex flex-col gap-1">
            <h1 className="font-headline text-headline-lg text-on-surface">
              {t('common.brandName')}
            </h1>
            <p className="font-body text-body-md text-on-surface-subtle">
              {t('common.platformSubtitle')}
            </p>
          </div>
        </div>

        {/* Management Login Card (Super Admin / Merchant Admin / Sub-Admin) */}
        <Card>
          <CardContent className="p-6 flex flex-col gap-5">
            <div className="flex flex-col gap-1">
              <h2 className="font-headline text-title-lg text-on-surface">
                {t('auth.loginTitle')}
              </h2>
              <p className="font-body text-body-sm text-on-surface-subtle">
                {t('auth.loginSubtitle')}
              </p>
            </div>

            <form
              onSubmit={handleSubmit((values) => loginMutation.mutate(values))}
              className="flex flex-col gap-4"
              noValidate
            >
              <Input
                label={t('auth.emailLabel')}
                type="email"
                dir="ltr"
                className="text-start"
                autoComplete="email"
                placeholder={t('auth.emailPlaceholder')}
                startIcon={<Mail className="w-4 h-4" />}
                error={errors.email?.message}
                {...register('email')}
              />

              <Input
                label={t('auth.passwordLabel')}
                type="password"
                dir="ltr"
                className="text-start"
                autoComplete="current-password"
                placeholder={t('auth.passwordPlaceholder')}
                startIcon={<Lock className="w-4 h-4" />}
                error={errors.password?.message}
                {...register('password')}
              />

              <Button
                type="submit"
                size="lg"
                isLoading={loginMutation.isPending}
                className="w-full mt-1"
              >
                {t('auth.submitLogin')}
              </Button>
            </form>

            <div className="pt-3 border-t border-outline-subtle text-center">
              <p className="font-body text-body-sm text-on-surface-subtle">
                {t('auth.noSelfSignupHint')}
              </p>
            </div>
          </CardContent>
        </Card>
      </div>
    </div>
  );
}
