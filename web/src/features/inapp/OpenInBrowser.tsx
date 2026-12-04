import { useState } from 'react';
import { copyText, inAppBrowser, isIOS, openInBrowser } from '../../app/install';
import { Button } from '../../ui/Button';
import { Modal } from '../../ui/Modal';
import { useToast } from '../../ui/Toast';
import s from './OpenInBrowser.module.css';

const browserName = () => (isIOS() ? 'Safari' : 'Chrome');

/** Copy link + jump to the real browser; falls back to step-by-step help. Shared by the banner and InstallCard. */
export function useOpenInBrowser() {
  const toast = useToast();
  const [guide, setGuide] = useState(false);
  const copy = async () => {
    toast(await copyText(location.href) ? 'คัดลอกลิงก์แล้ว — วางในเบราว์เซอร์ได้เลย' : 'คัดลอกไม่สำเร็จ ลองกดค้างที่แถบที่อยู่', 'info');
  };
  const open = () => {
    if (openInBrowser() === 'manual') setTimeout(() => setGuide(true), 700); // iOS: if Safari didn't open, explain
  };
  const app = inAppBrowser() ?? 'แอปนี้';
  const sheet = (
    <Modal sheet open={guide} title={`เปิดใน ${browserName()}`} onClose={() => setGuide(false)}
      footer={<><Button icon="copy" onClick={copy}>คัดลอกลิงก์</Button><Button variant="primary" onClick={() => setGuide(false)}>เข้าใจแล้ว</Button></>}>
      <p className={s.lead}>ตอนนี้เปิดอยู่ใน {app} ซึ่งแชร์ไปแอปอื่นและติดตั้งไว้ที่หน้าจอไม่ได้</p>
      <ol className={s.steps}>
        <li>แตะเมนู <strong>⋯</strong> (มุมขวาบนหรือล่างของจอ)</li>
        <li>เลือก <strong>เปิดใน{isIOS() ? ' Safari' : 'เบราว์เซอร์'}</strong> / <strong>Open in {isIOS() ? 'Safari' : 'browser'}</strong></li>
        <li>หรือกด <strong>คัดลอกลิงก์</strong> แล้วไปวางใน {browserName()}</li>
      </ol>
    </Modal>
  );
  return { open, copy, sheet, browser: browserName() };
}

/** Top banner shown only inside social-app browsers (Instagram, Facebook, LINE, TikTok…). */
export function InAppBanner() {
  const [hidden, setHidden] = useState(() => !inAppBrowser() || sessionStorage.getItem('aummondex.inapp.hide') === '1');
  const ctl = useOpenInBrowser();
  if (hidden) return null;
  const hide = () => { sessionStorage.setItem('aummondex.inapp.hide', '1'); setHidden(true); };
  return (
    <div className={s.banner} role="region" aria-label="แนะนำให้เปิดในเบราว์เซอร์">
      <div className={`container ${s.inner}`}>
        <span className={s.text}>🌐 เปิดใน {ctl.browser} เพื่อแชร์และติดตั้งได้เต็มที่</span>
        <span className={s.actions}>
          <Button size="sm" variant="primary" onClick={ctl.open}>เปิดใน {ctl.browser}</Button>
          <Button size="sm" icon="copy" onClick={ctl.copy}>คัดลอกลิงก์</Button>
          <Button size="sm" variant="ghost" icon="x" iconOnly onClick={hide}>ปิดแถบแนะนำ</Button>
        </span>
      </div>
      {ctl.sheet}
    </div>
  );
}
