import type { Lang } from './locales.ts';
import { ja, type Messages } from './ja/ui.ts';
import { makeNameTx, makeTx, mergeDicts, type Dict, type Rule, type Tx } from './translate.ts';

/** 1つの言語の一式：画面の文言（t）と、日本語の文を訳す関数（tx）と、商品名の表示名（pn） */
export interface Pack { lang: Lang; t: Messages; tx: Tx; pn: Tx }

export const JA_PACK: Pack = { lang: 'ja', t: ja, tx: (s) => s ?? '', pn: (s) => s ?? '' };

// 言語ごとのファイル（日本語以外）。使う時に読み込む（最初の表示を重くしない）
const UI = import.meta.glob<Messages>('./*/ui.ts', { import: 'default' });
const PHRASES = import.meta.glob<Rule[]>('./*/phrases.ts', { import: 'default' });
const DATA = import.meta.glob<Dict>('./*/data/*.json', { import: 'default' });
// 商品名：日本語の商品名 → その言語の名前（公式名か、日本語部分だけ訳した名前）。文の辞書とは分ける（商品名は文の中で訳さない）
const NAMES = import.meta.glob<Dict>('./*/names.json', { import: 'default' });

export interface LoadedParts { t: Messages; rules: Rule[]; dict: Dict; names: Dict }

export async function loadParts(lang: Lang): Promise<LoadedParts | null> {
  if (lang === 'ja') return null;
  const ui = UI[`./${lang}/ui.ts`];
  if (!ui) return null;
  const files = Object.entries(DATA).filter(([k]) => k.startsWith(`./${lang}/data/`)).sort(([a], [b]) => a.localeCompare(b));
  const [t, rules, dicts, names] = await Promise.all([ui(), PHRASES[`./${lang}/phrases.ts`]?.() ?? Promise.resolve([]), Promise.all(files.map(([, f]) => f())), NAMES[`./${lang}/names.json`]?.() ?? Promise.resolve({})]);
  return { t, rules, dict: mergeDicts(dicts), names };
}

export async function loadPack(lang: Lang, missing?: Set<string>): Promise<Pack> {
  const parts = await loadParts(lang);
  if (!parts) return JA_PACK;
  return { lang, t: parts.t, tx: makeTx(parts.dict, parts.rules, missing), pn: makeNameTx(parts.names) };
}
