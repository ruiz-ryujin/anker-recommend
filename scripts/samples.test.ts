// 代表的な場面のおすすめを一覧にする（目視確認用。SAMPLES=1 の時だけ出力）
import { it } from 'vitest';
import { readFileSync, writeFileSync } from 'node:fs';
import type { Catalog } from '../src/logic/types.ts';
import { LOGIC } from '../src/logic/categories.ts';
import { recommend, yen } from '../src/logic/engine.ts';
const P = (JSON.parse(readFileSync(new URL('../public/data/catalog.json', import.meta.url), 'utf8')) as Catalog).products;
const S: [string, string, Record<string, string>][] = [
  ['charger', 'スマホ1台・持ち歩き・予算3千', { what: 'phone', where: 'carry', cable: 'any', budget: '3000' }],
  ['charger', 'スマホ＋タブ・家・USB-Aも・5千', { what: 'multi', where: 'home', cable: 'a', budget: '5000' }],
  ['charger', 'ノートPC・持ち歩き・ケーブルほしい・1万', { what: 'laptop', where: 'carry', cable: 'want', budget: '10000' }],
  ['charger', '4台以上を机で・決めていない', { what: 'many', where: 'home', cable: 'any', budget: 'none' }],
  ['charger', '海外・スマホ・3千（予算超え）', { what: 'phone', where: 'abroad', cable: 'any', budget: '3000' }],
  ['battery', 'USB-C・2回・ケーブル不要・5千', { what: 'c', cap: '2', style: 'nocable', budget: '5000' }],
  ['battery', 'iPhone・2回・マグネット・決めてない', { what: 'c', cap: '2', style: 'magnet', budget: 'none' }],
  ['battery', 'ノートPC・4回・決めてない', { what: 'laptop', cap: '4', style: 'any', budget: 'none' }],
  ['wireless', '3台・旅行・速さ', { n: '3', where: 'travel', prio: 'fast', budget: 'none' }],
  ['wireless', 'スマホ・机・安く・3千', { n: '1', where: 'desk', prio: 'cheap', budget: '3000' }],
  ['desk', 'タップ・机・PCも・1万', { goal: 'outlet', place: 'top', usb: 'laptop', budget: '10000' }],
  ['earbuds', '通勤・静かさ・1.5万', { use: 'commute', prio: 'quiet', budget: '15000' }],
  ['earbuds', '運動・特になし・1万', { use: 'sport', fit: 'any', prio: 'any', budget: '10000' }],
  ['earbuds', '会議・電池・決めてない', { use: 'call', fit: 'in', prio: 'battery', budget: 'none' }],
  ['earbuds', 'ながら・挟む・決めてない', { use: 'aware', form: 'cuff', prio: 'any', budget: 'none' }],
  ['headphones', '移動・静かさ・2万', { use: 'move', prio: 'quiet', budget: '20000' }],
  ['speaker', 'キャンプ・電池・1万', { where: 'out', prio: 'long', budget: '10000' }],
  ['projector', 'リビング・明るい・特に・決めてない', { where: 'living', room: 'bright', res: 'any', budget: 'none' }],
  ['projector', 'キャンプ・暗い・FHD・15万', { where: 'camp', room: 'dark', res: 'fhd', budget: '150000' }],
  ['power', '停電・置きっぱなし・増やしたい', { use: 'outage', carry: 'stay', expand: 'yes', budget: 'none' }],
  ['vacuum', '水拭き・ラグ・手入れ・決めてない', { mop: 'yes', floor: 'rug', prio: 'care', budget: 'none' }],
  ['vacuum', '水拭き・段差・特に・13万', { mop: 'yes', floor: 'step', prio: 'any', budget: '130000' }],
  ['camera', '屋内・追う・コンセント・1万', { place: 'in', want: 'track', power: 'wired', budget: '10000' }],
  ['camera', '屋外・ライト・ソーラー・決めてない', { place: 'out', want: 'light', power: 'solar', budget: 'none' }],
  ['tracker', 'Android・財布', { os: 'android', form: 'card', batt: 'any' }],
];
it('samples', () => {
  if (!process.env.SAMPLES) return;
  const lines: string[] = [];
  for (const [c, label, a] of S) {
    const r = recommend(LOGIC[c], P, a);
    lines.push(`■ ${c}｜${label}${r.budgetRelaxed ? '（予算内なし→予算外）' : ''}`);
    for (const [i, x] of r.picks.entries()) lines.push(`  ${i + 1}. ${x.p.name} ${yen(x.p.price)} [${x.score}点${x.p.inStock ? '' : '・在庫なし'}${x.overBudget ? `・+${yen(x.overBudget)}` : ''}] ${x.reasons.join(' / ')}${x.diffs.length ? ' ｜違い: ' + x.diffs.join(' / ') : ''}`);
    if (!r.picks.length) lines.push(`  0件 → ${r.blockers.map((b) => `${b.ask}「${b.label}」をやめると${b.count}件`).join(' / ')}`);
  }
  writeFileSync(new URL('../../recommend/samples.txt', import.meta.url), lines.join('\n') + '\n');
});
