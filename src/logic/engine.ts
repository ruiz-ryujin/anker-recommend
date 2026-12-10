import type { Answers, Blocker, CategoryLogic, Option, Outcome, Pick, Product, Question } from './types.ts';

/** 「わからない・特にない」の選択肢 id（条件に使わない） */
export const ANY = 'any';
/** 1位からこの点差までを候補に残す（無理に4個にしない。design.md 論点B） */
export const SCORE_MARGIN = 2;
export const MAX_PICKS = 4;
/** 予算内が0件の時に出す予算外の数 */
export const MAX_OVER = 2;
/** 「安め」：価格の順位に付ける重み（いちばん安い＝+CHEAP_WEIGHT、いちばん高い＝0。下位半分だけ残すので実際は約+1.5〜+3） */
export const CHEAP_WEIGHT = 3;
/** 「安め」：残す件数の下限（候補がこれ以上ある時。最安1個だけにしない） */
export const CHEAP_MIN = 2;

/**
 * 「安め」の定義（カテゴリ横断で同じ）：
 * 条件（need）に合った候補を価格の安い順に並べ、安いほうから半分（端数切り上げ・最低 CHEAP_MIN 件、同じ価格は一緒に残す）を残す。
 * 残した中で、好みの点数に「安さの順位」の点（0〜CHEAP_WEIGHT）を足して並べる。
 */
export function cheapHalf<T extends { p: Product }>(cands: T[]): { kept: T[]; bonus: (p: Product) => number; rankOf: (p: Product) => number } {
  const prices = [...new Set(cands.map((x) => x.p.price))].sort((a, b) => a - b);
  const sorted = [...cands].sort((a, b) => a.p.price - b.p.price);
  const k = Math.min(sorted.length, Math.max(CHEAP_MIN, Math.ceil(sorted.length / 2)));
  const cut = sorted.length ? sorted[k - 1].p.price : 0;
  const kept = cands.filter((x) => x.p.price <= cut);
  const bonus = (p: Product) => (prices.length < 2 ? CHEAP_WEIGHT : CHEAP_WEIGHT * (1 - prices.indexOf(p.price) / (prices.length - 1)));
  const rankOf = (p: Product) => sorted.filter((x) => x.p.price < p.price).length + 1;
  return { kept, bonus, rankOf };
}

export const yen = (n: number) => `¥${n.toLocaleString('ja-JP')}`;

/** 今の回答で表示する質問（showIf を満たすもの）を順に */
export function visibleQuestions(logic: CategoryLogic, answers: Answers): Question[] {
  return logic.questions.filter((q) => !q.showIf || q.showIf(answers));
}

export function optionOf(q: Question, answers: Answers): Option | undefined {
  const id = answers[q.id];
  return id ? q.options.find((o) => o.id === id) : undefined;
}

/** 回答済みの（質問, 選択肢）。予算と「特にない」も含む */
function chosen(logic: CategoryLogic, answers: Answers): { q: Question; o: Option }[] {
  return visibleQuestions(logic, answers)
    .map((q) => ({ q, o: optionOf(q, answers) }))
    .filter((x): x is { q: Question; o: Option } => !!x.o);
}

function passes(p: Product, picks: { q: Question; o: Option }[]) {
  return picks.every(({ o }) => !o.need || o.need(p));
}

const rowNum = (p: Product, k: string) => p.rows.find((r) => r.k === k)?.n;

/** 並べ方：点数 → 公式在庫あり → 安い順（design.md 論点B・D） */
function rank(a: { p: Product; score: number }, b: { p: Product; score: number }) {
  return b.score - a.score || Number(b.p.inStock) - Number(a.p.inStock) || a.p.price - b.p.price || a.p.id.localeCompare(b.p.id);
}

const UNIT: Record<string, string> = {
  出力: 'W', ポート: 'ポート', 重さ: '', 容量: '', 再生時間: '時間', 明るさ: 'ANSIルーメン', 吸引力: 'Pa',
  モップリフト: 'mm', 段差乗り越え: 'mm', 掃除時間: '分', AC出力: 'W', 同時に充電: '台',
};
function numText(p: Product, k: string, n: number) {
  if (k === '重さ') return p.a.kg !== undefined ? `約${n}kg` : `約${n}g`;
  if (k === '容量') return p.a.wh !== undefined ? `${n}Wh` : `${n.toLocaleString('ja-JP')}mAh`;
  if (k === '出力') return p.cat === 'charger' ? `単ポート最大${n}W` : `最大${n}W`;
  if (k === '再生時間' && p.a.case !== undefined) return `ケース込み${n}時間`;
  if (k === '再生時間' && p.a.ncHours !== undefined) return `NC ONで${n}時間`;
  return `${n.toLocaleString('ja-JP')}${UNIT[k] ?? ''}`;
}

/** 数値の行の「より○○」：向き（max/min）と、上回ったか */
const ADJ: Record<string, [string, string]> = {
  重さ: ['軽い', '重い'], 再生時間: ['長い', '短い'], 掃除時間: ['長い', '短い'], 明るさ: ['明るい', '暗い'],
  ポート: ['多い', '少ない'], 同時に充電: ['多い', '少ない'], モップリフト: ['高い', '低い'], 段差乗り越え: ['高い', '低い'],
};
function adj(k: string, better: boolean, dir: 'max' | 'min') {
  const pair = ADJ[k] ?? (dir === 'max' ? ['大きい', '小さい'] : ['小さい', '大きい']);
  return better ? pair[0] : pair[1];
}

/** 2位以下の「1位との違い」：価格差＋数値の行の違い（この商品が勝つ行を先に）最大2つ */
export function diffsFromTop(p: Product, top: Product): string[] {
  const out: string[] = [];
  const d = p.price - top.price;
  if (d !== 0) out.push(`1位より${yen(Math.abs(d))}${d < 0 ? '安い' : '高い'}`);
  else out.push('1位と同じ価格');
  const wins: string[] = [];
  const loses: string[] = [];
  for (const r of p.rows) {
    if (r.n === undefined || !r.b) continue;
    const t = rowNum(top, r.k);
    if (t === undefined || t === r.n) continue;
    const better = r.b === 'max' ? r.n > t : r.n < t;
    const txt = `${r.k} ${numText(p, r.k, r.n)}（1位より${adj(r.k, better, r.b)}）`;
    (better ? wins : loses).push(txt);
  }
  return [...out, ...wins, ...loses].slice(0, 3);
}

/**
 * おすすめを出す。
 * 1. 必須条件（need）で絞る（付属品は withAddons の時だけ）
 * 2. 好み（score）の合計で並べる。同点は在庫あり→安い順
 * 3. 予算内から、1位との点差 SCORE_MARGIN 以内を最大4個
 * 4. 予算内が0件なら、予算外から安い順に最大2個（「予算を超えます」の札）
 * 予算「安め」：3 の代わりに cheapHalf（安いほう半分に絞り、安さの点を足して並べる・最低2件）
 * 5. 条件で0件なら、どの答えを「特にない」にすると何件出るか（blockers）
 */
export function recommend(logic: CategoryLogic, products: Product[], answers: Answers): Outcome {
  const picks = chosen(logic, answers);
  const budgetPick = picks.find(({ q }) => q.kind === 'budget');
  const budget = budgetPick?.o.budget ?? null;
  const isCheap = !!budgetPick?.o.cheap;
  const withAddons = picks.some(({ o }) => o.withAddons);
  const pool = products.filter((p) => p.cat === logic.id && (withAddons || p.role === 'main'));
  const cond = picks.filter(({ q }) => q.kind !== 'budget');
  const cands = pool.filter((p) => passes(p, cond));

  if (cands.length === 0) {
    const blockers: Blocker[] = [];
    for (const c of cond) {
      if (!c.o.need) continue;
      const rest = cond.filter((x) => x !== c);
      const n = pool.filter((p) => passes(p, rest)).length;
      if (n > 0) blockers.push({ qid: c.q.id, ask: c.q.short, label: c.o.label, count: n });
    }
    return { picks: [], budgetRelaxed: false, budget, cheap: null, blockers };
  }

  const scored = cands.map((p) => ({
    p,
    score: cond.reduce((s, { o }) => s + (o.score ? o.score(p) : 0), 0),
  }));
  const ch = isCheap ? cheapHalf(scored) : null;
  const reasonsOf = (p: Product, over: number) => {
    const rs: string[] = [];
    for (const { o } of cond) {
      const w = o.why?.(p);
      if (w && !rs.some((r) => r.includes(w) || w.includes(r))) rs.push(w);
    }
    if (budget !== null && over === 0) rs.push(`ご予算（${yen(budget)}まで）の範囲内`);
    if (ch) {
      const r = ch.rankOf(p);
      rs.push(cands.length === 1 ? '安め：条件に合うのはこの1件' : r === 1 ? `安め：条件に合う${cands.length}件の中でいちばん安い` : `安め：条件に合う${cands.length}件の中で安いほうから${r}番目`);
    }
    if (rs.length === 0) rs.push(p.short);
    return rs;
  };

  const within = budget === null ? scored : scored.filter((x) => x.p.price <= budget);
  let chosenList: { p: Product; score: number }[];
  let relaxed = false;
  if (ch) {
    const adj = ch.kept.map((x) => ({ p: x.p, score: x.score + ch.bonus(x.p) })).sort(rank);
    const top = adj[0].score;
    const near = adj.filter((x) => x.score >= top - SCORE_MARGIN);
    chosenList = (near.length >= CHEAP_MIN ? near : adj.slice(0, CHEAP_MIN)).slice(0, MAX_PICKS);
  } else if (within.length > 0) {
    within.sort(rank);
    const top = within[0].score;
    chosenList = within.filter((x) => x.score >= top - SCORE_MARGIN).slice(0, MAX_PICKS);
  } else {
    relaxed = true;
    // 予算を超える候補：点数の高いもののうち、予算に近い（安い）順
    const best = Math.max(...scored.map((x) => x.score));
    chosenList = scored
      .filter((x) => x.score >= best - SCORE_MARGIN)
      .sort((a, b) => a.p.price - b.p.price || rank(a, b))
      .slice(0, MAX_OVER);
  }
  const out: Pick[] = chosenList.map((x) => {
    const over = budget !== null && x.p.price > budget ? x.p.price - budget : 0;
    return { p: x.p, score: x.score, reasons: reasonsOf(x.p, over), overBudget: over, diffs: [] };
  });
  for (let i = 1; i < out.length; i++) out[i].diffs = diffsFromTop(out[i].p, out[0].p);
  return { picks: out, budgetRelaxed: relaxed, budget, cheap: ch ? { of: cands.length, kept: ch.kept.length } : null, blockers: [] };
}

/** 比較画面：各行で「この中でいちばん良い」商品の id（数値の行だけ。全員同じなら無し） */
export function bestInRows(items: Product[]): Record<string, string[]> {
  const res: Record<string, string[]> = {};
  if (items.length < 2) return res;
  const keys = items[0].rows.map((r) => r.k);
  for (const k of keys) {
    const vals = items.map((p) => ({ id: p.id, r: p.rows.find((r) => r.k === k) }));
    const nums = vals.filter((v) => v.r?.n !== undefined && v.r.b);
    if (nums.length < 2) continue;
    const dir = nums[0].r!.b!;
    const best = dir === 'max' ? Math.max(...nums.map((v) => v.r!.n!)) : Math.min(...nums.map((v) => v.r!.n!));
    const ids = nums.filter((v) => v.r!.n === best).map((v) => v.id);
    if (ids.length < nums.length) res[k] = ids;
  }
  const prices = items.map((p) => p.price);
  const minP = Math.min(...prices);
  if (prices.some((x) => x !== minP)) res['価格'] = items.filter((p) => p.price === minP).map((p) => p.id);
  return res;
}

/** 比較画面の「比べた中で」の一言（最安・最軽量など） */
export function superlatives(items: Product[]): Record<string, string[]> {
  const best = bestInRows(items);
  const out: Record<string, string[]> = {};
  const word = (k: string, p: Product) => {
    const r = p.rows.find((x) => x.k === k);
    if (k === '価格') return 'いちばん安い';
    if (k === '重さ') return 'いちばん軽い';
    if (r?.b === 'min') return `${k}がいちばん小さい`;
    return `${k}がいちばん${k === '再生時間' || k === '掃除時間' ? '長い' : k === '明るさ' ? '明るい' : '大きい'}`;
  };
  for (const [k, ids] of Object.entries(best)) {
    for (const id of ids) {
      const p = items.find((x) => x.id === id)!;
      (out[id] ??= []).push(word(k, p));
    }
  }
  return out;
}
