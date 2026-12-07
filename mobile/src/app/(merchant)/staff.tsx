import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useRouter } from 'expo-router';
import { Pencil, Plus, Trash2 } from 'lucide-react-native';
import { useState } from 'react';
import {
  Modal,
  Pressable,
  RefreshControl,
  ScrollView,
  Text,
  View,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import {
  createMerchantStaffApi,
  deleteMerchantStaffApi,
  fetchMerchantStaffApi,
  updateMerchantStaffApi,
} from '@/api/managementApi';
import { DARK_MODAL_BACKDROP_STYLE } from '@/components/management/ManagementShared';
import { AppBadge } from '@/components/ui/AppBadge';
import { AppButton } from '@/components/ui/AppButton';
import { AppInput } from '@/components/ui/AppInput';
import { ScreenHeader } from '@/components/ui/ScreenHeader';
import { ConfirmDialog, EmptyState, ErrorState, SkeletonBox } from '@/components/ui/StateViews';
import { extractErrorMessage } from '@/lib/api';
import { queryKeys } from '@/lib/queryKeys';
import { useSessionStore } from '@/stores/sessionStore';
import { useToastStore } from '@/stores/toastStore';
import { useBrandTheme } from '@/theme/BrandThemeProvider';
import type { StaffMember, UserStatus } from '@/types/storefront';

export default function MerchantStaffScreen() {
  const router = useRouter();
  const palette = useBrandTheme();
  const queryClient = useQueryClient();
  const user = useSessionStore((s) => s.user);
  const tenantId = user?.tenant?.id ?? null;
  const showToast = useToastStore((s) => s.showToast);

  const [formOpen, setFormOpen] = useState(false);
  const [editing, setEditing] = useState<StaffMember | null>(null);
  const [deleteTarget, setDeleteTarget] = useState<StaffMember | null>(null);

  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [phone, setPhone] = useState('');
  const [password, setPassword] = useState('');
  const [status, setStatus] = useState<UserStatus>('active');

  const staffQuery = useQuery({
    queryKey: queryKeys.merchant.staff(tenantId),
    queryFn: fetchMerchantStaffApi,
  });

  const openCreate = () => {
    setEditing(null);
    setName('');
    setEmail('');
    setPhone('');
    setPassword('');
    setStatus('active');
    setFormOpen(true);
  };

  const openEdit = (member: StaffMember) => {
    setEditing(member);
    setName(member.name);
    setEmail(member.email ?? '');
    setPhone(member.phone ?? '');
    setPassword('');
    setStatus(member.status);
    setFormOpen(true);
  };

  const saveMutation = useMutation({
    mutationFn: () =>
      editing
        ? updateMerchantStaffApi(editing.id, {
            name: name.trim(),
            phone: phone.trim() || null,
            status,
          })
        : createMerchantStaffApi({
            name: name.trim(),
            email: email.trim(),
            phone: phone.trim() || null,
            password,
          }),
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: queryKeys.merchant.staff(tenantId) });
      setFormOpen(false);
      showToast(editing ? 'تم تحديث بيانات الموظف' : 'تمت إضافة الموظف بنجاح', 'success');
    },
    onError: (err) => showToast(extractErrorMessage(err, 'تعذر حفظ بيانات الموظف.'), 'error'),
  });

  const deleteMutation = useMutation({
    mutationFn: (id: number) => deleteMerchantStaffApi(id),
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: queryKeys.merchant.staff(tenantId) });
      setDeleteTarget(null);
      showToast('تم حذف الموظف', 'info');
    },
    onError: (err) => showToast(extractErrorMessage(err), 'error'),
  });

  const members = staffQuery.data ?? [];

  return (
    <SafeAreaView className="flex-1 bg-surface" edges={['bottom']}>
      <ScreenHeader
        title="فريق العمل (السب أدمن)"
        subtitle="إدارة حسابات الموظفين المصرح لهم"
        onBack={() =>
          router.canGoBack() ? router.back() : router.replace('/(merchant)/(tabs)/more')
        }
      />

      <ScrollView
        contentContainerClassName="gap-3 px-4 py-4 pb-10"
        refreshControl={
          <RefreshControl
            refreshing={staffQuery.isRefetching}
            onRefresh={() => void staffQuery.refetch()}
            tintColor={palette.primary}
          />
        }
      >
        <AppButton
          label="إضافة موظف (سب أدمن)"
          icon={<Plus size={16} color={palette.onPrimary} />}
          onPress={openCreate}
          fullWidth
        />

        {staffQuery.isLoading ? (
          <>
            <SkeletonBox className="h-20 rounded-xl" />
            <SkeletonBox className="h-20 rounded-xl" />
          </>
        ) : staffQuery.isError ? (
          <ErrorState
            description={extractErrorMessage(staffQuery.error)}
            onAction={() => void staffQuery.refetch()}
          />
        ) : members.length === 0 ? (
          <EmptyState title="لا يوجد موظفون مسجلون" />
        ) : (
          members.map((member) => (
            <View
              key={member.id}
              className="rounded-xl border border-outline-subtle bg-surface-card p-4 flex-row items-center justify-between gap-3"
            >
              <View className="flex-row gap-1.5">
                <Pressable
                  onPress={() => openEdit(member)}
                  className="h-10 w-10 items-center justify-center rounded-lg border border-outline-subtle bg-surface"
                  accessibilityLabel={`تعديل ${member.name}`}
                >
                  <Pencil size={16} color={palette.primary} />
                </Pressable>
                <Pressable
                  onPress={() => setDeleteTarget(member)}
                  className="h-10 w-10 items-center justify-center rounded-lg border border-outline-subtle bg-surface"
                  accessibilityLabel={`حذف ${member.name}`}
                >
                  <Trash2 size={16} color={palette.error} />
                </Pressable>
              </View>

              <View className="flex-1 items-end gap-1">
                <Text className="font-headline text-sm text-on-surface">{member.name}</Text>
                <Text className="font-body text-xs text-on-surface-muted">
                  {member.email} {member.phone ? `• ${member.phone}` : ''}
                </Text>
                <AppBadge
                  label={member.status === 'active' ? 'نشط' : 'موقوف'}
                  tone={member.status === 'active' ? 'success' : 'danger'}
                />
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
              {editing ? 'تعديل حساب الموظف' : 'إضافة موظف جديد'}
            </Text>
            <AppInput label="الاسم *" value={name} onChangeText={setName} />
            {!editing ? (
              <>
                <AppInput
                  label="البريد الإلكتروني *"
                  autoCapitalize="none"
                  keyboardType="email-address"
                  value={email}
                  onChangeText={setEmail}
                />
                <AppInput
                  label="كلمة المرور *"
                  secureTextEntry
                  value={password}
                  onChangeText={setPassword}
                />
              </>
            ) : (
              <View className="flex-row gap-2">
                <Pressable
                  onPress={() => setStatus('suspended')}
                  className={[
                    'flex-1 min-h-[42px] items-center justify-center rounded-lg border',
                    status === 'suspended' ? 'border-error bg-error-container' : 'border-outline-subtle',
                  ].join(' ')}
                >
                  <Text className="font-label text-xs text-on-surface">موقوف</Text>
                </Pressable>
                <Pressable
                  onPress={() => setStatus('active')}
                  className={[
                    'flex-1 min-h-[42px] items-center justify-center rounded-lg border',
                    status === 'active' ? 'border-primary bg-ice-surface' : 'border-outline-subtle',
                  ].join(' ')}
                >
                  <Text className="font-label text-xs text-on-surface">نشط</Text>
                </Pressable>
              </View>
            )}
            <AppInput
              label="رقم الهاتف (اختياري)"
              keyboardType="phone-pad"
              value={phone}
              onChangeText={setPhone}
            />
            <View className="flex-row gap-2.5 pt-2">
              <View className="flex-1">
                <AppButton label="إلغاء" variant="outline" onPress={() => setFormOpen(false)} />
              </View>
              <View className="flex-1">
                <AppButton
                  label="حفظ"
                  loading={saveMutation.isPending}
                  onPress={() => {
                    if (name.trim().length < 2 || (!editing && (!email.trim() || password.length < 8))) {
                      showToast('أكمل البيانات المطلوبة وكلمة مرور من 8 أحرف.', 'warning');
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
        title="حذف الموظف"
        description={`هل تريد حذف حساب «${deleteTarget?.name ?? ''}»؟`}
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
