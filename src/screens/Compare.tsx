import { useMemo, type ReactNode } from 'react';
import { CircleAlert, CircleCheck, CircleMinus, ExternalLink, Trophy } from 'lucide-react';
import type { Answers, Catalog, Category, Product } from '../logic/types.ts';
import { bestInRows, superlatives } from '../logic/engine.ts';
import { go } from '../lib/route.ts';
import { TopBar } from '../components/TopBar.tsx';
import { ProductPhoto } from '../components/ProductPhoto.tsx';
import { Price } from '../components/Price.tsx';
import { Badges } from '../components/Badges.tsx';
import { Button } from '../components/Button.tsx';
import s from './Compare.module.css';

/**
 * 比較（1件なら詳細）。列＝商品、行＝良い点・気になる点・スペック。
 * 数値の行は「この中でいちばん良い値」に印（色＋文字）。スペックの行はカテゴリごとに接客で使う行だけ（design.md 論点E）。
 */
export function Compare({ cat, answers, ids, data, onBack, title, after }: {
  cat: Category; answers: Answers; ids: string[]; data: Catalog;
  /** 商品一覧から開いた時：戻り先・見出し・表の下に足す操作 */
  onBack?: () => void; title?: string; after?: ReactNode;
}) {
  const items = useMemo(() => ids.map((id) => data.products.find((p) => p.id === id)).filter((p): p is Product => !!p), [ids, data]);
  const best = useMemo(() => bestInRows(items), [items]);
  const sup = useMemo(() => superlatives(items), [items]);
  const back = onBack ?? (() => (history.length > 1 ? history.back() : go({ name: 'r', cat: cat.id, answers })));
  if (items.length === 0) {
    return (
      <>
        <TopBar title="比べる" onBack={back} onHome={() => go({ name: 'home' })} />
        <main className="page"><p>比べる商品が見つかりません。</p><Button onClick={() => go({ name: 'r', cat: cat.id, answers })}>おすすめに戻る</Button></main>
      </>
    );
  }
  const single = items.length === 1;
  const rowKeys = items[0].rows.map((r) => r.k).filter((k) => items.some((p) => p.rows.find((r) => r.k === k)?.v !== '記載なし'));
  const isBest = (k: string, id: string) => best[k]?.includes(id);
  return (
    <>
      <TopBar title={title ?? (single ? '良い点・気になる点' : `${items.length}件を比べる`)} onBack={back} onHome={() => go({ name: 'home' })} />
      <main className={['page-wide', s.page].join(' ')}>
        {!single && <p className={s.legend}><Trophy aria-hidden="true" />＝比べた中でいちばん良い値。{items.length > 2 ? '横にスクロールできます。' : ''}</p>}
        <div className={s.scroller} role="region" aria-label="比較表" tabIndex={0}>
          <table className={[s.table, single ? s.single : '', items.length === 2 ? s.two : ''].join(' ')}>
            <thead>
              <tr>
                <th scope="col" className={s.corner}><span className="visually-hidden">項目</span></th>
                {items.map((p) => (
                  <th scope="col" key={p.id} className={s.head}>
                    <ProductPhoto src={p.img ?? undefined} alt={p.name} size="fill" priority />
                    <span className={s.pname}>{p.name}</span>
                    <Price p={p} size="sm" showVariants />
                    {isBest('価格', p.id) && <span className={s.best}><Trophy aria-hidden="true" />いちばん安い</span>}
                    <Badges p={p} checked={data.meta.checked} />
                  </th>
                ))}
              </tr>
            </thead>
            <tbody>
              {!single && (
                <tr>
                  <th scope="row">比べた中で</th>
                  {items.map((p) => (
                    <td key={p.id}>{sup[p.id]?.filter((w) => w !== 'いちばん安い').length
                      ? <ul className={s.sup}>{sup[p.id].filter((w) => w !== 'いちばん安い').map((w) => <li key={w}><Trophy aria-hidden="true" />{w}</li>)}</ul>
                      : <span className={s.na}>—</span>}</td>
                  ))}
                </tr>
              )}
              <tr className={s.prosRow}>
                <th scope="row">良い点<span className={s.thSub}>メリット</span></th>
                {items.map((p) => <td key={p.id}><ul className={s.list}>{p.pros.map((x) => <li key={x}><CircleCheck aria-hidden="true" className={s.pro} />{x}</li>)}</ul></td>)}
              </tr>
              <tr>
                <th scope="row">気になる点<span className={s.thSub}>デメリット</span></th>
                {items.map((p) => <td key={p.id}><ul className={s.list}>{p.cons.map((x) => <li key={x}><CircleMinus aria-hidden="true" className={s.con} />{x}</li>)}</ul></td>)}
              </tr>
              <tr className={s.section}><th scope="rowgroup" colSpan={items.length + 1}>スペック</th></tr>
              {rowKeys.map((k) => (
                <tr key={k}>
                  <th scope="row">{k}</th>
                  {items.map((p) => {
                    const r = p.rows.find((x) => x.k === k);
                    const b = isBest(k, p.id);
                    return (
                      <td key={p.id} className={b ? s.bestCell : ''}>
                        {r?.v === '記載なし' || !r ? <span className={s.na}>記載なし</span> : r.v}
                        {b && <span className={s.best}><Trophy aria-hidden="true" />いちばん</span>}
                      </td>
                    );
                  })}
                </tr>
              ))}
              {items.some((p) => p.feats.length) && (
                <tr>
                  <th scope="row">特徴</th>
                  {items.map((p) => <td key={p.id}>{p.feats.length ? <ul className={s.plain}>{p.feats.map((f) => <li key={f}>{f}</li>)}</ul> : <span className={s.na}>—</span>}</td>)}
                </tr>
              )}
              <tr>
                <th scope="row">確認すること</th>
                {items.map((p) => <td key={p.id}>{p.checks.length ? <ul className={s.list}>{p.checks.map((c) => <li key={c}><CircleAlert aria-hidden="true" />{c}</li>)}</ul> : <span className={s.na}>—</span>}</td>)}
              </tr>
              <tr>
                <th scope="row">出典</th>
                {items.map((p) => (
                  <td key={p.id}>
                    <a className={s.link} href={p.url} target="_blank" rel="noopener noreferrer">公式ページ<ExternalLink aria-hidden="true" /></a>
                    {p.specNote && <p className={s.note}>{p.specNote}</p>}
                  </td>
                ))}
              </tr>
            </tbody>
          </table>
        </div>
        {after}
        <p className={s.foot}>価格：Anker Japan公式ストアの税込価格（{data.meta.checked.replace(/-/g, '/')}確認）。スペック：公式ページ（一部は店頭の比較表。出典欄の注記）。「記載なし」は公式のスペック欄に書かれていない項目で、「無い」という意味ではありません。</p>
      </main>
    </>
  );
}
