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
/** pick：比べるために選んだ商品 id（選んだ順。2026-12-12 本人指示「商品選択して比べる機能」） */
export interface ListState { cat: string; sort: ListSort; q: string; pick: string[] }
export const LIST_DEFAULT: ListState = { cat: '', sort: 'cat', q: '', pick: [] };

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

/** 表示言語の文も検索の対象に足す（英語表示なら英語の説明・カテゴリ名でも探せる）。日本語だけの時は無し */
export type ExtraHay = (p: Product, cat: Category | undefined) => string;

/** 検索：空白で区切った語が、すべて（商品名・短い説明・カテゴリ名のどこかに）含まれる */
export function matches(p: Product, cat: Category | undefined, q: string, extra?: ExtraHay): boolean {
  const words = q.normalize('NFKC').split(/\s+/).map(norm).filter(Boolean);
  if (!words.length) return true;
  const hay = norm(`${p.name} ${p.short} ${cat?.name ?? ''} ${p.tag ?? ''} ${extra ? extra(p, cat) : ''}`);
  return words.every((w) => hay.includes(w));
}

export function filterSort(data: Catalog, st: ListState, extra?: ExtraHay): Product[] {
  const catIdx = new Map(data.cats.map((c, i) => [c.id, i]));
  const catById = new Map(data.cats.map((c) => [c.id, c]));
  const order = new Map(data.products.map((p, i) => [p.id, i]));
  const items = data.products.filter((p) => (!st.cat || p.cat === st.cat) && matches(p, catById.get(p.cat), st.q, extra));
  const tie = (a: Product, b: Product) => order.get(a.id)! - order.get(b.id)!;
  if (st.sort === 'asc') return items.sort((a, b) => a.price - b.price || tie(a, b));
  if (st.sort === 'desc') return items.sort((a, b) => b.price - a.price || tie(a, b));
  return items.sort((a, b) => catIdx.get(a.cat)! - catIdx.get(b.cat)! || a.price - b.price || tie(a, b));
}

/** カテゴリごとの件数（検索語を当てた後）。チップの数字に使う */
export function countByCat(data: Catalog, q: string, extra?: ExtraHay): Record<string, number> {
  const catById = new Map(data.cats.map((c) => [c.id, c]));
  const out: Record<string, number> = {};
  for (const p of data.products) if (matches(p, catById.get(p.cat), q, extra)) out[p.cat] = (out[p.cat] ?? 0) + 1;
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
  | { kind: 'band'; key: string; label: string; band: number; items: Product[] };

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
    else out.push({ kind: 'band', key: `band-${b}`, label: PRICE_BANDS[b].label, band: b, items: [p] });
  }
  return out;
}

/**
 * 一覧から選んで比べる（2026-12-12 本人指示「これとこれは何が違うの？って時に使える」）。
 *   ・2〜4個まで（比較表は商品が列。スマホで横スクロールして読めるのは4列まで＝おすすめ結果の最大件数と同じ）
 *   ・同じカテゴリどうしだけ。スペックの行（出力・容量・再生時間…）はカテゴリごとに違い、比較表は
 *     同じ行を横に並べて「いちばん良い値」に印を付ける作りなので、カテゴリをまたぐと行がそろわず表が壊れる
 */
export const PICK_MAX = 4;
export const PICK_MIN = 2;

/** URL から来た選択を正す：存在する商品だけ・重複なし・最初の商品と同じカテゴリだけ・4個まで */
export function cleanPick(data: Catalog, ids: string[]): string[] {
  const byId = new Map(data.products.map((p) => [p.id, p]));
  const out: string[] = [];
  let cat: string | undefined;
  for (const id of ids) {
    const p = byId.get(id);
    if (!p || out.includes(id) || out.length >= PICK_MAX) continue;
    cat ??= p.cat;
    if (p.cat === cat) out.push(id);
  }
  return out;
}

/** 選択中のカテゴリ（未選択なら undefined） */
export function pickCat(data: Catalog, pick: string[]): string | undefined {
  return pick.length ? data.products.find((p) => p.id === pick[0])?.cat : undefined;
}

export type PickBlock = 'cat' | 'max';
/** この商品を今選べないなら、その理由（選択済みの商品は外せるので常に null） */
export function pickBlock(data: Catalog, pick: string[], p: Product): PickBlock | null {
  if (pick.includes(p.id)) return null;
  if (pick.length && pickCat(data, pick) !== p.cat) return 'cat';
  if (pick.length >= PICK_MAX) return 'max';
  return null;
}

/** 選ぶ／外す。選べない時は pick をそのまま返し、理由を付ける */
export function togglePick(data: Catalog, pick: string[], p: Product): { pick: string[]; blocked: PickBlock | null } {
  if (pick.includes(p.id)) return { pick: pick.filter((x) => x !== p.id), blocked: null };
  const blocked = pickBlock(data, pick, p);
  return blocked ? { pick, blocked } : { pick: [...pick, p.id], blocked: null };
}
