import { useEffect } from 'react';
import type { AppIcon } from '@core';
import { applyBg } from '../theme/bgThemes';
import { setClickPreset, setMusicPreset } from './sound';
import { useVip, useVipItem } from './vipState';
import ICON_SVG from '../../public/icons/icon.svg?raw';

/** Applies VIP looks/sounds app-wide (renders nothing). Free defaults whenever VIP is not active. */
export function VipEffects() {
  const { has, choices } = useVip();
  const themes = has('themes'), icons = has('icons');
  const bg = choices.bg ?? 'default';
  const music = useVipItem('music').item;
  const click = useVipItem('clicks').item;
  const icon = useVipItem('icons').item;
  useEffect(() => { setMusicPreset(music); }, [music]);
  useEffect(() => { setClickPreset(click); }, [click]);
  useEffect(() => { applyBg(bg, themes); }, [bg, themes]);
  useEffect(() => { void applyAppIcon(icons ? icon : null); }, [icon, icons]);
  return null;
}

// ── App icon (VIP): recolor the icon, then point favicon / apple-touch-icon / manifest at the new images.
// Takes effect for the browser tab now and for the next "Add to Home Screen" (installed icons are fixed).
const ORIGINAL = { manifest: '/manifest.webmanifest', favicon: '/icons/icon.svg', apple: '/icons/apple-touch-icon.png' };
let manifestUrl: string | null = null;

const link = (rel: string) => document.querySelector<HTMLLinkElement>(`link[rel="${rel}"]`);
async function png(svg: string, size: number): Promise<string> {
  const img = new Image();
  img.src = `data:image/svg+xml;charset=utf-8,${encodeURIComponent(svg)}`;
  await img.decode();
  const c = document.createElement('canvas'); c.width = c.height = size;
  c.getContext('2d')!.drawImage(img, 0, 0, size, size);
  return c.toDataURL('image/png');
}

/** Header logo for the chosen VIP app icon (the original file when none). */
export function logoSrc(icon: AppIcon | null): string {
  if (!icon || icon.id === 'default' || !icon.from) return ORIGINAL.favicon;
  return `data:image/svg+xml;charset=utf-8,${encodeURIComponent(recolorIcon(ICON_SVG, icon))}`;
}

export function recolorIcon(svg: string, icon: AppIcon): string {
  let k = 0;
  const stops = [icon.from, icon.from, icon.to];
  return svg.replace(/(<linearGradient id="bg"[\s\S]*?<\/linearGradient>)/, (g) => g.replace(/stop-color="[^"]+"/g, () => `stop-color="${stops[k++] ?? icon.to}"`));
}

async function applyAppIcon(icon: AppIcon | null) {
  const fav = link('icon'), apple = link('apple-touch-icon'), man = link('manifest');
  if (!fav || !apple || !man) return;
  if (manifestUrl) { URL.revokeObjectURL(manifestUrl); manifestUrl = null; }
  if (!icon || icon.id === 'default' || !icon.from) {
    fav.href = ORIGINAL.favicon; apple.href = ORIGINAL.apple; man.href = ORIGINAL.manifest;
    return;
  }
  try {
    const svg = recolorIcon(ICON_SVG, icon);
    fav.href = `data:image/svg+xml;charset=utf-8,${encodeURIComponent(svg)}`;
    const [p180, p192, p512] = await Promise.all([png(svg, 180), png(svg, 192), png(svg, 512)]);
    apple.href = p180;
    const base = new URL('/', location.href).href;
    // Same identity as the built manifest (scripts/sitemap-plugin.ts MANIFEST); absolute URLs because a blob: manifest has no base.
    const json = {
      name: 'AumMondex — เครื่องมือใช้ง่ายในชีวิตประจำวัน', short_name: 'AumMondex', lang: 'th', dir: 'ltr', display: 'standalone',
      background_color: '#F8FAFC', theme_color: '#1E3A8A', start_url: base, scope: base,
      icons: [{ src: p192, sizes: '192x192', type: 'image/png' }, { src: p512, sizes: '512x512', type: 'image/png' }, { src: p512, sizes: '512x512', type: 'image/png', purpose: 'maskable' }],
    };
    manifestUrl = URL.createObjectURL(new Blob([JSON.stringify(json)], { type: 'application/manifest+json' }));
    man.href = manifestUrl;
  } catch { /* keep the original icon */ }
}
