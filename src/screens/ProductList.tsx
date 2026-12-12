import { useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react';
import { Check, ChevronRight, Columns3, Info, Search, SearchX, X } from 'lucide-react';
import type { Catalog, Product } from '../logic/types.ts';
import { yen } from '../logic/engine.ts';
import { cleanPick, countByCat, filterSort, groupList, LIST_SORTS, pickBlock, pickCat, PICK_MAX, PICK_MIN, PRICE_BANDS, togglePick, type ExtraHay, type ListSort, type ListState } from '../logic/list.ts';
import { go, href } from '../lib/route.ts';
import { TopBar } from '../components/TopBar.tsx';
import { ProductPhoto } from '../components/ProductPhoto.tsx';
import { CatIcon } from '../components/CatIcon.tsx';
import { Button } from '../components/Button.tsx';
import { useI18n } from '../i18n/LangContext.tsx';
import s from './ProductList.module.css';

const SCROLL_KEY = 'navi:list-scroll';
type Notice = { k: 'cat'; cat: string } | { k: 'max' } | { k: 'narrow'; cat: string };

/**
 * 商品一覧。接客中に「あれいくらだっけ」をさっと引くための表（読み物ではない）。
 * 絞り込み・並び・検索語は URL に持つ（詳細から「戻る」で同じ一覧・同じ位置に戻る）。
 */
export function ProductList({ data, initial }: { data: Catalog; initial: ListState }) {
  const { pack: { t, tx, pn, lang } } = useI18n();
  const [st, setSt] = useState<ListState>(() => ({ ...initial, pick: cleanPick(data, initial.pick) }));
  /** トレイのお知らせ。言語を切り替えても今の言語で出るよう、文ではなく「文の作り方」を持つ */
  const [notice, setNotice] = useState<Notice | null>(null);
  /** 1つ目を選んで一覧をそのカテゴリにしぼった時、選んだ行が指の下から動かないように位置を合わせる */
  const keepRow = useRef<{ id: string; top: number } | null>(null);
  // 日本語以外の表示では、表示中の言語の説明・カテゴリ名でも探せる（日本語でも引き続き探せる）
  const extra = useMemo<ExtraHay | undefined>(() => (lang === 'ja' ? undefined : (p, c) => `${pn(p.name)} ${tx(p.short)} ${c ? tx(c.name) : ''}`), [lang, tx, pn]);
  const items = useMemo(() => filterSort(data, st, extra), [data, st, extra]);
  const groups = useMemo(() => groupList(data, st, items), [data, st, items]);
  const counts = useMemo(() => countByCat(data, st.q, extra), [data, st.q, extra]);
  const sortName = (id: ListSort) => (id === 'cat' ? t.sortCat : id === 'asc' ? t.sortAsc : t.sortDesc);
  const bandName = (b: number) => (b === 0 ? t.bandUnder(yen(PRICE_BANDS[1].min)) : b === PRICE_BANDS.length - 1 ? t.bandOver(yen(PRICE_BANDS[b].min)) : t.bandRange(yen(PRICE_BANDS[b].min), yen(PRICE_BANDS[b + 1].min - 1)));
  const total = useMemo(() => Object.values(counts).reduce((a, b) => a + b, 0), [counts]);
  const catById = useMemo(() => new Map(data.cats.map((c) => [c.id, c])), [data]);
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
  const catName = (id: string | undefined) => tx(id ? catById.get(id)?.name : undefined);
  const noticeText = (n: Notice) => (n.k === 'cat' ? t.pickBlockedCat(catName(n.cat), catName(pc)) : n.k === 'max' ? t.pickBlockedMax(PICK_MAX) : t.pickNarrowed(catName(n.cat)));
  const onPick = (p: Product) => {
    const r = togglePick(data, st.pick, p);
    if (r.blocked === 'cat') { setNotice({ k: 'cat', cat: p.cat }); return; }
    if (r.blocked === 'max') { setNotice({ k: 'max' }); return; }
    // 1つ目を選んだら、一覧をそのカテゴリにしぼる（2つ目をすぐ探せる。ほかのカテゴリはどうせ選べない）
    const narrow = st.pick.length === 0 && r.pick.length === 1 && !st.cat;
    if (narrow) {
      const el = document.querySelector<HTMLElement>(`[data-pid="${p.id}"]`);
      if (el) keepRow.current = { id: p.id, top: el.getBoundingClientRect().top };
    }
    setNotice(narrow ? { k: 'narrow', cat: p.cat } : null);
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
        aria-label={t.pickLabel(pn(p.name))} onClick={() => onPick(p)}>
        <span className={s.box} aria-hidden="true">{n ? <span className="num">{n}</span> : <Check />}</span>
      </button>
      <a className={s.row} href={href({ name: 'item', id: p.id, list: st })} onClick={remember}>
        <ProductPhoto src={p.img ?? undefined} alt="" size="sm" />
        <span className={s.body}>
          <span className={s.name}>{pn(p.name)}</span>
          <span className={s.short}>{tx(p.short)}</span>
          <span className={s.tags}>
            {!grouped && !st.cat && <span className={s.cat}>{tx(catById.get(p.cat)?.name)}</span>}
            {p.role === 'addon' && <span className={s.tag}>{t.addonTag}</span>}
            {!p.inStock && <span className={[s.tag, s.warn].join(' ')}>{t.outOfStockShort(data.meta.checked)}</span>}
            {p.tag && <span className={s.tag}>{p.tag === '予約販売' ? t.preorderShort(data.meta.checked) : tx(p.tag)}</span>}
          </span>
        </span>
        <span className={s.price}>
          {p.priceMax > p.price && t.fromPrefix && <span className={s.from}>{t.fromPrefix}</span>}
          <span className="num">{yen(p.price)}</span>
          {p.priceMax > p.price && t.fromMark && <span className={s.from}>{t.fromMark}</span>}
        </span>
        <ChevronRight className={s.chev} aria-hidden="true" />
      </a>
    </li>
    );
  };

  return (
    <>
      <TopBar title={t.listTitle} onBack={() => go({ name: 'home' })} onHome={() => go({ name: 'home' })} lang backLabel={t.back} homeLabel={t.toHome} />
      <main className={['page-wide', s.page, st.pick.length ? s.hasTray : ''].join(' ')}>
        <div className={s.controls}>
          <div className={s.searchRow}>
            <label className={s.search}>
              <Search aria-hidden="true" />
              <span className="visually-hidden">{t.searchLabel}</span>
              <input
                type="search" value={st.q} enterKeyHint="search" autoComplete="off"
                placeholder={t.searchPlaceholder}
                onChange={(e) => set({ q: e.target.value })}
              />
              {st.q && (
                <button type="button" className={s.clear} onClick={() => set({ q: '' })} aria-label={t.clearSearch}><X aria-hidden="true" /></button>
              )}
            </label>
            <div className={s.sort} role="group" aria-label={t.sortLabel}>
              {LIST_SORTS.map((o) => (
                <button key={o.id} type="button" aria-pressed={st.sort === o.id} onClick={() => set({ sort: o.id })}>{sortName(o.id)}</button>
              ))}
            </div>
          </div>
          <div className={s.chips} role="group" aria-label={t.catFilter} ref={chipsRef}>
            <button type="button" className={s.chip} aria-pressed={!st.cat} onClick={() => set({ cat: '' })}>
              {t.all}<span className={s.n}>{total}</span>
            </button>
            {data.cats.map((c) => (
              <button key={c.id} type="button" className={s.chip} aria-pressed={st.cat === c.id} onClick={() => set({ cat: st.cat === c.id ? '' : c.id })}>
                <CatIcon name={c.icon} size={16} />{tx(c.name)}<span className={s.n}>{counts[c.id] ?? 0}</span>
              </button>
            ))}
          </div>
        </div>

        <p className={s.count} aria-live="polite">
          {curCat ? t.countCat(tx(curCat.name)) : ''}{st.q ? t.countQ(st.q) : ''}<span className="num">{items.length}</span>{t.countUnit(items.length)}
          <span className={s.countSub}>{t.countSub(sortName(st.sort), data.meta.checked)}</span>
        </p>

        {items.length === 0 ? (
          <section className={s.empty}>
            <SearchX aria-hidden="true" />
            <p>{st.q ? t.noneForQ(st.q, curCat ? tx(curCat.name) : undefined) : t.noneInCat}</p>
            <div className={s.emptyActions}>
              {st.cat && total > 0 && <Button variant="secondary" onClick={() => set({ cat: '' })}>{t.searchAllCats(total)}</Button>}
              {st.q && <Button variant="ghost" icon={<X />} onClick={() => set({ q: '' })}>{t.clearSearch}</Button>}
            </div>
          </section>
        ) : (
          <>
            <p className={s.hint}><Check aria-hidden="true" className={s.hintIcon} />{t.pickHint(PICK_MIN, PICK_MAX)}</p>
            {!grouped && <p className={s.hint}>{t.bandHint(sortName(st.sort))}</p>}
            {groups.map((g) => (
              <section key={g.key} className={s.group} aria-labelledby={`g-${g.key}`}>
                {g.kind === 'cat' ? (
                  <h2 id={`g-${g.key}`} className={s.gHead}>
                    <span className={s.gIcon}><CatIcon name={g.cat.icon} size={18} /></span>
                    <span className={s.gName}>{tx(g.cat.name)}</span>
                    {' '}<span className={s.gMeta}><span className="num">{g.items.length}</span>{t.countUnit(g.items.length)}{t.metaSep}<span className="num">{yen(g.items.reduce((m, p) => Math.min(m, p.price), Infinity))}</span>{t.groupFrom}</span>
                  </h2>
                ) : (
                  <h2 id={`g-${g.key}`} className={[s.gHead, s.gBand].join(' ')}>
                    <span className={s.gName}><span className="num">{bandName(g.band)}</span></span>
                    {' '}<span className={s.gMeta}><span className="num">{g.items.length}</span>{t.countUnit(g.items.length)}</span>
                  </h2>
                )}
                <ul className={s.list}>{g.items.map(row)}</ul>
              </section>
            ))}
          </>
        )}

        <footer className={s.foot}>
          <p className={s.note}><Info aria-hidden="true" />{t.listFoot(data.meta.checked, data.meta.count)}{t.translatedNote && <> {t.translatedNote}</>}</p>
          <details className={s.details}>
            <summary>{t.excluded(data.meta.excluded.length)}</summary>
            <ul>{data.meta.excluded.map((e) => <li key={e.id}>{t.excludedItem(tx(e.name), tx(e.reason))}</li>)}</ul>
          </details>
        </footer>
      </main>

      {st.pick.length > 0 && (
        <div className={s.tray} role="region" aria-label={t.trayLabel}>
          <div className={s.trayInner}>
            <div className={s.trayInfo}>
              <p className={s.trayTitle}><span className="num">{st.pick.length}</span>/{PICK_MAX}{t.traySelected}<span className={s.trayCat}>{t.trayCat(catName(pc))}</span></p>
              <p className={s.trayMsg} aria-live="polite">{notice ? noticeText(notice) : st.pick.length < PICK_MIN ? t.trayNeedMore : t.trayReady}</p>
            </div>
            <Button variant="ghost" size="md" icon={<X />} className={s.trayClear} onClick={() => { setNotice(null); set({ pick: [] }); }}>{t.trayClear}</Button>
            <Button size="md" icon={<Columns3 />} className={s.trayGo} disabled={st.pick.length < PICK_MIN} onClick={compare}>
              {st.pick.length < PICK_MIN ? t.compareBox : t.selectMany(st.pick.length)}
            </Button>
          </div>
        </div>
      )}
    </>
  );
}
