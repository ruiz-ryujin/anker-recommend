import type { Answers } from '../logic/types.ts';

/**
 * 画面の位置は URL のハッシュに持つ（ブラウザ・Android の「戻る」がそのまま効く）。
 *   #/                         カテゴリ選択
 *   #/{cat}/q/{qid}?a=b&c=d    質問
 *   #/{cat}/r?a=b              結果
 *   #/{cat}/c?a=b&_ids=x,y     比較
 */
export type Route =
  | { name: 'home' }
  | { name: 'q'; cat: string; qid: string; answers: Answers }
  | { name: 'r'; cat: string; answers: Answers }
  | { name: 'c'; cat: string; answers: Answers; ids: string[] };

export function parse(hash: string): Route {
  const [path, query = ''] = hash.replace(/^#/, '').split('?');
  const seg = path.split('/').filter(Boolean);
  const sp = new URLSearchParams(query);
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
  const sp = new URLSearchParams(r.answers);
  if (r.name === 'c' && r.ids.length) sp.set('_ids', r.ids.join(','));
  const q = sp.toString();
  const path = r.name === 'q' ? `#/${r.cat}/q/${r.qid}` : `#/${r.cat}/${r.name}`;
  return q ? `${path}?${q}` : path;
}

/** 画面の深さ（遷移の向きを決める） */
export function depth(r: Route, qIndex = 0): number {
  return r.name === 'home' ? 0 : r.name === 'q' ? 1 + qIndex / 10 : r.name === 'r' ? 2 : 3;
}

export function go(r: Route, replace = false) {
  const h = href(r);
  if (replace) history.replaceState(null, '', h);
  else history.pushState(null, '', h);
  window.dispatchEvent(new HashChangeEvent('hashchange'));
}
