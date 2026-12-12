import { describe, expect, it } from 'vitest';
import { readFileSync } from 'node:fs';
import type { Catalog } from '../src/logic/types.ts';
import { bandOf, cleanPick, pickBlock, pickCat, PICK_MAX, togglePick, countByCat, filterSort, groupList, LIST_DEFAULT, LIST_SORTS, matches, norm, PRICE_BANDS, type ListState } from '../src/logic/list.ts';
import { href, parse } from '../src/lib/route.ts';
import { LOGIC } from '../src/logic/categories.ts';

const catalog: Catalog = JSON.parse(readFileSync(new URL('../public/data/catalog.json', import.meta.url), 'utf8'));
const P = catalog.products;
const ids = (xs: { id: string }[]) => xs.map((x) => x.id);

describe('商品一覧', () => {
  it('絞り込みなしで、価格確認済みの全商品（meta.count 点）がちょうど1回ずつ出る', () => {
    const all = filterSort(catalog, LIST_DEFAULT);
    expect(all.length).toBe(catalog.meta.count);
    expect(new Set(ids(all)).size).toBe(P.length);
  });
  it('未確認で外した商品は、一覧に入らない（注記だけに出る）', () => {
    const all = new Set(ids(filterSort(catalog, LIST_DEFAULT)));
    expect(catalog.meta.excluded.length).toBe(3);
    for (const e of catalog.meta.excluded) expect(all.has(e.id), e.id).toBe(false);
  });
  it('カテゴリで絞ると、そのカテゴリの全商品（ホームの件数と同じ）だけが出る', () => {
    for (const c of catalog.cats) {
      for (const { id: sort } of LIST_SORTS) {
        const r = filterSort(catalog, { cat: c.id, sort, q: '', pick: [] });
        expect(r.length, c.id).toBe(c.count);
        expect(r.every((p) => p.cat === c.id)).toBe(true);
      }
    }
  });
  it('並び順：安い順・高い順は価格順、カテゴリ順はホームのカテゴリ順→その中は安い順', () => {
    const asc = filterSort(catalog, { ...LIST_DEFAULT, sort: 'asc' }).map((p) => p.price);
    expect(asc).toEqual([...asc].sort((a, b) => a - b));
    const desc = filterSort(catalog, { ...LIST_DEFAULT, sort: 'desc' }).map((p) => p.price);
    expect(desc).toEqual([...desc].sort((a, b) => b - a));
    const byCat = filterSort(catalog, LIST_DEFAULT);
    const ci = (id: string) => catalog.cats.findIndex((c) => c.id === id);
    for (let i = 1; i < byCat.length; i++) {
      const a = byCat[i - 1], b = byCat[i];
      expect(ci(a.cat) < ci(b.cat) || (a.cat === b.cat && a.price <= b.price), `${a.id}→${b.id}`).toBe(true);
    }
  });
  it('商品名で探すと、どの商品も自分の名前で見つかる（全角・大文字小文字の違いも吸収）', () => {
    for (const p of P) {
      expect(ids(filterSort(catalog, { ...LIST_DEFAULT, q: p.name })), p.id).toContain(p.id);
      expect(ids(filterSort(catalog, { ...LIST_DEFAULT, q: p.name.toUpperCase().normalize('NFKC') })), p.id).toContain(p.id);
    }
    const r = filterSort(catalog, { ...LIST_DEFAULT, q: 'ｓｏｕｎｄｃｏｒｅ' });
    expect(r.length).toBeGreaterThan(0);
    expect(r.every((p) => norm(p.name + p.short).includes('soundcore'))).toBe(true);
    expect(norm('ぷろじぇくたー')).toBe(norm('プロジェクター'));
  });
  it('検索語を複数入れると全部を含むものだけ／カテゴリ名でも引ける', () => {
    const cat = catalog.cats.find((c) => c.id === 'earbuds')!;
    const r = filterSort(catalog, { ...LIST_DEFAULT, q: 'イヤホン' });
    expect(r.filter((p) => p.cat === 'earbuds').length).toBe(cat.count);
    expect(matches(P[0], catalog.cats[0], 'zzzzzz')).toBe(false);
  });
  it('チップの件数は、検索語を当てた後の件数と一致する', () => {
    for (const q of ['', 'anker', '100w', 'soundcore', 'zzz']) {
      const n = countByCat(catalog, q);
      for (const c of catalog.cats) expect(n[c.id] ?? 0, `${q} ${c.id}`).toBe(filterSort(catalog, { cat: c.id, sort: 'cat', q }).length);
    }
  });
  it('行き止まりなし：全商品が詳細（写真・公式価格・良い点・気になる点・スペック・公式ページ）を持ち、詳細からそのカテゴリの質問へ進める', () => {
    for (const p of P) {
      expect(p.img, p.id).toBeTruthy();
      expect(Number.isInteger(p.price) && p.price > 0, p.id).toBe(true);
      expect(p.pros.length && p.cons.length, p.id).toBeTruthy();
      expect(p.rows.length, p.id).toBeGreaterThan(0);
      expect(p.url, p.id).toMatch(/^https:\/\//);
      expect(LOGIC[p.cat], p.cat).toBeDefined();
    }
  });
  it('全カテゴリ×全並び×（検索あり／なし）：0件の時は必ず「すべてのカテゴリ」か「検索語を消す」で戻れる', () => {
    for (const cat of ['', ...catalog.cats.map((c) => c.id)]) {
      for (const { id: sort } of LIST_SORTS) {
        for (const q of ['', 'anker', 'zzz']) {
          const st: ListState = { cat, sort, q, pick: [] };
          const r = filterSort(catalog, st);
          if (r.length === 0) {
            const total = Object.values(countByCat(catalog, q)).reduce((a, b) => a + b, 0);
            expect(!!q || (!!cat && total > 0), JSON.stringify(st)).toBe(true);
            expect(filterSort(catalog, { ...st, q: '' }).length, JSON.stringify(st)).toBeGreaterThan(0);
          }
        }
      }
    }
  });
});

describe('URL（一覧・詳細）', () => {
  it('一覧の状態は URL を行き来しても同じ', () => {
    const cases: ListState[] = [LIST_DEFAULT, { cat: 'charger', sort: 'asc', q: '', pick: [] }, { cat: '', sort: 'desc', q: 'Anker 737 ＆?#', pick: ['a03', 'a11'] }];
    for (const l of cases) {
      expect(parse(href({ name: 'list', list: l }))).toEqual({ name: 'list', list: l });
      expect(parse(href({ name: 'item', id: 'a05', list: l }))).toEqual({ name: 'item', id: 'a05', list: l });
    }
    expect(href({ name: 'list', list: LIST_DEFAULT })).toBe('#/list');
    expect(parse('#/list?sort=bogus')).toEqual({ name: 'list', list: LIST_DEFAULT });
  });
  it('既存の画面の URL は変わらない', () => {
    expect(parse('#/')).toEqual({ name: 'home' });
    expect(parse('#/charger/r?what=laptop').name).toBe('r');
    expect(parse('#/charger/c?_ids=a03,a11')).toMatchObject({ name: 'c', ids: ['a03', 'a11'] });
  });
});

describe('一覧の見出し（塊）', () => {
  const QS = ['', 'anker', 'soundcore', '100w', 'ケーブル', 'zzz'];
  const allStates = (): ListState[] => {
    const out: ListState[] = [];
    for (const cat of ['', ...catalog.cats.map((c) => c.id)]) for (const { id: sort } of LIST_SORTS) for (const q of QS) out.push({ cat, sort, q, pick: [] });
    return out;
  };
  it('全カテゴリ×全並び×検索語：塊をつなげると一覧の並びと完全に同じ（抜け・重複・順番の入れ替わりなし）', () => {
    for (const st of allStates()) {
      const items = filterSort(catalog, st);
      const gs = groupList(catalog, st, items);
      expect(ids(gs.flatMap((g) => g.items)), JSON.stringify(st)).toEqual(ids(items));
      expect(gs.every((g) => g.items.length > 0), JSON.stringify(st)).toBe(true);
      expect(new Set(gs.map((g) => g.key)).size, JSON.stringify(st)).toBe(gs.length); // 同じ見出しが2回出ない
    }
  });
  it('カテゴリ順はカテゴリの見出しで区切り、見出しの順はホームのタイルと同じ（絞り込み・検索中も）', () => {
    const order = catalog.cats.map((c) => c.id);
    for (const st of allStates().filter((x) => x.sort === 'cat')) {
      const gs = groupList(catalog, st);
      for (const g of gs) {
        expect(g.kind).toBe('cat');
        if (g.kind === 'cat') expect(g.items.every((p) => p.cat === g.cat.id)).toBe(true);
      }
      const idx = gs.map((g) => (g.kind === 'cat' ? order.indexOf(g.cat.id) : -1));
      expect(idx.every((v, i) => i === 0 || idx[i - 1] < v), JSON.stringify(st)).toBe(true);
    }
    // 絞り込みなしは14カテゴリすべての見出しが出て、件数はホームと同じ
    const gs = groupList(catalog, LIST_DEFAULT);
    expect(gs.length).toBe(catalog.cats.length);
    for (const g of gs) if (g.kind === 'cat') expect(g.items.length, g.cat.id).toBe(g.cat.count);
    // 1カテゴリに絞った時も、そのカテゴリの見出しが1つ出る
    expect(groupList(catalog, { cat: 'earbuds', sort: 'cat', q: '', pick: [] }).map((g) => g.key)).toEqual(['cat-earbuds']);
  });
  it('安い順・高い順は価格帯の見出しで区切る（全体の価格の並びは崩さない）', () => {
    for (const st of allStates().filter((x) => x.sort !== 'cat')) {
      const gs = groupList(catalog, st);
      for (const g of gs) {
        expect(g.kind).toBe('band');
        const b = bandOf(g.items[0].price);
        expect(g.items.every((p) => bandOf(p.price) === b)).toBe(true);
        if (g.kind === 'band') expect(g.label).toBe(PRICE_BANDS[b].label);
      }
      const bs = gs.map((g) => bandOf(g.items[0].price));
      expect(bs.every((v, i) => i === 0 || (st.sort === 'asc' ? bs[i - 1] < v : bs[i - 1] > v)), JSON.stringify(st)).toBe(true);
    }
  });
  it('価格帯の境目', () => {
    expect([0, 4999, 5000, 9999, 10000, 19999, 20000, 49999, 50000, 449900].map(bandOf)).toEqual([0, 0, 1, 1, 2, 2, 3, 3, 4, 4]);
  });
});

describe('一覧から選んで比べる（2026-12-12）', () => {
  const byId = new Map(P.map((p) => [p.id, p]));
  const inCat = (c: string) => P.filter((p) => p.cat === c);
  it('同じカテゴリなら4つまで選べて、5つ目は「max」で止まる', () => {
    for (const c of catalog.cats) {
      let pick: string[] = [];
      for (const p of inCat(c.id)) {
        const r = togglePick(catalog, pick, p);
        if (pick.length < PICK_MAX) { expect(r.blocked).toBeNull(); expect(r.pick).toEqual([...pick, p.id]); }
        else { expect(r.blocked).toBe('max'); expect(r.pick).toBe(pick); }
        pick = r.pick;
      }
      expect(pick.length).toBe(Math.min(PICK_MAX, c.count));
      expect(pickCat(catalog, pick)).toBe(c.id);
    }
  });
  it('ほかのカテゴリの商品は「cat」で止まり、選択は変わらない。選んだ物はいつでも外せる', () => {
    const a = inCat('charger')[0], b = inCat('earbuds')[0];
    const r = togglePick(catalog, [a.id], b);
    expect(r).toEqual({ pick: [a.id], blocked: 'cat' });
    expect(pickBlock(catalog, [a.id], b)).toBe('cat');
    const full = inCat('charger').slice(0, PICK_MAX).map((p) => p.id);
    expect(togglePick(catalog, full, byId.get(full[1])!)).toEqual({ pick: full.filter((x) => x !== full[1]), blocked: null });
    expect(togglePick(catalog, [], b)).toEqual({ pick: [b.id], blocked: null });
  });
  it('URLの選択を正す：無い商品・重複・別カテゴリ・5つ目以降は落とす', () => {
    const ch = inCat('charger').map((p) => p.id);
    const eb = inCat('earbuds')[0].id;
    expect(cleanPick(catalog, ['zzz', ch[0], eb, ch[0], ch[1], ch[2], ch[3], ch[4]])).toEqual(ch.slice(0, 4));
    expect(cleanPick(catalog, [eb, ch[0]])).toEqual([eb]);
    expect(cleanPick(catalog, [])).toEqual([]);
  });
  it('同じカテゴリの商品は、スペックの行がそろっている（比較表が崩れない＝同カテゴリに限る根拠）', () => {
    for (const c of catalog.cats) {
      const keys = new Set(inCat(c.id).map((p) => p.rows.map((r) => r.k).join('|')));
      expect(keys.size, c.id).toBe(1);
    }
    // カテゴリが違うと行がそろわない（だから混ぜない）
    expect(inCat('charger')[0].rows.map((r) => r.k)).not.toEqual(inCat('earbuds')[0].rows.map((r) => r.k));
  });
  it('比較の URL（#/list/compare）：選択と一覧の状態が行き来で消えない', () => {
    const l: ListState = { cat: 'charger', sort: 'asc', q: 'nano', pick: ['a03', 'a11'] };
    expect(href({ name: 'lc', list: l })).toBe('#/list/compare?cat=charger&sort=asc&q=nano&pick=a03%2Ca11');
    expect(parse(href({ name: 'lc', list: l }))).toEqual({ name: 'lc', list: l });
    expect(parse(href({ name: 'list', list: l }))).toEqual({ name: 'list', list: l });
    expect(parse('#/list?pick=a03,,a11')).toMatchObject({ list: { pick: ['a03', 'a11'] } });
  });
});
