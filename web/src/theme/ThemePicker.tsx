import { useState, type ReactNode } from 'react';
import { Button } from '../ui/Button';
import { Modal } from '../ui/Modal';
import { CUSTOM_PREFIX, DEFAULT_THEME, THEMES, findTheme, isFreeTheme, themeFromColor } from './themes';
import { PERK_OF_KIND, useVip, useVipItem } from '../app/vipState';
import { previewClick } from '../app/sound';
import { BG_PREFIX, BG_THEMES } from './bgThemes';
import type { PackKind } from '@core';
import { useSound } from '../app/sound';
import { MODES, useColorMode } from './useColorMode';
import { useTheme } from './useTheme';
import s from './ThemePicker.module.css';

/**
 * Header "ตั้งค่า": opens the settings sheet (desktop), or — when `onOpenPage` is given (mobile) — goes to the
 * full-page `/settings`. Both show the same `SettingsPanel`; changes apply instantly and are remembered per device.
 */
export function ThemePicker({ onOpenPage }: { onOpenPage?: () => void } = {}) {
  const [open, setOpen] = useState(false);
  return (
    <>
      <Button size="sm" icon="sliders" onClick={() => (onOpenPage ? onOpenPage() : setOpen(true))} aria-haspopup={onOpenPage ? undefined : 'dialog'}
        className={s.trigger} title="ตั้งค่า: โหมดสี สีหลัก เสียง"><span className={s.triggerText}>ตั้งค่า</span></Button>
      <Modal sheet open={open} title="ตั้งค่า" onClose={() => setOpen(false)}
        footer={<Button variant="primary" onClick={() => setOpen(false)}>เสร็จสิ้น</Button>}>
        <SettingsPanel />
      </Modal>
    </>
  );
}

/** All settings, grouped: การแสดงผล · หน้าตาเครื่องมือ · ทั่วไป · VIP. Uses the existing stores only (theme, mode, sound, VIP choices). */
export function SettingsPanel() {
  const { has, choose, any, active, promo } = useVip();
  const vip = has('colors'), bgVip = has('themes');
  const [theme, setThemeRaw] = useTheme(vip, bgVip);
  const [locked, setLocked] = useState(false);
  const custom = theme.startsWith(CUSTOM_PREFIX) ? theme.slice(CUSTOM_PREFIX.length) : '#2563eb';
  // A plain color clears the background theme; a background theme sets background + matching buttons.
  const setTheme = (id: string) => { setThemeRaw(id); choose('bg', id.startsWith(BG_PREFIX) ? id.slice(BG_PREFIX.length) : 'default'); };
  const pick = (id: string) => { if (vip || isFreeTheme(id)) { setTheme(id); setLocked(false); } else setLocked(true); };
  const pickBg = (id: string) => {
    if (!bgVip) { setLocked(true); return; }
    setTheme(BG_PREFIX + id); setLocked(false);
    if (BG_THEMES.find((b) => b.id === id)?.dark) setMode('dark');
  };
  const [mode, setMode] = useColorMode();
  const sound = useSound();
  const reset = () => { setMode('auto'); setTheme(DEFAULT_THEME); sound.setClick(true); sound.setAmbient(false); setLocked(false); };
  return (
    <div className={s.panel}>
        <p className={s.applied}>การเปลี่ยนแปลงมีผลทันทีทั้งเว็บ และจำไว้ในเครื่องนี้เท่านั้น</p>
        <SettingsSection title="การแสดงผล">
        <h3 className={s.groupTitle}>โหมดสี</h3>
        <div className={s.modes} role="radiogroup" aria-label="โหมดสี">
          {MODES.map((m) => (
            <button key={m.id} type="button" role="radio" aria-checked={m.id === mode} className={s.mode} onClick={() => setMode(m.id)}>
              <span aria-hidden="true">{m.icon}</span>{m.label}
            </button>
          ))}
        </div>
        <h3 className={s.groupTitle}>สีหลักและธีม {!vip && <span className={s.vipHint}>👑 สีอื่น ๆ และธีมพิเศษ สำหรับ VIP</span>}</h3>
        <div className={s.grid} role="radiogroup" aria-label="สีธีม">
          {[...THEMES].sort((a, b) => Number(isFreeTheme(b.id)) - Number(isFreeTheme(a.id))).map((t) => {
            const lockedTheme = !vip && !isFreeTheme(t.id);
            return (
              <button key={t.id} type="button" role="radio" aria-checked={t.id === theme && !lockedTheme} className={s.swatch}
                onClick={() => pick(t.id)} aria-label={lockedTheme ? `${t.label} (VIP)` : t.label} data-locked={lockedTheme || undefined}>
                <span className={s.preview} aria-hidden="true">
                  <span style={{ background: t.primary }} />
                  <span style={{ background: t.soft, borderColor: t.primary }} />
                </span>
                <span className={s.name}>{lockedTheme ? '🔒 ' : ''}{t.label}</span>
              </button>
            );
          })}
          <label className={s.swatch} data-locked={!vip || undefined} data-checked={(theme.startsWith(CUSTOM_PREFIX) && vip) || undefined}
            onClick={(e) => { if (!vip) { e.preventDefault(); setLocked(true); } }}>
            <span className={s.preview} aria-hidden="true"><span className={s.wheel} /></span>
            <span className={s.name}>{vip ? '' : '🔒 '}เลือกสีเอง</span>
            <input type="color" className="sr-only" value={custom} disabled={!vip} aria-label="เลือกสีเอง (VIP)"
              onChange={(e) => { const t = themeFromColor(e.target.value); if (t) setTheme(t.id); }} />
          </label>
          {BG_THEMES.filter((b) => b.id !== 'default').map((b) => {
            const t = findTheme(BG_PREFIX + b.id);
            return (
              <button key={b.id} type="button" role="radio" aria-checked={t.id === theme && bgVip} className={s.swatch}
                onClick={() => pickBg(b.id)} aria-label={bgVip ? `ธีม${b.label}` : `ธีม${b.label} (VIP)`} data-locked={!bgVip || undefined}>
                <span className={s.preview} aria-hidden="true">
                  <span style={{ background: t.primary }} />
                  <span style={{ background: t.soft, borderColor: t.primary }}>{b.icon}</span>
                </span>
                <span className={s.name}>{bgVip ? '' : '🔒 '}{b.label}</span>
              </button>
            );
          })}
        </div>
        {locked && (
          <p className={s.vipHint} role="status">
            สีนี้สำหรับสมาชิก VIP — <a href="/vip?join=1">ดูรายละเอียด VIP</a>
          </p>
        )}
        <div className={s.livePreview} aria-label="ตัวอย่าง" role="img">
          <span className={s.pvCard}><span className={s.pvIcon}>🧮</span><span><b>ตัวอย่างการ์ด</b><small>ข้อความรอง</small></span></span>
          <span className={s.pvBtn}>ปุ่มหลัก</span>
        </div>
        </SettingsSection>
        <SettingsSection title="หน้าตาเครื่องมือ" hint="ลูกเต๋า · วงล้อ · เหรียญ · รูปสรุปบิล">
          <VipSection kinds={['dice', 'wheels', 'coins', 'bills']} teaser="สกินลูกเต๋า วงล้อ เหรียญ และเทมเพลตรูปบิล" />
        </SettingsSection>
        <SettingsSection title="ทั่วไป">
        <h3 className={s.groupTitle}>เสียง</h3>
        <div className={s.switches}>
          <Switch label="เสียงกดปุ่ม" hint="เสียงคลิกเบา ๆ ทุกครั้งที่กด" icon="🔊" on={sound.click} onChange={sound.setClick} />
          <Switch label="เพลงพื้นหลัง" hint="ดนตรีบรรยากาศเบา ๆ ระหว่างใช้งาน" icon="🎵" on={sound.ambient} onChange={sound.setAmbient} />
        </div>
          <VipSection kinds={['music', 'clicks']} teaser="เพลงหลายแนวและเสียงปุ่มหลายแบบ" />
        </SettingsSection>
        <SettingsSection title="VIP">
          <p className={s.vipStatus} data-on={any || undefined}>
            {active ? '👑 คุณเป็นสมาชิก VIP บนเครื่องนี้' : promo?.perks.length ? '🎁 โปรโมชั่น: บางสิทธิ์ VIP เปิดให้ทุกคนใช้ชั่วคราว' : '🔒 ยังไม่ได้เป็น VIP — ตัวเลือกที่มี 🔒 ต้องใช้ VIP'}
            {' '}<a href="/vip?join=1">{active ? 'จัดการ VIP' : 'ดูรายละเอียด VIP'}</a>
          </p>
          <VipSection kinds={['icons']} teaser="ไอคอนแอปแบบพิเศษ" />
        </SettingsSection>
        <div className={s.resetRow}>
          <Button variant="ghost" icon="reset" onClick={reset}>ค่าเริ่มต้น</Button>
          <span className={s.resetHint}>โหมดตามเครื่อง · สีน้ำเงิน · เสียงกดปุ่มเปิด · เพลงปิด</span>
        </div>
    </div>
  );
}

function Switch({ label, hint, icon, on, onChange }: { label: string; hint: string; icon: string; on: boolean; onChange: (on: boolean) => void }) {
  return (
    <button type="button" role="switch" aria-checked={on} className={s.switch} onClick={() => onChange(!on)}>
      <span className={s.switchIcon} aria-hidden="true">{icon}</span>
      <span className={s.switchText}><span className={s.switchLabel}>{label}</span><span className={s.switchHint}>{hint}</span></span>
      <span className={s.track} aria-hidden="true"><span className={s.thumb} /></span>
    </button>
  );
}

const PACK_ROWS: { kind: PackKind; title: string }[] = [
  { kind: 'music', title: 'แนวเพลงพื้นหลัง' },
  { kind: 'clicks', title: 'เสียงปุ่ม' },
  { kind: 'dice', title: 'สกินลูกเต๋า' },
  { kind: 'wheels', title: 'ธีมวงล้อสุ่ม' },
  { kind: 'coins', title: 'ลายเหรียญ' },
  { kind: 'bills', title: 'เทมเพลตรูปสรุปบิล' },
  { kind: 'icons', title: 'ไอคอนแอป' },
];

/** One settings group: heading + optional hint. */
function SettingsSection({ title, hint, children }: { title: string; hint?: string; children: ReactNode }) {
  return (
    <section className={s.section} aria-label={title}>
      <h2 className={s.sectionTitle}>{title}{hint && <span className={s.sectionHint}>{hint}</span>}</h2>
      {children}
    </section>
  );
}

/** VIP looks & sounds for the given kinds. Non-VIP visitors see what is included and a link to /vip. */
function VipSection({ kinds, teaser }: { kinds: readonly PackKind[]; teaser: string }) {
  const { any, has, pack } = useVip();
  const rows = PACK_ROWS.filter((r) => kinds.includes(r.kind) && has(PERK_OF_KIND[r.kind]));
  if (!any || !rows.length) {
    return <p className={s.vipNote}><span className={s.lockBadge}>🔒 VIP</span> {teaser} — <a href="/vip?join=1">ดู VIP</a></p>;
  }
  return (
    <>
      {!pack && <p className={s.vipHint}>กำลังโหลดชุด VIP…</p>}
      {rows.map((r) => <PackChooser key={r.kind} kind={r.kind} title={r.title} />)}
    </>
  );
}

function PackChooser({ kind, title }: { kind: PackKind; title: string }) {
  const { options, selected, choose } = useVipItem(kind);
  return (
    <Chooser title={title} selected={selected}
      items={options.map((o) => ({ id: o.id, label: 'icon' in o && typeof o.icon === 'string' ? `${o.icon} ${o.label}` : o.label, swatch: swatchOf(o) }))}
      onPick={(id) => { choose(id); if (kind === 'clicks') { const p = options.find((o) => o.id === id); if (p && 'wave' in p && 'from' in p) previewClick(p as never); } }} />
  );
}

/** A color hint for skins/templates/icons so the chips are recognisable. */
function swatchOf(o: object): string | undefined {
  const r = o as Record<string, unknown>;
  if (typeof r.from === 'string' && r.from && typeof r.to === 'string') return `linear-gradient(135deg, ${r.from}, ${r.to})`;
  if (Array.isArray(r.colors)) return `conic-gradient(${(r.colors as string[]).join(', ')})`;
  if (typeof r.accent === 'string' && typeof r.bg === 'string') return `linear-gradient(135deg, ${r.bg} 50%, ${r.accent} 50%)`;
  if (typeof r.bg === 'string' && r.bg && typeof r.pip === 'string') return `radial-gradient(circle, ${r.pip} 25%, ${r.bg} 27%)`;
  if (typeof r.bg === 'string' && r.bg) return r.bg;
  return undefined;
}

function Chooser({ title, items, selected, onPick }: { title: string; items: { id: string; label: string; swatch?: string }[]; selected: string; onPick: (id: string) => void }) {
  return (
    <div className={s.chooser}>
      <span className={s.chooserTitle}>{title}</span>
      <div className={s.chips} role="radiogroup" aria-label={title}>
        {items.map((i) => (
          <button key={i.id} type="button" role="radio" aria-checked={i.id === selected} className={s.chip} onClick={() => onPick(i.id)}>
            {i.swatch && <span className={s.chipSwatch} style={{ background: i.swatch }} aria-hidden="true" />}{i.label}
          </button>
        ))}
      </div>
    </div>
  );
}
