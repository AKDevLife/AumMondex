import type { VipAdmin, VipMemberItem, VipRequestItem } from './VipInbox';
import type { PromotionAdmin, PromotionItem } from './VipPromotions';

/** In-memory VIP admin for the design preview and tests (no network). Mirrors review_vip_request. */
export function memoryVip(seed: VipRequestItem[], members: VipMemberItem[] = [], perms: { canReview?: boolean } = {}):
  VipAdmin & { requests: VipRequestItem[]; members: VipMemberItem[] } {
  const requests = seed.map((r) => ({ ...r }));
  const mem = members.map((m) => ({ ...m }));
  const pixel = 'data:image/svg+xml,' + encodeURIComponent('<svg xmlns="http://www.w3.org/2000/svg" width="240" height="320"><rect width="100%" height="100%" fill="#eef"/><text x="20" y="160" font-size="20">สลิปตัวอย่าง</text></svg>');
  return {
    requests, members: mem,
    canReview: perms.canReview ?? true,
    listRequests: async () => requests.map((r) => ({ ...r })).sort((a, b) => b.createdAt.localeCompare(a.createdAt)),
    listMembers: async () => mem.map((m) => ({ ...m })),
    slipUrl: async (path) => (requests.some((r) => r.slipPath === path && r.hasSlip) ? pixel : null),
    purgeOldSlips: async () => 0,
    review: async (id, approve, note) => {
      const r = requests.find((x) => x.id === id);
      if (!r) throw new Error('not found');
      if (r.status !== 'pending') throw new Error('already reviewed');
      r.status = approve ? 'approved' : 'rejected';
      r.adminNote = note ?? null;
      r.reviewedAt = new Date().toISOString();
      if (!approve) return { vipUntil: null };
      let m = mem.find((x) => x.email === r.email);
      if (!m) { m = { email: r.email, vipUntil: new Date().toISOString(), deviceClaimedAt: null }; mem.push(m); }
      const from = new Date(Math.max(Date.now(), Date.parse(m.vipUntil)));
      from.setMonth(from.getMonth() + 1);
      m.vipUntil = from.toISOString();
      return { vipUntil: m.vipUntil };
    },
  };
}

/** In-memory promotions for the design preview and tests. */
export function memoryPromotions(seed: PromotionItem[] = [], canEdit = true): PromotionAdmin & { items: PromotionItem[] } {
  const items = seed.map((p) => ({ ...p }));
  let next = items.reduce((m, p) => Math.max(m, p.id ?? 0), 0) + 1;
  return {
    items, canEdit,
    list: async () => items.map((p) => ({ ...p })),
    save: async (p) => {
      const i = items.findIndex((x) => x.id === p.id);
      if (i >= 0) items[i] = { ...p }; else items.push({ ...p, id: next++ });
    },
    remove: async (id) => { const i = items.findIndex((x) => x.id === id); if (i >= 0) items.splice(i, 1); },
  };
}
