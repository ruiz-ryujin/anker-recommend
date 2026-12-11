import { ChevronRight, Info, List } from 'lucide-react';
import type { Catalog } from '../logic/types.ts';
import { LOGIC } from '../logic/categories.ts';
import { visibleQuestions, yen } from '../logic/engine.ts';
import { go } from '../lib/route.ts';
import { LIST_DEFAULT } from '../logic/list.ts';
import { CatIcon } from '../components/CatIcon.tsx';
import { AppMark } from '../components/AppMark.tsx';
import s from './Home.module.css';

/** カテゴリ選択（ホーム）。主役は「カテゴリのタイル」1面 */
export function Home({ data }: { data: Catalog }) {
  const start = (cat: string) => {
    const first = visibleQuestions(LOGIC[cat], {})[0];
    go({ name: 'q', cat, qid: first.id, answers: {} });
  };
  const checked = data.meta.checked.replace(/-/g, '/');
  return (
    <main className={['page-wide', s.home].join(' ')}>
      <header className={s.head}>
        <p className={s.brand}><AppMark size={28} /><span>接客ナビ</span><span className={s.unofficial}>非公式</span></p>
        <h1 className={s.title}>お客さまの使い方とご予算から、<wbr />おすすめを1〜4個にしぼります</h1>
        <p className={s.lead}>カテゴリを選んで、質問を読み上げながら答えをタップするだけ。最後に良い点・気になる点を比べられます。</p>
      </header>

      <section aria-labelledby="all">
        <h2 id="all" className="sec-label">商品を探す</h2>
        <button type="button" className={s.listEntry} onClick={() => go({ name: 'list', list: LIST_DEFAULT })}>
          <span className={s.icon}><List aria-hidden="true" /></span>
          <span className={s.text}>
            <span className={s.name}>商品一覧（{data.meta.count}点）</span>
            <span className={s.sub}>質問なしで全商品の公式価格・写真を一覧に。カテゴリ・商品名・価格順で引けます</span>
          </span>
          <ChevronRight className={s.listChev} aria-hidden="true" />
        </button>
      </section>

      <section aria-labelledby="cats">
        <h2 id="cats" className="sec-label">カテゴリを選ぶ</h2>
        <ul className={s.grid}>
          {data.cats.map((c) => (
            <li key={c.id}>
              <button type="button" className={s.tile} onClick={() => start(c.id)}>
                <span className={s.icon}><CatIcon name={c.icon} /></span>
                <span className={s.text}>
                  <span className={s.name}>{c.name}</span>
                  <span className={s.sub}>{c.sub}</span>
                  <span className={s.range}><span className="num">{yen(c.min)}</span>{c.max > c.min && <>〜<span className="num">{yen(c.max)}</span></>}</span>
                </span>
                <ChevronRight className={s.chev} aria-hidden="true" />
              </button>
            </li>
          ))}
        </ul>
      </section>

      <footer className={s.foot}>
        <p className={s.note}><Info aria-hidden="true" />価格はAnker Japan公式ストアの税込価格（{checked}確認、{data.meta.count}点）。価格・在庫は変わることがあるので、レジ・公式ページで最終確認してください。</p>
        <details className={s.details}>
          <summary>おすすめの候補から外している商品（{data.meta.excluded.length}点）</summary>
          <ul>{data.meta.excluded.map((e) => <li key={e.id}>{e.name}：{e.reason}</li>)}</ul>
        </details>
        <p className={s.note}>店頭スタッフ向けの非公式ツールです。Anker Japan公式のサービスではありません。</p>
      </footer>
    </main>
  );
}
