import s from './Badge.module.css';

export function Badge({ children, tone = 'neutral' }: { children: React.ReactNode; tone?: 'neutral' | 'accent' | 'primary' }) {
  return <span className={[s.badge, tone !== 'neutral' && s[tone]].filter(Boolean).join(' ')}>{children}</span>;
}
export function BadgeList({ items, tone }: { items: readonly string[]; tone?: 'neutral' | 'accent' | 'primary' }) {
  return <ul className={s.list}>{items.map((t) => <li key={t}><Badge tone={tone}>{t}</Badge></li>)}</ul>;
}
