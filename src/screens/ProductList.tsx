import { useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react';
import { Check, ChevronRight, Columns3, Info, Search, SearchX, X } from 'lucide-react';
import type { Catalog, Product } from '../logic/types.ts';
import { yen } from '../logic/engine.ts';
import { cleanPick, countByCat, filterSort, groupList, LIST_SORTS, pickBlock, pickCat, PICK_MAX, PICK_MIN, togglePick, type ListState } from '../logic/list.ts';
import { go, href } from '../lib/route.ts';
import { TopBar } from '../components/TopBar.tsx';
import { ProductPhoto } from '../components/ProductPhoto.tsx';
import { CatIcon } from '../components/CatIcon.tsx';
import { Button } from '../components/Button.tsx';
import s from './ProductList.module.css';

const SCROLL_KEY = 'navi:list-scroll';

/**
 * 商品一覧。接客中に「あれいくらだっけ」をさっと引くための表（読み物ではない）。
 * 絞り込み・並び・検索語は URL に持つ（詳細から「戻る」で同じ一覧・同じ位置に戻る）。
 */
export function ProductList({ data, initial }: { data: Catalog; initial: ListState }) {
  const [st, setSt] = useState<ListState>(() => ({ ...initial, pick: cleanPick(data, initial.pick) }));
  const [notice, setNotice] = useState('');
  /** 1つ目を選んで一覧をそのカテゴリにしぼった時、選んだ行が指の下から動かないように位置を合わせる */
  const keepRow = useRef<{ id: string; top: number } | null>(null);
  const items = useMemo(() => filterSort(data, st), [data, st]);
  const groups = useMemo(() => groupList(data, st, items), [data, st, items]);
  const counts = useMemo(() => countByCat(data, st.q), [data, st.q]);
  const total = useMemo(() => Object.values(counts).reduce((a, b) => a + b, 0), [counts]);
  const catById = useMemo(() => new Map(data.cats.map((c) => [c.id, c])), [data]);
  const md = data.meta.checked.slice(5).replace('-', '/').replace(/^0/, '');
  const chipsRef = useRef<HTMLDivElement>(null);

  // 今の状態を URL に（履歴は増やさない）
  useEffect(() => { history.replaceState(null, '', href({ name: 'list', list: st })); }, [st]);

  // 選んでいるカテゴリのチップを横スクロールの見える位置へ（scrollIntoView は画面の縦も動かすので使わない）
  // 詳細から戻った時は、開く前のスクロール位置に戻す
  useLayoutEffect(() => {
    const box = chipsRef.current;
    const on = box?.querySelector<HTMLElement>('[aria-pressed="true"]');
    if (box && on && box.scrollWidth > box.clientWidth) box.scrollLeft = on.offsetLeft - (box.clientWidth - on.offsetWidth) / 2;
    try {
      const saved = JSON.parse(sessionStorage.getItem(SCROLL_KEY) ?? 'null') as { h: string; y: number } | null;
      sessionStorage.removeItem(SCROLL_KEY);
      if (saved && saved.h === location.hash) window.scrollTo(0, saved.y);
    } catch { /* 保存できない環境では先頭から */ }
  }, []);

  const set = (patch: Partial<ListState>) => setSt((v) => ({ ...v, ...patch }));
  const pc = pickCat(data, st.pick);
  const pickCatName = pc ? catById.get(pc)?.name : undefined;
  const onPick = (p: Product) => {
    const r = togglePick(data, st.pick, p);
    if (r.blocked === 'cat') { setNotice(`${catById.get(p.cat)?.name}は選べません。比べられるのは${pickCatName}どうしです（「解除」で選び直せます）`); return; }
    if (r.blocked === 'max') { setNotice(`比べられるのは${PICK_MAX}つまでです。どれかを外してから選んでください`); return; }
    // 1つ目を選んだら、一覧をそのカテゴリにしぼる（2つ目をすぐ探せる。ほかのカテゴリはどうせ選べない）
    const narrow = st.pick.length === 0 && r.pick.length === 1 && !st.cat;
    if (narrow) {
      const el = document.querySelector<HTMLElement>(`[data-pid="${p.id}"]`);
      if (el) keepRow.current = { id: p.id, top: el.getBoundingClientRect().top };
    }
    setNotice(narrow ? `一覧を${catById.get(p.cat)?.name}にしぼりました` : '');
    set(narrow ? { pick: r.pick, cat: p.cat } : { pick: r.pick });
  };
  useLayoutEffect(() => {
    const k = keepRow.current;
    if (!k) return;
    keepRow.current = null;
    const el = document.querySelector<HTMLElement>(`[data-pid="${k.id}"]`);
    if (el) window.scrollBy(0, el.getBoundingClientRect().top - k.top);
  }, [st.cat]);
  const compare = () => { remember(); go({ name: 'lc', list: st }); };
  const remember = () => {
    try { sessionStorage.setItem(SCROLL_KEY, JSON.stringify({ h: href({ name: 'list', list: st }), y: window.scrollY })); } catch { /* 無視 */ }
  };
  // カテゴリ順はカテゴリの見出しで区切る（行のカテゴリ札は要らない）。安い順・高い順は価格帯の見出し＋行に札
  const grouped = st.sort === 'cat';
  const curCat = st.cat ? catById.get(st.cat) : undefined;

  const row = (p: Product) => {
    const n = st.pick.indexOf(p.id) + 1;
    const block = pickBlock(data, st.pick, p);
    return (
    <li key={p.id} data-pid={p.id} className={[s.item, n ? s.picked : ''].join(' ')}>
      <button type="button" className={[s.pick, block ? s.pickOff : ''].join(' ')} aria-pressed={n > 0} aria-disabled={block ? true : undefined}
        aria-label={`比べる：${p.name}`} onClick={() => onPick(p)}>
        <span className={s.box} aria-hidden="true">{n ? <span className="num">{n}</span> : <Check />}</span>
      </button>
      <a className={s.row} href={href({ name: 'item', id: p.id, list: st })} onClick={remember}>
        <ProductPhoto src={p.img ?? undefined} alt="" size="sm" />
        <span className={s.body}>
          <span className={s.name}>{p.name}</span>
          <span className={s.short}>{p.short}</span>
          <span className={s.tags}>
            {!grouped && !st.cat && <span className={s.cat}>{catById.get(p.cat)?.name}</span>}
            {p.role === 'addon' && <span className={s.tag}>周辺機器</span>}
            {!p.inStock && <span className={[s.tag, s.warn].join(' ')}>公式在庫なし（{md}時点）</span>}
            {p.tag && <span className={s.tag}>{p.tag === '予約販売' ? `予約販売（${md}時点）` : p.tag}</span>}
          </span>
        </span>
        <span className={s.price}>
          <span className="num">{yen(p.price)}</span>
          {p.priceMax > p.price && <span className={s.from}>〜</span>}
        </span>
        <ChevronRight className={s.chev} aria-hidden="true" />
      </a>
    </li>
    );
  };

  return (
    <>
      <TopBar title="商品一覧" onBack={() => go({ name: 'home' })} onHome={() => go({ name: 'home' })} />
      <main className={['page-wide', s.page, st.pick.length ? s.hasTray : ''].join(' ')}>
        <div className={s.controls}>
          <div className={s.searchRow}>
            <label className={s.search}>
              <Search aria-hidden="true" />
              <span className="visually-hidden">商品名で探す</span>
              <input
                type="search" value={st.q} enterKeyHint="search" autoComplete="off"
                placeholder="商品名で探す（例：Nano、Soundcore）"
                onChange={(e) => set({ q: e.target.value })}
              />
              {st.q && (
                <button type="button" className={s.clear} onClick={() => set({ q: '' })} aria-label="検索語を消す"><X aria-hidden="true" /></button>
              )}
            </label>
            <div className={s.sort} role="group" aria-label="並び順">
              {LIST_SORTS.map((o) => (
                <button key={o.id} type="button" aria-pressed={st.sort === o.id} onClick={() => set({ sort: o.id })}>{o.label}</button>
              ))}
            </div>
          </div>
          <div className={s.chips} role="group" aria-label="カテゴリで絞る" ref={chipsRef}>
            <button type="button" className={s.chip} aria-pressed={!st.cat} onClick={() => set({ cat: '' })}>
              すべて<span className={s.n}>{total}</span>
            </button>
            {data.cats.map((c) => (
              <button key={c.id} type="button" className={s.chip} aria-pressed={st.cat === c.id} onClick={() => set({ cat: st.cat === c.id ? '' : c.id })}>
                <CatIcon name={c.icon} size={16} />{c.name}<span className={s.n}>{counts[c.id] ?? 0}</span>
              </button>
            ))}
          </div>
        </div>

        <p className={s.count} aria-live="polite">
          {curCat ? `${curCat.name}：` : ''}{st.q ? `「${st.q}」で ` : ''}<span className="num">{items.length}</span>点
          <span className={s.countSub}>（{LIST_SORTS.find((o) => o.id === st.sort)!.label}・税込・{md}確認）</span>
        </p>

        {items.length === 0 ? (
          <section className={s.empty}>
            <SearchX aria-hidden="true" />
            <p>{st.q ? `「${st.q}」に当てはまる商品は${curCat ? `「${curCat.name}」に` : ''}ありません。` : 'このカテゴリの商品はありません。'}</p>
            <div className={s.emptyActions}>
              {st.cat && total > 0 && <Button variant="secondary" onClick={() => set({ cat: '' })}>すべてのカテゴリで探す（{total}点）</Button>}
              {st.q && <Button variant="ghost" icon={<X />} onClick={() => set({ q: '' })}>検索語を消す</Button>}
            </div>
          </section>
        ) : (
          <>
            <p className={s.hint}><Check aria-hidden="true" className={s.hintIcon} />左の□で{PICK_MIN}〜{PICK_MAX}個選ぶと、良い点・気になる点・スペックを並べて比べられます（同じカテゴリどうし）。</p>
            {!grouped && <p className={s.hint}>{st.sort === 'asc' ? '安い順' : '高い順'}の時は、価格帯で区切っています。カテゴリごとに見るなら「カテゴリ順」へ。</p>}
            {groups.map((g) => (
              <section key={g.key} className={s.group} aria-labelledby={`g-${g.key}`}>
                {g.kind === 'cat' ? (
                  <h2 id={`g-${g.key}`} className={s.gHead}>
                    <span className={s.gIcon}><CatIcon name={g.cat.icon} size={18} /></span>
                    <span className={s.gName}>{g.cat.name}</span>
                    {' '}<span className={s.gMeta}><span className="num">{g.items.length}</span>点・<span className="num">{yen(g.items.reduce((m, p) => Math.min(m, p.price), Infinity))}</span>〜</span>
                  </h2>
                ) : (
                  <h2 id={`g-${g.key}`} className={[s.gHead, s.gBand].join(' ')}>
                    <span className={s.gName}><span className="num">{g.label}</span></span>
                    {' '}<span className={s.gMeta}><span className="num">{g.items.length}</span>点</span>
                  </h2>
                )}
                <ul className={s.list}>{g.items.map(row)}</ul>
              </section>
            ))}
          </>
        )}

        <footer className={s.foot}>
          <p className={s.note}><Info aria-hidden="true" />価格はAnker Japan公式ストアの税込価格（{data.meta.checked.replace(/-/g, '/')}確認、{data.meta.count}点）。「〜」は色・容量で価格が違う商品（いちばん安い価格）。価格・在庫は変わることがあるので、レジ・公式ページで最終確認してください。</p>
          <details className={s.details}>
            <summary>一覧・おすすめの候補から外している商品（{data.meta.excluded.length}点）</summary>
            <ul>{data.meta.excluded.map((e) => <li key={e.id}>{e.name}：{e.reason}</li>)}</ul>
          </details>
        </footer>
      </main>

      {st.pick.length > 0 && (
        <div className={s.tray} role="region" aria-label="比べる商品">
          <div className={s.trayInner}>
            <div className={s.trayInfo}>
              <p className={s.trayTitle}><span className="num">{st.pick.length}</span>/{PICK_MAX} 選択中<span className={s.trayCat}>（{pickCatName}どうし）</span></p>
              <p className={s.trayMsg} aria-live="polite">{notice || (st.pick.length < PICK_MIN ? 'もう1つ選ぶと比べられます' : '「比べる」で表にします')}</p>
            </div>
            <Button variant="ghost" size="md" icon={<X />} className={s.trayClear} onClick={() => { setNotice(''); set({ pick: [] }); }}>解除</Button>
            <Button size="md" icon={<Columns3 />} className={s.trayGo} disabled={st.pick.length < PICK_MIN} onClick={compare}>
              {st.pick.length < PICK_MIN ? '比べる' : `${st.pick.length}件を比べる`}
            </Button>
          </div>
        </div>
      )}
    </>
  );
}
