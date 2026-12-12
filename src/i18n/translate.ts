/**
 * 日本語の文 → 表示言語の文。
 *   1. 辞書（data/*.json：日本語の原文そのまま → 訳）を完全一致で引く
 *   2. 無ければ、作られる文（おすすめの理由・1位との違いなど、数字が入る文）の型（phrases.ts）に当てる
 *   3. それでも無ければ、原文（日本語）をそのまま出す（missing に記録。テストで0件を確かめる）
 * 数値・単位・型番は原文のまま使う（型の中で数字をそのまま差し込む）。
 */
export type Dict = Record<string, string>;
export type Tx = (ja: string | null | undefined) => string;
/** 型：正規表現と、当てはまった時の訳（中の語句は tx でさらに訳せる）。null を返すと次の型へ */
export type Rule = [RegExp, (m: RegExpMatchArray, tx: Tx) => string | null];

export function makeTx(dict: Dict | null, rules: Rule[], missing?: Set<string>): Tx {
  if (!dict) return (s) => s ?? '';
  const tx: Tx = (s) => {
    if (!s) return s ?? '';
    const hit = dict[s];
    if (hit !== undefined) return hit;
    for (const [re, fn] of rules) {
      const m = s.match(re);
      const out = m && fn(m, tx);
      if (out != null) return out;
    }
    missing?.add(s);
    return s;
  };
  return tx;
}

/** 辞書のファイルを1つにまとめる（同じ原文に違う訳があったら、どちらかを返して conflicts に入れる） */
export function mergeDicts(files: Dict[], conflicts?: string[]): Dict {
  const out: Dict = {};
  for (const f of files) for (const [k, v] of Object.entries(f)) {
    if (out[k] !== undefined && out[k] !== v) conflicts?.push(k);
    out[k] = v;
  }
  return out;
}

/** 商品名：辞書にある名前だけ置き換える（無ければ元の名前のまま。日本語が入らない名前は辞書に載せない） */
export function makeNameTx(names: Dict): Tx {
  return (s) => (s ? names[s] ?? s : s ?? '');
}
