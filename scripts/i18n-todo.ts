// まだ訳の無い文を、言語ごと・グループごとに出す（翻訳の続きをやる時に使う）。
// 使い方: node scripts/i18n-todo.ts en            … 件数だけ
//         node scripts/i18n-todo.ts en charger    … そのグループの未訳の文（JSON）
// グループ: common / labels / dynamic / 各カテゴリid
import { readFileSync, readdirSync, existsSync } from 'node:fs';
import { makeTx, mergeDicts, type Dict, type Rule } from '../src/i18n/translate.ts';
import { catalogStrings, dynamicStrings } from './i18n-strings.ts';

export async function txFor(lang: string, missing: Set<string>) {
  const dir = new URL(`../src/i18n/${lang}/data/`, import.meta.url);
  const files = existsSync(dir) ? readdirSync(dir).filter((f) => f.endsWith('.json')).sort() : [];
  const conflicts: string[] = [];
  const dict = mergeDicts(files.map((f) => JSON.parse(readFileSync(new URL(f, dir), 'utf8')) as Dict), conflicts);
  const rules: Rule[] = (await import(`../src/i18n/${lang}/phrases.ts`)).default;
  return { tx: makeTx(dict, rules, missing), dict, conflicts };
}

if (import.meta.url === `file://${process.argv[1]}`) {
  const [lang = 'en', group] = process.argv.slice(2);
  const { byCat, common } = catalogStrings();
  const { dyn, labels } = dynamicStrings();
  const groups: Record<string, Set<string>> = { common, labels, dynamic: dyn, ...byCat };
  const report: Record<string, string[]> = {};
  for (const [g, set] of Object.entries(groups)) {
    const missing = new Set<string>();
    const { tx } = await txFor(lang, missing);
    for (const s of set) tx(s);
    report[g] = [...missing];
  }
  const { conflicts } = await txFor(lang, new Set());
  if (group) console.log(JSON.stringify(report[group], null, 1));
  else {
    for (const [g, v] of Object.entries(report)) console.log(`${g.padEnd(11)} ${v.length}`);
    console.log(`conflicts   ${conflicts.length}`, conflicts.slice(0, 5));
    // 商品名：日本語（ASCII以外）が入る名前で、names.json に英語名が無いもの
    const nf = new URL(`../src/i18n/${lang}/names.json`, import.meta.url);
    const names: Dict = existsSync(nf) ? JSON.parse(readFileSync(nf, 'utf8')) : {};
    const cat = JSON.parse(readFileSync(new URL('../public/data/catalog.json', import.meta.url), 'utf8')) as { products: { name: string }[] };
    const noName = cat.products.map((p) => p.name).filter((n) => /[^\x00-\x7f]/.test(n) && !names[n]);
    console.log(`names       ${noName.length}`, noName.slice(0, 5));
  }
}
