import { useCallback, useEffect, useMemo, useState, type FormEvent } from 'react';
import type { Session, SupabaseClient } from '@supabase/supabase-js';
import type { CategoryRegistry } from '@core';
import { Button } from '../../../web/src/ui/Button';
import { Card } from '../../../web/src/ui/Card';
import { Input } from '../../../web/src/ui/Field';
import { EmptyState, LoadingState } from '../../../web/src/ui/States';
import { AdminApp } from '../AdminApp';
import type { FeedbackAdmin } from '../FeedbackInbox';
import type { VipAdmin } from '../VipInbox';
import type { PromotionAdmin } from '../VipPromotions';
import s from '../admin.module.css';
import { MfaGate, sessionAal } from './MfaGate';
import { SupabaseAdminApi, permissionsFor, type Role } from './SupabaseAdminApi';

const LOGO = new URL('../../../web/public/icons/icon.svg', import.meta.url).href;
const SITE_URL = 'https://aummondex.pages.dev';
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
          <div className={s.loginHead}>
            <img src={LOGO} alt="" width={56} height={56} className={s.logo} />
            <h1 id="login-title" className={s.loginTitle}>AumMondex <span className={s.brandSub}>Admin</span></h1>
            <p className={s.meta}>สำหรับผู้ดูแลข้อมูลเท่านั้น · ยืนยันตัวตน 2 ขั้นตอน</p>
          </div>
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

/** Auth + role gate. Every rule shown here is enforced again by RLS on the server. */
export function AuthGate({ db, registry }: { db: SupabaseClient; registry: CategoryRegistry }) {
  const [session, setSession] = useState<Session | null | undefined>(undefined);
  const [role, setRole] = useState<Role | null | undefined>(undefined);
  const [api] = useState(() => new SupabaseAdminApi(db, registry));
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
  // Stable reference: the dashboard re-fetches whenever this function changes.
  const auditFeed = useCallback(async () => (await api.auditLog()).map((r) => ({
    id: r.id, at: r.at, actor: r.actor_email, action: r.action, target: `${r.target_table}/${r.target_id}`,
  })), [api]);

  const feedback = useMemo<FeedbackAdmin | undefined>(() => (role ? {
    list: () => api.listFeedback(),
    update: (id, patch) => api.updateFeedback(id, patch),
    remove: (id) => api.deleteFeedback(id),
    canUpdate: role !== 'viewer',
    canDelete: role === 'admin',
  } : undefined), [api, role]);
  const vip = useMemo<VipAdmin | undefined>(() => (role ? {
    listRequests: () => api.listVipRequests(),
    listMembers: () => api.listVipMembers(),
    slipUrl: (path) => api.vipSlipUrl(path),
    review: (id, approve, note) => api.reviewVip(id, approve, note),
    purgeOldSlips: () => api.purgeOldVipSlips(),
    canReview: role === 'admin',
  } : undefined), [api, role]);
  const promotions = useMemo<PromotionAdmin | undefined>(() => (role ? {
    list: () => api.listPromotions(), save: (p) => api.savePromotion(p), remove: (id) => api.deletePromotion(id),
    canEdit: role !== 'viewer',
  } : undefined), [api, role]);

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
  const activity = role === 'admin' ? auditFeed : undefined;
  return (
    <AdminApp registry={registry} api={api} permissions={permissionsFor(role)}
      user={{ email: session.user.email ?? '', roleLabel: ROLE_LABEL[role] }} onSignOut={signOut} activity={activity} feedback={feedback} vip={vip} promotions={promotions} siteUrl={SITE_URL}
      banner="Production Admin · ทุกการเปลี่ยนแปลงถูกตรวจสิทธิ์และบันทึก audit log ที่ฐานข้อมูล" />
  );
}
