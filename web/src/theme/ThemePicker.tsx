import { useState } from 'react';
import { Button } from '../ui/Button';
import { Modal } from '../ui/Modal';
import { THEMES } from './themes';
import { useTheme } from './useTheme';
import s from './ThemePicker.module.css';

/** Header button → sheet/dialog with color theme swatches. Applies instantly; remembered per device. */
export function ThemePicker() {
  const [theme, setTheme] = useTheme();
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
        <p className={s.note}>เปลี่ยนเฉพาะสี ฟอนต์และการจัดวางเหมือนเดิม · จำค่าไว้ในอุปกรณ์นี้</p>
      </Modal>
    </>
  );
}
