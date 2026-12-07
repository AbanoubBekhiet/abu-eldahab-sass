import { createContext, useContext, useMemo, type ReactNode } from 'react';
import { View } from 'react-native';
import { vars } from 'nativewind';
import { useSessionStore } from '@/stores/sessionStore';
import { buildMerchantPalette, STITCH_DEFAULT_PALETTE, type BrandPalette } from './tokens';

const BrandThemeContext = createContext<BrandPalette>(STITCH_DEFAULT_PALETTE);

export function useBrandTheme(): BrandPalette {
  return useContext(BrandThemeContext);
}

export function BrandThemeProvider({ children }: { children: ReactNode }) {
  const storeColors = useSessionStore((s) => s.tenantConfig?.colors ?? null);
  const userColors = useSessionStore((s) => s.user?.tenant?.colors ?? null);
  const userRole = useSessionStore((s) => s.user?.role ?? null);
  const colors = userRole && userRole !== 'customer' ? userColors : storeColors;

  const palette = useMemo(() => buildMerchantPalette(colors), [colors]);

  const cssVars = useMemo(
    () =>
      vars({
        '--color-primary': palette.primary,
        '--color-on-primary': palette.onPrimary,
        '--color-primary-hover': palette.primaryHover,
        '--color-primary-deep': palette.primaryDeep,
        '--color-secondary': palette.secondary,
        '--color-on-secondary': palette.onSecondary,
        '--color-soft-accent': palette.softAccent,
        '--color-on-soft-accent': palette.onSoftAccent,
        '--color-mint-surface': palette.mintSurface,
        '--color-on-mint-surface': palette.onMintSurface,
        '--color-ice-surface': palette.iceSurface,
        '--color-on-ice-surface': palette.onIceSurface,
        '--color-surface': palette.surface,
        '--color-on-surface': palette.onSurface,
        '--color-on-surface-muted': palette.onSurfaceMuted,
        '--color-on-surface-subtle': palette.onSurfaceSubtle,
        '--color-surface-card': palette.surfaceCard,
        '--color-on-surface-card': palette.onSurfaceCard,
        '--color-surface-subtle': palette.surfaceSubtle,
        '--color-outline': palette.outline,
        '--color-outline-subtle': palette.outlineSubtle,
        '--color-success-container': palette.successContainer,
        '--color-on-success-container': palette.onSuccessContainer,
        '--color-error': palette.error,
        '--color-on-error': palette.onError,
        '--color-error-container': palette.errorContainer,
        '--color-on-error-container': palette.onErrorContainer,
        '--color-warning-container': palette.warningContainer,
        '--color-on-warning-container': palette.onWarningContainer,
      }),
    [palette],
  );

  return (
    <BrandThemeContext.Provider value={palette}>
      <View style={[{ flex: 1, backgroundColor: palette.surface }, cssVars]}>{children}</View>
    </BrandThemeContext.Provider>
  );
}
