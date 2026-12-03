import { useState } from 'react';
import { Button } from '../ui/Button';
import { Modal } from '../ui/Modal';
import { THEMES } from './themes';
import { MODES, useColorMode } from './useColorMode';
import { useTheme } from './useTheme';
import s from './ThemePicker.module.css';

/** Header button → sheet/dialog with color theme swatches. Applies instantly; remembered per device. */
export function ThemePicker() {
  const [theme, setTheme] = useTheme();
  const [mode, setMode] = useColorMode();
  const [open, setOpen] = useState(false);
  const current = THEMES.find((t) => t.id === theme)!;
  return (
    <>
      <Button size="sm" onClick={() => setOpen(true)} aria-haspopup="dialog" className={s.trigger}>
        <span className={s.dot} style={{ background: current.primary }} aria-hidden="true" />
        สีธีม
      </Button>
      <Modal sheet open={open} title="เลือกสีธีม" onClose={() => setOpen(false)}
        footer={<Button variant="primary" onClick={() => setOpen(false)}>เสร็จสิ้น</Button>}>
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
