// @vitest-environment jsdom
import { cleanup, render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterEach, describe, expect, it, vi } from 'vitest';
import type { SupabaseClient } from '@supabase/supabase-js';
import { SetPasswordForm } from './AuthGate';

afterEach(cleanup);

describe('SetPasswordForm (invite / recovery)', () => {
  it('enforces policy, requires match, then calls updateUser once', async () => {
    const updateUser = vi.fn().mockResolvedValue({ error: null });
    const onDone = vi.fn();
    render(<SetPasswordForm db={{ auth: { updateUser } } as unknown as SupabaseClient} onDone={onDone} />);
    const u = userEvent.setup();
    const pw = screen.getByLabelText('รหัสผ่านใหม่'), pw2 = screen.getByLabelText('ยืนยันรหัสผ่าน');
    await u.type(pw, 'short1A'); await u.type(pw2, 'short1A');
    await u.click(screen.getByRole('button', { name: 'บันทึกรหัสผ่าน' }));
    expect(screen.getByRole('alert').textContent).toContain('อย่างน้อย 10');
    await u.clear(pw); await u.clear(pw2);
    await u.type(pw, 'GoodPassw0rd'); await u.type(pw2, 'GoodPassw0rX');
    await u.click(screen.getByRole('button', { name: 'บันทึกรหัสผ่าน' }));
    expect(screen.getByRole('alert').textContent).toContain('ไม่ตรงกัน');
    expect(updateUser).not.toHaveBeenCalled();
    await u.clear(pw2); await u.type(pw2, 'GoodPassw0rd');
    await u.click(screen.getByRole('button', { name: 'บันทึกรหัสผ่าน' }));
    expect(updateUser).toHaveBeenCalledWith({ password: 'GoodPassw0rd' });
    expect(onDone).toHaveBeenCalled();
    expect((pw as HTMLInputElement).value).toBe('');
  });
});
