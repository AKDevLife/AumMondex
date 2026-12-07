import { useState } from 'react';
import { Button } from '../ui/Button';
import { Modal } from '../ui/Modal';
import { CUSTOM_PREFIX, THEMES, isFreeTheme, themeFromColor } from './themes';
import { PERK_OF_KIND, useVip, useVipItem } from '../app/vipState';
import { previewClick } from '../app/sound';
import { BG_THEMES } from './bgThemes';
import type { PackKind } from '@core';
import { useSound } from '../app/sound';
import { MODES, useColorMode } from './useColorMode';
import { useTheme } from './useTheme';
import s from './ThemePicker.module.css';

/** Header "ตั้งค่า" → sheet with sound, light/dark mode and color theme. Applies instantly; remembered per device. */
export function ThemePicker() {
  const vip = useVip().has('colors');
  const [theme, setTheme] = useTheme(vip);
  const [locked, setLocked] = useState(false);
  const custom = theme.startsWith(CUSTOM_PREFIX) ? theme.slice(CUSTOM_PREFIX.length) : '#2563eb';
  const pick = (id: string) => { if (vip || isFreeTheme(id)) { setTheme(id); setLocked(false); } else setLocked(true); };
  const [mode, setMode] = useColorMode();
  const sound = useSound();
  const [open, setOpen] = useState(false);
  return (
    <>
      <Button size="sm" icon="sliders" onClick={() => setOpen(true)} aria-haspopup="dialog" className={s.trigger}>
        ตั้งค่า
      </Button>
      <Modal sheet open={open} title="ตั้งค่า" onClose={() => setOpen(false)}
        footer={<Button variant="primary" onClick={() => setOpen(false)}>เสร็จสิ้น</Button>}>
        <h3 className={s.groupTitle}>เสียง</h3>
        <div className={s.switches}>
          <Switch label="เสียงกดปุ่ม" hint="เสียงคลิกเบา ๆ ทุกครั้งที่กด" icon="🔊" on={sound.click} onChange={sound.setClick} />
          <Switch label="เพลงพื้นหลัง" hint="ดนตรีบรรยากาศเบา ๆ ระหว่างใช้งาน" icon="🎵" on={sound.ambient} onChange={sound.setAmbient} />
        </div>
        <h3 className={s.groupTitle}>โหมดสี</h3>
        <div className={s.modes} role="radiogroup" aria-label="โหมดสี">
          {MODES.map((m) => (
            <button key={m.id} type="button" role="radio" aria-checked={m.id === mode} className={s.mode} onClick={() => setMode(m.id)}>
              <span aria-hidden="true">{m.icon}</span>{m.label}
            </button>
          ))}
        </div>
        <h3 className={s.groupTitle}>สีหลัก {!vip && <span className={s.vipHint}>👑 สีอื่น ๆ สำหรับ VIP</span>}</h3>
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
        </div>
        <VipSection onDark={() => setMode('dark')} />
        {locked && (
          <p className={s.vipHint} role="status">
            สีนี้สำหรับสมาชิก VIP — <a href="/vip?join=1">ดูรายละเอียด VIP</a>
          </p>
        )}
      </Modal>
    </>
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

/** VIP looks & sounds. Non-VIP visitors see what is included and a link to /vip. */
function VipSection({ onDark }: { onDark: () => void }) {
  const { any, has, pack, choices, choose } = useVip();
  if (!any || !(['themes', 'sounds', 'skins', 'bills', 'icons'] as const).some(has)) {
    return (
      <>
        <h3 className={s.groupTitle}>👑 ตกแต่ง VIP</h3>
        <p className={s.vipHint}>ธีมพิเศษ (พาสเทล, AMOLED, เทศกาล) · เพลงหลายแนว · เสียงปุ่มหลายแบบ · สกินลูกเต๋า/วงล้อ/เหรียญ · เทมเพลตรูปบิล · ไอคอนแอป — <a href="/vip?join=1">สมัคร VIP</a></p>
      </>
    );
  }
  const bg = choices.bg ?? 'default';
  return (
    <>
      <h3 className={s.groupTitle}>👑 ตกแต่ง VIP {!pack && <span className={s.vipHint}>กำลังโหลดชุด VIP…</span>}</h3>
      {has('themes') && <Chooser title="ธีมพื้นหลัง" items={BG_THEMES.map((b) => ({ id: b.id, label: `${b.icon} ${b.label}` }))} selected={bg}
        onPick={(id) => { choose('bg', id); if (BG_THEMES.find((b) => b.id === id)?.dark) onDark(); }} />}
      {PACK_ROWS.filter((r) => has(PERK_OF_KIND[r.kind])).map((r) => <PackChooser key={r.kind} kind={r.kind} title={r.title} />)}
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
