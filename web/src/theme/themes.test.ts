import { describe, expect, it } from 'vitest';
import { BG_THEMES } from './bgThemes';
import { DEFAULT_THEME, THEMES, findTheme, themeVars } from './themes';

const lum = (hex: string) => {
  const c = [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16) / 255).map((x) => (x <= 0.03928 ? x / 12.92 : ((x + 0.055) / 1.055) ** 2.4));
  return 0.2126 * c[0]! + 0.7152 * c[1]! + 0.0722 * c[2]!;
};
const contrast = (a: string, b: string) => { const [x, y] = [lum(a), lum(b)].sort((m, n) => n - m); return (x! + 0.05) / (y! + 0.05); };

describe('color themes', () => {
  it('has 6 unique themes with a valid default', () => {
    expect(THEMES).toHaveLength(6);
    expect(new Set(THEMES.map((t) => t.id)).size).toBe(6);
    expect(findTheme('nope').id).toBe(DEFAULT_THEME);
  });
  it.each([...THEMES, ...BG_THEMES.filter((b) => b.id !== 'default').map((b) => findTheme('bg:' + b.id))].map((t) => [t.label, t] as const))('%s meets WCAG AA', (_l, t) => {
    expect(contrast('#ffffff', t.primary)).toBeGreaterThanOrEqual(4.5); // white text on buttons/chips
    expect(contrast('#ffffff', t.hover)).toBeGreaterThanOrEqual(4.5);
    expect(contrast(t.strong, t.soft)).toBeGreaterThanOrEqual(4.5);     // badges / tags
    expect(contrast(t.primary, '#f8fafc')).toBeGreaterThanOrEqual(4.5); // primary-colored text on page
  });
  it('exposes CSS variables', () => {
    expect(themeVars(THEMES[0]!)['--primary-rgb']).toBe('37, 99, 235');
  });
});

describe('VIP colors', () => {
  it('free users get blue and black only; VIP choices fall back to blue', async () => {
    const { FREE_THEMES, effectiveTheme } = await import('./themes');
    expect(FREE_THEMES).toEqual(['blue', 'slate']);
    expect(findTheme('slate').label).toBe('ดำ');
    expect(effectiveTheme('rose', false).id).toBe('blue');
    expect(effectiveTheme('slate', false).id).toBe('slate');
    expect(effectiveTheme('rose', true).id).toBe('rose');
    expect(effectiveTheme('custom:#ff00aa', false).id).toBe('blue');
    expect(effectiveTheme('custom:#ff00aa', true).id).toBe('custom:#ff00aa');
  });
  it.each(['#ffff00', '#00ff00', '#ff00aa', '#7dd3fc', '#000000', '#ffffff', '#123456'])('custom %s is made WCAG AA', async (hex) => {
    const { themeFromColor } = await import('./themes');
    const t = themeFromColor(hex)!;
    expect(contrast('#ffffff', t.primary)).toBeGreaterThanOrEqual(4.5);
    expect(contrast('#ffffff', t.hover)).toBeGreaterThanOrEqual(4.5);
    expect(contrast(t.strong, t.soft)).toBeGreaterThanOrEqual(4.5);
    expect(contrast(t.primary, '#f8fafc')).toBeGreaterThanOrEqual(4.5);
  });
  it('rejects invalid custom colors', async () => {
    const { themeFromColor } = await import('./themes');
    expect(themeFromColor('red')).toBeNull();
    expect(findTheme('custom:nope').id).toBe('blue');
  });
});
