import type { HTMLAttributes } from 'react';
import s from './Card.module.css';

interface Props extends HTMLAttributes<HTMLElement> { as?: 'article' | 'section' | 'div'; interactive?: boolean; highlight?: boolean }

export function Card({ as: Tag = 'div', interactive, highlight, className, ...rest }: Props) {
  return <Tag className={[s.card, interactive && s.interactive, highlight && s.highlight, className].filter(Boolean).join(' ')} {...rest} />;
}
