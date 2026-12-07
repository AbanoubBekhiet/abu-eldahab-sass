import type { ReactNode } from 'react';
import { Modal, Pressable, Text, View } from 'react-native';
import { AlertTriangle, Inbox } from 'lucide-react-native';
import { AppButton } from '@/components/ui/AppButton';
import { useBrandTheme } from '@/theme/BrandThemeProvider';

export function SkeletonBox({ className = '' }: { className?: string }) {
  return <View className={['rounded-md bg-surface-subtle opacity-80', className].join(' ')} />;
}

export function ProductGridSkeleton({ count = 4 }: { count?: number }) {
  const rows = Array.from({ length: Math.ceil(count / 2) });
  return (
    <View className="gap-3">
      {rows.map((_, idx) => (
        <View key={idx} className="flex-row gap-3">
          {[0, 1].map((col) => (
            <View
              key={col}
              className="flex-1 gap-2.5 rounded-lg border border-outline-subtle bg-surface-card p-2.5"
            >
              <SkeletonBox className="aspect-square w-full" />
              <SkeletonBox className="h-3 w-1/3 self-end" />
              <SkeletonBox className="h-4 w-4/5 self-end" />
              <View className="mt-1 flex-row items-center justify-between">
                <SkeletonBox className="h-10 w-10 rounded-full" />
                <SkeletonBox className="h-4 w-16" />
              </View>
            </View>
          ))}
        </View>
      ))}
    </View>
  );
}

export function ListSkeleton({ rows = 4 }: { rows?: number }) {
  return (
    <View className="gap-3">
      {Array.from({ length: rows }).map((_, idx) => (
        <View
          key={idx}
          className="gap-2.5 rounded-lg border border-outline-subtle bg-surface-card p-4"
        >
          <View className="flex-row items-center justify-between">
            <SkeletonBox className="h-5 w-20 rounded-full" />
            <SkeletonBox className="h-5 w-32" />
          </View>
          <SkeletonBox className="h-3.5 w-3/4 self-end" />
          <SkeletonBox className="h-3.5 w-1/2 self-end" />
        </View>
      ))}
    </View>
  );
}

interface StateBannerProps {
  title: string;
  description?: string;
  actionLabel?: string;
  onAction?: () => void;
  icon?: ReactNode;
}

export function EmptyState({
  title,
  description,
  actionLabel,
  onAction,
  icon,
}: StateBannerProps) {
  const palette = useBrandTheme();
  return (
    <View className="items-center justify-center rounded-lg border border-outline-subtle bg-surface-card px-6 py-10">
      <View className="mb-3 h-14 w-14 items-center justify-center rounded-full bg-ice-surface">
        {icon ?? <Inbox size={26} color={palette.primary} strokeWidth={1.9} />}
      </View>
      <Text className="font-headline text-base text-on-surface text-center">{title}</Text>
      {description ? (
        <Text className="mt-1.5 font-body text-sm leading-5 text-on-surface-muted text-center">
          {description}
        </Text>
      ) : null}
      {actionLabel && onAction ? (
        <View className="mt-4">
          <AppButton label={actionLabel} onPress={onAction} variant="mint" size="sm" />
        </View>
      ) : null}
    </View>
  );
}

export function ErrorState({
  title = 'تعذر تحميل البيانات',
  description = 'حدث خطأ أثناء الاتصال بالمتجر. يرجى المحاولة مجدداً.',
  actionLabel = 'إعادة المحاولة',
  onAction,
}: Omit<StateBannerProps, 'title'> & { title?: string }) {
  const palette = useBrandTheme();
  return (
    <View className="items-center justify-center rounded-lg border border-error-container bg-surface-card px-6 py-8">
      <View className="mb-3 h-14 w-14 items-center justify-center rounded-full bg-error-container">
        <AlertTriangle size={26} color={palette.error} strokeWidth={2} />
      </View>
      <Text className="font-headline text-base text-on-surface text-center">{title}</Text>
      <Text className="mt-1.5 font-body text-sm leading-5 text-on-surface-muted text-center">
        {description}
      </Text>
      {onAction ? (
        <View className="mt-4">
          <AppButton label={actionLabel} onPress={onAction} variant="primary" size="sm" />
        </View>
      ) : null}
    </View>
  );
}

interface ConfirmDialogProps {
  visible: boolean;
  title: string;
  description: string;
  confirmLabel?: string;
  cancelLabel?: string;
  destructive?: boolean;
  loading?: boolean;
  onConfirm: () => void;
  onCancel: () => void;
}

export function ConfirmDialog({
  visible,
  title,
  description,
  confirmLabel = 'تأكيد',
  cancelLabel = 'إلغاء',
  destructive = false,
  loading = false,
  onConfirm,
  onCancel,
}: ConfirmDialogProps) {
  return (
    <Modal
      visible={visible}
      transparent
      animationType="fade"
      onRequestClose={onCancel}
    >
      <Pressable
        onPress={onCancel}
        style={{ backgroundColor: 'rgba(31, 41, 55, 0.88)' }}
        className="flex-1 items-center justify-center px-6"
      >
        <Pressable
          onPress={(e) => e.stopPropagation()}
          className="w-full max-w-[360px] rounded-xl border border-outline-subtle bg-surface-card p-5"
        >
          <Text className="font-headline text-base text-on-surface text-right">{title}</Text>
          <Text className="mt-2 font-body text-sm leading-5 text-on-surface-muted text-right">
            {description}
          </Text>
          <View className="mt-5 flex-row gap-2.5">
            <View className="flex-1">
              <AppButton
                label={cancelLabel}
                onPress={onCancel}
                variant="outline"
                size="sm"
                disabled={loading}
              />
            </View>
            <View className="flex-1">
              <AppButton
                label={confirmLabel}
                onPress={onConfirm}
                variant={destructive ? 'danger' : 'primary'}
                size="sm"
                loading={loading}
              />
            </View>
          </View>
        </Pressable>
      </Pressable>
    </Modal>
  );
}
