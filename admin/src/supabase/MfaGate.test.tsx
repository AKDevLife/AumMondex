// @vitest-environment jsdom
import { cleanup, render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterEach, describe, expect, it, vi } from 'vitest';
import type { SupabaseClient } from '@supabase/supabase-js';
import { MfaGate } from './MfaGate';

afterEach(cleanup);
const mk = (mfa: Record<string, unknown>) => ({ auth: { mfa } }) as unknown as SupabaseClient;

describe('MfaGate (TOTP)', () => {
  it('enrolls on first login: removes stale unverified factor, shows QR, verifies code', async () => {
    const mfa = {
      listFactors: vi.fn().mockResolvedValue({ data: { totp: [], all: [{ id: 'old', status: 'unverified' }] }, error: null }),
      unenroll: vi.fn().mockResolvedValue({ error: null }),
      enroll: vi.fn().mockResolvedValue({ data: { id: 'f1', totp: { qr_code: 'data:image/svg+xml;utf-8,<svg/>', secret: 'ABC123' } }, error: null }),
      challengeAndVerify: vi.fn().mockResolvedValueOnce({ error: { message: 'bad' } }).mockResolvedValueOnce({ error: null }),
    };
    render(<MfaGate db={mk(mfa)} onSignOut={() => {}} />);
    expect(await screen.findByAltText(/QR code/)).toBeTruthy();
    expect(screen.getByText('ABC123')).toBeTruthy();
    expect(mfa.unenroll).toHaveBeenCalledWith({ factorId: 'old' });
    const u = userEvent.setup();
    await u.type(screen.getByLabelText('รหัส 6 หลัก'), '12a3456');
    await u.click(screen.getByRole('button', { name: 'ยืนยัน' }));
    expect(mfa.challengeAndVerify).toHaveBeenCalledWith({ factorId: 'f1', code: '123456' });
    expect(screen.getByRole('alert').textContent).toContain('ไม่ถูกต้อง');
    await u.type(screen.getByLabelText('รหัส 6 หลัก'), '654321');
    await u.click(screen.getByRole('button', { name: 'ยืนยัน' }));
    expect(mfa.challengeAndVerify).toHaveBeenCalledTimes(2);
  });

  it('asks for a code when a verified factor exists (no re-enroll)', async () => {
    const mfa = {
      listFactors: vi.fn().mockResolvedValue({ data: { totp: [{ id: 'f9', status: 'verified' }], all: [{ id: 'f9', status: 'verified' }] }, error: null }),
      enroll: vi.fn(), unenroll: vi.fn(), challengeAndVerify: vi.fn().mockResolvedValue({ error: null }),
    };
    const onSignOut = vi.fn();
    render(<MfaGate db={mk(mfa)} onSignOut={onSignOut} />);
    const u = userEvent.setup();
    await u.type(await screen.findByLabelText('รหัส 6 หลัก'), '111222');
    await u.click(screen.getByRole('button', { name: 'ยืนยัน' }));
    expect(mfa.challengeAndVerify).toHaveBeenCalledWith({ factorId: 'f9', code: '111222' });
    expect(mfa.enroll).not.toHaveBeenCalled();
    expect(screen.queryByAltText(/QR code/)).toBeNull();
    await u.click(screen.getByRole('button', { name: 'ออกจากระบบ' }));
    expect(onSignOut).toHaveBeenCalled();
  });
});
