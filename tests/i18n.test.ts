import { describe, expect, it } from 'vitest';
import { LOCALES } from '../src/i18n/locales.ts';
import { JA_PACK, loadPack, loadParts } from '../src/i18n/packs.ts';
import { ja } from '../src/i18n/ja/ui.ts';
import { catalog, catalogStrings, dynamicStrings } from '../scripts/i18n-strings.ts';
import { filterSort, countByCat, LIST_DEFAULT } from '../src/logic/list.ts';

const JP = /[ぁ-んァ-ヶ一-龠々〜「」（）、。・：＋／]/;
const { byCat, common } = catalogStrings();
const { dyn, labels } = dynamicStrings();
const ALL = [...new Set([...common, ...labels, ...dyn, ...Object.values(byCat).flatMap((s) => [...s])])];

describe('英語：お客さんの目に入る文がすべて訳されている', async () => {
  const missing = new Set<string>();
  const en = await loadPack('en', missing);
  const pairs = ALL.map((s) => [s, en.tx(s)] as const);

  it(`未訳0（対象 ${ALL.length} 文：商品データ・理由文・1位との違い・答えチップ）`, () => {
    expect([...missing]).toEqual([]);
  });
  it('訳に日本語の文字が残っていない', () => {
    expect(pairs.filter(([, e]) => JP.test(e)).map(([j, e]) => `${j} => ${e}`)).toEqual([]);
  });
  it('数値は原文のまま（原文の数字が訳にすべて入っている）', () => {
    const nums = (s: string) => (s.match(/\d+(?:[.,]\d+)*/g) ?? []).map((x) => x.replace(/,/g, ''));
    // 英語で単語にした数（one, two…）と月名は数字に直して比べる
    const WORDS: Record<string, string> = { one: '1', once: '1', two: '2', both: '2', three: '3', four: '4', jan: '1', feb: '2', mar: '3', apr: '4', may: '5', jun: '6', jul: '7', july: '7', aug: '8', sep: '9', september: '9', oct: '10', nov: '11', dec: '12' };
    const enNums = (s: string) => [...nums(s), ...(s.toLowerCase().match(/[a-z]+/g) ?? []).map((w) => WORDS[w]).filter(Boolean)];
    // 訳で書き方が変わる数（例外として理由を書いて許す）
    const OK: Record<string, string> = {
      '1万円台前半のNC・LDAC（Space One）': '「1万円台」→「just over ¥10,000」',
      '10万円以下で水拭きまで（Omni C28）': '「10万円」→「¥100,000」',
      '安め：条件に合うのはこの1件': '「この1件」→「the only item」',
      '1ポートは最大100W': '「1ポート」→「per port」',
      '合計最大200W（1ポート最大100W）': '「1ポート」→「per port」',
      '合計最大250W（1ポート最大140W）': '「1ポート」→「per port」',
    };
    const bad = pairs.filter(([j, e]) => !OK[j] && nums(j).some((n) => !enNums(e).includes(n))).map(([j, e]) => `${j} => ${e}`);
    expect(bad).toEqual([]);
  });
  it('型番・規格名（英字の語）は原文のまま', () => {
    const words = (s: string) => s.match(/[A-Za-z][A-Za-z0-9.+\-/]*[A-Za-z0-9+]|[A-Za-z]/g) ?? [];
    // 英語の文にすると言い方が変わる略語（ON/OFF/OK は普通の語、PC はノートPC＝laptop、NC は noise cancelling と書くことがある）
    const SAME: Record<string, RegExp> = { ON: /on/i, OFF: /off/i, OK: /./, PC: /PC|laptop/i, NC: /NC|noise cancel/i, OS: /OS|runs/i };
    // 原文の店内向けメモ（調査の記号）は訳で言い換えた
    const SKIP = new Set(['Anker Japan公式ストアに無い（materials 調査で not_found）']);
    const has = (e: string, w: string) => e.includes(w) || (SAME[w]?.test(e) ?? false) || (/^(AC|USB-[AC])\d$/.test(w) && e.includes(`${w.slice(0, -1)} ×${w.slice(-1)}`));
    const bad = pairs.filter(([j, e]) => !SKIP.has(j) && words(j).some((w) => !has(e, w))).map(([j, e]) => `${j} => ${e}`);
    expect(bad).toEqual([]);
  });
  it('辞書のファイル同士で、同じ原文に違う訳が付いていない', async () => {
    const { mergeDicts } = await import('../src/i18n/translate.ts');
    const files = import.meta.glob<Record<string, string>>('../src/i18n/en/data/*.json', { import: 'default', eager: true });
    const conflicts: string[] = [];
    mergeDicts(Object.values(files), conflicts);
    expect(conflicts).toEqual([]);
  });
  it('商品名は文の辞書（tx）に通さない（商品名は names.json の pn で出す）', async () => {
    const { readFileSync, readdirSync } = await import('node:fs');
    const dir = new URL('../src/', import.meta.url);
    const files = ['App.tsx', ...readdirSync(new URL('screens/', dir)).map((f) => `screens/${f}`), ...readdirSync(new URL('components/', dir)).map((f) => `components/${f}`)].filter((f) => f.endsWith('.tsx'));
    const src = Object.fromEntries(files.map((f) => [f, readFileSync(new URL(f, dir), 'utf8')]));
    expect(files.filter((f) => /tx\((p|a|x|item|top)\.name\)/.test(src[f]))).toEqual([]);
    // お客さんの画面で、商品名を pn を通さずにそのまま出している所が無い（写真の alt・見出し・読み上げ名・一緒に案内）
    const raw = files.filter((f) => !f.includes('Home') && !f.includes('Wizard')).flatMap((f) => (src[f].match(/[^(]\b(p|a|item|top)\.name\b/g) ?? []).map((m) => `${f}: ${m}`));
    expect(raw).toEqual([]);
    expect(catalog.products.length).toBe(127);
  });
});

describe('英語：商品名', async () => {
  const en = await loadPack('en');
  const names = (await import('../src/i18n/en/names.json')).default as Record<string, string>;
  const withJp = catalog.products.filter((p) => JP.test(p.name) || /[^\x00-\x7f]/.test(p.name));
  it(`日本語が入る商品名（${withJp.length}点）はすべて英語名がある・英語名に日本語が無い`, () => {
    expect(withJp.length).toBe(36);
    expect(withJp.filter((p) => en.pn(p.name) === p.name).map((p) => p.name)).toEqual([]);
    // 全角かっこ・記号も含めて、英語表示の商品名は ASCII だけ
    expect(catalog.products.map((p) => en.pn(p.name)).filter((n) => /[^\x00-\x7f]/.test(n))).toEqual([]);
  });
  it('日本語の入らない商品名はそのまま（辞書に余計な名前が無い・カタログに無い名前が無い）', () => {
    const all = new Set(catalog.products.map((p) => p.name));
    expect(Object.keys(names).filter((k) => !all.has(k))).toEqual([]);
    expect(Object.keys(names).filter((k) => !/[^\x00-\x7f]/.test(k))).toEqual([]);
    for (const p of catalog.products) if (!withJp.includes(p)) expect(en.pn(p.name)).toBe(p.name);
  });
  it('型番・数字・規格は原文の名前から変えていない（公式英語名で書き方が違うものは理由つきで許す）', () => {
    // 公式の英語名での書き方：20000mAh → 20K など（同じ容量）。Nano ll → Nano II（公式名の表記。原文は小文字のエル）
    const ALIAS: Record<string, string> = { '20000mAh': '20K', '10000mAh': '10K', '25000mAh': '25K', ll: 'II' };
    // 公式の英語名に入っていない語（名前から落ちるだけで、仕様は変えていない）
    const DROP: Record<string, string[]> = {
      'Anker Power Bank (10000mAh, Fusion, Built-In USB-C ケーブル)': ['USB-C'],
      'Anker Nano Power Strip (10-in-1, 70W, クランプ式)': ['Nano', '10-in-1'],
      'Anker Nano Charging Station (7-in-1, 100W, 巻取り式 USB-Cケーブル)': ['USB-C'],
      'Anker Charger (140W, 4 Ports) with USB-C & USB-C ケーブル': ['Ports'],
      'Anker Power Bank (25000mAh, Built-In & 巻取り式USB-Cケーブル)': ['USB-C'],
    };
    const toks = (s: string) => s.match(/[A-Za-z0-9][A-Za-z0-9.+\-]*/g) ?? [];
    const bad = withJp.flatMap((p) => {
      const e = en.pn(p.name);
      return toks(p.name).filter((w) => !e.includes(w) && !(ALIAS[w] && e.includes(ALIAS[w])) && !(DROP[p.name] ?? []).includes(w)).map((w) => `${p.name} => ${e}（${w}）`);
    });
    expect(bad).toEqual([]);
  });
  it('日本語表示の商品名は今のまま', () => {
    for (const p of catalog.products) expect(JA_PACK.pn(p.name)).toBe(p.name);
  });
  it('英語表示の一覧は、英語の商品名でも日本語の商品名でも探せる', () => {
    const extra = (p: { name: string; short: string }, c?: { name: string }) => `${en.pn(p.name)} ${en.tx(p.short)} ${c ? en.tx(c.name) : ''}`;
    for (const p of withJp) {
      expect(filterSort(catalog, { ...LIST_DEFAULT, q: en.pn(p.name) }, extra).some((x) => x.id === p.id), en.pn(p.name)).toBe(true);
      expect(filterSort(catalog, { ...LIST_DEFAULT, q: p.name }, extra).some((x) => x.id === p.id), p.name).toBe(true);
    }
    expect(filterSort(catalog, { ...LIST_DEFAULT, q: 'laminator' }, extra).map((p) => p.id)).toContain('b43');
  });
});

describe('画面の文言', () => {
  it('日本語は訳さない（元の接客ナビと同じ文）', () => {
    for (const s of ALL.slice(0, 200)) expect(JA_PACK.tx(s)).toBe(s);
    expect(JA_PACK.t).toBe(ja);
  });
  it('全言語に画面の文言がそろっていて、日本語以外に日本語の文字が無い', async () => {
    for (const l of LOCALES) {
      const parts = await loadParts(l.id);
      if (l.id === 'ja') { expect(parts).toBeNull(); continue; }
      expect(parts, l.id).not.toBeNull();
      const t = parts!.t;
      expect(Object.keys(t).sort()).toEqual(Object.keys(ja).sort());
      for (const [k, v] of Object.entries(t)) {
        const out = typeof v === 'function' ? String((v as (...a: unknown[]) => unknown)('2026-12-10', '2026-12-10', '2026-12-10')) : String(v);
        expect(JP.test(out), `${l.id}.${k}: ${out}`).toBe(false);
      }
    }
  });
  it('英語の日付・件数', async () => {
    const { t } = await loadPack('en');
    expect(t.outOfStock('2026-12-10')).toBe('Out of stock at the official store (as of Dec 10)');
    expect(t.selectMany(3)).toBe('Compare 3');
    expect(t.countUnit(1)).toBe(' item');
    expect(t.bandRange('¥5,000', '¥9,999')).toBe('¥5,000–¥9,999');
  });
});

describe('一覧の検索（英語表示）', async () => {
  const en = await loadPack('en');
  const extra = (p: { short: string }, c?: { name: string }) => `${en.tx(p.short)} ${c ? en.tx(c.name) : ''}`;
  it('英語のカテゴリ名・説明でも探せる', () => {
    const r = filterSort(catalog, { ...LIST_DEFAULT, q: 'power bank' }, extra);
    expect(r.length).toBeGreaterThan(0);
    expect(r.every((p) => p.cat === 'battery' || /power bank/i.test(en.tx(p.short)))).toBe(true);
    expect(filterSort(catalog, { ...LIST_DEFAULT, q: 'robot vacuums' }, extra).every((p) => p.cat === 'vacuum')).toBe(true);
  });
  it('日本語の語・商品名でも引き続き探せる（英語表示でも）', () => {
    expect(filterSort(catalog, { ...LIST_DEFAULT, q: '充電器' }, extra).length).toBe(filterSort(catalog, { ...LIST_DEFAULT, q: '充電器' }).length);
    for (const p of catalog.products) expect(filterSort(catalog, { ...LIST_DEFAULT, q: p.name }, extra).some((x) => x.id === p.id), p.name).toBe(true);
  });
  it('チップの件数と結果の件数が合う', () => {
    const counts = countByCat(catalog, 'wireless', extra);
    const total = Object.values(counts).reduce((a, b) => a + b, 0);
    expect(filterSort(catalog, { ...LIST_DEFAULT, q: 'wireless' }, extra).length).toBe(total);
  });
});

describe('一覧から選んで比べる（英語表示でも使える。2026-12-12 統合）', async () => {
  const en = await loadPack('en');
  it('お客さんの画面のソースに、日本語の文がじかに書かれていない（文言はすべて ui.ts 経由）', async () => {
    const { readFileSync, readdirSync } = await import('node:fs');
    const dir = new URL('../src/', import.meta.url);
    const files = ['App.tsx', ...readdirSync(new URL('screens/', dir)).map((f) => `screens/${f}`), ...readdirSync(new URL('components/', dir)).map((f) => `components/${f}`)]
      .filter((f) => f.endsWith('.tsx') && !/Home|Wizard|Status/.test(f)); // ホーム・質問はスタッフの画面（日本語のみ）。Status は読み込み中・エラー
    // データの値と照らし合わせるための日本語（画面には出さない・出す時は訳を通す）だけは許す
    const DATA_KEYS = new Set(['記載なし', '価格', 'いちばん安い', '予約販売']);
    const found: string[] = [];
    for (const f of files) {
      let code = readFileSync(new URL(f, dir), 'utf8').replace(/\/\*[\s\S]*?\*\//g, '').replace(/\{\/\*[\s\S]*?\*\/\}/g, '').replace(/(^|[^:'"`])\/\/.*$/gm, '$1');
      for (const m of code.match(/'[^'\n]*'|`[^`]*`|>[^<>{}\n]+</g) ?? []) {
        const body = m.replace(/^['`>]|['`<]$/g, '');
        // TopBar の既定の「戻る」「カテゴリ選択に戻る」はスタッフの画面用（お客さんの画面はすべて backLabel/homeLabel を渡す）
        if (f === 'components/TopBar.tsx' && (body === ja.back || body === ja.toHome)) continue;
        if (JP.test(body) && !DATA_KEYS.has(body)) found.push(`${f}: ${body}`);
      }
    }
    expect(found).toEqual([]);
  });
  it('選んで比べるまわりの英語の文言（実際の値で）に日本語が無い', () => {
    const cats = catalog.cats.map((c) => en.tx(c.name));
    const outs = [
      ...cats.flatMap((c) => [en.t.compareWithOthers(c), en.t.pickCompareTitle(c, 3), en.t.trayCat(c), en.t.pickNarrowed(c), en.t.pickBlockedCat(c, cats[0])]),
      en.t.repick(4), en.t.pickMissing, en.t.backToListPick, en.t.backToListRepick, en.t.pickHint(2, 4), en.t.pickBlockedMax(4),
      en.t.trayLabel, en.t.traySelected, en.t.trayNeedMore, en.t.trayReady, en.t.trayClear, en.t.compareBox, en.t.selectMany(3),
      en.t.legend, en.t.legendScroll, en.t.tableLabel,
      ...catalog.products.map((p) => en.t.pickLabel(en.pn(p.name))),
    ];
    expect(outs.filter((s) => JP.test(s))).toEqual([]);
  });
  it('日本語表示の選んで比べるの文は、元の接客ナビと同じ', () => {
    expect(ja.compareWithOthers('充電器')).toBe('この商品をほかの充電器と比べる');
    expect(ja.repick(4)).toBe('比べる商品を選び直す（4つ選択中）');
    expect(ja.pickCompareTitle('充電器', 3)).toBe('充電器 3件を比べる');
    expect(ja.pickHint(2, 4)).toBe('左の□で2〜4個選ぶと、良い点・気になる点・スペックを並べて比べられます（同じカテゴリどうし）。');
    expect(ja.pickBlockedCat('イヤホン', '充電器')).toBe('イヤホンは選べません。比べられるのは充電器どうしです（「解除」で選び直せます）');
    expect(ja.pickBlockedMax(4)).toBe('比べられるのは4つまでです。どれかを外してから選んでください');
    expect(ja.legend + ja.legendScroll).toBe('＝比べた中でいちばん良い値。横にスクロールできます。');
    expect(ja.selectMany(3)).toBe('3件を比べる');
  });
});
