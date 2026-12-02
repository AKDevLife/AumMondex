// @vitest-environment jsdom
import { cleanup, render, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterEach, describe, expect, it } from 'vitest';
import { InMemoryRepository, exportEntries, importEntries } from '@core';
import { createAppRegistry } from '@core/categories/index';
import { ToastProvider } from '../../web/src/ui/Toast';
import { AdminApp } from './AdminApp';
import type { AdminApi } from './ApiRepository';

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
  render(<ToastProvider><AdminApp registry={ctx.registry} api={ctx.api} /></ToastProvider>);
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
    render(<ToastProvider><AdminApp registry={ctx.registry} api={ctx.api} /></ToastProvider>);
    const u = userEvent.setup();
    await u.selectOptions(screen.getByLabelText('หมวดหมู่'), 'food');
    await screen.findByText('อาหารเร็ว');
    await new Promise((res) => setTimeout(res, 250));
    expect(screen.getByText('อาหารเร็ว')).toBeTruthy();
    expect(screen.queryByText('แบดช้า')).toBeNull();
  });
});
