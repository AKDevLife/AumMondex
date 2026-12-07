// @vitest-environment jsdom
import { cleanup, render, screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterEach, describe, expect, it } from 'vitest';
import { InMemoryRepository, exportEntries, importEntries } from '@core';
import { createCatalogRegistry } from '@core/categories/catalog';
import { ToastProvider } from '../../web/src/ui/Toast';
import { AdminApp } from './AdminApp';
import type { AdminApi } from './ApiRepository';
import { memoryVip } from './memoryVip';
import type { VipRequestItem } from './VipInbox';

afterEach(cleanup);

const ago = (h: number) => new Date(Date.now() - h * 3600000).toISOString();
const req = (p: Partial<VipRequestItem> & { id: number; email: string }): VipRequestItem =>
  ({ createdAt: ago(1), slipPath: `${p.id}.jpg`, amount: 39, status: 'pending', adminNote: null, reviewedAt: null, hasSlip: true, ...p });

function setup(vip: ReturnType<typeof memoryVip>) {
  const registry = createCatalogRegistry();
  const repo = new InMemoryRepository(registry);
  const api: AdminApi = Object.assign(repo, {
    exportAll: (c?: string) => exportEntries(repo, c),
    import: (d: unknown, mode: 'skip' | 'overwrite', dryRun: boolean) => importEntries(registry, repo, d, { mode, dryRun }),
  });
  render(<ToastProvider><AdminApp registry={registry} api={api} vip={vip} initialView="vip" /></ToastProvider>);
  return userEvent.setup();
}

describe('VIP requests tab', () => {
  it('counts pending requests with a slip on the tab', async () => {
    setup(memoryVip([req({ id: 1, email: 'a@x.co' }), req({ id: 2, email: 'b@x.co', hasSlip: false })]));
    const tab = await screen.findByRole('button', { name: /คำขอ VIP/ });
    expect(tab.textContent).toMatch(/1/);
    expect(await screen.findByText('a@x.co')).toBeTruthy();
    expect(screen.getByText('ไม่มีสลิป')).toBeTruthy();
  });

  it('approve adds a month and creates the member', async () => {
    const vip = memoryVip([req({ id: 1, email: 'a@x.co' })]);
    const u = setup(vip);
    await u.click(await screen.findByRole('button', { name: 'เปิดคำขอ VIP ของ a@x.co' }));
    const dialog = await screen.findByRole('dialog');
    expect(await within(dialog).findByAltText('สลิปของ a@x.co')).toBeTruthy();
    await u.click(within(dialog).getByRole('button', { name: /อนุมัติ \+1 เดือน/ }));
    expect(await screen.findByText(/อนุมัติแล้ว: a@x.co/)).toBeTruthy();
    expect(vip.requests[0]!.status).toBe('approved');
    const until = Date.parse(vip.members[0]!.vipUntil);
    expect(until - Date.now()).toBeGreaterThan(27 * 86400000);
  });

  it('reject needs a reason; a request without slip cannot be approved', async () => {
    const vip = memoryVip([req({ id: 1, email: 'a@x.co' }), req({ id: 2, email: 'b@x.co', hasSlip: false })]);
    const u = setup(vip);
    await u.click(await screen.findByRole('button', { name: 'เปิดคำขอ VIP ของ a@x.co' }));
    let dialog = await screen.findByRole('dialog');
    await u.click(within(dialog).getByRole('button', { name: 'ปฏิเสธ' }));
    expect(await screen.findByText('ใส่เหตุผลที่ปฏิเสธก่อน')).toBeTruthy();
    await u.type(within(dialog).getByLabelText(/หมายเหตุ/), 'ยอดไม่เข้า');
    await u.click(within(dialog).getByRole('button', { name: 'ปฏิเสธ' }));
    expect(await screen.findByText('ปฏิเสธแล้ว')).toBeTruthy();
    expect(vip.requests.find((r) => r.id === 1)).toMatchObject({ status: 'rejected', adminNote: 'ยอดไม่เข้า' });
    expect(vip.members).toHaveLength(0);

    await u.click(await screen.findByRole('button', { name: 'เปิดคำขอ VIP ของ b@x.co' }));
    dialog = await screen.findByRole('dialog');
    expect(within(dialog).getByText(/อนุมัติไม่ได้/)).toBeTruthy();
    expect((within(dialog).getByRole('button', { name: /อนุมัติ \+1 เดือน/ }) as HTMLButtonElement).disabled).toBe(true);
  });

  it('non-admin staff can look but not review', async () => {
    const u = setup(memoryVip([req({ id: 1, email: 'a@x.co' })], [], { canReview: false }));
    await u.click(await screen.findByRole('button', { name: 'เปิดคำขอ VIP ของ a@x.co' }));
    const dialog = await screen.findByRole('dialog');
    expect(within(dialog).queryByRole('button', { name: /อนุมัติ/ })).toBeNull();
    expect(within(dialog).getByText('เฉพาะผู้ดูแลระดับ admin ที่อนุมัติได้')).toBeTruthy();
  });

  it('members list shows active and expired members', async () => {
    const u = setup(memoryVip([], [
      { email: 'on@x.co', vipUntil: new Date(Date.now() + 86400000).toISOString(), deviceClaimedAt: ago(2) },
      { email: 'off@x.co', vipUntil: ago(24), deviceClaimedAt: null },
    ]));
    await u.click(await screen.findByRole('tab', { name: /สมาชิก/ }));
    expect(await screen.findByText('on@x.co')).toBeTruthy();
    expect(screen.getByText('ใช้งานอยู่')).toBeTruthy();
    expect(screen.getByText('หมดอายุ')).toBeTruthy();
  });
});
