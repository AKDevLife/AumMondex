import {
  SupabaseRepository, exportEntries, importEntries,
  type CategoryRegistry, type EntryPatch, type EntryQuery, type FeedbackItem, type FeedbackStatus, type ImportMode, type NewEntry,
} from '@core';
import type { SupabaseClient } from '@supabase/supabase-js';
import type { AdminApi } from '../ApiRepository';
import type { VipMemberItem, VipRequestItem } from '../VipInbox';
import type { PromotionItem } from '../VipPromotions';

export type Role = 'viewer' | 'editor' | 'admin';
export interface AuditRow { id: number; at: string; actor_email: string | null; action: string; target_table: string; target_id: string }

/** AdminApi over Supabase: same repository contract + core import/export services. */
export class SupabaseAdminApi implements AdminApi {
  private readonly repo: SupabaseRepository;
  constructor(private readonly db: SupabaseClient, private readonly registry: CategoryRegistry) { this.repo = new SupabaseRepository(db); }

  list(q?: EntryQuery) { return this.repo.list(q); }
  get(id: string) { return this.repo.get(id); }
  create(e: NewEntry) { return this.repo.create(e); }
  update(id: string, p: EntryPatch) { return this.repo.update(id, p); }
  delete(id: string) { return this.repo.delete(id); }
  exportAll(categoryId?: string) { return exportEntries(this.repo, categoryId); }
  import(data: unknown, mode: ImportMode, dryRun: boolean) { return importEntries(this.registry, this.repo, data, { mode, dryRun }); }

  async myRole(): Promise<Role | null> {
    const { data: u } = await this.db.auth.getUser();
    if (!u.user) return null;
    const { data, error } = await this.db.from('admin_roles').select('role').eq('user_id', u.user.id).maybeSingle();
    if (error) throw new Error(error.message);
    return (data?.role as Role | undefined) ?? null;
  }
  async listFeedback(limit = 500): Promise<FeedbackItem[]> {
    const { data, error } = await this.db.from('feedback')
      .select('id, created_at, updated_at, kind, message, page, contact, status, admin_note').order('created_at', { ascending: false }).limit(limit);
    if (error) throw new Error(error.message);
    return (data ?? []).map((r) => ({
      id: r.id, createdAt: r.created_at, updatedAt: r.updated_at, kind: r.kind, message: r.message,
      page: r.page, contact: r.contact, status: r.status, adminNote: r.admin_note,
    }));
  }
  /** Only status/admin_note are updatable (column grants); RLS: editor+. Zero rows → no permission. */
  async updateFeedback(id: number, patch: { status?: FeedbackStatus; adminNote?: string | null }): Promise<void> {
    const row: Record<string, unknown> = {};
    if (patch.status) row.status = patch.status;
    if (patch.adminNote !== undefined) row.admin_note = patch.adminNote;
    const { data, error } = await this.db.from('feedback').update(row).eq('id', id).select('id');
    if (error) throw new Error(error.message);
    if (!data?.length) throw new Error('ไม่มีสิทธิ์แก้ไข');
  }
  async deleteFeedback(id: number): Promise<void> {
    const { data, error } = await this.db.from('feedback').delete().eq('id', id).select('id');
    if (error) throw new Error(error.message);
    if (!data?.length) throw new Error('ไม่มีสิทธิ์ลบ');
  }
  // ── VIP promotions (RLS: staff read, editor+ write) ──
  async listPromotions(): Promise<PromotionItem[]> {
    const { data, error } = await this.db.from('vip_promotions').select('id, name, starts_at, ends_at, perks, hide_payment, enabled, bonus_days, vip_gift_claims(count)').order('starts_at', { ascending: false });
    if (error) throw new Error(error.message);
    return (data ?? []).map((p) => ({ id: p.id, name: p.name, startsAt: p.starts_at, endsAt: p.ends_at, perks: p.perks, hidePayment: p.hide_payment, enabled: p.enabled, bonusDays: p.bonus_days, claims: (p.vip_gift_claims as unknown as { count: number }[])?.[0]?.count ?? 0 }));
  }
  async savePromotion(p: PromotionItem): Promise<void> {
    const row = { name: p.name, starts_at: p.startsAt, ends_at: p.endsAt, perks: p.perks, hide_payment: p.hidePayment, enabled: p.enabled, bonus_days: p.bonusDays };
    const { error } = p.id ? await this.db.from('vip_promotions').update({ ...row, updated_at: new Date().toISOString() }).eq('id', p.id) : await this.db.from('vip_promotions').insert(row);
    if (error) throw new Error(error.message);
  }
  async deletePromotion(id: number): Promise<void> {
    const { error } = await this.db.from('vip_promotions').delete().eq('id', id);
    if (error) throw new Error(error.message);
  }

  // ── VIP (RLS: staff read; review_vip_request: admin + MFA; slip delete: admin) ──
  async listVipRequests(limit = 500): Promise<VipRequestItem[]> {
    const [{ data, error }, files] = await Promise.all([
      this.db.from('vip_requests').select('id, created_at, email, slip_path, amount, status, admin_note, reviewed_at')
        .order('created_at', { ascending: false }).limit(limit),
      this.db.storage.from('vip-slips').list('', { limit: 1000 }),
    ]);
    if (error) throw new Error(error.message);
    const have = new Set((files.data ?? []).map((f) => f.name));
    return (data ?? []).map((r) => ({
      id: r.id, createdAt: r.created_at, email: r.email, slipPath: r.slip_path, amount: r.amount, status: r.status,
      adminNote: r.admin_note, reviewedAt: r.reviewed_at, hasSlip: have.has(r.slip_path),
    }));
  }
  async listVipMembers(): Promise<VipMemberItem[]> {
    const { data, error } = await this.db.from('vip_members').select('email, vip_until, device_claimed_at').order('vip_until', { ascending: false });
    if (error) throw new Error(error.message);
    return (data ?? []).map((m) => ({ email: m.email, vipUntil: m.vip_until, deviceClaimedAt: m.device_claimed_at }));
  }
  /** Downloads through the authenticated client (no public/signed URL), shown as an object URL. */
  async vipSlipUrl(path: string): Promise<string | null> {
    const { data, error } = await this.db.storage.from('vip-slips').download(path);
    return error || !data ? null : URL.createObjectURL(data);
  }
  async reviewVip(id: number, approve: boolean, note?: string): Promise<{ vipUntil: string | null }> {
    const { data, error } = await this.db.rpc('review_vip_request', { p_id: id, p_approve: approve, p_note: note ?? null });
    if (error) throw new Error(error.code === '42501' ? 'เฉพาะ admin ที่อนุมัติได้' : error.message);
    return { vipUntil: (data as { vip_until: string | null }).vip_until };
  }
  /** Privacy policy: slip images are deleted 30 days after review (Storage API, so the file itself goes). */
  async purgeOldVipSlips(): Promise<number> {
    const cutoff = new Date(Date.now() - 30 * 86400000).toISOString();
    const { data, error } = await this.db.from('vip_requests').select('slip_path').neq('status', 'pending').lt('reviewed_at', cutoff).limit(1000);
    if (error || !data?.length) return 0;
    const { data: files } = await this.db.storage.from('vip-slips').list('', { limit: 1000 });
    const have = new Set((files ?? []).map((f) => f.name));
    const paths = data.map((r) => r.slip_path as string).filter((p) => have.has(p));
    if (!paths.length) return 0;
    const res = await this.db.storage.from('vip-slips').remove(paths);
    return res.error ? 0 : (res.data?.length ?? 0);
  }

  async auditLog(limit = 100): Promise<AuditRow[]> {
    const { data, error } = await this.db.from('audit_log').select('id, at, actor_email, action, target_table, target_id').order('at', { ascending: false }).limit(limit);
    if (error) throw new Error(error.message);
    return data as AuditRow[];
  }
}

/** UX permissions derived from role; mirrors RLS in supabase/migrations (server is authoritative). */
export function permissionsFor(role: Role) {
  return {
    canCreate: role !== 'viewer',
    canEdit: (e: { status: string }) => role === 'admin' || (role === 'editor' && e.status === 'draft'),
    canPublish: role === 'admin',
    canDelete: role === 'admin',
    canImport: role !== 'viewer',
  };
}
