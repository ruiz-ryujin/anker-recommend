import type { Answers } from '../logic/types.ts';
import { isSort, LIST_DEFAULT, type ListState } from '../logic/list.ts';

/**
 * 画面の位置は URL のハッシュに持つ（ブラウザ・Android の「戻る」がそのまま効く）。
 *   #/                         カテゴリ選択
 *   #/{cat}/q/{qid}?a=b&c=d    質問
 *   #/{cat}/r?a=b              結果
 *   #/{cat}/c?a=b&_ids=x,y     比較
 *   #/list?cat=x&sort=asc&q=…  商品一覧（どれも省略可）
 *   #/list/{id}?cat=…          商品一覧から開いた1商品の詳細（一覧の絞り込みを持ったまま）
 *   #/list/compare?pick=x,y…   商品一覧で選んだ商品の比較（一覧の絞り込み・選択を持ったまま）
 */
export type Route =
  | { name: 'home' }
  | { name: 'q'; cat: string; qid: string; answers: Answers }
  | { name: 'r'; cat: string; answers: Answers }
  | { name: 'c'; cat: string; answers: Answers; ids: string[] }
  | { name: 'list'; list: ListState }
  | { name: 'item'; id: string; list: ListState }
  | { name: 'lc'; list: ListState };

function listFrom(sp: URLSearchParams): ListState {
  const sort = sp.get('sort');
  return { cat: sp.get('cat') ?? '', sort: isSort(sort) ? sort : LIST_DEFAULT.sort, q: sp.get('q') ?? '', pick: (sp.get('pick') ?? '').split(',').filter(Boolean) };
}
function listQuery(l: ListState): string {
  const sp = new URLSearchParams();
  if (l.cat) sp.set('cat', l.cat);
  if (l.sort !== LIST_DEFAULT.sort) sp.set('sort', l.sort);
  if (l.q) sp.set('q', l.q);
  if (l.pick.length) sp.set('pick', l.pick.join(','));
  const q = sp.toString();
  return q ? `?${q}` : '';
}

export function parse(hash: string): Route {
  const [path, query = ''] = hash.replace(/^#/, '').split('?');
  const seg = path.split('/').filter(Boolean);
  const sp = new URLSearchParams(query);
  if (seg[0] === 'list' && seg[1] === 'compare') return { name: 'lc', list: listFrom(sp) };
  if (seg[0] === 'list') return seg[1] ? { name: 'item', id: decodeURIComponent(seg[1]), list: listFrom(sp) } : { name: 'list', list: listFrom(sp) };
  const answers: Answers = {};
  let ids: string[] = [];
  sp.forEach((v, k) => { if (k === '_ids') ids = v.split(',').filter(Boolean); else answers[k] = v; });
  const [cat, kind, qid] = seg;
  if (!cat) return { name: 'home' };
  if (kind === 'q' && qid) return { name: 'q', cat, qid, answers };
  if (kind === 'r') return { name: 'r', cat, answers };
  if (kind === 'c') return { name: 'c', cat, answers, ids };
  return { name: 'q', cat, qid: '', answers };
}

export function href(r: Route): string {
  if (r.name === 'home') return '#/';
  if (r.name === 'list') return `#/list${listQuery(r.list)}`;
  if (r.name === 'item') return `#/list/${encodeURIComponent(r.id)}${listQuery(r.list)}`;
  if (r.name === 'lc') return `#/list/compare${listQuery(r.list)}`;
  const sp = new URLSearchParams(r.answers);
  if (r.name === 'c' && r.ids.length) sp.set('_ids', r.ids.join(','));
  const q = sp.toString();
  const path = r.name === 'q' ? `#/${r.cat}/q/${r.qid}` : `#/${r.cat}/${r.name}`;
  return q ? `${path}?${q}` : path;
}

/** 画面の深さ（遷移の向きを決める） */
export function depth(r: Route, qIndex = 0): number {
  if (r.name === 'list') return 1;
  if (r.name === 'item' || r.name === 'lc') return 2;
  return r.name === 'home' ? 0 : r.name === 'q' ? 1 + qIndex / 10 : r.name === 'r' ? 2 : 3;
}

export function go(r: Route, replace = false) {
  const h = href(r);
  if (replace) history.replaceState(null, '', h);
  else history.pushState(null, '', h);
  window.dispatchEvent(new HashChangeEvent('hashchange'));
}
