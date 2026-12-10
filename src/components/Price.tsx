import type { Product } from '../logic/types.ts';
import { yen } from '../logic/engine.ts';
import s from './Price.module.css';

/** 公式価格（税込）。色・容量で違う時は「〜」と内訳 */
export function Price({ p, size = 'md', showVariants }: { p: Product; size?: 'lg' | 'md' | 'sm'; showVariants?: boolean }) {
  const varies = p.priceMax > p.price;
  const groups = varies ? [...new Map(p.variants.map((v) => [v.p, [] as string[]])).entries()] : [];
  if (varies) for (const v of p.variants) groups.find(([pp]) => pp === v.p)![1].push(v.t);
  return (
    <div className={[s.wrap, s[size]].join(' ')}>
      <p className={s.price}>
        <span className="num">{yen(p.price)}</span>
        {varies && <span className={s.from}>〜</span>}
        <span className={s.tax}>税込</span>
      </p>
      {varies && showVariants && (
        <ul className={s.variants}>
          {groups.sort((a, b) => a[0] - b[0]).map(([pp, ts]) => (
            <li key={pp}><span className="num">{yen(pp)}</span>：{ts.join('・')}</li>
          ))}
        </ul>
      )}
    </div>
  );
}
