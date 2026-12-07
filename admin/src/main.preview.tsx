/**
 * DESIGN PREVIEW ONLY (`npm run admin:preview`): the Admin UI over an in-memory copy of data/*.json,
 * with no login and no network. Never built or deployed (the production build's only input is prod.html).
 */
import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import { InMemoryRepository, exportEntries, importEntries, type Entry } from '@core';
import { createCatalogRegistry } from '@core/categories/catalog';
import { ToastProvider } from '../../web/src/ui/Toast';
import { applyMode, loadMode } from '../../web/src/theme/useColorMode';
import { AdminApp } from './AdminApp';
import type { AdminApi } from './ApiRepository';
import { memoryFeedback } from './memoryFeedback';
import { memoryPromotions, memoryVip } from './memoryVip';
import '../../web/src/styles/tokens.css';
import '../../web/src/styles/base.css';

const registry = createCatalogRegistry();
const repo = new InMemoryRepository(registry);
const files = import.meta.glob<{ entries: Entry[] }>('../../data/*.json', { eager: true, import: 'default' });
const now = Date.now();
// Spread "last edited" times and leave a few drafts so the dashboard has something to show.
const fakeAt = new Map<string, string>();
let i = 0;
for (const f of Object.values(files)) for (const e of f.entries) {
  i++;
  fakeAt.set(e.id, new Date(now - ((i * 37) % 900) * 3_600_000).toISOString());
  void repo.create({ ...e, status: i % 23 === 0 ? 'draft' : e.status });
}
const list = repo.list.bind(repo);
const api: AdminApi = Object.assign(repo, {
  // Items edited in this session keep their real (newer) time.
  list: async (q?: Parameters<typeof list>[0]) => (await list(q)).map((e) => (Date.parse(e.updatedAt) < now + 2000 && fakeAt.has(e.id) ? { ...e, updatedAt: fakeAt.get(e.id)! } : e)),
  exportAll: (c?: string) => exportEntries(repo, c),
  import: (d: unknown, mode: 'skip' | 'overwrite', dryRun: boolean) => importEntries(registry, repo, d, { mode, dryRun }),
});
const activity = async () => (await repo.list({})).slice(0, 12).map((e, k) => ({
  id: k, at: new Date(now - k * 5_400_000).toISOString(), actor: k % 3 ? 'editor@example.com' : 'admin@example.com',
  action: k % 5 === 0 ? 'INSERT' : 'UPDATE', target: `entries/${e.id}`,
}));
const fb = (id: number, h: number, kind: 'improve' | 'new_tool' | 'bug' | 'other', message: string, page: string | null, status: 'new' | 'in_progress' | 'done' = 'new') => ({
  id, createdAt: new Date(now - h * 3_600_000).toISOString(), updatedAt: new Date(now - h * 3_600_000).toISOString(),
  kind, message, page, contact: id % 2 ? null : 'line: example', status, adminNote: status === 'new' ? null : 'รับเรื่องแล้ว',
});
const ago = (h: number) => new Date(Date.now() - h * 3600000).toISOString();
const vip = memoryVip([
  { id: 3, createdAt: ago(1), email: 'somchai@example.com', slipPath: 'a.jpg', amount: 39, status: 'pending', adminNote: null, reviewedAt: null, hasSlip: true },
  { id: 2, createdAt: ago(5), email: 'malee@example.com', slipPath: 'b.png', amount: 39, status: 'pending', adminNote: null, reviewedAt: null, hasSlip: false },
  { id: 1, createdAt: ago(80), email: 'nida@example.com', slipPath: 'c.jpg', amount: 39, status: 'approved', adminNote: null, reviewedAt: ago(78), hasSlip: true },
], [{ email: 'nida@example.com', vipUntil: new Date(Date.now() + 26 * 86400000).toISOString(), deviceClaimedAt: ago(70) }]);
const promotions = memoryPromotions([{ id: 1, name: 'ทดลอง VIP ฟรี 1 เดือน', startsAt: ago(24), endsAt: new Date(Date.now() + 30 * 86400000).toISOString(), perks: ['colors', 'themes', 'sounds', 'skins', 'bills', 'score', 'favorites', 'icons'], hidePayment: true, enabled: true, bonusDays: 7, claims: 3 }]);
const feedback = memoryFeedback([
  fb(1, 1, 'new_tool', 'อยากได้เครื่องมือคำนวณค่าไฟฟ้าตามหน่วยที่ใช้ แยกตามอัตราก้าวหน้าของการไฟฟ้า', '/'),
  fb(2, 5, 'improve', 'หน้าหารค่าใช้จ่าย อยากให้บันทึกชื่อเพื่อนที่ใช้บ่อยไว้', '/calc-split'),
  fb(3, 26, 'bug', 'วงล้อสุ่มบน iPad หมุนแล้วกระตุกนิดหน่อย', '/random-wheel', 'in_progress'),
  fb(4, 80, 'other', 'ชอบเว็บนี้มาก ใช้ทุกวันเลย ขอบคุณครับ', null, 'done'),
]);
applyMode(loadMode());

createRoot(document.getElementById('root')!).render(
  <StrictMode><ToastProvider>
    <AdminApp feedback={feedback} vip={vip} promotions={promotions} registry={registry} api={api} activity={activity} siteUrl="https://aummondex.pages.dev"
      user={{ email: 'preview@example.com', roleLabel: 'ผู้ดูแล (ตัวอย่าง)' }} onSignOut={() => alert('preview')}
      banner="โหมดตัวอย่าง (Preview) · ข้อมูลจำลองในเบราว์เซอร์ ไม่เชื่อมฐานข้อมูลจริง" />
  </ToastProvider></StrictMode>,
);
