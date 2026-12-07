/**
 * Color themes. Each theme only swaps brand-color tokens (layout, fonts, glass style stay the same).
 * Semantic colors (emerald "winner", danger, warning) are shared across themes on purpose.
 * Contrast of every theme is checked in themes.test.ts.
 */
export interface ColorTheme {
  id: string;
  label: string;
  primary: string;  // CTA background (white text), active states
  hover: string;
  strong: string;   // text on `soft`
  soft: string;     // light tint backgrounds
}

export const THEMES: readonly ColorTheme[] = [
  { id: 'blue', label: 'น้ำเงิน', primary: '#2563eb', hover: '#1d4ed8', strong: '#1e40af', soft: '#eff6ff' },
  { id: 'indigo', label: 'คราม', primary: '#4f46e5', hover: '#4338ca', strong: '#3730a3', soft: '#eef2ff' },
  { id: 'violet', label: 'ม่วง', primary: '#7c3aed', hover: '#6d28d9', strong: '#5b21b6', soft: '#f5f3ff' },
  { id: 'rose', label: 'ชมพู', primary: '#be123c', hover: '#9f1239', strong: '#881337', soft: '#fff1f2' },
  { id: 'orange', label: 'ส้ม', primary: '#c2410c', hover: '#9a3412', strong: '#7c2d12', soft: '#fff7ed' },
  { id: 'amber', label: 'อำพัน', primary: '#b45309', hover: '#92400e', strong: '#78350f', soft: '#fffbeb' },
  { id: 'emerald', label: 'เขียว', primary: '#047857', hover: '#065f46', strong: '#064e3b', soft: '#ecfdf5' },
  { id: 'teal', label: 'เขียวอมฟ้า', primary: '#0f766e', hover: '#115e59', strong: '#134e4a', soft: '#f0fdfa' },
  { id: 'sky', label: 'ฟ้า', primary: '#0369a1', hover: '#075985', strong: '#0c4a6e', soft: '#f0f9ff' },
  { id: 'slate', label: 'ดำ', primary: '#334155', hover: '#1e293b', strong: '#0f172a', soft: '#f1f5f9' },
];
export const DEFAULT_THEME = 'blue';
/** Free colors; the rest (and a custom color) are VIP (docs/PRODUCT_DIRECTION.md). */
export const FREE_THEMES: readonly string[] = ['blue', 'slate'];
/** A custom VIP color is stored as `custom:#rrggbb`. */
export const CUSTOM_PREFIX = 'custom:';
export const isFreeTheme = (id: string) => FREE_THEMES.includes(id);

const rgb = (hex: string) => [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16)).join(', ');

/** CSS custom properties for a theme (consumed by styles/tokens.css). */
export function themeVars(t: ColorTheme): Record<string, string> {
  return {
    '--color-primary': t.primary,
    '--color-primary-hover': t.hover,
    // soft/strong are light-mode tints; tokens.css derives dark-mode equivalents from --primary-rgb instead.
    '--theme-strong': t.strong,
    '--theme-soft': t.soft,
    '--color-focus': t.primary,
    '--primary-rgb': rgb(t.primary),
  };
}

export function findTheme(id: string | null | undefined): ColorTheme {
  if (id?.startsWith(CUSTOM_PREFIX)) { const t = themeFromColor(id.slice(CUSTOM_PREFIX.length)); if (t) return t; }
  return THEMES.find((t) => t.id === id) ?? THEMES.find((t) => t.id === DEFAULT_THEME)!;
}

/** The theme actually shown: VIP-only choices fall back to the default when VIP is not active. */
export function effectiveTheme(id: string | null | undefined, vip: boolean): ColorTheme {
  const t = findTheme(id);
  return vip || isFreeTheme(t.id) ? t : findTheme(DEFAULT_THEME);
}

// ── custom color (VIP): derive the 4 tokens from one pick, darkening until WCAG AA holds ──
const hexOk = (h: string) => /^#[0-9a-f]{6}$/i.test(h);
const toRgb = (h: string) => [1, 3, 5].map((i) => parseInt(h.slice(i, i + 2), 16));
const toHex = (c: number[]) => '#' + c.map((x) => Math.round(Math.max(0, Math.min(255, x))).toString(16).padStart(2, '0')).join('');
const mix = (h: string, to: number, k: number) => toHex(toRgb(h).map((x) => x + (to - x) * k));
const lum = (h: string) => {
  const c = toRgb(h).map((x) => x / 255).map((x) => (x <= 0.03928 ? x / 12.92 : ((x + 0.055) / 1.055) ** 2.4));
  return 0.2126 * c[0]! + 0.7152 * c[1]! + 0.0722 * c[2]!;
};
export const contrast = (a: string, b: string) => { const [x, y] = [lum(a), lum(b)].sort((m, n) => n - m); return (x! + 0.05) / (y! + 0.05); };
const darkenUntil = (h: string, ok: (c: string) => boolean) => { let c = h; for (let i = 0; i < 40 && !ok(c); i++) c = mix(c, 0, 0.06); return c; };

export function themeFromColor(hex: string): ColorTheme | null {
  if (!hexOk(hex)) return null;
  const primary = darkenUntil(hex.toLowerCase(), (c) => contrast('#ffffff', c) >= 4.6 && contrast(c, '#f8fafc') >= 4.6);
  const hover = darkenUntil(mix(primary, 0, 0.12), (c) => contrast('#ffffff', c) >= 4.6);
  const soft = mix(primary, 255, 0.92);
  const strong = darkenUntil(mix(primary, 0, 0.35), (c) => contrast(c, soft) >= 4.6);
  return { id: CUSTOM_PREFIX + hex.toLowerCase(), label: 'สีที่เลือกเอง', primary, hover, strong, soft };
}
