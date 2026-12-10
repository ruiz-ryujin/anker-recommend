import { PackageX, CalendarClock, Sparkles } from 'lucide-react';
import type { Product } from '../logic/types.ts';
import s from './Badges.module.css';

/** 状態の札。色だけに頼らず、アイコン＋文字で出す。日付は価格の確認日 */
export function Badges({ p, checked }: { p: Product; checked: string }) {
  const md = checked.slice(5).replace('-', '/').replace(/^0/, '');
  const items: { k: string; icon: typeof PackageX; text: string; tone: 'warn' | 'info' }[] = [];
  if (!p.inStock) items.push({ k: 'stock', icon: PackageX, text: `公式ストア在庫なし（${md}時点）`, tone: 'warn' });
  if (p.tag === '予約販売') items.push({ k: 'tag', icon: CalendarClock, text: `公式ストアは予約販売（${md}時点）`, tone: 'info' });
  else if (p.tag) items.push({ k: 'tag', icon: Sparkles, text: p.tag, tone: 'info' });
  if (!items.length) return null;
  return (
    <ul className={s.list}>
      {items.map(({ k, icon: I, text, tone }) => (
        <li key={k} className={[s.badge, s[tone]].join(' ')}><I aria-hidden="true" />{text}</li>
      ))}
    </ul>
  );
}
