/** Background themes (VIP). Applied as `data-bg` on <html>; styles in styles/vipThemes.css. */
export interface BgTheme { id: string; label: string; icon: string; /** Needs dark mode (AMOLED black). */ dark?: boolean }

export const BG_THEMES: readonly BgTheme[] = [
  { id: 'default', label: 'มาตรฐาน', icon: '🌤️' },
  { id: 'pastel', label: 'พาสเทล', icon: '🍬' },
  { id: 'amoled', label: 'AMOLED ดำสนิท', icon: '🖤', dark: true },
  { id: 'newyear', label: 'ปีใหม่', icon: '🎆' },
  { id: 'songkran', label: 'สงกรานต์', icon: '💦' },
  { id: 'loykrathong', label: 'ลอยกระทง', icon: '🏮' },
];

/** Shows the saved background only while VIP is active (the choice itself is kept). */
export function applyBg(id: string, vip: boolean, root: HTMLElement = document.documentElement) {
  const t = BG_THEMES.find((b) => b.id === id);
  if (vip && t && t.id !== 'default') root.dataset.bg = t.id; else delete root.dataset.bg;
}
