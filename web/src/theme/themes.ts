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
  { id: 'slate', label: 'กราไฟต์', primary: '#334155', hover: '#1e293b', strong: '#0f172a', soft: '#f1f5f9' },
];
export const DEFAULT_THEME = 'blue';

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
  return THEMES.find((t) => t.id === id) ?? THEMES.find((t) => t.id === DEFAULT_THEME)!;
}
