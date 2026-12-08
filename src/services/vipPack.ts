/**
 * VIP content pack: the data behind VIP looks and sounds (music, click sounds, dice/wheel/coin skins, bill
 * templates, app icons). It lives in the private `vip-assets` bucket (`packs/v1.json`) and is downloaded only
 * by the current VIP session, so it cannot be unlocked by editing the public app. The engines that render it
 * are public; free users get the built-in defaults below.
 */

export interface MusicPreset { id: string; label: string; icon: string; bar: number; chords: number[][]; arp: number[]; wave: OscillatorType; pad: OscillatorType; cutoff: number; volume: number }
export interface ClickPreset { id: string; label: string; icon: string; wave: OscillatorType; from: number; to: number; dur: number; gain: number }
export interface DiceSkin { id: string; label: string; bg: string; pip: string; one: string; border: string }
export interface WheelTheme { id: string; label: string; colors: string[]; stroke: string }
export interface CoinDesign { id: string; label: string; heads: string; tails: string; bg: string; fg: string }
export interface BillTemplate { id: string; label: string; bg: string; card: string; accent: string; text: string; muted: string }
export interface AppIcon { id: string; label: string; from: string; to: string }

export interface VipPack {
  version: 1;
  music: MusicPreset[];
  clicks: ClickPreset[];
  dice: DiceSkin[];
  wheels: WheelTheme[];
  coins: CoinDesign[];
  bills: BillTemplate[];
  icons: AppIcon[];
}
export type PackKind = Exclude<keyof VipPack, 'version'>;
export type PackItem<K extends PackKind> = VipPack[K][number];

/** Free built-ins (one of each), always available and used when VIP is not active. */
export const FREE_PACK: VipPack = {
  version: 1,
  music: [{ id: 'default', label: 'สดใส (ฟรี)', icon: '🎵', bar: 2.4, chords: [[261.63, 329.63, 392.0], [196.0, 246.94, 293.66], [220.0, 261.63, 329.63], [174.61, 220.0, 261.63]], arp: [0, 1, 2, 1, 0, 1, 2, 1], wave: 'triangle', pad: 'sine', cutoff: 3200, volume: 0.45 }],
  clicks: [{ id: 'default', label: 'ติ๊กเบา ๆ (ฟรี)', icon: '🔊', wave: 'triangle', from: 880, to: 520, dur: 0.07, gain: 0.07 }],
  dice: [{ id: 'default', label: 'มาตรฐาน', bg: '#ffffff', pip: '#111111', one: '#d32f2f', border: '#d4d4d8' }],
  wheels: [{ id: 'default', label: 'มาตรฐาน', colors: ['#ef4444', '#f59e0b', '#10b981', '#3b82f6', '#8b5cf6', '#ec4899', '#14b8a6', '#f97316'], stroke: '#ffffff' }],
  coins: [{ id: 'default', label: 'มาตรฐาน', heads: '💰 หัว', tails: '💰 ก้อย', bg: '', fg: '' }],
  bills: [{ id: 'default', label: 'มาตรฐาน', bg: '#f8fafc', card: '#ffffff', accent: '#2563eb', text: '#0f172a', muted: '#64748b' }],
  icons: [{ id: 'default', label: 'มาตรฐาน', from: '', to: '' }],
};

const KINDS: PackKind[] = ['music', 'clicks', 'dice', 'wheels', 'coins', 'bills', 'icons'];
const isObj = (x: unknown): x is Record<string, unknown> => typeof x === 'object' && x !== null && !Array.isArray(x);

/** Accepts a downloaded pack only if it has the expected shape (items need id + label). */
export function parsePack(raw: unknown): VipPack | null {
  if (!isObj(raw) || raw.version !== 1) return null;
  for (const k of KINDS) {
    const list = raw[k];
    if (!Array.isArray(list) || !list.every((i) => isObj(i) && typeof i.id === 'string' && typeof i.label === 'string')) return null;
  }
  return raw as unknown as VipPack;
}

/** Options for a picker: the free default first, then VIP items (only when a pack is loaded). */
export function packOptions<K extends PackKind>(kind: K, pack: VipPack | null): PackItem<K>[] {
  const free = FREE_PACK[kind] as PackItem<K>[];
  const extra = ((pack?.[kind] ?? []) as PackItem<K>[]).filter((i) => i.id !== 'default');
  return [...free, ...extra];
}

/** The item to use: the saved choice if available (VIP pack loaded), otherwise the free default. */
export function packChoice<K extends PackKind>(kind: K, id: string | null | undefined, pack: VipPack | null): PackItem<K> {
  const opts = packOptions(kind, pack);
  return opts.find((i) => i.id === id) ?? opts[0]!;
}
