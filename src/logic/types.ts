/** catalog.json（recommend/scripts/build_catalog.py が作る）の形 */
export interface Row { k: string; v: string; n?: number; b?: 'max' | 'min' }
export interface Variant { t: string; p: number; ok: boolean }
export interface Product {
  id: string;
  cat: string;
  role: 'main' | 'addon';
  /** 公式名の先頭にあった【】の札（予約販売・アップグレード版） */
  tag: string | null;
  name: string;
  short: string;
  url: string;
  img: string | null;
  price: number;
  priceMax: number;
  variants: Variant[];
  inStock: boolean;
  /** 判定用の属性（recommend/knowledge/*.py）。記載の無い属性は入っていない */
  a: Record<string, string | number | boolean | null | undefined>;
  pros: string[];
  cons: string[];
  checks: string[];
  addons: string[];
  rows: Row[];
  feats: string[];
  specNote: string;
}
export interface Category { id: string; name: string; icon: string; sub: string; count: number; min: number; max: number }
export interface Catalog {
  meta: { checked: string; source: string; count: number; excluded: { id: string; name: string; reason: string }[] };
  cats: Category[];
  products: Product[];
}

/** 回答：質問 id → 選択肢 id */
export type Answers = Record<string, string>;

export interface Option {
  id: string;
  label: string;
  sub?: string;
  /** 必須条件。false の商品は候補から外す */
  need?: (p: Product) => boolean;
  /** 好み。点数を足す（マイナスもあり） */
  score?: (p: Product) => number;
  /** おすすめ理由の1文（その商品に当てはまる時だけ返す）。スペックに書いてあることだけ */
  why?: (p: Product) => string | null | undefined;
  /** 予算の質問：上限（円）。null＝気にしない（予算で絞らない） */
  budget?: number | null;
  /** 予算の質問「安め」：条件に合う候補の中で価格の安いほう（下位半分）から、安さに重みを付けて出す */
  cheap?: boolean;
  /** 付属品・周辺機器も候補に入れる */
  withAddons?: boolean;
}
export interface Question {
  id: string;
  /** スタッフがそのまま読める問いかけ */
  ask: string;
  /** 結果画面のチップに出す短い名前 */
  short: string;
  hint?: string;
  kind?: 'budget';
  options: Option[];
  /** 「わからない・特にない」を自動で足さない */
  noAny?: boolean;
  showIf?: (a: Answers) => boolean;
}
export interface CategoryLogic { id: string; questions: Question[] }

export interface Pick {
  p: Product;
  score: number;
  reasons: string[];
  overBudget: number; // 予算を超える額（0＝予算内）
  diffs: string[]; // 1位との違い（2位以下）
}
export interface Blocker { qid: string; ask: string; label: string; count: number }
export interface Outcome {
  picks: Pick[];
  /** 予算内が0件で、予算外から出している */
  budgetRelaxed: boolean;
  budget: number | null;
  /** 予算「安め」の時：条件に合った件数と、そこから残した安いほうの件数。それ以外は null */
  cheap: { of: number; kept: number } | null;
  /** 0件の時：どの答えを変えると何件出るか */
  blockers: Blocker[];
}
