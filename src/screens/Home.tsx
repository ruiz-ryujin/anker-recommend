import { useRef } from 'react';
import { ChevronDown, ChevronRight, Info, List, MessageCircleQuestion } from 'lucide-react';
import type { Catalog } from '../logic/types.ts';
import { LOGIC } from '../logic/categories.ts';
import { visibleQuestions, yen } from '../logic/engine.ts';
import { go } from '../lib/route.ts';
import { LIST_DEFAULT } from '../logic/list.ts';
import { CatIcon } from '../components/CatIcon.tsx';
import { AppMark } from '../components/AppMark.tsx';
import s from './Home.module.css';

/**
 * ホーム。上に入口の大きな2枚（おすすめを探す／商品一覧を見る）、その下にカテゴリのタイル（2026-12-11 本人と合意）。
 * 「おすすめを探す」は別画面に行かず、すぐ下のカテゴリのタイルへスクロールする（慣れた人はタイルを直接押せる）。
 */
export function Home({ data }: { data: Catalog }) {
  const start = (cat: string) => {
    const first = visibleQuestions(LOGIC[cat], {})[0];
    go({ name: 'q', cat, qid: first.id, answers: {} });
  };
  const checked = data.meta.checked.replace(/-/g, '/');
  const catsHead = useRef<HTMLHeadingElement>(null);
  const toCats = () => {
    const h = catsHead.current;
    if (!h) return;
    const reduce = window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;
    h.scrollIntoView({ behavior: reduce ? 'auto' : 'smooth', block: 'start' });
    h.focus({ preventScroll: true });
  };
  return (
    <main className={['page-wide', s.home].join(' ')}>
      <header className={s.head}>
        <p className={s.brand}><AppMark size={28} /><span>接客ナビ</span><span className={s.unofficial}>非公式</span></p>
        <h1 className={s.title}>お客さまの使い方とご予算から、<wbr />おすすめを1〜4個にしぼります</h1>
        <p className={s.lead}>質問を読み上げながら答えをタップするだけ。<wbr />値段や写真をさっと見たい時は商品一覧へ。</p>
      </header>

      <nav className={s.entries} aria-label="始め方">
        <button type="button" className={[s.entry, s.entryMain].join(' ')} onClick={toCats}>
          <span className={s.eIcon}><MessageCircleQuestion aria-hidden="true" /></span>
          <span className={s.eName}>おすすめを探す</span>
          <span className={s.eSub}>カテゴリを選んで、質問で1〜4個にしぼる</span>
          <ChevronDown className={s.eArrow} aria-hidden="true" />
        </button>
        <button type="button" className={s.entry} onClick={() => go({ name: 'list', list: LIST_DEFAULT })}>
          <span className={s.eIcon}><List aria-hidden="true" /></span>
          <span className={s.eName}>商品一覧を見る</span>
          <span className={s.eSub}>全{data.meta.count}点の公式価格・写真をカテゴリごとに</span>
          <ChevronRight className={s.eArrow} aria-hidden="true" />
        </button>
      </nav>

      <section aria-labelledby="cats">
        <h2 id="cats" className={['sec-label', s.catsHead].join(' ')} ref={catsHead} tabIndex={-1}>カテゴリを選んで、おすすめを探す</h2>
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
