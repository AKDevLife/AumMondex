import type { ButtonHTMLAttributes } from 'react';
import { Icon, type IconName } from './Icon';
import s from './Button.module.css';

interface Props extends ButtonHTMLAttributes<HTMLButtonElement> {
  variant?: 'primary' | 'secondary' | 'ghost' | 'accent' | 'danger';
  size?: 'sm' | 'md' | 'lg';
  icon?: IconName;
  iconOnly?: boolean;
  block?: boolean;
  /** Render the icon filled (e.g. an active favorite heart). */
  iconFilled?: boolean;
}

export function Button({ variant = 'secondary', size = 'md', icon, iconOnly, block, iconFilled, className, children, type = 'button', ...rest }: Props) {
  const cls = [s.btn, s[variant], size !== 'md' && s[size], iconOnly && s.icon, block && s.block, className].filter(Boolean).join(' ');
  return (
    <button type={type} className={cls} {...rest}>
      {icon && <Icon name={icon} size={size === 'sm' ? 14 : 18} filled={iconFilled} />}
      {iconOnly ? <span className="sr-only">{children}</span> : children}
    </button>
  );
}
