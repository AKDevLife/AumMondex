import { Suspense, useState, type ComponentType } from 'react';
import s from './Tabbed.module.css';

export interface ToolTab { id: string; label: string; C: ComponentType }

/** Several small tools in one menu; the open tab follows `?tab=<id>` so links and old URLs can pick one. */
export function Tabbed({ tabs, label }: { tabs: readonly ToolTab[]; label: string }) {
  const [id, setId] = useState(() => {
    const t = new URLSearchParams(window.location.search).get('tab');
    return tabs.some((x) => x.id === t) ? t! : tabs[0]!.id;
  });
  const select = (t: string) => {
    setId(t);
    const q = new URLSearchParams(window.location.search); q.set('tab', t);
    history.replaceState(history.state, '', `${window.location.pathname}?${q}`);
  };
  const Active = tabs.find((t) => t.id === id)!.C;
  return (
    <div className={s.wrap}>
      <div className={s.tabs} role="tablist" aria-label={label}>
        {tabs.map((t) => (
          <button key={t.id} type="button" role="tab" id={`tab-${t.id}`} aria-selected={t.id === id} className={s.tab} onClick={() => select(t.id)}>{t.label}</button>
        ))}
      </div>
      <div role="tabpanel" aria-labelledby={`tab-${id}`}>
        <Suspense fallback={null}><Active key={id} /></Suspense>
      </div>
    </div>
  );
}
