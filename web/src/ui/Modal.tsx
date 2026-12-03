import { useEffect, useId, useRef, useState, type ReactNode } from 'react';
import { createPortal } from 'react-dom';
import { Button } from './Button';
import s from './Modal.module.css';

interface Props {
  open: boolean; title: string; onClose: () => void; children: ReactNode; footer?: ReactNode; size?: 'md' | 'lg';
  /** Bottom sheet: grab handle + swipe down to close (mobile pattern). */
  sheet?: boolean;
}

const FOCUSABLE = 'button:not([disabled]), [href], input:not([disabled]), select, textarea, [tabindex]:not([tabindex="-1"])';

/** Accessible modal: focus trap, Esc to close, restores focus, scroll lock. */
export function Modal({ open, title, onClose, children, footer, size = 'md', sheet = false }: Props) {
  const ref = useRef<HTMLDivElement>(null);
  const titleId = useId();
  const closeRef = useRef(onClose);
  closeRef.current = onClose;

  useEffect(() => {
    if (!open) return;
    const prev = document.activeElement as HTMLElement | null;
    const overflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    ref.current?.querySelector<HTMLElement>(FOCUSABLE)?.focus();
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') { e.stopPropagation(); closeRef.current(); return; }
      if (e.key !== 'Tab' || !ref.current) return;
      const els = [...ref.current.querySelectorAll<HTMLElement>(FOCUSABLE)];
      if (!els.length) return;
      const first = els[0]!, last = els[els.length - 1]!;
      if (e.shiftKey && document.activeElement === first) { e.preventDefault(); last.focus(); }
      else if (!e.shiftKey && document.activeElement === last) { e.preventDefault(); first.focus(); }
    };
    document.addEventListener('keydown', onKey);
    return () => { document.removeEventListener('keydown', onKey); document.body.style.overflow = overflow; prev?.focus?.(); };
  }, [open]);

  // Swipe-to-close for sheets: drag from the handle/header; close past 25% of height or a fast flick.
  const drag = useRef<{ y: number; t: number } | null>(null);
  const [dy, setDy] = useState(0);
  const onPointerDown = (e: React.PointerEvent) => {
    if (!sheet || (e.target as HTMLElement).closest('button')) return;
    drag.current = { y: e.clientY, t: Date.now() };
    (e.currentTarget as HTMLElement).setPointerCapture?.(e.pointerId);
  };
  const onPointerMove = (e: React.PointerEvent) => { if (drag.current) setDy(Math.max(0, e.clientY - drag.current.y)); };
  const onPointerUp = () => {
    if (!drag.current) return;
    const h = ref.current?.offsetHeight ?? 1;
    const fast = dy / Math.max(1, Date.now() - drag.current.t) > 0.6;
    drag.current = null;
    setDy(0);
    if (dy > h * 0.25 || (fast && dy > 30)) onClose();
  };

  if (!open) return null;
  return createPortal(
    <>
    {/* Frosted layer behind the dialog: a sibling, not an ancestor, of the dialog's fields (iOS caret bug). */}
    <div className={s.frost} aria-hidden="true" />
    <div className={s.backdrop} onMouseDown={(e) => { if (e.target === e.currentTarget) onClose(); }}>
      <div ref={ref} role="dialog" aria-modal="true" aria-labelledby={titleId}
        className={[s.dialog, s[size], sheet && s.sheet].filter(Boolean).join(' ')}
        style={dy ? { transform: `translateY(${dy}px)`, transition: 'none' } : undefined}>
        <div className={s.head} onPointerDown={onPointerDown} onPointerMove={onPointerMove} onPointerUp={onPointerUp} onPointerCancel={onPointerUp}>
          {sheet && <span className={s.handle} aria-hidden="true" />}
          <h2 id={titleId} className={s.title}>{title}</h2>
          <Button variant="ghost" icon="x" iconOnly onClick={onClose}>ปิด</Button>
        </div>
        <div className={s.body}>{children}</div>
        {footer && <div className={s.foot}>{footer}</div>}
      </div>
    </div>
    </>,
    document.body,
  );
}
