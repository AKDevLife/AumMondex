// @vitest-environment jsdom
import { cleanup, render, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterEach, describe, expect, it } from 'vitest';
import { InMemoryRepository, exportEntries, importEntries } from '@core';
import { createAppRegistry } from '@core/categories/index';
import { ToastProvider } from '../../web/src/ui/Toast';
import { AdminApp } from './AdminApp';
import type { AdminApi } from './ApiRepository';
import { memoryFeedback } from './memoryFeedback';

afterEach(cleanup);

/** Same repository + validation as the server, without HTTP. */
function fakeApi() {
  const registry = createAppRegistry();
  const repo = new InMemoryRepository(registry);
  const api: AdminApi = Object.assign(repo, {
    exportAll: (c?: string) => exportEntries(repo, c),
    import: (d: unknown, mode: 'skip' | 'overwrite', dryRun: boolean) => importEntries(registry, repo, d, { mode, dryRun }),
  });
  return { registry, repo, api };
}
const setup = async () => {
  const ctx = fakeApi();
  await ctx.repo.create({ id: 'f-old', categoryId: 'food', status: 'published', fields: { name: 'เดิม' } });
  render(<ToastProvider><AdminApp registry={ctx.registry} api={ctx.api} initialView="entries" /></ToastProvider>);
  const u = userEvent.setup();
  await u.selectOptions(screen.getByLabelText('หมวดหมู่'), 'food');
  await screen.findByText('เดิม');
  return { ...ctx, u };
};

describe('Local admin', () => {
  it('creates a draft with schema-driven form and rejects invalid data', async () => {
    const { u, repo } = await setup();
    await u.click(screen.getByRole('button', { name: 'เพิ่มรายการ' }));
    const form = screen.getByRole('form', { name: 'เพิ่มรายการ' });
    const id = within(form).getByLabelText('ID *');
    await u.clear(id); await u.type(id, 'Bad ID');
    await u.click(within(form).getByRole('button', { name: 'บันทึก' }));
    expect(within(form).getByText(/ข้อมูลไม่ถูกต้อง/)).toBeTruthy();
    expect(within(form).getByText('is required')).toBeTruthy(); // name required, from shared registry validation
    await u.clear(id); await u.type(id, 'new-menu');
    await u.type(within(form).getByLabelText('เมนู *'), 'เมนูใหม่');
    await u.selectOptions(within(form).getByLabelText('ความเผ็ด'), 'mild');
    await u.click(within(form).getByLabelText('เช้า'));
    await u.click(within(form).getByRole('button', { name: 'บันทึก' }));
    await screen.findByText('เมนูใหม่');
    expect(await repo.get('new-menu')).toMatchObject({ status: 'draft', fields: { name: 'เมนูใหม่', spice: 'mild', meal: ['breakfast'] } });
  });

  it('duplicate id is rejected by the repository', async () => {
    const { u } = await setup();
    await u.click(screen.getByRole('button', { name: 'เพิ่มรายการ' }));
    const form = screen.getByRole('form', { name: 'เพิ่มรายการ' });
    const id = within(form).getByLabelText('ID *');
    await u.clear(id); await u.type(id, 'f-old');
    await u.type(within(form).getByLabelText('เมนู *'), 'ซ้ำ');
    await u.click(within(form).getByRole('button', { name: 'บันทึก' }));
    expect(await within(form).findByText('ID นี้มีอยู่แล้ว')).toBeTruthy();
  });

  it('edits, toggles publish, searches and filters by status', async () => {
    const { u, repo } = await setup();
    await u.click(screen.getByRole('button', { name: 'แก้ไข เดิม' }));
    const name = within(screen.getByRole('form', { name: 'แก้ไขรายการ' })).getByLabelText('เมนู *');
    await u.clear(name); await u.type(name, 'แก้แล้ว');
    await u.click(screen.getByRole('button', { name: 'บันทึก' }));
    await screen.findByText('แก้แล้ว');
    await u.click(screen.getByRole('button', { name: 'ยกเลิกเผยแพร่ แก้แล้ว' }));
    await waitFor(async () => expect((await repo.get('f-old'))!.status).toBe('draft'));
    await u.selectOptions(screen.getByLabelText('สถานะ'), 'published');
    expect(await screen.findByText('ไม่พบรายการ')).toBeTruthy();
    await u.selectOptions(screen.getByLabelText('สถานะ'), '');
    await u.type(screen.getByLabelText('ค้นหา'), 'f-old');
    expect(await screen.findByText('แก้แล้ว')).toBeTruthy();
  });

  it('deletes only after confirmation', async () => {
    const { u, repo } = await setup();
    await u.click(screen.getByRole('button', { name: 'ลบ เดิม' }));
    await u.click(within(screen.getByRole('dialog', { name: 'ยืนยันการลบ' })).getByRole('button', { name: 'ยกเลิก' }));
    expect(await repo.get('f-old')).not.toBeNull();
    await u.click(screen.getByRole('button', { name: 'ลบ เดิม' }));
    await u.click(screen.getByRole('button', { name: 'ลบถาวร' }));
    await screen.findByText('ไม่พบรายการ');
    expect(await repo.get('f-old')).toBeNull();
  });

  it('import: dry-run preview then confirm', async () => {
    const { u, repo } = await setup();
    await u.click(screen.getByRole('button', { name: 'นำเข้า' }));
    const file = new File([JSON.stringify({ entries: [{ id: 'imp-1', categoryId: 'food', fields: { name: 'นำเข้า1' } }, { id: 'bad', categoryId: 'food', fields: {} }] })], 'x.json', { type: 'application/json' });
    await u.upload(screen.getByLabelText('ไฟล์ JSON'), file);
    expect(await screen.findByText('ผลตรวจสอบ (ยังไม่บันทึก)')).toBeTruthy();
    expect(screen.getByText('เพิ่มใหม่ 1')).toBeTruthy();
    expect(screen.getByText('ผิดพลาด 1')).toBeTruthy();
    expect(await repo.get('imp-1')).toBeNull();
    await u.click(screen.getByRole('button', { name: 'ยืนยันนำเข้า' }));
    expect((await screen.findAllByText('นำเข้าเรียบร้อย')).length).toBeGreaterThan(0);
    expect(await repo.get('imp-1')).toMatchObject({ status: 'draft' });
  });
});

describe('Local admin — races', () => {
  it('a slow response for the previous category never overwrites the current one', async () => {
    const ctx = fakeApi();
    const first = ctx.registry.list().find((c) => (c.kind ?? 'catalog') === 'catalog')!.id;
    await ctx.repo.create({ id: 'b1', categoryId: 'food', fields: { name: 'แบดช้า' } }).then(() => ctx.repo.delete('b1'));
    const slow = { id: 'slow-1', categoryId: first, fields: { name: 'แบดช้า', summary: 'x', topic: [ctx.registry.get(first).fields.find((f) => f.key === 'topic')!.options![0]!], budget: 'free', duration: 'lt15', people: ['1'] } };
    await ctx.repo.create(slow as never);
    await ctx.repo.create({ id: 'f1', categoryId: 'food', fields: { name: 'อาหารเร็ว' } });
    const list = ctx.api.list.bind(ctx.api);
    ctx.api.list = async (q) => { const r = await list(q); if (q?.categoryId === first) await new Promise((res) => setTimeout(res, 150)); return r; };
    render(<ToastProvider><AdminApp registry={ctx.registry} api={ctx.api} initialView="entries" /></ToastProvider>);
    const u = userEvent.setup();
    await u.selectOptions(screen.getByLabelText('หมวดหมู่'), 'food');
    await screen.findByText('อาหารเร็ว');
    await new Promise((res) => setTimeout(res, 250));
    expect(screen.getByText('อาหารเร็ว')).toBeTruthy();
    expect(screen.queryByText('แบดช้า')).toBeNull();
  });
});

describe('Admin dashboard', () => {
  const seed = async () => {
    const ctx = fakeApi();
    await ctx.repo.create({ id: 'f-pub', categoryId: 'food', status: 'published', fields: { name: 'ข้าวผัดทดสอบ' } });
    await ctx.repo.create({ id: 'f-draft', categoryId: 'food', status: 'draft', fields: { name: 'ร่างทดสอบ' } });
    return ctx;
  };

  it('opens on the overview: totals, categories, and what needs attention', async () => {
    const ctx = await seed();
    render(<ToastProvider><AdminApp registry={ctx.registry} api={ctx.api} /></ToastProvider>);
    const kpis = await screen.findByRole('region', { name: 'สรุปตัวเลข' });
    const kpi = (label: string) => within(kpis).getByText(label).parentElement!.textContent;
    expect(kpi('รายการทั้งหมด')).toMatch(/2/);
    expect(kpi('เผยแพร่แล้ว')).toMatch(/1/);
    expect(kpi('ฉบับร่าง')).toMatch(/1/);
    const todo = screen.getByRole('region', { name: /ต้องดูแล/ });
    expect(within(todo).getByText('ร่างทดสอบ')).toBeTruthy();
    expect(screen.getByRole('button', { name: 'ภาพรวม' }).getAttribute('aria-current')).toBe('page');
  });

  it('publishes a draft from "ต้องดูแล" and jumps to a category from "จัดการ"', async () => {
    const ctx = await seed();
    const u = userEvent.setup();
    render(<ToastProvider><AdminApp registry={ctx.registry} api={ctx.api} /></ToastProvider>);
    await u.click(await screen.findByRole('button', { name: 'เผยแพร่ ร่างทดสอบ' }));
    expect(await screen.findByText(/ทุกอย่างเรียบร้อยดี/)).toBeTruthy();
    expect((await ctx.repo.get('f-draft'))?.status).toBe('published');
    await u.click(screen.getByRole('button', { name: `จัดการ ${ctx.registry.get('food').label}` }));
    expect((screen.getByLabelText('หมวดหมู่') as HTMLSelectElement).value).toBe('food');
    expect(await screen.findByText('ข้าวผัดทดสอบ')).toBeTruthy();
  });

  it('viewer sees no create/publish actions; the history tab appears only with an audit feed', async () => {
    const ctx = await seed();
    const viewer = { canCreate: false, canEdit: () => false, canPublish: false, canDelete: false, canImport: false };
    const { unmount } = render(<ToastProvider><AdminApp registry={ctx.registry} api={ctx.api} permissions={viewer} /></ToastProvider>);
    await screen.findByRole('region', { name: 'สรุปตัวเลข' });
    expect(screen.queryByRole('button', { name: 'เพิ่มรายการ' })).toBeNull();
    expect(screen.queryByRole('button', { name: /^เผยแพร่ / })).toBeNull();
    expect(screen.queryByRole('button', { name: 'ประวัติการแก้ไข' })).toBeNull();
    unmount();
    const feed = async () => [{ id: 1, at: new Date().toISOString(), actor: 'a@x.test', action: 'UPDATE', target: 'entries/f-pub' }];
    const u = userEvent.setup();
    render(<ToastProvider><AdminApp registry={ctx.registry} api={ctx.api} activity={feed} user={{ email: 'a@x.test', roleLabel: 'ผู้ดูแล' }} /></ToastProvider>);
    expect(await screen.findByText('สวัสดี a 👋')).toBeTruthy();
    expect(await screen.findByText('entries/f-pub')).toBeTruthy(); // dashboard feed
    await u.click(screen.getByRole('button', { name: 'ประวัติการแก้ไข' }));
    expect(screen.getByRole('heading', { name: /ประวัติการแก้ไข/ })).toBeTruthy();
    expect(screen.getByRole('cell', { name: 'a@x.test' })).toBeTruthy();
  });
});

describe('Admin feedback inbox', () => {
  const item = (id: number, kind: 'improve' | 'new_tool' | 'bug' | 'other', message: string) => ({
    id, createdAt: new Date(Date.now() - id * 60_000).toISOString(), updatedAt: new Date().toISOString(),
    kind, message, page: '/calc-vat', contact: null, status: 'new' as const, adminNote: null,
  });

  it('shows new feedback on the dashboard and tab; editor moves one to done with a note', async () => {
    const ctx = fakeApi();
    const fb = memoryFeedback([item(1, 'new_tool', 'อยากได้เครื่องคำนวณค่าไฟ'), item(2, 'bug', 'ปุ่มสุ่มกดไม่ติดบางครั้ง')], { canDelete: false });
    const u = userEvent.setup();
    render(<ToastProvider><AdminApp registry={ctx.registry} api={ctx.api} feedback={fb} /></ToastProvider>);
    const panel = await screen.findByRole('region', { name: /ความคิดเห็นใหม่/ });
    expect(await within(panel).findByText('อยากได้เครื่องคำนวณค่าไฟ')).toBeTruthy();
    await u.click(screen.getByRole('button', { name: /^ความคิดเห็น/ }));
    expect(screen.getByRole('heading', { name: /ความคิดเห็นจากผู้ใช้/ })).toBeTruthy();
    await u.click(screen.getByRole('button', { name: /เปิดความคิดเห็น: อยากได้/ }));
    const dialog = screen.getByRole('dialog');
    expect(within(dialog).getByText('/calc-vat')).toBeTruthy();
    expect(within(dialog).queryByRole('button', { name: 'ลบ' })).toBeNull(); // editors cannot delete
    await u.type(within(dialog).getByLabelText(/โน้ตภายใน/), 'ทำในรอบหน้า');
    await u.click(within(dialog).getByRole('button', { name: 'เสร็จแล้ว' }));
    await waitFor(() => expect(fb.items.find((i) => i.id === 1)).toMatchObject({ status: 'done', adminNote: 'ทำในรอบหน้า' }));
    // "ใหม่" filter (default) no longer lists it
    await waitFor(() => expect(screen.queryByText('อยากได้เครื่องคำนวณค่าไฟ')).toBeNull());
    expect(screen.getByText('ปุ่มสุ่มกดไม่ติดบางครั้ง')).toBeTruthy();
  });

  it('admin deletes after confirmation; viewer gets a read-only detail', async () => {
    const ctx = fakeApi();
    const fb = memoryFeedback([item(1, 'other', 'ชอบเว็บนี้มาก')]);
    const u = userEvent.setup();
    const { unmount } = render(<ToastProvider><AdminApp registry={ctx.registry} api={ctx.api} feedback={fb} initialView="feedback" /></ToastProvider>);
    await u.click(await screen.findByRole('button', { name: /เปิดความคิดเห็น/ }));
    await u.click(within(screen.getByRole('dialog')).getByRole('button', { name: 'ลบ' }));
    expect(fb.items).toHaveLength(1);
    await u.click(within(screen.getByRole('dialog')).getByRole('button', { name: 'ยืนยันลบ' }));
    await waitFor(() => expect(fb.items).toHaveLength(0));
    unmount();
    const ro = memoryFeedback([item(1, 'other', 'ชอบเว็บนี้มาก')], { canUpdate: false, canDelete: false });
    render(<ToastProvider><AdminApp registry={ctx.registry} api={ctx.api} feedback={ro} initialView="feedback" /></ToastProvider>);
    await u.click(await screen.findByRole('button', { name: /เปิดความคิดเห็น/ }));
    expect(within(screen.getByRole('dialog')).queryByRole('button', { name: 'เสร็จแล้ว' })).toBeNull();
    expect(within(screen.getByRole('dialog')).queryByLabelText(/โน้ตภายใน/)).toBeNull();
  });
});
