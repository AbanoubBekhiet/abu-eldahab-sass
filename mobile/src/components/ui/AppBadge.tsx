import { Text, View } from 'react-native';

export type BadgeTone = 'info' | 'mint' | 'success' | 'warning' | 'danger' | 'neutral';

interface AppBadgeProps {
  label: string;
  tone?: BadgeTone;
  badgeClassName?: string;
  textClassName?: string;
}

const BADGE_CLASSES: Record<BadgeTone, { box: string; text: string }> = {
  info: { box: 'bg-ice-surface border-outline-subtle', text: 'text-on-ice-surface' },
  mint: { box: 'bg-mint-surface border-outline', text: 'text-on-mint-surface' },
  success: { box: 'bg-success-container border-success-container', text: 'text-on-success-container' },
  warning: { box: 'bg-warning-container border-warning-container', text: 'text-on-warning-container' },
  danger: { box: 'bg-error-container border-error-container', text: 'text-on-error-container' },
  neutral: { box: 'bg-surface-subtle border-outline-subtle', text: 'text-on-surface-muted' },
};

export function AppBadge({
  label,
  tone = 'neutral',
  badgeClassName,
  textClassName,
}: AppBadgeProps) {
  const styles = BADGE_CLASSES[tone];
  return (
    <View
      className={['self-start rounded-full border px-2.5 py-1', badgeClassName ?? styles.box].join(
        ' ',
      )}
    >
      <Text className={['font-label text-xs', textClassName ?? styles.text].join(' ')}>
        {label}
      </Text>
    </View>
  );
}
