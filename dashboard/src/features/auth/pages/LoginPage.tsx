import { zodResolver } from '@hookform/resolvers/zod';
import { useMutation, useQuery } from '@tanstack/react-query';
import {
  ArrowRight,
  CheckCircle2,
  Lock,
  Mail,
  Phone,
  ShieldCheck,
  ShoppingBag,
  Store,
  User,
} from 'lucide-react';
import { useState } from 'react';
import { useForm } from 'react-hook-form';
import { useTranslation } from 'react-i18next';
import { z } from 'zod';
import {
  Badge,
  Button,
  Card,
  CardContent,
  CardSkeleton,
  EmptyState,
  ErrorState,
  Input,
} from '@/components/ui';
import { ApiError } from '@/lib/api';
import { useUiStore } from '@/stores/uiStore';
import type { AuthUser, TenantConfig } from '@/types/api';
import {
  customerLoginRequest,
  customerRegisterRequest,
  fetchPublicStoresRequest,
  type CustomerRegisterPayload,
} from '../api/authApi';
import { useLoginMutation } from '../hooks/useAuth';

const adminLoginSchema = z.object({
  email: z.string().trim().email('يرجى إدخال بريد إلكتروني صحيح'),
  password: z.string().min(6, 'كلمة المرور يجب أن تكون 6 أحرف على الأقل'),
});

const customerRegisterSchema = z
  .object({
    name: z.string().trim().min(2, 'الاسم يجب أن لا يقل عن حرفين'),
    phone: z.string().trim().min(8, 'أدخل رقم هاتف صحيح'),
    email: z.string().trim().email('البريد الإلكتروني غير صالح').optional().or(z.literal('')),
    password: z.string().min(8, 'كلمة المرور يجب أن تكون 8 أحرف على الأقل'),
    password_confirmation: z.string().min(8, 'تأكيد كلمة المرور مطلوب'),
  })
  .refine((data) => data.password === data.password_confirmation, {
    message: 'كلمتا المرور غير متطابقتين',
    path: ['password_confirmation'],
  });

const customerLoginSchema = z.object({
  identifier: z.string().trim().min(3, 'أدخل رقم الهاتف أو البريد الإلكتروني'),
  password: z.string().min(6, 'كلمة المرور يجب أن تكون 6 أحرف على الأقل'),
});

type AccountRoleChoice = 'choose' | 'customer' | 'admin';
type AdminFormValues = z.infer<typeof adminLoginSchema>;
type CustomerRegisterValues = z.infer<typeof customerRegisterSchema>;
type CustomerLoginValues = z.infer<typeof customerLoginSchema>;

function extractAuthError(err: unknown, fallback: string): string {
  if (err instanceof ApiError) {
    if (err.errors) {
      const firstKey = Object.keys(err.errors)[0];
      const msg = firstKey ? err.errors[firstKey]?.[0] : undefined;
      if (msg) return msg;
    }
    return err.message || fallback;
  }
  if (err instanceof Error && err.message) return err.message;
  return fallback;
}

export function LoginPage() {
  const { t } = useTranslation();
  const pushToast = useUiStore((s) => s.pushToast);

  const [roleChoice, setRoleChoice] = useState<AccountRoleChoice>('choose');
  const [selectedStore, setSelectedStore] = useState<TenantConfig | null>(null);
  const [customerMode, setCustomerMode] = useState<'register' | 'login'>('register');
  const [customerResult, setCustomerResult] = useState<{
    user: AuthUser;
    store: TenantConfig;
  } | null>(null);
  const [customerError, setCustomerError] = useState<string | null>(null);

  const loginMutation = useLoginMutation();

  const storesQuery = useQuery({
    queryKey: ['public', 'stores'],
    queryFn: fetchPublicStoresRequest,
    enabled: roleChoice === 'customer',
    staleTime: 60_000,
  });

  const adminForm = useForm<AdminFormValues>({
    resolver: zodResolver(adminLoginSchema),
    defaultValues: { email: '', password: '' },
  });

  const customerRegisterForm = useForm<CustomerRegisterValues>({
    resolver: zodResolver(customerRegisterSchema),
    defaultValues: {
      name: '',
      phone: '',
      email: '',
      password: '',
      password_confirmation: '',
    },
  });

  const customerLoginForm = useForm<CustomerLoginValues>({
    resolver: zodResolver(customerLoginSchema),
    defaultValues: {
      identifier: '',
      password: '',
    },
  });

  const customerRegisterMutation = useMutation({
    mutationFn: async (values: CustomerRegisterValues) => {
      if (!selectedStore) throw new Error('يرجى اختيار المتجر أولاً');
      const payload: CustomerRegisterPayload = {
        name: values.name,
        phone: values.phone,
        email: values.email || null,
        password: values.password,
        password_confirmation: values.password_confirmation,
      };
      return customerRegisterRequest(selectedStore.slug, payload);
    },
    onSuccess: (data) => {
      if (!selectedStore) return;
      setCustomerError(null);
      setCustomerResult({ user: data.user, store: selectedStore });
      pushToast({ title: t('auth.customerSuccessTitle'), tone: 'success' });
    },
    onError: (err) => {
      setCustomerError(extractAuthError(err, 'تعذر إنشاء حساب العميل.'));
    },
  });

  const customerLoginMutation = useMutation({
    mutationFn: async (values: CustomerLoginValues) => {
      if (!selectedStore) throw new Error('يرجى اختيار المتجر أولاً');
      return customerLoginRequest(selectedStore.slug, values);
    },
    onSuccess: (data) => {
      if (!selectedStore) return;
      setCustomerError(null);
      setCustomerResult({ user: data.user, store: selectedStore });
      pushToast({ title: t('auth.loginSuccess'), tone: 'success' });
    },
    onError: (err) => {
      setCustomerError(extractAuthError(err, 'بيانات دخول العميل غير صحيحة.'));
    },
  });

  const resetCustomerFlow = () => {
    setSelectedStore(null);
    setCustomerResult(null);
    setCustomerError(null);
    setCustomerMode('register');
    customerRegisterForm.reset();
    customerLoginForm.reset();
  };

  return (
    <div className="min-h-screen bg-surface flex items-center justify-center p-4 py-8">
      <div
        className={`w-full flex flex-col gap-6 ${
          roleChoice === 'customer' && !selectedStore ? 'max-w-2xl' : 'max-w-md'
        }`}
      >
        {/* Platform Brand Header */}
        <div className="flex flex-col items-center text-center gap-3">
          <div className="w-14 h-14 rounded-xl bg-primary text-on-primary flex items-center justify-center shadow-card">
            <Store className="w-7 h-7" aria-hidden="true" />
          </div>
          <div className="flex flex-col gap-1">
            <h1 className="font-headline text-headline-lg text-on-surface">
              {t('common.brandName')}
            </h1>
            <p className="font-body text-body-md text-on-surface-subtle">
              {t('common.platformSubtitle')}
            </p>
          </div>
        </div>

        {/* Step 1: Role Selector (Customer vs Admin/Management) */}
        {roleChoice === 'choose' ? (
          <Card>
            <CardContent className="p-6 flex flex-col gap-5">
              <div className="flex flex-col gap-1 text-center">
                <h2 className="font-headline text-title-lg text-on-surface">
                  {t('auth.roleGateTitle')}
                </h2>
                <p className="font-body text-body-sm text-on-surface-subtle">
                  {t('auth.roleGateSubtitle')}
                </p>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <button
                  type="button"
                  onClick={() => {
                    resetCustomerFlow();
                    setRoleChoice('customer');
                  }}
                  className="group flex flex-col items-center text-center gap-3 p-5 rounded-lg border-2 border-outline-subtle bg-surface hover:border-primary hover:bg-ice-surface/50 transition-colors cursor-pointer"
                >
                  <div className="w-12 h-12 rounded-xl bg-mint-surface text-on-mint-surface flex items-center justify-center">
                    <ShoppingBag className="w-6 h-6" aria-hidden="true" />
                  </div>
                  <div className="flex flex-col gap-1">
                    <span className="font-headline text-title-md text-on-surface">
                      {t('auth.customerCardTitle')}
                    </span>
                    <span className="font-body text-body-sm text-on-surface-subtle">
                      {t('auth.customerCardDesc')}
                    </span>
                  </div>
                </button>

                <button
                  type="button"
                  onClick={() => setRoleChoice('admin')}
                  className="group flex flex-col items-center text-center gap-3 p-5 rounded-lg border-2 border-outline-subtle bg-surface hover:border-primary hover:bg-ice-surface/50 transition-colors cursor-pointer"
                >
                  <div className="w-12 h-12 rounded-xl bg-ice-surface text-on-ice-surface flex items-center justify-center">
                    <ShieldCheck className="w-6 h-6" aria-hidden="true" />
                  </div>
                  <div className="flex flex-col gap-1">
                    <span className="font-headline text-title-md text-on-surface">
                      {t('auth.adminCardTitle')}
                    </span>
                    <span className="font-body text-body-sm text-on-surface-subtle">
                      {t('auth.adminCardDesc')}
                    </span>
                  </div>
                </button>
              </div>
            </CardContent>
          </Card>
        ) : null}

        {/* Flow A: Admin / Merchant / Staff Login */}
        {roleChoice === 'admin' ? (
          <Card>
            <CardContent className="p-6 flex flex-col gap-5">
              <div className="flex items-center justify-between gap-2">
                <button
                  type="button"
                  onClick={() => setRoleChoice('choose')}
                  className="inline-flex items-center gap-1.5 text-body-sm font-label text-primary hover:underline cursor-pointer"
                >
                  <ArrowRight className="w-4 h-4" aria-hidden="true" />
                  <span>{t('auth.changeRole')}</span>
                </button>
                <Badge variant="ice">{t('auth.adminCardTitle')}</Badge>
              </div>

              <div className="flex flex-col gap-1">
                <h2 className="font-headline text-title-lg text-on-surface">
                  {t('auth.loginTitle')}
                </h2>
                <p className="font-body text-body-sm text-on-surface-subtle">
                  {t('auth.loginSubtitle')}
                </p>
              </div>

              <form
                onSubmit={adminForm.handleSubmit((values) => loginMutation.mutate(values))}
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
                  error={adminForm.formState.errors.email?.message}
                  {...adminForm.register('email')}
                />

                <Input
                  label={t('auth.passwordLabel')}
                  type="password"
                  dir="ltr"
                  className="text-start"
                  autoComplete="current-password"
                  placeholder={t('auth.passwordPlaceholder')}
                  startIcon={<Lock className="w-4 h-4" />}
                  error={adminForm.formState.errors.password?.message}
                  {...adminForm.register('password')}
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
        ) : null}

        {/* Flow B: Customer -> Store Directory -> Customer Registration Inputs */}
        {roleChoice === 'customer' ? (
          <Card>
            <CardContent className="p-6 flex flex-col gap-5">
              <div className="flex items-center justify-between gap-2">
                <button
                  type="button"
                  onClick={() => {
                    if (selectedStore) {
                      resetCustomerFlow();
                    } else {
                      setRoleChoice('choose');
                    }
                  }}
                  className="inline-flex items-center gap-1.5 text-body-sm font-label text-primary hover:underline cursor-pointer"
                >
                  <ArrowRight className="w-4 h-4" aria-hidden="true" />
                  <span>{selectedStore ? t('auth.changeStore') : t('auth.changeRole')}</span>
                </button>
                <Badge variant="mint">{t('auth.customerCardTitle')}</Badge>
              </div>

              {/* Sub-step 1: Grid of Registered Apps with Logos + Names */}
              {!selectedStore ? (
                <div className="flex flex-col gap-4">
                  <div className="flex flex-col gap-1">
                    <h2 className="font-headline text-title-lg text-on-surface">
                      {t('auth.storesDirectoryTitle')}
                    </h2>
                    <p className="font-body text-body-sm text-on-surface-subtle">
                      {t('auth.storesDirectorySubtitle')}
                    </p>
                  </div>

                  {storesQuery.isLoading ? (
                    <CardSkeleton count={3} />
                  ) : storesQuery.isError ? (
                    <ErrorState
                      message={t('auth.storesError')}
                      onRetry={() => void storesQuery.refetch()}
                    />
                  ) : (storesQuery.data?.length ?? 0) === 0 ? (
                    <EmptyState
                      title={t('auth.storesEmpty')}
                      subtitle="سيتم عرض المتاجر المفعلة هنا فور جاهزيتها."
                    />
                  ) : (
                    <div className="grid grid-cols-2 sm:grid-cols-3 gap-4">
                      {storesQuery.data?.map((store) => (
                        <button
                          key={store.id}
                          type="button"
                          onClick={() => {
                            setSelectedStore(store);
                            setCustomerError(null);
                            setCustomerResult(null);
                            setCustomerMode('register');
                          }}
                          className="flex flex-col items-center justify-center gap-3 p-4 rounded-lg border border-outline-subtle bg-surface hover:border-primary hover:bg-ice-surface/50 transition-colors cursor-pointer text-center"
                        >
                          {store.logo_thumb_url || store.logo_url ? (
                            <img
                              src={store.logo_thumb_url ?? store.logo_url ?? ''}
                              alt={store.app_name}
                              loading="lazy"
                              decoding="async"
                              className="w-16 h-16 rounded-xl object-cover border border-outline-subtle bg-surface-card"
                            />
                          ) : (
                            <div
                              style={{ backgroundColor: store.colors.primary }}
                              className="w-16 h-16 rounded-xl text-on-primary flex items-center justify-center shadow-card"
                            >
                              <Store className="w-7 h-7" aria-hidden="true" />
                            </div>
                          )}
                          <span className="font-title text-title-sm text-on-surface line-clamp-2">
                            {store.app_name}
                          </span>
                        </button>
                      ))}
                    </div>
                  )}
                </div>
              ) : customerResult ? (
                /* Sub-step 3: Customer Registered / Signed-In Confirmation */
                <div className="flex flex-col items-center text-center gap-4 py-4">
                  <div className="w-14 h-14 rounded-full bg-success-container text-on-success-container flex items-center justify-center">
                    <CheckCircle2 className="w-7 h-7" aria-hidden="true" />
                  </div>
                  <div className="flex flex-col gap-1">
                    <h2 className="font-headline text-title-lg text-on-surface">
                      {t('auth.customerSuccessTitle')}
                    </h2>
                    <p className="font-body text-body-sm text-on-surface-subtle">
                      {t('auth.customerSuccessSubtitle')}
                    </p>
                  </div>

                  <div className="w-full rounded-lg border border-outline-subtle bg-surface p-4 flex items-center justify-between gap-3 text-start">
                    <div className="flex items-center gap-3">
                      {customerResult.store.logo_thumb_url || customerResult.store.logo_url ? (
                        <img
                          src={
                            customerResult.store.logo_thumb_url ??
                            customerResult.store.logo_url ??
                            ''
                          }
                          alt={customerResult.store.app_name}
                          className="w-12 h-12 rounded-xl object-cover border border-outline-subtle"
                        />
                      ) : (
                        <div className="w-12 h-12 rounded-xl bg-primary text-on-primary flex items-center justify-center">
                          <Store className="w-6 h-6" aria-hidden="true" />
                        </div>
                      )}
                      <div>
                        <p className="font-title text-title-sm text-on-surface">
                          {customerResult.store.app_name}
                        </p>
                        <p className="font-body text-body-sm text-on-surface-subtle">
                          {customerResult.user.name} — {customerResult.user.phone}
                        </p>
                      </div>
                    </div>
                    <Badge variant="mint">{customerResult.store.slug}</Badge>
                  </div>

                  <Button
                    type="button"
                    variant="outline"
                    onClick={resetCustomerFlow}
                    className="w-full"
                  >
                    {t('auth.changeStore')}
                  </Button>
                </div>
              ) : (
                /* Sub-step 2: Customer Registration / Login Inputs for Selected App */
                <div className="flex flex-col gap-4">
                  {/* Selected Store Identity Bar */}
                  <div className="flex items-center gap-3 p-3 rounded-lg border border-outline bg-ice-surface">
                    {selectedStore.logo_thumb_url || selectedStore.logo_url ? (
                      <img
                        src={selectedStore.logo_thumb_url ?? selectedStore.logo_url ?? ''}
                        alt={selectedStore.app_name}
                        className="w-12 h-12 rounded-xl object-cover border border-outline-subtle bg-surface-card shrink-0"
                      />
                    ) : (
                      <div
                        style={{ backgroundColor: selectedStore.colors.primary }}
                        className="w-12 h-12 rounded-xl text-on-primary flex items-center justify-center shrink-0"
                      >
                        <Store className="w-6 h-6" aria-hidden="true" />
                      </div>
                    )}
                    <div className="flex flex-col">
                      <span className="font-headline text-title-md text-on-ice-surface">
                        {selectedStore.app_name}
                      </span>
                      <span className="font-body text-body-sm text-on-ice-surface/80">
                        {customerMode === 'register'
                          ? t('auth.customerRegisterTitle')
                          : t('auth.customerLoginTitle')}
                      </span>
                    </div>
                  </div>

                  {customerError ? (
                    <div className="rounded-md bg-error-container px-3.5 py-2.5 text-body-sm text-on-error-container">
                      {customerError}
                    </div>
                  ) : null}

                  {customerMode === 'register' ? (
                    <form
                      onSubmit={customerRegisterForm.handleSubmit((values) =>
                        customerRegisterMutation.mutate(values),
                      )}
                      className="flex flex-col gap-3.5"
                      noValidate
                    >
                      <Input
                        label={t('auth.customerNameLabel')}
                        placeholder={t('auth.customerNamePlaceholder')}
                        startIcon={<User className="w-4 h-4" />}
                        error={customerRegisterForm.formState.errors.name?.message}
                        {...customerRegisterForm.register('name')}
                      />

                      <Input
                        label={t('auth.customerPhoneLabel')}
                        dir="ltr"
                        className="text-start"
                        placeholder={t('auth.customerPhonePlaceholder')}
                        startIcon={<Phone className="w-4 h-4" />}
                        error={customerRegisterForm.formState.errors.phone?.message}
                        {...customerRegisterForm.register('phone')}
                      />

                      <Input
                        label={t('auth.customerOptionalEmailLabel')}
                        type="email"
                        dir="ltr"
                        className="text-start"
                        placeholder={t('auth.emailPlaceholder')}
                        startIcon={<Mail className="w-4 h-4" />}
                        error={customerRegisterForm.formState.errors.email?.message}
                        {...customerRegisterForm.register('email')}
                      />

                      <Input
                        label={t('auth.passwordLabel')}
                        type="password"
                        dir="ltr"
                        className="text-start"
                        placeholder={t('auth.passwordPlaceholder')}
                        startIcon={<Lock className="w-4 h-4" />}
                        error={customerRegisterForm.formState.errors.password?.message}
                        {...customerRegisterForm.register('password')}
                      />

                      <Input
                        label={t('auth.customerPasswordConfirmLabel')}
                        type="password"
                        dir="ltr"
                        className="text-start"
                        placeholder={t('auth.passwordPlaceholder')}
                        startIcon={<Lock className="w-4 h-4" />}
                        error={customerRegisterForm.formState.errors.password_confirmation?.message}
                        {...customerRegisterForm.register('password_confirmation')}
                      />

                      <Button
                        type="submit"
                        size="lg"
                        isLoading={customerRegisterMutation.isPending}
                        className="w-full mt-1"
                      >
                        {t('auth.submitCustomerRegister')}
                      </Button>
                    </form>
                  ) : (
                    <form
                      onSubmit={customerLoginForm.handleSubmit((values) =>
                        customerLoginMutation.mutate(values),
                      )}
                      className="flex flex-col gap-3.5"
                      noValidate
                    >
                      <Input
                        label={t('auth.customerIdentifierLabel')}
                        dir="ltr"
                        className="text-start"
                        placeholder={t('auth.customerPhonePlaceholder')}
                        startIcon={<Phone className="w-4 h-4" />}
                        error={customerLoginForm.formState.errors.identifier?.message}
                        {...customerLoginForm.register('identifier')}
                      />

                      <Input
                        label={t('auth.passwordLabel')}
                        type="password"
                        dir="ltr"
                        className="text-start"
                        placeholder={t('auth.passwordPlaceholder')}
                        startIcon={<Lock className="w-4 h-4" />}
                        error={customerLoginForm.formState.errors.password?.message}
                        {...customerLoginForm.register('password')}
                      />

                      <Button
                        type="submit"
                        size="lg"
                        isLoading={customerLoginMutation.isPending}
                        className="w-full mt-1"
                      >
                        {t('auth.submitCustomerLogin')}
                      </Button>
                    </form>
                  )}

                  <div className="pt-2 border-t border-outline-subtle text-center">
                    <button
                      type="button"
                      onClick={() => {
                        setCustomerError(null);
                        setCustomerMode((prev) => (prev === 'register' ? 'login' : 'register'));
                      }}
                      className="text-body-sm font-label text-primary hover:underline cursor-pointer"
                    >
                      {customerMode === 'register'
                        ? t('auth.switchToCustomerLogin')
                        : t('auth.switchToCustomerRegister')}
                    </button>
                  </div>
                </div>
              )}
            </CardContent>
          </Card>
        ) : null}
      </div>
    </div>
  );
}
