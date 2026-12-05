const DEFAULT_COLORS = {
  primary: '#1B365D',
  onPrimary: '#FFFFFF',
  primaryHover: '#143057',
  primaryDeep: '#001B3D',
  secondary: '#005A9C',
  onSecondary: '#FFFFFF',
  softAccent: '#60C1E5',
};

function parseHexRgb(hex: string): [number, number, number] | null {
  const normalized = hex.replace('#', '').trim();
  if (!/^[0-9A-Fa-f]{6}$/.test(normalized)) {
    return null;
  }
  const r = Number.parseInt(normalized.slice(0, 2), 16);
  const g = Number.parseInt(normalized.slice(2, 4), 16);
  const b = Number.parseInt(normalized.slice(4, 6), 16);
  return [r, g, b];
}

export function pickContrastText(backgroundHex: string): string {
  const rgb = parseHexRgb(backgroundHex);
  if (!rgb) return DEFAULT_COLORS.onPrimary;
  const [r, g, b] = rgb;
  // Relative luminance YIQ check for WCAG AA contrast
  const yiq = (r * 299 + g * 587 + b * 114) / 1000;
  return yiq >= 150 ? '#181C22' : '#FFFFFF';
}

export function darkenHex(hex: string, amount = 0.14): string {
  const rgb = parseHexRgb(hex);
  if (!rgb) return DEFAULT_COLORS.primaryHover;
  const clamp = (v: number) => Math.max(0, Math.min(255, Math.round(v * (1 - amount))));
  const [r, g, b] = rgb;
  return `#${clamp(r).toString(16).padStart(2, '0')}${clamp(g).toString(16).padStart(2, '0')}${clamp(b).toString(16).padStart(2, '0')}`;
}

export function applyTenantThemeColors(
  colors?: {
    primary?: string | null;
    secondary?: string | null;
    accent?: string | null;
  } | null,
): void {
  if (typeof document === 'undefined') return;
  const root = document.documentElement;

  if (!colors) {
    root.style.removeProperty('--token-primary');
    root.style.removeProperty('--token-on-primary');
    root.style.removeProperty('--token-primary-hover');
    root.style.removeProperty('--token-secondary');
    root.style.removeProperty('--token-on-secondary');
    root.style.removeProperty('--token-soft-accent');
    root.style.removeProperty('--token-outline');
    return;
  }

  const primary =
    colors.primary && parseHexRgb(colors.primary) ? colors.primary : DEFAULT_COLORS.primary;
  const secondary =
    colors.secondary && parseHexRgb(colors.secondary) ? colors.secondary : DEFAULT_COLORS.secondary;
  const accent =
    colors.accent && parseHexRgb(colors.accent) ? colors.accent : DEFAULT_COLORS.softAccent;

  root.style.setProperty('--token-primary', primary);
  root.style.setProperty('--token-on-primary', pickContrastText(primary));
  root.style.setProperty('--token-primary-hover', darkenHex(primary, 0.15));
  root.style.setProperty('--token-secondary', secondary);
  root.style.setProperty('--token-on-secondary', pickContrastText(secondary));
  root.style.setProperty('--token-soft-accent', accent);
  root.style.setProperty('--token-outline', accent);
}
