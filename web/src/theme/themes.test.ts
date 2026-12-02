import { describe, expect, it } from 'vitest';
import { DEFAULT_THEME, THEMES, findTheme, themeVars } from './themes';

const lum = (hex: string) => {
  const c = [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16) / 255).map((x) => (x <= 0.03928 ? x / 12.92 : ((x + 0.055) / 1.055) ** 2.4));
  return 0.2126 * c[0]! + 0.7152 * c[1]! + 0.0722 * c[2]!;
};
const contrast = (a: string, b: string) => { const [x, y] = [lum(a), lum(b)].sort((m, n) => n - m); return (x! + 0.05) / (y! + 0.05); };

describe('color themes', () => {
  it('has 10 unique themes with a valid default', () => {
    expect(THEMES).toHaveLength(10);
    expect(new Set(THEMES.map((t) => t.id)).size).toBe(10);
    expect(findTheme('nope').id).toBe(DEFAULT_THEME);
  });
  it.each(THEMES.map((t) => [t.label, t] as const))('%s meets WCAG AA', (_l, t) => {
    expect(contrast('#ffffff', t.primary)).toBeGreaterThanOrEqual(4.5); // white text on buttons/chips
    expect(contrast('#ffffff', t.hover)).toBeGreaterThanOrEqual(4.5);
    expect(contrast(t.strong, t.soft)).toBeGreaterThanOrEqual(4.5);     // badges / tags
    expect(contrast(t.primary, '#f8fafc')).toBeGreaterThanOrEqual(4.5); // primary-colored text on page
  });
  it('exposes CSS variables', () => {
    expect(themeVars(THEMES[0]!)['--primary-rgb']).toBe('37, 99, 235');
  });
});
