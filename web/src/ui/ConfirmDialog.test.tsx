// @vitest-environment jsdom
import { describe, expect, it, vi } from 'vitest';
import { afterEach } from 'vitest';
import { cleanup, render, screen, fireEvent } from '@testing-library/react';
afterEach(cleanup);
import { ConfirmDialog } from './ConfirmDialog';
import { ErrorState } from './States';

describe('ConfirmDialog', () => {
  it('confirms then closes; cancel does not confirm', () => {
    const onConfirm = vi.fn(), onCancel = vi.fn();
    render(<ConfirmDialog open title="รีเซ็ตคะแนน?" onConfirm={onConfirm} onCancel={onCancel}>คะแนนทั้งหมดจะเป็น 0</ConfirmDialog>);
    fireEvent.click(screen.getByRole('button', { name: 'ยกเลิก' }));
    expect(onConfirm).not.toHaveBeenCalled();
    fireEvent.click(screen.getByRole('button', { name: 'ยืนยัน' }));
    expect(onConfirm).toHaveBeenCalledOnce();
    expect(onCancel).toHaveBeenCalledTimes(2);
  });
  it('renders nothing when closed', () => {
    render(<ConfirmDialog open={false} title="x" onConfirm={() => {}} onCancel={() => {}} />);
    expect(screen.queryByRole('button', { name: 'ยืนยัน' })).toBeNull();
  });
});
describe('ErrorState', () => {
  it('is announced as alert', () => {
    render(<ErrorState title="หารด้วยศูนย์ไม่ได้" />);
    expect(screen.getByRole('alert').textContent).toContain('หารด้วยศูนย์ไม่ได้');
  });
});
