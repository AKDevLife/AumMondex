import type { ReactNode } from 'react';
import s from './States.module.css';

export function EmptyState({ icon = '🔍', title, children, action }: { icon?: ReactNode; title: string; children?: ReactNode; action?: ReactNode }) {
  return (
    <div className={s.state} role="status">
      <span className={s.emoji} aria-hidden="true">{icon}</span>
      <p className={s.title}>{title}</p>
      {children && <p>{children}</p>}
      {action}
    </div>
  );
}

export function LoadingState({ label = 'กำลังโหลดข้อมูล…' }: { label?: string }) {
  return (
    <div role="status" aria-live="polite">
      <span className="sr-only">{label}</span>
      <div className={s.grid} aria-hidden="true">{[0, 1, 2].map((i) => <div key={i} className={s.skeleton} />)}</div>
    </div>
  );
}

/** Error state: same layout as EmptyState but announced assertively; optional retry action. */
export function ErrorState({ icon = '⚠️', title, children, action }: { icon?: ReactNode; title: string; children?: ReactNode; action?: ReactNode }) {
  return (
    <div className={`${s.state} ${s.error}`} role="alert">
      <span className={s.emoji} aria-hidden="true">{icon}</span>
      <p className={s.title}>{title}</p>
      {children && <p>{children}</p>}
      {action}
    </div>
  );
}
