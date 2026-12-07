import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { recolorIcon } from './VipEffects';

describe('VIP app icon', () => {
  it('recolors only the background gradient of the app icon', () => {
    const svg = readFileSync('web/public/icons/icon.svg', 'utf8');
    const out = recolorIcon(svg, { id: 'gold', label: 'ทอง', from: '#f59e0b', to: '#b45309' });
    expect(out).toContain('stop-color="#f59e0b"');
    expect(out).toContain('stop-color="#b45309"');
    expect(out).not.toContain('#3B82F6');
    expect(out.replace(/<linearGradient id="bg"[\s\S]*?<\/linearGradient>/, '')).toBe(svg.replace(/<linearGradient id="bg"[\s\S]*?<\/linearGradient>/, ''));
  });
});
