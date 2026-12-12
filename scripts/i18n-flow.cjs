// 英語表示（多言語）の確認：言語の切り替え・保持、スタッフの画面は日本語のまま、各言語のスクショ（390px）と axe、はみ出し・44px未満。　2026-12-12 統合後は一覧から選んで比べる（英語）も確認。
// 使い方: npx vite build && (. ~/workspace/anker-quiz/build/wk-env.sh; node scripts/i18n-flow.cjs)
// 出力: shots/i18n-*.png、shots/i18n-axe.json
const fs = require('fs'), path = require('path'), { spawn } = require('child_process');
const { webkit } = require('/home/hatch/workspace/anker-quiz/build/tools/node_modules/playwright');
const AXE = fs.readFileSync('/home/hatch/workspace/tools/axetest/node_modules/axe-core/axe.min.js', 'utf8');
const APP = path.resolve(__dirname, '..');
const OUT = path.join(APP, 'shots');
const PORT = 4329;
const BASE = `http://127.0.0.1:${PORT}/`;
const JP = /[ぁ-んァ-ヶ一-龠]/;
// 英語表示では商品名も英語（2026-12-12 本人指示で37点＝商品36点＋除外1点を英語名に）。日本語が残っていないかを見る時は、言語ボタンの「日本語」だけ除く
const stripNames = (t) => t.replace(/日本語/g, '');

// お客さんに見せる画面（両言語で撮る）
const SCENES = [
  ['results-charger', '#/charger/r?what=laptop&where=carry&cable=want&budget=10000'],
  ['compare-charger', '#/charger/c?what=laptop&where=carry&cable=want&budget=10000&_ids=a03,a11,a04,a16'],
  ['results-earbuds', '#/earbuds/r?use=commute&prio=quiet&budget=15000'],
  ['compare-earbuds', '#/earbuds/c?use=commute&prio=quiet&budget=15000&_ids=b17,b14,b18,b09'],
  ['results-cheap', '#/earbuds/r?use=commute&prio=quiet&budget=cheap'],
  ['results-relaxed', '#/vacuum/r?mop=yes&floor=step&prio=any&budget=130000'],
  ['results-empty', '#/earbuds/r?use=aware&form=cuff&prio=wlc&budget=none'],
  ['detail-projector', '#/projector/c?where=living&_ids=b25'],
  ['list-all', '#/list'],
  ['list-charger-asc', '#/list?cat=charger&sort=asc'],
  ['list-empty', '#/list?cat=speaker&q=100w'],
  ['list-uvprinter', '#/list?cat=uvprinter'],
  ['list-tracker', '#/list?cat=tracker'],
  ['list-battery', '#/list?cat=battery'],
  ['detail-uvprinter', '#/list/b43?cat=uvprinter'],
  ['item-detail', '#/list/b17?cat=earbuds'],
  // 一覧から選んで比べる（2026-12-12 統合）
  ['pick-list-1', '#/list?cat=charger&pick=a03'],
  ['pick-list-2', '#/list?cat=charger&pick=a03,a11'],
  ['pick-compare-2', '#/list/compare?cat=charger&pick=a03,a11'],
  ['pick-compare-4', '#/list/compare?cat=earbuds&pick=b17,b14,b18,b09'],
  ['pick-detail', '#/list/b17?cat=earbuds&pick=b14'],
];

let fails = 0;
const ok = (c, m) => { console.log(`${c ? 'OK ' : 'NG '} ${m}`); if (!c) fails++; };

async function ready(page) {
  await page.waitForFunction(() => !document.getElementById('boot'), null, { timeout: 8000 });
  await page.evaluate(() => document.fonts.ready);
  await page.evaluate(async () => { const imgs = [...document.images]; imgs.forEach((i) => { i.loading = 'eager'; }); await Promise.all(imgs.map((i) => (i.complete ? i.decode().catch(() => {}) : new Promise((r) => { i.onload = i.onerror = r; })))); });
  await page.waitForTimeout(400);
}
const mainText = (page) => page.evaluate(() => (document.querySelector('header')?.innerText ?? '') + '\n' + (document.querySelector('main')?.innerText ?? ''));

(async () => {
  fs.mkdirSync(OUT, { recursive: true });
  const srv = spawn(path.join(APP, 'node_modules/.bin/vite'), ['preview', '--port', String(PORT), '--strictPort', '--host', '127.0.0.1'], { cwd: APP, stdio: 'ignore' });
  await new Promise((r) => setTimeout(r, 2500));
  const b = await webkit.launch();
  const axeAll = {};
  try {
    // ---- 1. 切り替えと保持（390px）----
    const ctx = await b.newContext({ viewport: { width: 390, height: 844 }, deviceScaleFactor: 2, serviceWorkers: 'block' });
    const page = await ctx.newPage();
    await page.goto(BASE + SCENES[0][1], { waitUntil: 'networkidle' }); await ready(page);
    ok(await page.evaluate(() => document.documentElement.lang) === 'ja', '最初は日本語（html lang=ja）');
    const sw = page.locator('header button[lang="en"]');
    ok(await sw.count() === 1 && /English/.test(await sw.innerText()), '結果画面の上端に「English」ボタン');
    await sw.click(); await page.waitForTimeout(500);
    ok(await page.evaluate(() => document.documentElement.lang) === 'en', '押すと html lang=en');
    let t = await mainText(page);
    ok(/Why we recommend it/.test(t) && /Our picks: Chargers/.test(t), `結果画面が英語になる`);
    ok(!JP.test(stripNames(t)), `結果画面に日本語が残らない（商品名も含む）${(stripNames(t).match(/.{0,20}[ぁ-んァ-ヶ一-龠].{0,20}/g) || []).slice(0, 3).join(' | ')}`);
    await page.getByRole('button', { name: /^Compare \d$/ }).click(); await ready(page);
    t = await mainText(page);
    ok(/Pros/.test(t) && /Specifications/.test(t), '「比べる」へ進んでも英語のまま');
    await page.reload({ waitUntil: 'networkidle' }); await ready(page);
    ok(/Specifications/.test(await mainText(page)), '読み込み直しても英語のまま（端末に保存）');
    await page.locator('header button[aria-label="Back to categories"]').click(); await ready(page);
    t = await mainText(page);
    ok(/カテゴリを選んで/.test(t) && await page.evaluate(() => document.documentElement.lang) === 'ja', 'ホーム（スタッフの画面）は日本語のまま、html lang=ja');
    ok(await page.locator('header button[lang]').count() === 0, 'ホームには言語ボタンを出さない');
    await page.goto(BASE + '#/charger/q/what', { waitUntil: 'networkidle' }); await ready(page);
    ok(/何を充電されますか/.test(await mainText(page)) && await page.locator('button[lang="ja"], button[lang="en"]').count() === 0, '質問（スタッフの画面）は日本語のまま・言語ボタンなし');
    await page.goto(BASE + '#/list', { waitUntil: 'networkidle' }); await ready(page);
    t = await mainText(page);
    ok(/Product list/.test(t) && /Chargers/.test(t), '商品一覧も英語（保存した言語）');
    await page.fill('input[type="search"]', 'power bank'); await page.waitForTimeout(300);
    const n = await page.locator('main ul li a').count();
    ok(n > 0, `英語で検索できる（「power bank」${n}件）`);
    await page.locator('main ul li a').first().click(); await ready(page);
    ok(/Product details/.test(await mainText(page)), '一覧→詳細も英語');
    await page.goBack(); await ready(page);
    ok(await page.inputValue('input[type="search"]') === 'power bank', '詳細から戻ると検索語が残る');
    // 選んで比べる（英語のまま）
    await page.fill('input[type="search"]', ''); await page.waitForTimeout(300);
    const picks = page.locator('main ul li button[aria-pressed]');
    await picks.nth(0).click(); await page.waitForTimeout(300);
    t = await page.evaluate(() => document.body.innerText);
    ok(/1\/4 selected \(Chargers\)/.test(t) && /Showing Chargers only/.test(t), `1つ選ぶとトレイが英語で出て、一覧がそのカテゴリにしぼられる ${t.split('\n').filter((l) => /select|Pick|Showing/.test(l)).join(' | ')}`);
    ok(/^Compare: /.test(await picks.nth(0).getAttribute('aria-label')), '選ぶボタンの読み上げ名も英語');
    await picks.nth(1).click(); await page.waitForTimeout(300);
    t = await page.evaluate(() => document.body.innerText);
    ok(/2\/4 selected/.test(t) && /Tap “Compare”/.test(t), '2つ目でトレイが「Compare 2」に');
    ok(!JP.test(stripNames(t)), `選択中の一覧に日本語が残らない ${(stripNames(t).match(/.{0,20}[ぁ-んァ-ヶ一-龠].{0,20}/g) || []).slice(0, 3).join(' | ')}`);
    await page.getByRole('button', { name: 'Compare 2' }).click(); await ready(page);
    t = await mainText(page);
    ok(/^Compare 2: /m.test(t) && /Specifications/.test(t) && /Back to product list to change items/.test(t), '比較表が英語（見出し・表・戻るボタン）');
    ok(!JP.test(stripNames(t)), `比較表に日本語が残らない ${(stripNames(t).match(/.{0,20}[ぁ-んァ-ヶ一-龠].{0,20}/g) || []).slice(0, 3).join(' | ')}`);
    await page.getByRole('button', { name: 'Back to product list to change items' }).click(); await ready(page);
    ok(await page.locator('main ul li button[aria-pressed="true"]').count() === 2, '一覧に戻っても2つ選んだまま');
    await page.locator('header button[lang="ja"]').click(); await page.waitForTimeout(500);
    t = await page.evaluate(() => document.body.innerText);
    ok(/2\/4 選択中/.test(t) && /「比べる」で表にします/.test(t), '日本語に切り替えるとトレイも日本語');
    await page.locator('header button[lang="en"]').click(); await page.waitForTimeout(500);
    await page.locator('[role="region"][aria-label="Items to compare"] button', { hasText: 'Clear' }).click(); await page.waitForTimeout(300);
    await page.locator('header button[lang="ja"]').click(); await page.waitForTimeout(500);
    ok(/商品一覧/.test(await mainText(page)) && await page.evaluate(() => document.documentElement.lang) === 'ja', '「日本語」ボタンで日本語に戻る');
    await ctx.close();

    // ---- 2. 各言語のスクショ＋axe＋はみ出し・押せる物の大きさ ----
    for (const lang of ['ja', 'en']) {
      for (const [w, h, tag, dsf] of [[390, 844, 'm', 2], [1280, 800, 'pc', 1]]) {
        const c = await b.newContext({ viewport: { width: w, height: h }, deviceScaleFactor: dsf, serviceWorkers: 'block' });
        await c.addInitScript((l) => { try { localStorage.setItem('navi:lang', l); } catch {} }, lang);
        const p = await c.newPage();
        for (const [name, hash] of SCENES) {
          if (tag === 'pc' && !['compare-charger', 'list-all', 'results-earbuds'].includes(name)) continue;
          await p.goto(BASE + hash, { waitUntil: 'networkidle' }); await ready(p);
          await p.screenshot({ path: path.join(OUT, `i18n-${lang}-${name}-${tag}.png`), fullPage: true });
          if (tag !== 'm') continue;
          const txt = await mainText(p);
          if (lang === 'en') {
            const left = stripNames(txt).match(/.{0,15}[ぁ-んァ-ヶ一-龠].{0,15}/g) || [];
            ok(left.length === 0, `en ${name}: 商品名も含め日本語なし ${left.slice(0, 3).join(' | ')}`);
          }
          ok(await p.evaluate(() => document.documentElement.scrollWidth <= innerWidth), `${lang} ${name}: 横にはみ出さない`);
          const small = await p.evaluate(() => [...document.querySelectorAll('button, a, input, select, label:has(input)')]
            .filter((e) => !(e.tagName === 'INPUT' && e.closest('label')))  // ラベルの中のチェックボックスは、押せる範囲＝ラベル（44px以上か別に数える）
            .map((e) => { const r = e.getBoundingClientRect(); return { t: (e.innerText || e.getAttribute('aria-label') || '').slice(0, 20), w: r.width, h: r.height }; })
            .filter((r) => r.w > 0 && (r.h < 44 || r.w < 44)));
          ok(small.length === 0, `${lang} ${name}: 44px未満の押せる物 ${small.length}件 ${JSON.stringify(small.slice(0, 3))}`);
          await p.addScriptTag({ content: AXE });
          axeAll[`${lang}-${name}`] = await p.evaluate(async () => {
            // @ts-ignore
            const r = await axe.run(document, { runOnly: { type: 'tag', values: ['wcag2a', 'wcag2aa', 'wcag21aa'] } });
            return r.violations.map((v) => ({ id: v.id, impact: v.impact, n: v.nodes.length, targets: v.nodes.slice(0, 3).map((x) => x.target.join(' ')) }));
          });
        }
        await c.close();
      }
    }
  } finally {
    await b.close();
    srv.kill();
  }
  fs.writeFileSync(path.join(OUT, 'i18n-axe.json'), JSON.stringify(axeAll, null, 1));
  const total = Object.values(axeAll).reduce((s, v) => s + v.length, 0);
  console.log('axe violations:', total);
  for (const [k, v] of Object.entries(axeAll)) for (const x of v) console.log(' ', k, x.id, x.impact, x.n, x.targets.join(' | '));
  console.log(fails ? `NG ${fails}件` : 'すべてOK');
  process.exit(fails ? 1 : 0);
})();
