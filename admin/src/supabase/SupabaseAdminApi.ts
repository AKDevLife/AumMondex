import {
  SupabaseRepository, exportEntries, importEntries,
  type CategoryRegistry, type EntryPatch, type EntryQuery, type FeedbackItem, type FeedbackStatus, type ImportMode, type NewEntry,
} from '@core';
import type { SupabaseClient } from '@supabase/supabase-js';
import type { AdminApi } from '../ApiRepository';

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
