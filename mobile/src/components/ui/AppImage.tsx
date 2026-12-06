import { Image as ExpoImage, type ImageProps } from 'expo-image';
import { cssInterop } from 'nativewind';
import { useState, type ReactNode } from 'react';
import { resolveMediaUrl } from '@/lib/api';

cssInterop(ExpoImage, { className: 'style' });

interface AppImageProps extends Omit<ImageProps, 'source'> {
  uri: string | null | undefined;
  fallback?: ReactNode;
}

export function AppImage({
  uri,
  fallback = null,
  style,
  contentFit = 'cover',
  transition = 150,
  ...rest
}: AppImageProps) {
  const [failedUri, setFailedUri] = useState<string | null>(null);
  const resolved = resolveMediaUrl(uri);

  if (!resolved || failedUri === resolved) {
    return <>{fallback}</>;
  }

  return (
    <ExpoImage
      source={{ uri: resolved }}
      contentFit={contentFit}
      transition={transition}
      style={[{ width: '100%', height: '100%' }, style]}
      onError={() => setFailedUri(resolved)}
      {...rest}
    />
  );
}
