import { useCallback, useEffect, useState, type FormEvent } from 'react';
import type { Session, SupabaseClient } from '@supabase/supabase-js';
import type { CategoryRegistry } from '@core';
import { Button } from '../../../web/src/ui/Button';
import { Card } from '../../../web/src/ui/Card';
import { Input } from '../../../web/src/ui/Field';
import { Modal } from '../../../web/src/ui/Modal';
import { EmptyState, LoadingState } from '../../../web/src/ui/States';
import { AdminApp } from '../AdminApp';
import s from '../admin.module.css';
import { MfaGate, sessionAal } from './MfaGate';
import { SupabaseAdminApi, permissionsFor, type AuditRow, type Role } from './SupabaseAdminApi';

const ROLE_LABEL: Record<Role, string> = { viewer: 'ผู้ดู', editor: 'ผู้แก้ไข', admin: 'ผู้ดูแล' };

function LoginForm({ db }: { db: SupabaseClient }) {
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const submit = async (e: FormEvent) => {
    e.preventDefault(); setBusy(true); setError(null);
    const { error } = await db.auth.signInWithPassword({ email, password });
    setPassword(''); // never keep the password around
    if (error) setError('อีเมลหรือรหัสผ่านไม่ถูกต้อง');
    setBusy(false);
  };
  return (
    <main className="container" style={{ maxWidth: 420, paddingBlock: 64 }}>
      <Card as="section" aria-labelledby="login-title">
        <form className={s.form} onSubmit={submit}>
          <h1 id="login-title" className={s.brand}>AumMondex Admin</h1>
          {error && <div className={s.formError} role="alert">{error}</div>}
          <Input label="อีเมล" type="email" autoComplete="username" required value={email} onChange={(e) => setEmail(e.target.value)} />
          <Input label="รหัสผ่าน" type="password" autoComplete="current-password" required value={password} onChange={(e) => setPassword(e.target.value)} />
          <Button type="submit" variant="primary" block disabled={busy}>{busy ? 'กำลังเข้าสู่ระบบ…' : 'เข้าสู่ระบบ'}</Button>
        </form>
      </Card>
    </main>
  );
}

/** Shown after following an invite / password-recovery email link. Password goes straight to Supabase Auth. */
export function SetPasswordForm({ db, onDone }: { db: SupabaseClient; onDone: () => void }) {
  const [pw, setPw] = useState('');
  const [pw2, setPw2] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const submit = async (e: FormEvent) => {
    e.preventDefault(); setError(null);
    if (pw.length < 10 || !/[a-z]/.test(pw) || !/[A-Z]/.test(pw) || !/\d/.test(pw)) { setError('อย่างน้อย 10 ตัว และมีตัวพิมพ์เล็ก ตัวพิมพ์ใหญ่ และตัวเลข'); return; }
    if (pw !== pw2) { setError('รหัสผ่านทั้งสองช่องไม่ตรงกัน'); return; }
    setBusy(true);
    const { error } = await db.auth.updateUser({ password: pw });
    setPw(''); setPw2('');
    setBusy(false);
    if (error) setError(`ตั้งรหัสผ่านไม่สำเร็จ: ${error.message}`); else onDone();
  };
  return (
    <main className="container" style={{ maxWidth: 420, paddingBlock: 64 }}>
      <Card as="section" aria-labelledby="setpw-title">
        <form className={s.form} onSubmit={submit}>
          <h1 id="setpw-title" className={s.brand}>ตั้งรหัสผ่าน</h1>
          {error && <div className={s.formError} role="alert">{error}</div>}
          <Input label="รหัสผ่านใหม่" type="password" autoComplete="new-password" required value={pw} onChange={(e) => setPw(e.target.value)}
            hint="อย่างน้อย 10 ตัว มีตัวพิมพ์เล็ก ตัวพิมพ์ใหญ่ และตัวเลข" />
          <Input label="ยืนยันรหัสผ่าน" type="password" autoComplete="new-password" required value={pw2} onChange={(e) => setPw2(e.target.value)} />
          <Button type="submit" variant="primary" block disabled={busy}>{busy ? 'กำลังบันทึก…' : 'บันทึกรหัสผ่าน'}</Button>
        </form>
      </Card>
    </main>
  );
}

/** Invite / recovery links arrive as `#...&type=invite|recovery`; read before supabase-js consumes the hash. */
const LINK_TYPE = typeof window !== 'undefined' ? new URLSearchParams(window.location.hash.slice(1)).get('type') : null;

function AuditLog({ api }: { api: SupabaseAdminApi }) {
  const [rows, setRows] = useState<AuditRow[] | null>(null);
  const [err, setErr] = useState<string | null>(null);
  useEffect(() => { api.auditLog().then(setRows, (e: Error) => setErr(e.message)); }, [api]);
  if (err) return <EmptyState icon="⚠️" title="โหลด audit log ไม่สำเร็จ">{err}</EmptyState>;
  if (!rows) return <LoadingState />;
  if (!rows.length) return <EmptyState title="ยังไม่มีประวัติ" />;
  return (
    <div className={s.scroll}>
      <table className={s.table}>
        <thead><tr><th scope="col">เวลา</th><th scope="col">ผู้ทำ</th><th scope="col">การกระทำ</th><th scope="col">เป้าหมาย</th></tr></thead>
        <tbody>{rows.map((r) => (
          <tr key={r.id}><td className={s.meta}>{new Date(r.at).toLocaleString('th-TH')}</td><td>{r.actor_email ?? '-'}</td><td>{r.action}</td><td className={s.id}>{r.target_table}/{r.target_id}</td></tr>
        ))}</tbody>
      </table>
    </div>
  );
}

/** Auth + role gate. Every rule shown here is enforced again by RLS on the server. */
export function AuthGate({ db, registry }: { db: SupabaseClient; registry: CategoryRegistry }) {
  const [session, setSession] = useState<Session | null | undefined>(undefined);
  const [role, setRole] = useState<Role | null | undefined>(undefined);
  const [api] = useState(() => new SupabaseAdminApi(db, registry));
  const [auditOpen, setAuditOpen] = useState(false);
  const [aal, setAal] = useState<string | null | undefined>(undefined);
  const [needPassword, setNeedPassword] = useState(LINK_TYPE === 'invite' || LINK_TYPE === 'recovery');

  useEffect(() => {
    db.auth.getSession().then(({ data }) => setSession(data.session));
    const { data } = db.auth.onAuthStateChange((event, sess) => {
      if (event === 'PASSWORD_RECOVERY') setNeedPassword(true);
      setSession(sess);
    });
    return () => data.subscription.unsubscribe();
  }, [db]);
  useEffect(() => {
    if (!session) { setRole(undefined); return; }
    setRole(undefined);
    api.myRole().then(setRole, () => setRole(null));
  }, [session, api]);
  useEffect(() => {
    if (!session) { setAal(undefined); return; }
    sessionAal(db).then(setAal, () => setAal(null));
  }, [session, db]);
  const signOut = useCallback(() => { void db.auth.signOut(); }, [db]);

  if (session === undefined) return <LoadingState label="กำลังตรวจสอบการเข้าสู่ระบบ…" />;
  if (!session) return <LoginForm db={db} />;
  if (needPassword) return <SetPasswordForm db={db} onDone={() => { setNeedPassword(false); history.replaceState(null, '', window.location.pathname); }} />;
  if (aal === undefined) return <LoadingState label="กำลังตรวจสอบการเข้าสู่ระบบ…" />;
  if (aal !== 'aal2') return <MfaGate db={db} onSignOut={signOut} />;
  if (role === undefined) return <LoadingState label="กำลังตรวจสอบสิทธิ์…" />;
  if (role === null) {
    return <EmptyState icon="🔒" title="บัญชีนี้ยังไม่ได้รับสิทธิ์" action={<Button onClick={signOut}>ออกจากระบบ</Button>}>
      ติดต่อผู้ดูแลเพื่อขอสิทธิ์ ({session.user.email})
    </EmptyState>;
  }
  return (
    <>
      <AdminApp registry={registry} api={api} permissions={permissionsFor(role)}
        banner="Production Admin · ทุกการเปลี่ยนแปลงถูกตรวจสิทธิ์และบันทึก audit log ที่ฐานข้อมูล"
        headerExtra={() => (
          <div className={s.actions} style={{ alignItems: 'center' }}>
            <span className={s.meta}>{session.user.email} · {ROLE_LABEL[role]}</span>
            {role === 'admin' && <Button size="sm" onClick={() => setAuditOpen(true)}>Audit log</Button>}
            <Button size="sm" variant="ghost" onClick={signOut}>ออกจากระบบ</Button>
          </div>
        )} />
      <Modal open={auditOpen} size="lg" title="Audit log (100 รายการล่าสุด)" onClose={() => setAuditOpen(false)}>
        {auditOpen && <AuditLog api={api} />}
      </Modal>
    </>
  );
}
