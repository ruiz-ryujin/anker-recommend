// お客さんの目に入る日本語（翻訳の元）を全部集める。
// 使い方: node scripts/i18n-strings.ts > /tmp/strings.json
// 出力: { catalog: {cat: string[]}, common: string[], dynamic: string[], labels: string[] }
import { readFileSync } from 'node:fs';
import type { Answers, Catalog, CategoryLogic } from '../src/logic/types.ts';
import { LOGIC, optionsWithAny } from '../src/logic/categories.ts';
import { recommend, superlatives, visibleQuestions } from '../src/logic/engine.ts';

export const catalog: Catalog = JSON.parse(readFileSync(new URL('../public/data/catalog.json', import.meta.url), 'utf8'));

export function allAnswerSets(logic: CategoryLogic): Answers[] {
  const out: Answers[] = [];
  const walk = (a: Answers) => {
    const next = visibleQuestions(logic, a).find((q) => !(q.id in a));
    if (!next) { out.push(a); return; }
    for (const o of optionsWithAny(next)) walk({ ...a, [next.id]: o.id });
  };
  walk({});
  return out;
}

/** 商品データの中で、画面に出る文（カテゴリごと。行の項目名・値・色の名前は common） */
export function catalogStrings() {
  const byCat: Record<string, Set<string>> = {};
  const common = new Set<string>();
  for (const c of catalog.cats) { common.add(c.name); common.add(c.sub); }
  for (const e of catalog.meta.excluded) { common.add(e.name); common.add(e.reason); }
  for (const p of catalog.products) {
    const s = (byCat[p.cat] ??= new Set());
    for (const x of [p.short, p.specNote, ...p.pros, ...p.cons, ...p.checks, ...p.feats]) if (x) s.add(x);
    if (p.tag) common.add(p.tag);
    for (const r of p.rows) { common.add(r.k); s.add(r.v); }
    for (const v of p.variants) common.add(v.t);
  }
  return { byCat, common };
}

/** 結果画面で作られる文（理由・1位との違い・比べた中で）と、答えチップの名前 */
export function dynamicStrings() {
  const dyn = new Set<string>();
  const labels = new Set<string>();
  for (const logic of Object.values(LOGIC)) {
    for (const q of logic.questions) { labels.add(q.short); for (const o of optionsWithAny(q)) labels.add(o.label); }
    for (const a of allAnswerSets(logic)) {
      const out = recommend(logic, catalog.products, a);
      for (const pk of out.picks) { pk.reasons.forEach((r) => dyn.add(r)); pk.diffs.forEach((d) => dyn.add(d)); }
      for (const b of out.blockers) { labels.add(b.ask); labels.add(b.label); }
    }
  }
  // 比べた中で：同じカテゴリの2件の組すべて
  for (const c of catalog.cats) {
    const ps = catalog.products.filter((p) => p.cat === c.id);
    for (let i = 0; i < ps.length; i++) for (let j = i + 1; j < ps.length; j++) {
      for (const ws of Object.values(superlatives([ps[i], ps[j]]))) ws.forEach((w) => dyn.add(w));
    }
  }
  return { dyn, labels };
}

if (import.meta.url === `file://${process.argv[1]}`) {
  const { byCat, common } = catalogStrings();
  const { dyn, labels } = dynamicStrings();
  const cat = Object.fromEntries(Object.entries(byCat).map(([k, v]) => [k, [...v]]));
  console.log(JSON.stringify({ catalog: cat, common: [...common], dynamic: [...dyn], labels: [...labels] }, null, 1));
}
