import type { Catalog } from '../logic/types.ts';
import { LOGIC, optionsWithAny } from '../logic/categories.ts';

/**
 * 辞書で訳す日本語（お客さまの目に入る固定の文）を全部集める。テスト（全部訳があるか）と抽出の両方で使う。
 *   - カタログ：カテゴリ名・説明、短い説明・良い点・気になる点・確認すること・特徴・スペック項目名と値・色など・札・注記・除外の理由
 *   - おすすめ理由：各選択肢の why を、その選択肢の条件（need）を満たす商品に当てて出る文（数値入りも含めて有限なので全部列挙できる）
 *   - 結果画面の「お客さまの答え」チップ：質問の短い名前・選択肢の名前
 *   （属性の無い商品で undefined が入る文は、その質問が出ない組み合わせ＝実際には出ないので除く。全回答の総当たりテストで確認）
 * 予算・安め・1位との違い・「比べた中で」の文は、金額や件数が入るので辞書ではなく ui.ts の型（テンプレート）で訳す。
 */
export function collectSources(catalog: Catalog): { ja: string; ctx: string }[] {
  const out: { ja: string; ctx: string }[] = [];
  const add = (ja: string | null | undefined, ctx: string) => { if (ja && /[\u3000-\u9fff\uff00-\uffef]/.test(ja)) out.push({ ja, ctx }); };
  for (const c of catalog.cats) { add(c.name, `cat:${c.id}`); add(c.sub, `cat-sub:${c.id}`); }
  for (const logic of Object.values(LOGIC)) {
    for (const q of logic.questions) {
      add(q.short, `q-short:${logic.id}.${q.id}`);
      for (const o of optionsWithAny(q)) add(o.label, `opt:${logic.id}.${q.id}.${o.id}`);
    }
  }
  add('特にない', 'opt:any-short');
  for (const p of catalog.products) for (const r of p.rows) add(r.k, 'row-key');
  for (const p of catalog.products) {
    const c = `p:${p.id} ${p.name}`;
    add(p.tag, `${c} tag`);
    add(p.short, `${c} short`);
    p.pros.forEach((x) => add(x, `${c} pro`));
    p.cons.forEach((x) => add(x, `${c} con`));
    p.checks.forEach((x) => add(x, `${c} check`));
    p.feats.forEach((x) => add(x, `${c} feat`));
    p.rows.forEach((r) => add(r.v, `${c} row:${r.k}`));
    p.variants.forEach((v) => add(v.t, `${c} variant`));
    add(p.specNote, `${c} note`);
  }
  for (const logic of Object.values(LOGIC)) {
    const ps = catalog.products.filter((p) => p.cat === logic.id);
    for (const q of logic.questions) for (const o of q.options) {
      if (!o.why) continue;
      for (const p of ps) { if (o.need && !o.need(p)) continue; const w = o.why(p); if (typeof w === 'string' && !w.includes('undefined')) add(w, `why:${logic.id}.${q.id}.${o.id} (${p.id})`); }
    }
  }
  for (const e of catalog.meta.excluded) { add(e.name, 'excluded-name'); add(e.reason, 'excluded-reason'); }
  return out;
}
