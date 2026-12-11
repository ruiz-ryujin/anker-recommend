import type { Catalog, Category, Product } from './types.ts';

/**
 * 商品一覧（ホームの「商品一覧」）。おすすめの点数とは無関係に、カタログの全商品を引くための表。
 *   sort: cat＝カテゴリ順（ホームのタイルと同じ並び、カテゴリの中は安い順）／asc＝安い順／desc＝高い順
 */
export type ListSort = 'cat' | 'asc' | 'desc';
export const LIST_SORTS: { id: ListSort; label: string }[] = [
  { id: 'cat', label: 'カテゴリ順' },
  { id: 'asc', label: '安い順' },
  { id: 'desc', label: '高い順' },
];
export interface ListState { cat: string; sort: ListSort; q: string }
export const LIST_DEFAULT: ListState = { cat: '', sort: 'cat', q: '' };

export function isSort(x: string | null | undefined): x is ListSort {
  return x === 'cat' || x === 'asc' || x === 'desc';
}

/** 検索のための正規化：全角半角・大文字小文字・空白・ひらがな/カタカナの違いを無くす */
export function norm(s: string): string {
  return s
    .normalize('NFKC')
    .toLowerCase()
    .replace(/[ぁ-ゖ]/g, (c) => String.fromCharCode(c.charCodeAt(0) + 0x60))
    .replace(/[\s　()（）［］\[\]・,、/／-]+/g, '');
}

/** 検索：空白で区切った語が、すべて（商品名・短い説明・カテゴリ名のどこかに）含まれる */
export function matches(p: Product, cat: Category | undefined, q: string): boolean {
  const words = q.normalize('NFKC').split(/\s+/).map(norm).filter(Boolean);
  if (!words.length) return true;
  const hay = norm(`${p.name} ${p.short} ${cat?.name ?? ''} ${p.tag ?? ''}`);
  return words.every((w) => hay.includes(w));
}

export function filterSort(data: Catalog, st: ListState): Product[] {
  const catIdx = new Map(data.cats.map((c, i) => [c.id, i]));
  const catById = new Map(data.cats.map((c) => [c.id, c]));
  const order = new Map(data.products.map((p, i) => [p.id, i]));
  const items = data.products.filter((p) => (!st.cat || p.cat === st.cat) && matches(p, catById.get(p.cat), st.q));
  const tie = (a: Product, b: Product) => order.get(a.id)! - order.get(b.id)!;
  if (st.sort === 'asc') return items.sort((a, b) => a.price - b.price || tie(a, b));
  if (st.sort === 'desc') return items.sort((a, b) => b.price - a.price || tie(a, b));
  return items.sort((a, b) => catIdx.get(a.cat)! - catIdx.get(b.cat)! || a.price - b.price || tie(a, b));
}

/** カテゴリごとの件数（検索語を当てた後）。チップの数字に使う */
export function countByCat(data: Catalog, q: string): Record<string, number> {
  const catById = new Map(data.cats.map((c) => [c.id, c]));
  const out: Record<string, number> = {};
  for (const p of data.products) if (matches(p, catById.get(p.cat), q)) out[p.cat] = (out[p.cat] ?? 0) + 1;
  return out;
}

/**
 * 一覧の見出し（塊）。2026-12-11 本人指示「カテゴリの見出しで区切って塊で見せる」。
 *   カテゴリ順 … カテゴリの見出しで区切る（絞り込み中・検索中も同じ。当たりの無いカテゴリは出さない）
 *   安い順・高い順 … 全体の価格の並びを崩さないため、カテゴリではなく「価格帯」の見出しで区切る
 *                   （カテゴリはそれぞれの行の札で見せる）
 * どの場合も、塊を上から順につなげると filterSort() の並びと完全に同じになる。
 */
export const PRICE_BANDS: { min: number; label: string }[] = [
  { min: 0, label: '¥5,000未満' },
  { min: 5000, label: '¥5,000〜¥9,999' },
  { min: 10000, label: '¥10,000〜¥19,999' },
  { min: 20000, label: '¥20,000〜¥49,999' },
  { min: 50000, label: '¥50,000以上' },
];
export function bandOf(price: number): number {
  let i = 0;
  while (i + 1 < PRICE_BANDS.length && price >= PRICE_BANDS[i + 1].min) i++;
  return i;
}

export type ListGroup =
  | { kind: 'cat'; key: string; cat: Category; items: Product[] }
  | { kind: 'band'; key: string; label: string; items: Product[] };

export function groupList(data: Catalog, st: ListState, items: Product[] = filterSort(data, st)): ListGroup[] {
  const out: ListGroup[] = [];
  if (st.sort === 'cat') {
    const catById = new Map(data.cats.map((c) => [c.id, c]));
    for (const p of items) {
      const last = out[out.length - 1];
      if (last && last.kind === 'cat' && last.cat.id === p.cat) last.items.push(p);
      else out.push({ kind: 'cat', key: `cat-${p.cat}`, cat: catById.get(p.cat)!, items: [p] });
    }
    return out;
  }
  for (const p of items) {
    const b = bandOf(p.price);
    const last = out[out.length - 1];
    if (last && last.key === `band-${b}`) last.items.push(p);
    else out.push({ kind: 'band', key: `band-${b}`, label: PRICE_BANDS[b].label, items: [p] });
  }
  return out;
}
