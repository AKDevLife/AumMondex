import type { FeedbackItem } from '@core';
import type { FeedbackAdmin } from './FeedbackInbox';

/** In-memory feedback inbox for the design preview and tests (no network). */
export function memoryFeedback(seed: FeedbackItem[], perms: { canUpdate?: boolean; canDelete?: boolean } = {}): FeedbackAdmin & { items: FeedbackItem[] } {
  const items = seed.map((i) => ({ ...i }));
  return {
    items,
    canUpdate: perms.canUpdate ?? true,
    canDelete: perms.canDelete ?? true,
    list: async () => items.map((i) => ({ ...i })).sort((a, b) => b.createdAt.localeCompare(a.createdAt)),
    update: async (id, patch) => {
      const it = items.find((i) => i.id === id);
      if (!it) throw new Error('not found');
      if (patch.status) it.status = patch.status;
      if (patch.adminNote !== undefined) it.adminNote = patch.adminNote;
      it.updatedAt = new Date().toISOString();
    },
    remove: async (id) => { const k = items.findIndex((i) => i.id === id); if (k >= 0) items.splice(k, 1); },
  };
}
