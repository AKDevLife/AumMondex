/**
 * Integration tests against a REAL Supabase project (AumMondex-Dev). Skipped unless env is set:
 *   SUPABASE_IT_URL, SUPABASE_IT_KEY (publishable), SUPABASE_IT_{ADMIN,EDITOR,VIEWER}_EMAIL / _PASSWORD / _TOTP_SECRET
 *   (TOTP secret required since MFA is enforced — create with `node scripts/it-mfa-enroll.mjs <ROLE>`)
 * Verifies that RLS, server-side validation and audit behave as the domain layer expects.
 */
import { createClient, type SupabaseClient } from '@supabase/supabase-js';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { DuplicateIdError, NotFoundError, PermissionError, SupabaseRepository, ValidationError, importEntries } from '../src/index.js';
import { createAppRegistry } from '../src/categories/index.js';
import { verifyMfa } from '../scripts/totp.mjs';

const E = process.env;
const enabled = !!(E.SUPABASE_IT_URL && E.SUPABASE_IT_KEY && E.SUPABASE_IT_ADMIN_EMAIL);
const registry = createAppRegistry();
const run = `it${Date.now().toString(36)}`;
const id = (s: string) => `${run}-${s}`;

async function client(who?: 'ADMIN' | 'EDITOR' | 'VIEWER'): Promise<SupabaseClient> {
  const c = createClient(E.SUPABASE_IT_URL!, E.SUPABASE_IT_KEY!, { auth: { persistSession: false, autoRefreshToken: false } });
  if (who) {
    const { error } = await c.auth.signInWithPassword({ email: E[`SUPABASE_IT_${who}_EMAIL`]!, password: E[`SUPABASE_IT_${who}_PASSWORD`]! });
    if (error) throw new Error(`sign-in ${who}: ${error.message}`);
    const secret = E[`SUPABASE_IT_${who}_TOTP_SECRET`];
    if (secret) await verifyMfa(c, secret); // RLS requires aal2 for role privileges
  }
  return c;
}

describe.skipIf(!enabled)('Supabase integration (RLS / validation / audit)', { timeout: 30_000 }, () => {
  let anon: SupabaseRepository, viewer: SupabaseRepository, editor: SupabaseRepository, admin: SupabaseRepository, adminDb: SupabaseClient;
  beforeAll(async () => {
    anon = new SupabaseRepository(await client());
    viewer = new SupabaseRepository(await client('VIEWER'));
    editor = new SupabaseRepository(await client('EDITOR'));
    adminDb = await client('ADMIN');
    admin = new SupabaseRepository(adminDb);
  });
  afterAll(async () => {
    if (!admin) return;
    for (const e of await admin.list()) if (e.id.startsWith(run)) await admin.delete(e.id);
  });

  it('editor creates drafts only; cannot publish or delete', async () => {
    const e = await editor.create({ id: id('a'), categoryId: 'food', fields: { name: 'IT A', spice: 'mild' } });
    expect(e).toMatchObject({ status: 'draft', fields: { name: 'IT A' } });
    await expect(editor.create({ id: id('p'), categoryId: 'food', status: 'published', fields: { name: 'P' } })).rejects.toThrow(PermissionError);
    await expect(editor.update(id('a'), { status: 'published' })).rejects.toThrow(PermissionError);
    await expect(editor.delete(id('a'))).rejects.toThrow(PermissionError);
    expect((await editor.update(id('a'), { fields: { name: 'IT A2' } })).fields.name).toBe('IT A2');
  });

  it('server-side validation returns the same issues as the TS registry', async () => {
    const cases: Record<string, unknown>[] = [
      {}, { name: '' }, { name: 'x', spice: 'volcano' }, { name: 'x', hack: 1 }, { name: 'x', meal: ['lunch', 'lunch'] },
      { name: 'x', meal: ['brunch'] }, { name: 'x', vegetarian: 'yes' }, { name: 5 }, { name: 'x'.repeat(121) }, { name: 'x', meal: 'lunch' },
    ];
    for (const fields of cases) {
      const expected = registry.validate('food', fields);
      const err = await editor.create({ id: id(`v${cases.indexOf(fields)}`), categoryId: 'food', fields: fields as never }).catch((e) => e);
      expect(err, JSON.stringify(fields)).toBeInstanceOf(ValidationError);
      expect((err as ValidationError).issues).toEqual(expected);
    }
    const bad = { name: 'x', summary: '', budget: 'cheap', people: ['1', '99'], topic: 'home' };
    const err = await editor.create({ id: id('vb'), categoryId: 'ideas-daily', fields: bad as never }).catch((e) => e);
    expect((err as ValidationError).issues).toEqual(registry.validate('ideas-daily', bad));
  });

  it('ids: duplicate and invalid are rejected', async () => {
    await expect(editor.create({ id: id('a'), categoryId: 'food', fields: { name: 'dup' } })).rejects.toThrow(DuplicateIdError);
    await expect(editor.create({ id: 'Bad ID', categoryId: 'food', fields: { name: 'x' } })).rejects.toThrow(ValidationError);
  });

  it('visibility: anon sees published only, viewer sees drafts but cannot write', async () => {
    expect(await anon.get(id('a'))).toBeNull();
    expect(await viewer.get(id('a'))).not.toBeNull();
    await expect(viewer.update(id('a'), { fields: { name: 'v' } })).rejects.toThrow(PermissionError);
    await expect(anon.create({ id: id('anon'), categoryId: 'food', fields: { name: 'x' } })).rejects.toThrow(PermissionError);
  });

  it('admin publishes and deletes; actions are audited with actor', async () => {
    await admin.update(id('a'), { status: 'published' });
    expect(await anon.get(id('a'))).not.toBeNull();
    await expect(editor.update(id('a'), { fields: { name: 'nope' } })).rejects.toThrow(PermissionError);
    await admin.delete(id('a'));
    await expect(admin.delete(id('a'))).rejects.toThrow(NotFoundError);
    const { data } = await adminDb.from('audit_log').select('action, actor_email').eq('target_id', id('a')).order('id');
    expect(data!.map((r) => r.action)).toEqual(['insert', 'update', 'publish', 'delete']);
    expect(data![0]!.actor_email).toBe(E.SUPABASE_IT_EDITOR_EMAIL);
    expect(data![2]!.actor_email).toBe(E.SUPABASE_IT_ADMIN_EMAIL);
  });

  it('audit log and roles are hidden from non-admins and immutable', async () => {
    const ed = await client('EDITOR');
    expect((await ed.from('audit_log').select('id')).data).toEqual([]);
    expect((await adminDb.from('audit_log').delete().gte('id', 0).select('id')).error?.code).toBe('42501');
    const { data: u } = await ed.auth.getUser();
    expect((await ed.from('admin_roles').update({ role: 'admin' }).eq('user_id', u.user!.id).select()).data).toEqual([]);
  });

  it('core importEntries works through RLS (editor → drafts)', async () => {
    const r = await importEntries(registry, editor, [{ id: id('i1'), categoryId: 'food', fields: { name: 'M' } }, { id: id('i2'), categoryId: 'food', status: 'published', fields: { name: 'P' } }], { mode: 'skip', dryRun: false });
    expect(r.counts).toMatchObject({ create: 1, error: 1 });
  });
});
