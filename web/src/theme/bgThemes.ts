/** Background themes (VIP). Applied as `data-bg` on <html>; styles in styles/vipThemes.css. */
export interface BgTheme { id: string; label: string; icon: string; /** Needs dark mode (AMOLED black). */ dark?: boolean;
  /** Button/brand color that goes with this background (picked together in "สีหลัก"). */ accent: string }
/** Theme id of a background theme in the color picker (sets background + matching buttons). */
export const BG_PREFIX = 'bg:';

export const BG_THEMES: readonly BgTheme[] = [
  { id: 'default', label: 'มาตรฐาน', icon: '🌤️', accent: '#2563eb' },
  { id: 'pastel', label: 'พาสเทล', icon: '🍬', accent: '#a855f7' },
  { id: 'amoled', label: 'AMOLED', icon: '🖤', dark: true, accent: '#475569' },
  { id: 'newyear', label: 'ปีใหม่', icon: '🎆', accent: '#dc2626' },
  { id: 'songkran', label: 'สงกรานต์', icon: '💦', accent: '#0891b2' },
  { id: 'loykrathong', label: 'ลอยกระทง', icon: '🏮', accent: '#d97706' },
];

/** Shows the saved background only while VIP is active (the choice itself is kept). */
export function applyBg(id: string, vip: boolean, root: HTMLElement = document.documentElement) {
  const t = BG_THEMES.find((b) => b.id === id);
  if (vip && t && t.id !== 'default') root.dataset.bg = t.id; else delete root.dataset.bg;
}
