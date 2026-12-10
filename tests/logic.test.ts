import { describe, expect, it } from 'vitest';
import { readFileSync } from 'node:fs';
import type { Answers, Catalog, CategoryLogic } from '../src/logic/types.ts';
import { LOGIC, optionsWithAny } from '../src/logic/categories.ts';
import { ANY, bestInRows, CHEAP_MIN, MAX_PICKS, recommend, visibleQuestions } from '../src/logic/engine.ts';

const catalog: Catalog = JSON.parse(readFileSync(new URL('../public/data/catalog.json', import.meta.url), 'utf8'));
const P = catalog.products;

/** 質問の分岐（showIf）をたどって、全ての回答の組み合わせを作る */
function allAnswerSets(logic: CategoryLogic): Answers[] {
  const out: Answers[] = [];
  const walk = (a: Answers) => {
    const next = visibleQuestions(logic, a).find((q) => !(q.id in a));
    if (!next) { out.push(a); return; }
    for (const o of optionsWithAny(next)) walk({ ...a, [next.id]: o.id });
  };
  walk({});
  return out;
}

describe('カタログ', () => {
  it('全カテゴリにロジックがあり、ロジックのカテゴリは全てカタログにある', () => {
    for (const c of catalog.cats) expect(LOGIC[c.id], c.id).toBeDefined();
    for (const id of Object.keys(LOGIC)) expect(catalog.cats.some((c) => c.id === id), id).toBe(true);
  });
  it('価格は全て正の整数・良い点と気になる点が両方ある', () => {
    for (const p of P) {
      expect(Number.isInteger(p.price) && p.price > 0, p.id).toBe(true);
      expect(p.pros.length, p.id).toBeGreaterThan(0);
      expect(p.cons.length, p.id).toBeGreaterThan(0);
    }
  });
  it('本体（main）は全て、どれかの回答の組み合わせでおすすめに出る', () => {
    const seen = new Set<string>();
    for (const logic of Object.values(LOGIC)) {
      for (const a of allAnswerSets(logic)) for (const pk of recommend(logic, P, a).picks) seen.add(pk.p.id);
    }
    const never = P.filter((p) => !seen.has(p.id)).map((p) => `${p.id} ${p.name}`);
    expect(never).toEqual([]);
  });
});

/** 「安め」の検査：条件に合う候補を作り直して、安いほう半分（端数切り上げ・最低2件・同額は含む）から出ているか確かめる */
function checkCheap(logic: CategoryLogic, a: Answers, r: ReturnType<typeof recommend>) {
  const tag = JSON.stringify(a);
  expect(r.cheap, tag).not.toBeNull();
  expect(r.budget).toBeNull();
  expect(r.budgetRelaxed).toBe(false);
  const opts = visibleQuestions(logic, a).filter((q) => q.kind !== 'budget').map((q) => optionsWithAny(q).find((o) => o.id === a[q.id])!);
  const withAddons = opts.some((o) => o.withAddons);
  const cands = P.filter((p) => p.cat === logic.id && (withAddons || p.role === 'main') && opts.every((o) => !o.need || o.need(p)));
  expect(r.cheap!.of, tag).toBe(cands.length);
  const prices = cands.map((p) => p.price).sort((x, y) => x - y);
  const k = Math.min(prices.length, Math.max(CHEAP_MIN, Math.ceil(prices.length / 2)));
  const cut = prices[k - 1];
  expect(r.picks.length, tag).toBeGreaterThanOrEqual(Math.min(cands.length, CHEAP_MIN));
  for (const pk of r.picks) {
    expect(pk.p.price, `${tag} ${pk.p.id}`).toBeLessThanOrEqual(cut);
    expect(pk.reasons.some((x) => x.startsWith('安め：')), pk.p.id).toBe(true);
    expect(pk.overBudget).toBe(0);
  }
  // 「気にしない」の1位より高い商品を「安め」の1位にしない
  const free = recommend(logic, P, { ...a, budget: 'none' });
  expect(r.picks[0].p.price, tag).toBeLessThanOrEqual(Math.max(free.picks[0].p.price, cut));
}

describe('おすすめ', () => {
  for (const logic of Object.values(LOGIC)) {
    it(`${logic.id}：全ての組み合わせで 1〜4件、または「変えると出る答え」がある`, () => {
      const sets = allAnswerSets(logic);
      let dead = 0;
      for (const a of sets) {
        const r = recommend(logic, P, a);
        expect(r.picks.length).toBeLessThanOrEqual(MAX_PICKS);
        if (r.picks.length === 0) {
          if (r.blockers.length === 0) dead++;
        } else {
          for (const pk of r.picks) {
            expect(pk.p.cat).toBe(logic.id);
            expect(pk.reasons.length).toBeGreaterThan(0);
            if (r.budget !== null && !r.budgetRelaxed) expect(pk.p.price).toBeLessThanOrEqual(r.budget);
            if (r.budgetRelaxed) expect(pk.overBudget).toBeGreaterThan(0);
          }
          if (a.budget === 'cheap') checkCheap(logic, a, r);
        }
      }
      expect(dead, `${logic.id} の行き止まり`).toBe(0);
    });
  }

  it('全部「特にない」なら必ず候補が出る', () => {
    for (const logic of Object.values(LOGIC)) {
      const a: Answers = {};
      for (const q of logic.questions) a[q.id] = q.noAny ? q.options[0].id : q.kind === 'budget' ? 'none' : ANY;
      expect(recommend(logic, P, a).picks.length, logic.id).toBeGreaterThan(0);
    }
  });

  it('具体例：海外でノートPC → 海外対応100W（a05）が1位', () => {
    const r = recommend(LOGIC.charger, P, { what: 'laptop', where: 'abroad', cable: ANY, budget: 'none' });
    expect(r.picks[0].p.id).toBe('a05');
  });
  it('具体例：Lightningのスマホ・ケーブル不要 → Lightning端子一体（a20）が候補', () => {
    const r = recommend(LOGIC.battery, P, { what: 'lightning', cap: '1', style: 'nocable', budget: 'none' });
    expect(r.picks.map((x) => x.p.id)).toContain('a20');
  });
  it('具体例：予算内が無ければ予算外を「超えます」で出す', () => {
    const r = recommend(LOGIC.projector, P, { where: 'living', room: 'bright', res: '4k', budget: '100000' });
    expect(r.budgetRelaxed).toBe(true);
    expect(r.picks.every((x) => x.overBudget > 0)).toBe(true);
  });
  it('予算の選択肢：具体的な金額を残し、最後に「安め」「気にしない」がある', () => {
    for (const logic of Object.values(LOGIC)) {
      const q = logic.questions.find((x) => x.kind === 'budget');
      if (!q) continue;
      const labels = q.options.map((o) => o.label);
      expect(labels.slice(-2), logic.id).toEqual(['安め', '気にしない']);
      expect(labels.slice(0, -2).every((l) => /^¥[\d,]+まで$/.test(l)), logic.id).toBe(true);
    }
  });
  it('具体例：充電器・スマホ1台・家で「安め」→ 2件以上、全部「気にしない」の1位以下の価格', () => {
    const base = { what: 'phone', where: 'home', cable: ANY };
    const cheap = recommend(LOGIC.charger, P, { ...base, budget: 'cheap' });
    const free = recommend(LOGIC.charger, P, { ...base, budget: 'none' });
    expect(cheap.picks.length).toBeGreaterThanOrEqual(2);
    for (const pk of cheap.picks) expect(pk.p.price).toBeLessThanOrEqual(Math.max(...free.picks.map((x) => x.p.price)));
  });
  it('比較：数値の行でいちばん良いものに印', () => {
    const items = ['a06', 'a07'].map((id) => P.find((p) => p.id === id)!);
    const best = bestInRows(items);
    expect(best['重さ']).toEqual(['a06']);
    expect(best['価格']).toEqual(['a06']);
  });
});
