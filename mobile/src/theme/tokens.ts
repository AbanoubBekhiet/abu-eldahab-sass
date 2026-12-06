export interface BrandPalette {
  primary: string;
  onPrimary: string;
  primaryHover: string;
  primaryDeep: string;
  secondary: string;
  onSecondary: string;
  softAccent: string;
  onSoftAccent: string;
  mintSurface: string;
  onMintSurface: string;
  iceSurface: string;
  onIceSurface: string;
  surface: string;
  onSurface: string;
  onSurfaceMuted: string;
  onSurfaceSubtle: string;
  surfaceCard: string;
  onSurfaceCard: string;
  surfaceSubtle: string;
  outline: string;
  outlineSubtle: string;
  successContainer: string;
  onSuccessContainer: string;
  error: string;
  onError: string;
  errorContainer: string;
  onErrorContainer: string;
  warningContainer: string;
  onWarningContainer: string;
}

export const STITCH_DEFAULT_PALETTE: BrandPalette = {
  primary: '#1B365D',
  onPrimary: '#FFFFFF',
  primaryHover: '#143057',
  primaryDeep: '#001B3D',
  secondary: '#005A9C',
  onSecondary: '#FFFFFF',
  softAccent: '#60C1E5',
  onSoftAccent: '#001F29',
  mintSurface: '#A0E0EF',
  onMintSurface: '#001F29',
  iceSurface: '#DFF4FF',
  onIceSurface: '#003545',
  surface: '#FAFDFF',
  onSurface: '#181C22',
  onSurfaceMuted: '#44474E',
  onSurfaceSubtle: '#5B5E66',
  surfaceCard: '#FFFFFF',
  onSurfaceCard: '#181C22',
  surfaceSubtle: '#EEF0FA',
  outline: '#60C1E5',
  outlineSubtle: '#E0E2EC',
  successContainer: '#D1EDD3',
  onSuccessContainer: '#092010',
  error: '#BA1A1A',
  onError: '#FFFFFF',
  errorContainer: '#FFDAD6',
  onErrorContainer: '#410002',
  warningContainer: '#FEF3C7',
  onWarningContainer: '#451A03',
};

function parseHexRgb(hex: string | null | undefined): [number, number, number] | null {
  if (!hex) return null;
  const cleaned = hex.replace('#', '').trim();
  if (!/^[0-9A-Fa-f]{6}$/.test(cleaned)) return null;
  return [
    Number.parseInt(cleaned.slice(0, 2), 16),
    Number.parseInt(cleaned.slice(2, 4), 16),
    Number.parseInt(cleaned.slice(4, 6), 16),
  ];
}

function toHex(r: number, g: number, b: number): string {
  const c = (n: number) => Math.max(0, Math.min(255, Math.round(n))).toString(16).padStart(2, '0');
  return `#${c(r)}${c(g)}${c(b)}`.toUpperCase();
}

export function pickContrastText(backgroundHex: string): string {
  const rgb = parseHexRgb(backgroundHex);
  if (!rgb) return '#FFFFFF';
  const [r, g, b] = rgb;
  const yiq = (r * 299 + g * 587 + b * 114) / 1000;
  return yiq >= 150 ? '#181C22' : '#FFFFFF';
}

export function mixWithWhite(hex: string, whiteRatio: number): string {
  const rgb = parseHexRgb(hex);
  if (!rgb) return STITCH_DEFAULT_PALETTE.iceSurface;
  const [r, g, b] = rgb;
  return toHex(
    r + (255 - r) * whiteRatio,
    g + (255 - g) * whiteRatio,
    b + (255 - b) * whiteRatio,
  );
}

export function darkenHex(hex: string, amount = 0.16): string {
  const rgb = parseHexRgb(hex);
  if (!rgb) return STITCH_DEFAULT_PALETTE.primaryHover;
  const [r, g, b] = rgb;
  return toHex(r * (1 - amount), g * (1 - amount), b * (1 - amount));
}

export function buildMerchantPalette(colors?: {
  primary?: string | null;
  secondary?: string | null;
  accent?: string | null;
} | null): BrandPalette {
  const primary = parseHexRgb(colors?.primary)
    ? (colors?.primary as string).toUpperCase()
    : STITCH_DEFAULT_PALETTE.primary;
  const secondary = parseHexRgb(colors?.secondary)
    ? (colors?.secondary as string).toUpperCase()
    : STITCH_DEFAULT_PALETTE.secondary;
  const accent = parseHexRgb(colors?.accent)
    ? (colors?.accent as string).toUpperCase()
    : STITCH_DEFAULT_PALETTE.softAccent;

  const isDefault =
    primary === STITCH_DEFAULT_PALETTE.primary &&
    secondary === STITCH_DEFAULT_PALETTE.secondary &&
    accent === STITCH_DEFAULT_PALETTE.softAccent;

  if (isDefault) {
    return STITCH_DEFAULT_PALETTE;
  }

  const mintSurface = mixWithWhite(accent, 0.62);
  const iceSurface = mixWithWhite(accent, 0.84);

  return {
    ...STITCH_DEFAULT_PALETTE,
    primary,
    onPrimary: pickContrastText(primary),
    primaryHover: darkenHex(primary, 0.15),
    primaryDeep: darkenHex(primary, 0.35),
    secondary,
    onSecondary: pickContrastText(secondary),
    softAccent: accent,
    onSoftAccent: pickContrastText(accent),
    mintSurface,
    onMintSurface: pickContrastText(mintSurface),
    iceSurface,
    onIceSurface: pickContrastText(iceSurface),
    outline: accent,
  };
}
