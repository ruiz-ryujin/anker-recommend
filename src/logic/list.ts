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
