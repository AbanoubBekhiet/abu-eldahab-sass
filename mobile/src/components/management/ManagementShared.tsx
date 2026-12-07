import { useQueryClient } from '@tanstack/react-query';
import { useRouter } from 'expo-router';
import { ShieldAlert, Undo2 } from 'lucide-react-native';
import { useState } from 'react';
import { Pressable, Text, View } from 'react-native';
import { stopAdminImpersonationApi } from '@/api/managementApi';
import { AppButton } from '@/components/ui/AppButton';
import { extractErrorMessage } from '@/lib/api';
import { useSessionStore } from '@/stores/sessionStore';
import { useToastStore } from '@/stores/toastStore';
import { useBrandTheme } from '@/theme/BrandThemeProvider';
import type { OrderStatus, TenantStatus } from '@/types/storefront';

export const DARK_MODAL_BACKDROP_STYLE = {
  backgroundColor: 'rgba(31, 41, 55, 0.88)',
} as const;

export const TENANT_STATUS_DISPLAY: Record<
  TenantStatus,
  { label: string; tone: 'success' | 'warning' | 'danger' }
> = {
  active: { label: 'نشط', tone: 'success' },
  pending_onboarding: { label: 'قيد الإعداد', tone: 'warning' },
  suspended: { label: 'موقوف', tone: 'danger' },
};

export const ALL_ORDER_STATUSES: OrderStatus[] = [
  'pending',
  'confirmed',
  'preparing',
  'out_for_delivery',
  'delivered',
  'cancelled',
];

export function KpiCard({
  label,
  value,
  sublabel,
  onPress,
}: {
  label: string;
  value: string;
  sublabel?: string;
  onPress?: () => void;
}) {
  const content = (
    <>
      <Text className="font-body text-xs text-on-surface-subtle text-right" numberOfLines={1}>
        {label}
      </Text>
      <Text className="font-headline text-lg text-primary text-right">{value}</Text>
      {sublabel ? (
        <Text className="font-body text-[11px] text-on-surface-muted text-right" numberOfLines={1}>
          {sublabel}
        </Text>
      ) : null}
    </>
  );

  if (onPress) {
    return (
      <Pressable
        onPress={onPress}
        accessibilityRole="button"
        accessibilityLabel={label}
        className="w-[48%] rounded-xl border border-outline-subtle bg-surface-card p-3.5 gap-1"
      >
        {content}
      </Pressable>
    );
  }

  return (
    <View className="w-[48%] rounded-xl border border-outline-subtle bg-surface-card p-3.5 gap-1">
      {content}
    </View>
  );
}

export function ImpersonationBanner() {
  const router = useRouter();
  const queryClient = useQueryClient();
  const palette = useBrandTheme();
  const user = useSessionStore((s) => s.user);
  const finishImpersonation = useSessionStore((s) => s.finishImpersonation);
  const showToast = useToastStore((s) => s.showToast);
  const [stopping, setStopping] = useState(false);

  if (!user?.impersonating) return null;

  const handleStop = async () => {
    setStopping(true);
    try {
      const res = await stopAdminImpersonationApi();
      await finishImpersonation(res.user);
      queryClient.clear();
      showToast('تم إنهاء جلسة الانتحال والعودة لحساب المشرف العام', 'info');
      router.replace('/(admin)/(tabs)');
    } catch (err) {
      showToast(extractErrorMessage(err, 'تعذر إنهاء جلسة الانتحال'), 'error');
    } finally {
      setStopping(false);
    }
  };

  return (
    <View className="flex-row items-center justify-between gap-2 bg-warning-container px-4 py-2.5 border-b border-outline">
      <AppButton
        label="إنهاء الانتحال"
        size="sm"
        variant="outline"
        loading={stopping}
        onPress={() => void handleStop()}
        icon={<Undo2 size={14} color={palette.onWarningContainer} />}
      />
      <View className="flex-1 flex-row items-center justify-end gap-1.5">
        <Text
          className="font-title text-xs text-on-warning-container text-right"
          numberOfLines={1}
        >
          وضع انتحال: {user.tenant?.app_name ?? 'متجر'}
        </Text>
        <ShieldAlert size={16} color={palette.onWarningContainer} />
      </View>
    </View>
  );
}

export function FilterChipStrip<T extends string>({
  items,
  selected,
  onSelect,
}: {
  items: { value: T; label: string }[];
  selected: T;
  onSelect: (val: T) => void;
}) {
  return (
    <View className="flex-row flex-wrap gap-2 justify-end">
      {items.map((item) => {
        const active = item.value === selected;
        return (
          <Pressable
            key={item.value}
            onPress={() => onSelect(item.value)}
            accessibilityRole="button"
            className={[
              'min-h-[36px] rounded-full border px-3.5 py-1.5 justify-center',
              active ? 'bg-primary border-primary' : 'bg-surface-card border-outline-subtle',
            ].join(' ')}
          >
            <Text
              className={[
                'font-label text-xs',
                active ? 'text-on-primary' : 'text-on-surface-muted',
              ].join(' ')}
            >
              {item.label}
            </Text>
          </Pressable>
        );
      })}
    </View>
  );
}
