import { useState } from 'react';
import { Button } from '../ui/Button';
import { Modal } from '../ui/Modal';
import { THEMES } from './themes';
import { useSound } from '../app/sound';
import { MODES, useColorMode } from './useColorMode';
import { useTheme } from './useTheme';
import s from './ThemePicker.module.css';

/** Header "ตั้งค่า" → sheet with sound, light/dark mode and color theme. Applies instantly; remembered per device. */
export function ThemePicker() {
  const [theme, setTheme] = useTheme();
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
        <h3 className={s.groupTitle}>สีหลัก</h3>
        <div className={s.grid} role="radiogroup" aria-label="สีธีม">
          {THEMES.map((t) => (
            <button key={t.id} type="button" role="radio" aria-checked={t.id === theme} className={s.swatch} onClick={() => setTheme(t.id)}>
              <span className={s.preview} aria-hidden="true">
                <span style={{ background: t.primary }} />
                <span style={{ background: t.soft, borderColor: t.primary }} />
              </span>
              <span className={s.name}>{t.label}</span>
            </button>
          ))}
        </div>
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
