import type { Rule } from '../translate.ts';

/**
 * 作られる文（数字が入る文）の英訳の型。辞書（data/*.json）に無い文だけがここに来る。
 * 元の文は src/logic/categories.ts の why（おすすめの理由）と src/logic/engine.ts（1位との違い・比べた中で）。
 * 数値・単位・型番は原文の文字をそのまま差し込む（換算・丸めはしない）。
 */

const cap = (s: string) => s.charAt(0).toUpperCase() + s.slice(1);
/** 文の途中に入れる時は先頭を小文字に（「USB」「Approx.」のような略語・大文字続きはそのまま） */
const lc = (s: string) => (/^[A-Z][a-z]/.test(s) && !/^Approx\./.test(s) ? s.charAt(0).toLowerCase() + s.slice(1) : s);
const ord = (n: number) => `${n}${n % 100 >= 11 && n % 100 <= 13 ? 'th' : ['th', 'st', 'nd', 'rd'][n % 10] ?? 'th'}`;
const items = (n: string) => `${n} ${n === '1' ? 'item' : 'items'}`;

/** 数値の値（engine.ts の numText が作る形・属性の値）。文の途中に入るので小文字で始める */
const VALUES: [RegExp, (m: RegExpMatchArray) => string][] = [
  [/^約([\d.,]+)(g|kg|mm)$/, (m) => `approx. ${m[1]}${m[2]}`],
  [/^([\d.,]+)(mAh|Wh|W|Pa|mm)$/, (m) => `${m[1]}${m[2]}`],
  [/^単ポート最大([\d.,]+)W$/, (m) => `up to ${m[1]}W (single port)`],
  [/^最大([\d.,]+)W$/, (m) => `up to ${m[1]}W`],
  [/^ケース込み([\d.,]+)時間$/, (m) => `${m[1]} hrs with case`],
  [/^NC ONで([\d.,]+)時間$/, (m) => `${m[1]} hrs with NC on`],
  [/^([\d.,]+)時間$/, (m) => `${m[1]} hrs`],
  [/^([\d.,]+)ポート$/, (m) => `${m[1]} ${m[1] === '1' ? 'port' : 'ports'}`],
  [/^([\d.,]+)台$/, (m) => `${m[1]} ${m[1] === '1' ? 'device' : 'devices'}`],
  [/^([\d.,]+)ANSIルーメン$/, (m) => `${m[1]} ANSI lumens`],
  [/^([\d.,]+)分$/, (m) => `${m[1]} min`],
];
function val(v: string): string | null {
  for (const [re, fn] of VALUES) { const m = v.match(re); if (m) return fn(m); }
  return null;
}

/** 「1位より○○」の形容詞 */
const ADJ: Record<string, string> = {
  軽い: 'lighter', 重い: 'heavier', 長い: 'longer', 短い: 'shorter', 明るい: 'brighter', 暗い: 'dimmer',
  多い: 'more', 少ない: 'fewer', 高い: 'higher', 低い: 'lower', 大きい: 'higher', 小さい: 'lower',
};

const rules: Rule[] = [
  // ---- 1位との違い（engine.ts diffsFromTop）----
  [/^1位より(¥[\d,]+)安い$/, (m) => `${m[1]} cheaper than #1`],
  [/^1位より(¥[\d,]+)高い$/, (m) => `${m[1]} more than #1`],
  [/^(.+?) (.+)（1位より(.+?)）$/, (m, tx) => `${tx(m[1])} ${val(m[2]) ?? tx(m[2])} (${ADJ[m[3]] ?? tx(m[3])} than #1)`],
  // ---- 比べた中で（engine.ts superlatives）。行の名前ごとの言い方は data/dynamic.json、無ければ一般形 ----
  [/^(.+)がいちばん(大きい|小さい|長い|明るい)$/, (m, tx) => `${m[2] === '小さい' ? 'Lowest' : m[2] === '長い' ? 'Longest' : m[2] === '明るい' ? 'Brightest' : 'Highest'} ${tx(m[1]).toLowerCase()}`],
  // ---- 予算 ----
  [/^(¥[\d,]+)まで$/, (m) => `Up to ${m[1]}`],
  [/^ご予算（(¥[\d,]+)まで）の範囲内$/, (m) => `Within your budget (up to ${m[1]})`],
  [/^安め：条件に合う(\d+)件の中でいちばん安い$/, (m) => `Budget-friendly: the cheapest of ${items(m[1])} that match`],
  [/^安め：条件に合う(\d+)件の中で安いほうから(\d+)番目$/, (m) => `Budget-friendly: ${ord(Number(m[2]))} cheapest of ${items(m[1])} that match`],
  // ---- おすすめの理由（categories.ts の why）----
  [/^スマホ1台にちょうどいい最大([\d.]+)W$/, (m) => `Up to ${m[1]}W — just right for one phone`],
  [/^(\d+)ポートで同時に充電できる$/, (m) => `${m[1]} ports to charge devices at the same time`],
  [/^単ポート最大([\d.]+)WでノートPCにも$/, (m) => `Up to ${m[1]}W from a single port — enough for laptops`],
  [/^単ポート最大([\d.]+)Wで高出力のノートPCにも$/, (m) => `Up to ${m[1]}W from a single port — enough for high-power laptops`],
  [/^(\d+)台同時・合計最大([\d.]+)W$/, (m) => `${m[1]} devices at once, up to ${m[2]}W total`],
  [/^USB-C最大([\d.]+)WでノートPCにも$/, (m) => `USB-C up to ${m[1]}W — enough for laptops`],
  [/^約([\d.]+)gと軽い$/, (m) => `Lightweight at approx. ${m[1]}g`],
  [/^([\d,]+)mAhの大容量$/, (m) => `Large ${m[1]}mAh capacity`],
  [/^マグネットで付けてワイヤレス最大([\d.]+)W$/, (m) => `Snaps on magnetically; wireless charging up to ${m[1]}W`],
  [/^厚さ約([\d.]+)mm$/, (m) => `Approx. ${m[1]}mm thick`],
  [/^スマホ最大([\d.]+)W（(Qi2 [\d.]+W)）で速い(・冷却付き)?$/, (m) => `Fast: up to ${m[1]}W for phones (${m[2]})${m[3] ? ', with cooling' : ''}`],
  [/^USB合計最大([\d.]+)W$/, (m) => `Up to ${m[1]}W total over USB`],
  [/^ウルトラノイズキャンセリング([\d.]+)$/, (m) => `Ultra Noise Cancelling ${m[1]}`],
  [/^ケース込み最大([\d.]+)時間$/, (m) => `Up to ${m[1]} hours with the charging case`],
  [/^最大([\d.]+)時間（NC ONで([\d.]+)時間）$/, (m) => `Up to ${m[1]} hours (${m[2]} hours with NC on)`],
  [/^最大([\d.]+)時間・(IP\w+)$/, (m) => `Up to ${m[1]} hours, ${m[2]}`],
  [/^最大([\d.]+)時間$/, (m) => `Up to ${m[1]} hours`],
  [/^防水(IP\w+)$/, (m) => `Waterproof (${m[1]})`],
  [/^防塵防水(IP\w+)$/, (m) => `Dust- and water-resistant (${m[1]})`],
  [/^耳に掛けるイヤーフック型・(IP\w+)$/, (m) => `Ear-hook design that sits over the ear, ${m[1]}`],
  [/^伸縮・角度調整できるイヤーフック付き・(IP\w+)$/, (m) => `Adjustable, extendable ear hooks, ${m[1]}`],
  [/^出力([\d.]+)W$/, (m) => `${m[1]}W output`],
  [/^最大([\d.]+)インチ$/, (m) => `Up to ${m[1]} inches`],
  [/^([\d,]+)ANSIルーメン$/, (m) => `${m[1]} ANSI lumens`],
  [/^容量([\d.,]+)Wh・定格([\d.,]+)W$/, (m) => `${m[1]}Wh capacity, ${m[2]}W rated output`],
  [/^段差を約([\d.]+)mmまで乗り越える$/, (m) => `Climbs thresholds up to approx. ${m[1]}mm`],
  [/^モップを約([\d.]+)mm持ち上げる$/, (m) => `Lifts the mop approx. ${m[1]}mm`],
  [/^吸引力([\d,]+)Pa$/, (m) => `${m[1]}Pa suction`],
  [/^バッテリー約([\d,]+)日$/, (m) => `Battery lasts approx. ${m[1]} days`],
  // 「項目：スペックの値」の形（値は辞書で訳す）
  [/^バッテリー内蔵（(.+)）$/, (m, tx) => `Built-in battery (${lc(tx(m[1]))})`],
  [/^対応機種：(.+)$/, (m, tx) => `Compatible with: ${tx(m[1])}`],
  [/^水拭き：(.+)$/, (m, tx) => `Mopping: ${tx(m[1])}`],
  [/^除菌：(.+)$/, (m, tx) => `Sanitizing: ${tx(m[1])}`],
  [/^首振り：(.+)$/, (m, tx) => `Pan & tilt: ${tx(m[1])}`],
  [/^解像度：(.+)$/, (m, tx) => `Resolution: ${tx(m[1])}`],
  [/^マイク：(.+)$/, (m, tx) => `Microphones: ${tx(m[1])}`],
  // 値だけの理由（「約825g」「10,000mAh」など）。当たらなければ null（＝訳なし）
  [/^.+$/, (m) => { const v = val(m[0]); return v ? cap(v) : null; }],
];

export default rules;
