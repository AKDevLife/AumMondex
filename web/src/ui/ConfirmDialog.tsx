import type { ReactNode } from 'react';
import { Button } from './Button';
import { Modal } from './Modal';

/** Confirmation for destructive actions (reset/delete). Built on Modal; no extra state of its own. */
export function ConfirmDialog({ open, title, children, confirmLabel = 'ยืนยัน', cancelLabel = 'ยกเลิก', danger = true, onConfirm, onCancel }: {
  open: boolean; title: string; children?: ReactNode; confirmLabel?: string; cancelLabel?: string; danger?: boolean;
  onConfirm: () => void; onCancel: () => void;
}) {
  return (
    <Modal open={open} title={title} onClose={onCancel}
      footer={<>
        <Button variant="ghost" onClick={onCancel}>{cancelLabel}</Button>
        <Button variant={danger ? 'danger' : 'primary'} onClick={() => { onConfirm(); onCancel(); }}>{confirmLabel}</Button>
      </>}>
      {children}
    </Modal>
  );
}
