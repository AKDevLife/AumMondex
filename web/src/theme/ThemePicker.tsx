import { useState } from 'react';
import { Button } from '../ui/Button';
import { Modal } from '../ui/Modal';
import { CUSTOM_PREFIX, THEMES, isFreeTheme, themeFromColor } from './themes';
import { useVip } from '../app/vipState';
import { useSound } from '../app/sound';
import { MODES, useColorMode } from './useColorMode';
import { useTheme } from './useTheme';
import s from './ThemePicker.module.css';

/** Header "ตั้งค่า" → sheet with sound, light/dark mode and color theme. Applies instantly; remembered per device. */
export function ThemePicker() {
  const vip = useVip().active;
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
          {THEMES.map((t) => {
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
        {locked && (
          <p className={s.vipHint} role="status">
            สีนี้สำหรับสมาชิก VIP — <a href="/vip">ดูรายละเอียด VIP</a>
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
