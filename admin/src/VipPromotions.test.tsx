// @vitest-environment jsdom
import { cleanup, render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterEach, describe, expect, it } from 'vitest';
import { ToastProvider } from '../../web/src/ui/Toast';
import { memoryPromotions } from './memoryVip';
import { VipPromotions } from './VipPromotions';

afterEach(cleanup);
const ui = (api: ReturnType<typeof memoryPromotions>) => render(<ToastProvider><VipPromotions api={api} /></ToastProvider>);

describe('VIP promotions (admin)', () => {
  it('creates a promotion with chosen perks', async () => {
    const api = memoryPromotions();
    ui(api);
    await userEvent.click(await screen.findByRole('button', { name: '+ สร้างโปรโมชั่น' }));
    await userEvent.type(screen.getByLabelText('ชื่อโปรโมชั่น'), 'สงกรานต์');
    await userEvent.click(screen.getByLabelText('ติดดาวเครื่องมือ'));
    await userEvent.click(screen.getByRole('button', { name: 'บันทึก' }));
    await waitFor(() => expect(api.items).toHaveLength(1));
    expect(api.items[0]!.name).toBe('สงกรานต์');
    expect(api.items[0]!.perks).not.toContain('favorites');
    expect(await screen.findByText('กำลังใช้งาน')).toBeTruthy();
  });

  it('viewer sees promotions read-only', async () => {
    const api = memoryPromotions([{ id: 1, name: 'x', startsAt: '2020-01-01T00:00:00Z', endsAt: '2020-02-01T00:00:00Z', perks: ['colors'], hidePayment: false, enabled: true }], false);
    ui(api);
    expect(await screen.findByText('หมดเวลา')).toBeTruthy();
    expect(screen.queryByRole('button', { name: /สร้าง|แก้ไข/ })).toBeNull();
  });
});
