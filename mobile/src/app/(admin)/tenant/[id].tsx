import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useLocalSearchParams, useRouter } from 'expo-router';
import { CheckCircle2, ShieldAlert, ShieldBan, Store } from 'lucide-react-native';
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
  activateAdminTenantApi,
  fetchAdminTenantDetailApi,
  impersonateAdminTenantApi,
  recordAdminTenantRentPaymentApi,
  suspendAdminTenantApi,
} from '@/api/managementApi';
import {
  DARK_MODAL_BACKDROP_STYLE,
  KpiCard,
  TENANT_STATUS_DISPLAY,
} from '@/components/management/ManagementShared';
import { AppBadge } from '@/components/ui/AppBadge';
import { AppButton } from '@/components/ui/AppButton';
import { AppImage } from '@/components/ui/AppImage';
import { AppInput } from '@/components/ui/AppInput';
import { ScreenHeader } from '@/components/ui/ScreenHeader';
import { ConfirmDialog, ErrorState, SkeletonBox } from '@/components/ui/StateViews';
import { extractErrorMessage } from '@/lib/api';
import { formatCurrency, formatDateTime, formatNumber } from '@/lib/format';
import { queryKeys } from '@/lib/queryKeys';
import { useSessionStore } from '@/stores/sessionStore';
import { useToastStore } from '@/stores/toastStore';
import { useBrandTheme } from '@/theme/BrandThemeProvider';

import type { TenantDetail } from '@/types/storefront';

function MobileRentPaymentCard({
  tenantId,
  detail,
}: {
  tenantId: number;
  detail: TenantDetail;
}) {
  const queryClient = useQueryClient();
  const showToast = useToastStore((s) => s.showToast);
  const defaultMonth = detail.current_month ?? new Date().toISOString().slice(0, 7);
  const initialMatched = detail.rent_payments?.find((p) => p.billing_month === defaultMonth);

  const [billingMonth, setBillingMonth] = useState(defaultMonth);
  const [isPaid, setIsPaid] = useState(initialMatched?.is_paid ?? false);
  const [amountInput, setAmountInput] = useState(
    initialMatched?.amount !== null && initialMatched?.amount !== undefined
      ? String(initialMatched.amount)
      : '',
  );
  const [noteInput, setNoteInput] = useState(initialMatched?.note ?? '');

  const rentMutation = useMutation({
    mutationFn: () => {
      const parsedAmount = amountInput.trim() ? Number(amountInput) : null;
      return recordAdminTenantRentPaymentApi(tenantId, {
        billing_month: billingMonth.trim() || defaultMonth,
        is_paid: isPaid,
        amount: parsedAmount !== null && Number.isFinite(parsedAmount) ? parsedAmount : null,
        note: noteInput.trim() || null,
      });
    },
    onSuccess: (res) => {
      void queryClient.invalidateQueries({ queryKey: queryKeys.admin.tenant(tenantId) });
      void queryClient.invalidateQueries({ queryKey: ['admin', 'tenants'] });
      showToast(
        res.rent_payment.is_paid
          ? `تم تأكيد سداد شهر ${res.rent_payment.billing_month}`
          : `تم تسجيل شهر ${res.rent_payment.billing_month} كغير مدفوع`,
        'success',
      );
    },
    onError: (err) => {
      showToast(extractErrorMessage(err, 'تعذر حفظ حالة الإيجار.'), 'error');
    },
  });

  return (
    <View className="rounded-xl border border-outline-subtle bg-surface-card p-4 gap-3">
      <Text className="font-headline text-base text-on-surface text-right">
        متابعة سداد الإيجار الشهري
      </Text>

      <AppInput
        label="الشهر (YYYY-MM)"
        placeholder="2026-12"
        value={billingMonth}
        onChangeText={(next) => {
          setBillingMonth(next);
          const found = detail.rent_payments?.find((p) => p.billing_month === next.trim());
          if (found) {
            setIsPaid(found.is_paid);
            setAmountInput(found.amount !== null ? String(found.amount) : '');
            setNoteInput(found.note ?? '');
          }
        }}
      />

      <AppInput
        label="المبلغ (اختياري)"
        keyboardType="numeric"
        placeholder="1500"
        value={amountInput}
        onChangeText={setAmountInput}
      />

      <View className="flex-row items-center justify-between rounded-lg border border-outline-subtle bg-surface p-3">
        <Switch value={isPaid} onValueChange={setIsPaid} />
        <Text className="font-title text-sm text-on-surface">
          {isPaid ? 'تم دفع الإيجار' : 'لم يُدفع الإيجار بعد'}
        </Text>
      </View>

      <AppInput
        label="ملاحظات السداد (اختياري)"
        placeholder="تحويل بنكي / نقدي..."
        value={noteInput}
        onChangeText={setNoteInput}
      />

      <AppButton
        label="حفظ حالة السداد"
        loading={rentMutation.isPending}
        onPress={() => rentMutation.mutate()}
        fullWidth
      />

      {(detail.rent_payments?.length ?? 0) > 0 ? (
        <View className="gap-2 pt-2 border-t border-outline-subtle">
          <Text className="font-title text-xs text-on-surface-muted text-right">
            سجل المدفوعات المسجلة
          </Text>
          {detail.rent_payments?.map((p) => (
            <View
              key={p.id}
              className="flex-row items-center justify-between rounded-lg bg-surface p-2.5"
            >
              <AppBadge
                label={p.is_paid ? 'مدفوع' : 'غير مدفوع'}
                tone={p.is_paid ? 'success' : 'warning'}
              />
              <View className="items-end">
                <Text className="font-headline text-xs text-on-surface">
                  {p.billing_month}
                  {p.amount !== null ? ` • ${formatCurrency(p.amount)}` : ''}
                </Text>
                <Text className="font-body text-[11px] text-on-surface-subtle">
                  {p.paid_at ? formatDateTime(p.paid_at) : formatDateTime(p.updated_at)}
                </Text>
              </View>
            </View>
          ))}
        </View>
      ) : null}
    </View>
  );
}

export default function AdminTenantProfileMobileScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const tenantId = Number(id);
  const router = useRouter();
  const queryClient = useQueryClient();
  const palette = useBrandTheme();
  const startImpersonation = useSessionStore((s) => s.startImpersonation);
  const showToast = useToastStore((s) => s.showToast);

  const [suspendOpen, setSuspendOpen] = useState(false);
  const [suspendReason, setSuspendReason] = useState('');
  const [impersonateOpen, setImpersonateOpen] = useState(false);

  const detailQuery = useQuery({
    queryKey: queryKeys.admin.tenant(Number.isFinite(tenantId) ? tenantId : 'none'),
    queryFn: () => fetchAdminTenantDetailApi(tenantId),
    enabled: Number.isFinite(tenantId) && tenantId > 0,
  });

  const suspendMutation = useMutation({
    mutationFn: () => suspendAdminTenantApi(tenantId, suspendReason.trim() || null),
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: queryKeys.admin.tenant(tenantId) });
      void queryClient.invalidateQueries({ queryKey: ['admin', 'tenants'] });
      void queryClient.invalidateQueries({ queryKey: queryKeys.admin.overview });
      setSuspendOpen(false);
      setSuspendReason('');
      showToast('تم إيقاف المنصة مؤقتاً', 'info');
    },
    onError: (err) => showToast(extractErrorMessage(err, 'تعذر إيقاف المنصة.'), 'error'),
  });

  const activateMutation = useMutation({
    mutationFn: () => activateAdminTenantApi(tenantId),
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: queryKeys.admin.tenant(tenantId) });
      void queryClient.invalidateQueries({ queryKey: ['admin', 'tenants'] });
      void queryClient.invalidateQueries({ queryKey: queryKeys.admin.overview });
      showToast('تم إعادة تفعيل المنصة', 'success');
    },
    onError: (err) => showToast(extractErrorMessage(err, 'تعذر تفعيل المنصة.'), 'error'),
  });

  const impersonateMutation = useMutation({
    mutationFn: () => impersonateAdminTenantApi(tenantId),
    onSuccess: async (res) => {
      setImpersonateOpen(false);
      await startImpersonation(res.user, res.token);
      queryClient.clear();
      showToast(`دخلت بوضع الانتحال إلى ${res.impersonated_tenant.app_name}`, 'info');
      router.replace('/(merchant)/(tabs)');
    },
    onError: (err) => showToast(extractErrorMessage(err, 'تعذر بدء الانتحال.'), 'error'),
  });

  const data = detailQuery.data;
  const tenant = data?.tenant;

  return (
    <SafeAreaView className="flex-1 bg-surface" edges={['bottom']}>
      <ScreenHeader
        title={tenant ? tenant.app_name : 'بروفايل المنصة'}
        subtitle="بيانات المنصة وسداد الإيجار الشهري"
        onBack={() =>
          router.canGoBack() ? router.back() : router.replace('/(admin)/(tabs)/tenants')
        }
      />

      <ScrollView
        contentContainerClassName="gap-4 px-4 py-4 pb-10"
        refreshControl={
          <RefreshControl
            refreshing={detailQuery.isRefetching}
            onRefresh={() => void detailQuery.refetch()}
            tintColor={palette.primary}
          />
        }
      >
        {detailQuery.isLoading ? (
          <View className="gap-3">
            <SkeletonBox className="h-32 rounded-xl" />
            <SkeletonBox className="h-52 rounded-xl" />
          </View>
        ) : detailQuery.isError || !data || !tenant ? (
          <ErrorState
            description={extractErrorMessage(detailQuery.error)}
            onAction={() => void detailQuery.refetch()}
          />
        ) : (
          <>
            {/* Profile Hero */}
            <View className="rounded-xl border border-outline-subtle bg-surface-card p-4 gap-3">
              <View className="flex-row items-center justify-between gap-3">
                <View className="items-start gap-1">
                  <AppBadge
                    label={TENANT_STATUS_DISPLAY[tenant.status].label}
                    tone={TENANT_STATUS_DISPLAY[tenant.status].tone}
                  />
                  <AppBadge
                    label={
                      tenant.current_month_rent_paid ? 'الإيجار: مدفوع' : 'الإيجار: غير مدفوع'
                    }
                    tone={tenant.current_month_rent_paid ? 'success' : 'warning'}
                  />
                </View>

                <View className="flex-1 flex-row items-center justify-end gap-3">
                  <View className="flex-1 items-end">
                    <Text className="font-headline text-base text-on-surface text-right">
                      {tenant.app_name}
                    </Text>
                    <Text className="font-body text-xs text-on-surface-muted text-right">
                      {tenant.phone || tenant.email || '—'}
                    </Text>
                  </View>
                  <View
                    style={{ backgroundColor: tenant.colors.primary }}
                    className="h-14 w-14 items-center justify-center overflow-hidden rounded-xl border border-outline-subtle"
                  >
                    <AppImage
                      uri={tenant.logo_thumb_url ?? tenant.logo_url}
                      fallback={<Store size={24} color={palette.onPrimary} />}
                    />
                  </View>
                </View>
              </View>

              <View className="flex-row gap-2 pt-2 border-t border-outline-subtle">
                <View className="flex-1">
                  <AppButton
                    label="الدخول كنتحال"
                    variant="secondary"
                    size="sm"
                    icon={<ShieldAlert size={15} color={palette.onSecondary} />}
                    onPress={() => setImpersonateOpen(true)}
                  />
                </View>
                <View className="flex-1">
                  {tenant.status === 'suspended' ? (
                    <AppButton
                      label="تفعيل المنصة"
                      size="sm"
                      loading={activateMutation.isPending}
                      icon={<CheckCircle2 size={15} color={palette.onPrimary} />}
                      onPress={() => activateMutation.mutate()}
                    />
                  ) : (
                    <AppButton
                      label="إيقاف مؤقت"
                      variant="danger"
                      size="sm"
                      icon={<ShieldBan size={15} color={palette.onError} />}
                      onPress={() => setSuspendOpen(true)}
                    />
                  )}
                </View>
              </View>
            </View>

            {/* KPIs */}
            <View className="flex-row flex-wrap gap-3 justify-between">
              <KpiCard
                label="إجمالي المبيعات"
                value={formatCurrency(data.stats?.total_sales ?? tenant.total_sales)}
              />
              <KpiCard
                label="إجمالي الطلبات"
                value={formatNumber(data.stats?.orders_count ?? tenant.orders_count)}
              />
              <KpiCard
                label="المنتجات"
                value={formatNumber(data.stats?.products_count ?? tenant.products_count)}
              />
              <KpiCard
                label="العملاء المسجلون"
                value={formatNumber(data.stats?.customers_count ?? 0)}
              />
            </View>

            {/* Monthly Rent Payment Card */}
            <MobileRentPaymentCard
              key={`${tenantId}:${data.current_month ?? ''}:${data.rent_payments?.[0]?.updated_at ?? 'empty'}`}
              tenantId={tenantId}
              detail={data}
            />
          </>
        )}
      </ScrollView>

      {/* Suspend Reason Modal */}
      <Modal
        visible={suspendOpen}
        transparent
        animationType="fade"
        onRequestClose={() => setSuspendOpen(false)}
      >
        <Pressable
          onPress={() => setSuspendOpen(false)}
          style={DARK_MODAL_BACKDROP_STYLE}
          className="flex-1 items-center justify-center px-6"
        >
          <Pressable
            onPress={(e) => e.stopPropagation()}
            className="w-full max-w-[360px] rounded-xl border border-outline-subtle bg-surface-card p-5 gap-3"
          >
            <Text className="font-headline text-base text-on-surface text-right">
              تأكيد إيقاف المنصة
            </Text>
            <AppInput
              label="سبب الإيقاف (اختياري)"
              placeholder="مثال: تأخر سداد الإيجار..."
              value={suspendReason}
              onChangeText={setSuspendReason}
            />
            <View className="flex-row gap-2.5 pt-1">
              <View className="flex-1">
                <AppButton
                  label="إلغاء"
                  variant="outline"
                  size="sm"
                  onPress={() => setSuspendOpen(false)}
                />
              </View>
              <View className="flex-1">
                <AppButton
                  label="تأكيد الإيقاف"
                  variant="danger"
                  size="sm"
                  loading={suspendMutation.isPending}
                  onPress={() => suspendMutation.mutate()}
                />
              </View>
            </View>
          </Pressable>
        </Pressable>
      </Modal>

      <ConfirmDialog
        visible={impersonateOpen}
        title="بدء جلسة انتحال"
        description="ستنتقل الآن لإدارة هذا المتجر نيابة عن التاجر مع تسجيل كل الخطوات في سجل التدقيق."
        confirmLabel="متابعة"
        loading={impersonateMutation.isPending}
        onCancel={() => setImpersonateOpen(false)}
        onConfirm={() => impersonateMutation.mutate()}
      />
    </SafeAreaView>
  );
}
