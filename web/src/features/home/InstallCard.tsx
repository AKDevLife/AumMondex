import { useState } from 'react';
import { useInstall } from '../../app/install';
import { Button } from '../../ui/Button';
import { Modal } from '../../ui/Modal';
import { useToast } from '../../ui/Toast';
import { useOpenInBrowser } from '../inapp/OpenInBrowser';
import s from './HomeView.module.css';

/** Home: "add to home screen" — native prompt where the browser offers one, step-by-step guide otherwise. */
export function InstallCard() {
  const { mode, prompt } = useInstall();
  const toast = useToast();
  const [guide, setGuide] = useState(false);
  const browser = useOpenInBrowser();
  if (!mode) return null;
  const install = async () => {
    if (mode === 'inapp') { browser.open(); return; } // install needs the real browser: hop there first
    if (mode === 'prompt') { if (await prompt()) toast('ติดตั้งแล้ว — เปิดได้จากหน้าจอโฮม'); return; }
    setGuide(true);
  };
  return (
    <section className={s.install} aria-labelledby="install-title">
      <span className={s.installIcon} aria-hidden="true">📲</span>
      <div className={s.installText}>
        <h2 id="install-title" className={s.installTitle}>ติดตั้งไว้ที่หน้าจอ</h2>
        <p className={s.installSub}>{mode === 'inapp'
          ? `กดติดตั้งเพื่อเปิดใน ${browser.browser} แล้วกดติดตั้งอีกครั้งที่นั่น`
          : 'เปิดได้ในแตะเดียวเหมือนแอป ใช้งานออฟไลน์ได้ ไม่ต้องโหลดจาก Store'}</p>
      </div>
      <Button variant="primary" onClick={install}>ติดตั้ง</Button>
      {browser.sheet}
      <Modal sheet open={guide} title="เพิ่มไว้ที่หน้าจอโฮม" onClose={() => setGuide(false)}
        footer={<Button variant="primary" onClick={() => setGuide(false)}>เข้าใจแล้ว</Button>}>
        {mode === 'ios' ? (
          <ol className={s.steps}>
            <li>แตะปุ่ม <strong>แชร์</strong> <span aria-hidden="true">(สี่เหลี่ยมมีลูกศรชี้ขึ้น ⬆︎)</span> ที่แถบเบราว์เซอร์ ด้านล่างหรือด้านบนของจอ</li>
            <li>เลื่อนลงแล้วเลือก <strong>เพิ่มไปยังหน้าจอโฮม</strong> (Add to Home Screen)</li>
            <li>แตะ <strong>เพิ่ม</strong> — ไอคอน AumMondex จะอยู่บนหน้าจอโฮม</li>
          </ol>
        ) : (
          <ol className={s.steps}>
            <li>แตะเมนู <strong>⋮</strong> ของเบราว์เซอร์ (มุมขวาบนหรือล่าง)</li>
            <li>เลือก <strong>ติดตั้งแอป</strong> หรือ <strong>เพิ่มลงในหน้าจอหลัก</strong></li>
            <li>ยืนยัน — ไอคอน AumMondex จะอยู่บนหน้าจอหลัก</li>
          </ol>
        )}
      </Modal>
    </section>
  );
}
