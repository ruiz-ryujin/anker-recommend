import type { ButtonHTMLAttributes, ReactNode } from 'react';
import s from './Button.module.css';

export type ButtonVariant = 'primary' | 'go' | 'neutral' | 'secondary' | 'ghost' | 'onHero';

interface Props extends ButtonHTMLAttributes<HTMLButtonElement> {
  variant?: ButtonVariant;
  size?: 'lg' | 'md';
  block?: boolean;
  icon?: ReactNode;
  iconEnd?: ReactNode;
}

/**
 * 押せるボタン。下に 4px の「唇」があり、押すと唇の厚みぶん沈む（r2-06 §1-1）。
 * 無効は灰色。文言は起きることそのもの（「確定する」「次へ」）。
 */
export function Button({ variant = 'primary', size = 'lg', block, icon, iconEnd, className, children, type = 'button', ...rest }: Props) {
  return (
    <button
      type={type}
      className={[s.btn, s[variant], s[size], block ? s.block : '', className ?? ''].join(' ')}
      {...rest}
    >
      {icon && <span className={s.icon} aria-hidden="true">{icon}</span>}
      <span className={s.label}>{children}</span>
      {iconEnd && <span className={s.icon} aria-hidden="true">{iconEnd}</span>}
    </button>
  );
}
