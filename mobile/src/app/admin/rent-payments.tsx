import { useInfiniteQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { useRouter } from 'expo-router';
import { Banknote, CheckCircle2, ChevronLeft, ChevronRight, Search, Store, XCircle } from 'lucide-react-native';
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
  fetchAdminRentPaymentsApi,
  recordAdminTenantRentPaymentApi,
} from '@/api/managementApi';
import { AppBadge } from '@/components/ui/AppBadge';
import { AppButton } from '@/components/ui/AppButton';
import { AppImage } from '@/components/ui/AppImage';
import { AppInput } from '@/components/ui/AppInput';
import { ScreenHeader } from '@/components/ui/ScreenHeader';
import { EmptyState, ErrorState, SkeletonBox } from '@/components/ui/StateViews';
import { extractErrorMessage } from '@/lib/api';
import { formatCurrency, formatDateTime, formatNumber } from '@/lib/format';
import { queryKeys } from '@/lib/queryKeys';
import { useToastStore } from '@/stores/toastStore';
import { useBrandTheme } from '@/theme/BrandThemeProvider';
import type { TenantRentOverviewRow } from '@/types/storefront';

function currentMonthString(): string {
  const now = new Date();
  return `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}`;
}

function shiftMonth(month: string, delta: number): string {
  const [yStr, mStr] = month.split('-');
  const d = new Date(Number(yStr), Number(mStr) - 1 + delta, 1);
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}`;
}

export default function AdminRentPaymentsScreen() {
  const router = useRouter();
  const queryClient = useQueryClient();
  const palette = useBrandTheme();
  const showToast = useToastStore((s) => s.showToast);

  const [billingMonth, setBillingMonth] = useState(currentMonthString);
  const [statusFilter, setStatusFilter] = useState<'all' | 'paid' | 'unpaid'>('all');
  const [search, setSearch] = useState('');

  const [editingRow, setEditingRow] = useState<TenantRentOverviewRow | null>(null);
  const [isPaidInput, setIsPaidInput] = useState(false);
  const [amountInput, setAmountInput] = useState('');
  const [noteInput, setNoteInput] = useState('');

  const queryParams = useMemo(
    () => ({
      billing_month: billingMonth,
      status: statusFilter !== 'all' ? statusFilter : undefined,
      search: search.trim() || undefined,
    }),
    [billingMonth, statusFilter, search],
  );

  const listQuery = useInfiniteQuery({
    queryKey: queryKeys.admin.rentPayments(queryParams),
    initialPageParam: 1,
    queryFn: ({ pageParam }) => fetchAdminRentPaymentsApi({ ...queryParams, page: pageParam }),
    getNextPageParam: (last) =>
      last.meta && last.meta.current_page < last.meta.last_page
        ? last.meta.current_page + 1
        : undefined,
  });

  const saveMutation = useMutation({
    mutationFn: () => {
      if (!editingRow) throw new Error('لم يتم اختيار المتجر');
      const parsedAmount = amountInput.trim() === '' ? null : Number(amountInput);
      return recordAdminTenantRentPaymentApi(editingRow.tenant_id, {
        billing_month: billingMonth,
        is_paid: isPaidInput,
        amount:
          parsedAmount !== null && Number.isFinite(parsedAmount) && parsedAmount >= 0
            ? parsedAmount
            : null,
        note: noteInput.trim() || null,
      });
    },
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: ['admin', 'rent-payments'] });
      void queryClient.invalidateQueries({ queryKey: ['admin', 'tenants'] });
      setEditingRow(null);
      showToast('تم تحديث حالة السداد الشهري بنجاح', 'success');
    },
    onError: (err) => showToast(extractErrorMessage(err, 'تعذر حفظ حالة السداد.'), 'error'),
  });

  const rows = useMemo(
    () => listQuery.data?.pages.flatMap((p) => p.data) ?? [],
    [listQuery.data],
  );
  const summary = listQuery.data?.pages[0]?.meta?.summary;

  const openEditor = (row: TenantRentOverviewRow) => {
    setEditingRow(row);
    setIsPaidInput(row.is_paid);
    setAmountInput(row.amount !== null && row.amount !== undefined ? String(row.amount) : '');
    setNoteInput(row.note ?? '');
  };

  const renderRow = ({ item }: { item: TenantRentOverviewRow }) => (
    <View className="mb-3 rounded-xl border border-outline-subtle bg-surface-card p-4 gap-3">
      <View className="flex-row items-center justify-between gap-2">
        <AppBadge
          label={item.is_paid ? 'مدفوع' : 'غير مدفوع'}
          tone={item.is_paid ? 'success' : 'danger'}
        />
        <Pressable
          onPress={() => router.push(`/admin/tenant/${item.tenant_id}`)}
          className="flex-1 flex-row items-center justify-end gap-2.5"
        >
          <View className="items-end flex-1">
            <Text className="font-headline text-sm text-on-surface" numberOfLines={1}>
              {item.app_name}
            </Text>
            <Text className="font-body text-xs text-on-surface-subtle" numberOfLines={1}>
              {item.phone || item.email || item.slug}
            </Text>
          </View>
          <View className="h-10 w-10 items-center justify-center overflow-hidden rounded-xl border border-outline-subtle bg-surface">
            <AppImage
              uri={item.logo_thumb_url ?? item.logo_url}
              fallback={<Store size={18} color={palette.primary} />}
            />
          </View>
        </Pressable>
      </View>

      <View className="flex-row items-center justify-between border-t border-outline-subtle pt-2.5">
        <AppButton
          label={item.is_paid ? 'تعديل الحالة' : 'تسجيل الدفع'}
          size="sm"
          variant={item.is_paid ? 'outline' : 'primary'}
          icon={<Banknote size={14} color={item.is_paid ? palette.onSurface : palette.onPrimary} />}
          onPress={() => openEditor(item)}
        />
        <View className="items-end">
          <Text className="font-headline text-sm text-primary">
            {item.amount !== null ? formatCurrency(item.amount) : 'لم يحدد مبلغ'}
          </Text>
          {item.paid_at ? (
            <Text className="font-body text-[11px] text-on-surface-subtle">
              دُفع في {formatDateTime(item.paid_at)}
            </Text>
          ) : null}
          {item.note ? (
            <Text className="font-body text-[11px] text-on-surface-muted">{item.note}</Text>
          ) : null}
        </View>
      </View>
    </View>
  );

  return (
    <SafeAreaView className="flex-1 bg-surface" edges={['bottom']}>
      <ScreenHeader
        title="اشتراكات التجار الشهرية"
        subtitle={`متابعة حالة سداد التجار لشهر ${billingMonth}`}
        onBack={() =>
          router.canGoBack() ? router.back() : router.replace('/admin/settings')
        }
      />

      <View className="gap-3 px-4 pt-3 pb-2">
        {/* Month Switcher */}
        <View className="flex-row items-center justify-between rounded-xl border border-outline-subtle bg-surface-card px-3 py-2">
          <Pressable onPress={() => setBillingMonth((m) => shiftMonth(m, -1))} className="p-1.5">
            <ChevronRight size={20} color={palette.primary} />
          </Pressable>
          <Text className="font-headline text-base text-on-surface">{billingMonth}</Text>
          <Pressable onPress={() => setBillingMonth((m) => shiftMonth(m, 1))} className="p-1.5">
            <ChevronLeft size={20} color={palette.primary} />
          </Pressable>
        </View>

        {/* Summary Strip */}
        {summary ? (
          <View className="flex-row gap-2">
            <View className="flex-1 rounded-xl border border-outline-subtle bg-surface-card p-2.5 items-center">
              <Text className="font-body text-[11px] text-on-surface-subtle">الإجمالي</Text>
              <Text className="font-headline text-base text-on-surface">
                {formatNumber(summary.total_tenants)}
              </Text>
            </View>
            <View className="flex-1 rounded-xl border border-outline-subtle bg-surface-card p-2.5 items-center">
              <View className="flex-row items-center gap-1">
                <CheckCircle2 size={12} color="#15803D" />
                <Text className="font-body text-[11px] text-on-surface-subtle">مدفوع</Text>
              </View>
              <Text className="font-headline text-base text-success">
                {formatNumber(summary.paid_count)}
              </Text>
            </View>
            <View className="flex-1 rounded-xl border border-outline-subtle bg-surface-card p-2.5 items-center">
              <View className="flex-row items-center gap-1">
                <XCircle size={12} color={palette.error} />
                <Text className="font-body text-[11px] text-on-surface-subtle">لم يدفع</Text>
              </View>
              <Text className="font-headline text-base text-error">
                {formatNumber(summary.unpaid_count)}
              </Text>
            </View>
            <View className="flex-1 rounded-xl border border-outline-subtle bg-surface-card p-2.5 items-center">
              <Text className="font-body text-[11px] text-on-surface-subtle">المحصّل</Text>
              <Text className="font-headline text-xs text-primary" numberOfLines={1}>
                {formatCurrency(summary.total_collected)}
              </Text>
            </View>
          </View>
        ) : null}

        <AppInput
          placeholder="ابحث باسم المتجر أو الهاتف..."
          value={search}
          onChangeText={setSearch}
          leadingIcon={<Search size={18} color={palette.onSurfaceSubtle} />}
        />

        {/* Status Filter Chips */}
        <View className="flex-row gap-2">
          {(
            [
              { key: 'all', label: 'الكل' },
              { key: 'paid', label: 'مدفوع فقط' },
              { key: 'unpaid', label: 'غير مدفوع' },
            ] as const
          ).map((tab) => {
            const active = statusFilter === tab.key;
            return (
              <Pressable
                key={tab.key}
                onPress={() => setStatusFilter(tab.key)}
                style={active ? { backgroundColor: palette.primary } : undefined}
                className={`flex-1 rounded-lg py-2 items-center border ${
                  active ? 'border-transparent' : 'border-outline-subtle bg-surface-card'
                }`}
              >
                <Text
                  style={active ? { color: palette.onPrimary } : undefined}
                  className={`font-title text-xs ${active ? '' : 'text-on-surface-muted'}`}
                >
                  {tab.label}
                </Text>
              </Pressable>
            );
          })}
        </View>
      </View>

      {listQuery.isLoading ? (
        <View className="px-4 gap-3 pt-2">
          <SkeletonBox className="h-24 rounded-xl" />
          <SkeletonBox className="h-24 rounded-xl" />
        </View>
      ) : listQuery.isError ? (
        <View className="px-4 pt-4">
          <ErrorState
            description={extractErrorMessage(listQuery.error)}
            onAction={() => void listQuery.refetch()}
          />
        </View>
      ) : (
        <FlatList
          data={rows}
          keyExtractor={(item) => String(item.tenant_id)}
          renderItem={renderRow}
          contentContainerStyle={{ paddingHorizontal: 16, paddingBottom: 40, paddingTop: 6 }}
          onEndReached={() => {
            if (listQuery.hasNextPage && !listQuery.isFetchingNextPage) {
              void listQuery.fetchNextPage();
            }
          }}
          onEndReachedThreshold={0.4}
          refreshControl={
            <RefreshControl
              refreshing={listQuery.isRefetching}
              onRefresh={() => void listQuery.refetch()}
              tintColor={palette.primary}
            />
          }
          ListEmptyComponent={<EmptyState title="لا توجد متاجر مطابقة" />}
          ListFooterComponent={
            listQuery.isFetchingNextPage ? (
              <ActivityIndicator className="py-4" color={palette.primary} />
            ) : undefined
          }
        />
      )}

      <Modal
        visible={editingRow !== null}
        transparent
        animationType="slide"
        onRequestClose={() => setEditingRow(null)}
      >
        <Pressable
          onPress={() => setEditingRow(null)}
          style={{ backgroundColor: 'rgba(31, 41, 55, 0.88)' }}
          className="flex-1 justify-end"
        >
          <Pressable
            onPress={(e) => e.stopPropagation()}
            className="rounded-t-2xl border-t border-outline-subtle bg-surface-card p-5"
          >
            <ScrollView contentContainerClassName="gap-3" keyboardShouldPersistTaps="handled">
              <Text className="font-headline text-base text-on-surface text-right">
                سداد شهر {billingMonth} — {editingRow?.app_name}
              </Text>

              <View className="flex-row items-center justify-between rounded-xl border border-outline-subtle bg-surface p-3">
                <Switch value={isPaidInput} onValueChange={setIsPaidInput} />
                <Text className="font-title text-sm text-on-surface">تم السداد لهذا الشهر</Text>
              </View>

              <AppInput
                label="المبلغ المدفوع (ج.م)"
                keyboardType="numeric"
                placeholder="1500"
                value={amountInput}
                onChangeText={setAmountInput}
              />

              <AppInput
                label="ملاحظات (اختياري)"
                placeholder="مثال: تحويل بنكي"
                value={noteInput}
                onChangeText={setNoteInput}
              />

              <View className="flex-row gap-2.5 pt-2">
                <View className="flex-1">
                  <AppButton label="إلغاء" variant="outline" onPress={() => setEditingRow(null)} />
                </View>
                <View className="flex-1">
                  <AppButton
                    label="حفظ"
                    loading={saveMutation.isPending}
                    onPress={() => saveMutation.mutate()}
                  />
                </View>
              </View>
            </ScrollView>
          </Pressable>
        </Pressable>
      </Modal>
    </SafeAreaView>
  );
}
