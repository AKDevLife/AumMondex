import { useEffect, useState, type FormEvent } from 'react';
import type { SupabaseClient } from '@supabase/supabase-js';
import { Button } from '../../../web/src/ui/Button';
import { Card } from '../../../web/src/ui/Card';
import { Input } from '../../../web/src/ui/Field';
import { LoadingState } from '../../../web/src/ui/States';
import s from '../admin.module.css';

type Step = { kind: 'loading' } | { kind: 'verify'; factorId: string } | { kind: 'enroll'; factorId: string; qr: string; secret: string } | { kind: 'error'; message: string };

/** Second factor (TOTP). Enrolls on first login, then asks for a 6-digit code. RLS requires aal2 server-side. */
export function MfaGate({ db, onSignOut }: { db: SupabaseClient; onSignOut: () => void }) {
  const [step, setStep] = useState<Step>({ kind: 'loading' });
  const [code, setCode] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    let alive = true;
    (async () => {
      const { data, error } = await db.auth.mfa.listFactors();
      if (error) throw error;
      const verified = data.totp.find((f) => f.status === 'verified');
      if (verified) { if (alive) setStep({ kind: 'verify', factorId: verified.id }); return; }
      for (const f of data.all.filter((x) => x.status !== 'verified')) await db.auth.mfa.unenroll({ factorId: f.id });
      const en = await db.auth.mfa.enroll({ factorType: 'totp', friendlyName: 'AumMondex Admin' });
      if (en.error) throw en.error;
      if (alive) setStep({ kind: 'enroll', factorId: en.data.id, qr: en.data.totp.qr_code, secret: en.data.totp.secret });
    })().catch((e: Error) => alive && setStep({ kind: 'error', message: e.message }));
    return () => { alive = false; };
  }, [db]);

  const submit = async (e: FormEvent) => {
    e.preventDefault();
    if (step.kind !== 'verify' && step.kind !== 'enroll') return;
    setBusy(true); setError(null);
    const { error } = await db.auth.mfa.challengeAndVerify({ factorId: step.factorId, code: code.trim() });
    setCode(''); setBusy(false);
    if (error) setError('รหัสไม่ถูกต้องหรือหมดอายุ ลองใหม่อีกครั้ง');
    // success → supabase-js refreshes the session (aal2); AuthGate re-renders
  };

  if (step.kind === 'loading') return <LoadingState label="กำลังตรวจสอบการยืนยันตัวตน 2 ขั้นตอน…" />;
  return (
    <main className="container" style={{ maxWidth: 420, paddingBlock: 64 }}>
      <Card as="section" aria-labelledby="mfa-title">
        <form className={s.form} onSubmit={submit}>
          <h1 id="mfa-title" className={s.brand}>ยืนยันตัวตน 2 ขั้นตอน</h1>
          {step.kind === 'error' && <div className={s.formError} role="alert">ตั้งค่า MFA ไม่สำเร็จ: {step.message}</div>}
          {step.kind === 'enroll' && <>
            <p>สแกน QR ด้วยแอป Authenticator (Google Authenticator, 1Password ฯลฯ) แล้วกรอกรหัส 6 หลัก</p>
            <img src={step.qr} alt="QR code สำหรับแอป Authenticator" width={180} height={180} style={{ alignSelf: 'center', background: '#fff' }} />
            <p className={s.meta}>หรือกรอกรหัสเอง: <code>{step.secret}</code></p>
          </>}
          {error && <div className={s.formError} role="alert">{error}</div>}
          {step.kind !== 'error' && <>
            <Input label="รหัส 6 หลัก" inputMode="numeric" autoComplete="one-time-code" pattern="\d{6}" maxLength={6} required
              value={code} onChange={(e) => setCode(e.target.value.replace(/\D/g, ''))} />
            <Button type="submit" variant="primary" block disabled={busy}>{busy ? 'กำลังตรวจสอบ…' : 'ยืนยัน'}</Button>
          </>}
          <Button type="button" variant="ghost" block onClick={onSignOut}>ออกจากระบบ</Button>
        </form>
      </Card>
    </main>
  );
}

/** aal of the current session, from the JWT (no network). */
export async function sessionAal(db: SupabaseClient): Promise<string | null> {
  const { data } = await db.auth.mfa.getAuthenticatorAssuranceLevel();
  return data?.currentLevel ?? null;
}
