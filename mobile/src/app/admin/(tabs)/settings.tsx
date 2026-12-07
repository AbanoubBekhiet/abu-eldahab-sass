import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useRouter } from 'expo-router';
import { Banknote, ClipboardList, LogOut, Mail, Phone, Save, ShoppingCart } from 'lucide-react-native';
import { useState } from 'react';
import { Pressable, ScrollView, Switch, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import {
  fetchAdminSettingsApi,
  logoutManagementApi,
  updateAdminSettingsApi,
} from '@/api/managementApi';
import { AppButton } from '@/components/ui/AppButton';
import { AppInput } from '@/components/ui/AppInput';
import { ConfirmDialog, ErrorState, SkeletonBox } from '@/components/ui/StateViews';
import { extractErrorMessage } from '@/lib/api';
import { unregisterDevicePushTokensAsync } from '@/lib/notifications';
import { queryKeys } from '@/lib/queryKeys';
import { useSessionStore } from '@/stores/sessionStore';
import { useToastStore } from '@/stores/toastStore';
import { useBrandTheme } from '@/theme/BrandThemeProvider';

function AdminSettingsForm({
  initialEmail,
  initialPhone,
  initialMaintenance,
}: {
  initialEmail: string;
  initialPhone: string;
  initialMaintenance: boolean;
}) {
  const queryClient = useQueryClient();
  const palette = useBrandTheme();
  const showToast = useToastStore((s) => s.showToast);

  const [supportEmail, setSupportEmail] = useState(initialEmail);
  const [supportPhone, setSupportPhone] = useState(initialPhone);
  const [maintenanceMode, setMaintenanceMode] = useState(initialMaintenance);

  const updateMutation = useMutation({
    mutationFn: updateAdminSettingsApi,
    onSuccess: (updated) => {
      queryClient.setQueryData(queryKeys.admin.settings, updated);
      showToast('تم حفظ الإعدادات العامة للمنصة', 'success');
    },
    onError: (err) => {
      showToast(extractErrorMessage(err, 'تعذر حفظ الإعدادات.'), 'error');
    },
  });

  return (
    <View className="rounded-xl border border-outline-subtle bg-surface-card p-4 gap-3.5">
      <Text className="font-headline text-base text-on-surface text-right">
        الإعدادات العامة للمنصة
      </Text>

      <AppInput
        label="بريد الدعم الفني"
        keyboardType="email-address"
        autoCapitalize="none"
        value={supportEmail}
        onChangeText={setSupportEmail}
        leadingIcon={<Mail size={18} color={palette.onSurfaceSubtle} />}
      />

      <AppInput
        label="هاتف الدعم الفني"
        keyboardType="phone-pad"
        value={supportPhone}
        onChangeText={setSupportPhone}
        leadingIcon={<Phone size={18} color={palette.onSurfaceSubtle} />}
      />

      <View className="flex-row items-center justify-between rounded-lg border border-outline-subtle bg-surface p-3">
        <Switch value={maintenanceMode} onValueChange={setMaintenanceMode} />
        <Text className="font-title text-sm text-on-surface">وضع الصيانة الشامل</Text>
      </View>

      <AppButton
        label="حفظ التغييرات"
        loading={updateMutation.isPending}
        icon={<Save size={16} color={palette.onPrimary} />}
        onPress={() =>
          updateMutation.mutate({
            support_email: supportEmail.trim(),
            support_phone: supportPhone.trim() || null,
            maintenance_mode: maintenanceMode,
          })
        }
        fullWidth
      />
    </View>
  );
}

export default function AdminSettingsScreen() {
  const router = useRouter();
  const queryClient = useQueryClient();
  const palette = useBrandTheme();
  const clearAuth = useSessionStore((s) => s.clearAuth);

  const [logoutOpen, setLogoutOpen] = useState(false);
  const [loggingOut, setLoggingOut] = useState(false);

  const settingsQuery = useQuery({
    queryKey: queryKeys.admin.settings,
    queryFn: fetchAdminSettingsApi,
  });

  const handleLogout = async () => {
    setLoggingOut(true);
    try {
      await unregisterDevicePushTokensAsync();
      await logoutManagementApi();
    } catch {
      // ignore offline logout
    } finally {
      await clearAuth();
      queryClient.clear();
      setLoggingOut(false);
      setLogoutOpen(false);
      router.replace('/(auth)/login');
    }
  };

  return (
    <SafeAreaView className="flex-1 bg-surface" edges={['top']}>
      <View className="border-b border-outline-subtle bg-surface-card px-4 py-3">
        <Text className="font-headline text-lg text-on-surface text-right">
          الإعدادات والرقابة
        </Text>
      </View>

      <ScrollView contentContainerClassName="gap-4 px-4 py-4 pb-10">
        {/* Oversight Sub-routes */}
        <View className="flex-row gap-2.5">
          <Pressable
            onPress={() => router.push('/admin/rent-payments')}
            className="flex-1 rounded-xl border border-outline-subtle bg-surface-card p-3.5 items-center gap-1.5"
          >
            <Banknote size={20} color={palette.primary} />
            <Text className="font-title text-xs text-on-surface">الاشتراكات</Text>
          </Pressable>
          <Pressable
            onPress={() => router.push('/admin/active-carts')}
            className="flex-1 rounded-xl border border-outline-subtle bg-surface-card p-3.5 items-center gap-1.5"
          >
            <ShoppingCart size={20} color={palette.primary} />
            <Text className="font-title text-xs text-on-surface">السلال النشطة</Text>
          </Pressable>
          <Pressable
            onPress={() => router.push('/admin/audit-logs')}
            className="flex-1 rounded-xl border border-outline-subtle bg-surface-card p-3.5 items-center gap-1.5"
          >
            <ClipboardList size={20} color={palette.primary} />
            <Text className="font-title text-xs text-on-surface">سجل التدقيق</Text>
          </Pressable>
        </View>

        {settingsQuery.isLoading ? (
          <SkeletonBox className="h-56 rounded-xl" />
        ) : settingsQuery.isError ? (
          <ErrorState
            description={extractErrorMessage(settingsQuery.error)}
            onAction={() => void settingsQuery.refetch()}
          />
        ) : settingsQuery.data ? (
          <AdminSettingsForm
            key={`${String(settingsQuery.data.support_email ?? '')}:${String(settingsQuery.data.maintenance_mode)}`}
            initialEmail={String(settingsQuery.data.support_email ?? '')}
            initialPhone={
              settingsQuery.data.support_phone ? String(settingsQuery.data.support_phone) : ''
            }
            initialMaintenance={Boolean(settingsQuery.data.maintenance_mode)}
          />
        ) : null}

        <AppButton
          label="تسجيل الخروج"
          variant="danger"
          icon={<LogOut size={16} color={palette.onError} />}
          onPress={() => setLogoutOpen(true)}
          fullWidth
        />
      </ScrollView>

      <ConfirmDialog
        visible={logoutOpen}
        title="تسجيل الخروج"
        description="هل تريد تسجيل الخروج من حساب المشرف العام؟"
        confirmLabel="تسجيل الخروج"
        destructive
        loading={loggingOut}
        onCancel={() => setLogoutOpen(false)}
        onConfirm={() => void handleLogout()}
      />
    </SafeAreaView>
  );
}
