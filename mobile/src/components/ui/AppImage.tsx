import { Image as ExpoImage, type ImageProps } from 'expo-image';
import { cssInterop } from 'nativewind';
import { useState, type ReactNode } from 'react';
import { resolveMediaUrl } from '@/lib/api';
import { useSessionStore } from '@/stores/sessionStore';

cssInterop(ExpoImage, { className: 'style' });

interface AppImageProps extends Omit<ImageProps, 'source'> {
  uri: string | null | undefined;
  fallbackToStoreLogo?: boolean;
  storeLogoUri?: string | null;
  fallback?: ReactNode;
}

export function AppImage({
  uri,
  fallbackToStoreLogo = false,
  storeLogoUri = null,
  fallback = null,
  style,
  contentFit = 'cover',
  transition = 150,
  ...rest
}: AppImageProps) {
  const [failedUris, setFailedUris] = useState<string[]>([]);
  const tenantLogo = useSessionStore(
    (s) =>
      s.user?.tenant?.logo_thumb_url ??
      s.user?.tenant?.logo_url ??
      s.tenantConfig?.logo_thumb_url ??
      s.tenantConfig?.logo_url ??
      null,
  );

  const primaryResolved = resolveMediaUrl(uri);
  const storeLogoResolved = fallbackToStoreLogo ? resolveMediaUrl(storeLogoUri ?? tenantLogo) : null;

  const activeUri =
    primaryResolved && !failedUris.includes(primaryResolved)
      ? primaryResolved
      : storeLogoResolved && !failedUris.includes(storeLogoResolved)
        ? storeLogoResolved
        : null;

  if (!activeUri) {
    return <>{fallback}</>;
  }

  return (
    <ExpoImage
      source={{ uri: activeUri }}
      contentFit={contentFit}
      transition={transition}
      style={[{ width: '100%', height: '100%' }, style]}
      onError={() =>
        setFailedUris((prev) => (prev.includes(activeUri) ? prev : [...prev, activeUri]))
      }
      {...rest}
    />
  );
}
