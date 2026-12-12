// スクショ（390×844 と 1280×800）と axe-core（WCAG A/AA）を、ビルド済み dist を vite preview で開いて撮る。
// 使い方: npx vite build && (. ~/workspace/anker-quiz/build/wk-env.sh; node scripts/shots.cjs)
// 出力: shots/*.png、shots/axe.json
const fs = require('fs'), path = require('path'), { spawn } = require('child_process');
const { webkit } = require('/home/hatch/workspace/anker-quiz/build/tools/node_modules/playwright');
const AXE = fs.readFileSync('/home/hatch/workspace/tools/axetest/node_modules/axe-core/axe.min.js', 'utf8');
const APP = path.resolve(__dirname, '..');
const OUT = path.join(APP, 'shots');
const PORT = 4328;
const BASE = `http://127.0.0.1:${PORT}/`;

const SCENES = [
  ['01-home', '#/'],
  ['02-wizard-charger-q1', '#/charger/q/what'],
  ['03-wizard-charger-q3', '#/charger/q/cable?what=laptop&where=carry'],
  ['04-results-charger', '#/charger/r?what=laptop&where=carry&cable=want&budget=10000'],
  ['05-compare-charger', '#/charger/c?what=laptop&where=carry&cable=want&budget=10000&_ids=a03,a11,a04,a16'],
  ['06-results-earbuds', '#/earbuds/r?use=commute&prio=quiet&budget=15000'],
  ['07-compare-earbuds', '#/earbuds/c?use=commute&prio=quiet&budget=15000&_ids=b17,b14,b18,b09'],
  ['08-results-relaxed', '#/vacuum/r?mop=yes&floor=step&prio=any&budget=130000'],
  ['09-results-empty', '#/earbuds/r?use=aware&form=cuff&prio=wlc&budget=none'],
  ['10-detail-projector', '#/projector/c?where=living&_ids=b25'],
  ['11-wizard-budget', '#/projector/q/budget?where=living&room=bright&res=any'],
  ['13-wizard-budget-earbuds', '#/earbuds/q/budget?use=commute&prio=quiet'],
  ['14-results-cheap-earbuds', '#/earbuds/r?use=commute&prio=quiet&budget=cheap'],
  ['15-results-cheap-charger', '#/charger/r?what=phone&where=home&cable=c&budget=cheap'],
  ['16-list-all', '#/list'],
  ['17-list-charger-asc', '#/list?cat=charger&sort=asc'],
  ['18-list-search', '#/list?sort=desc&q=soundcore'],
  ['19-list-empty', '#/list?cat=speaker&q=100w'],
  ['20-item-detail', '#/list/b17?cat=earbuds'],
  ['21-list-desc-all', '#/list?sort=desc'],
  ['22-list-earbuds-cat', '#/list?cat=earbuds'],
  ['23-list-pick1', '#/list?cat=charger&pick=a03'],
  ['24-list-pick2', '#/list?cat=earbuds&pick=b17,b14'],
  ['25-list-compare2', '#/list/compare?cat=earbuds&pick=b17,b14'],
  ['26-list-compare4', '#/list/compare?cat=charger&pick=a03,a11,a04,a16'],
  ['27-list-pick-all', '#/list?pick=b17,b14'],
];

(async () => {
  fs.mkdirSync(OUT, { recursive: true });
  const srv = spawn(path.join(APP, 'node_modules/.bin/vite'), ['preview', '--port', String(PORT), '--strictPort', '--host', '127.0.0.1'], { cwd: APP, stdio: 'ignore' });
  await new Promise((r) => setTimeout(r, 2500));
  const b = await webkit.launch();
  const axeAll = {};
  try {
    for (const [w, h, tag, dsf] of [[390, 844, 'm', 2], [1280, 800, 'pc', 1]]) {
      const ctx = await b.newContext({ viewport: { width: w, height: h }, deviceScaleFactor: dsf, serviceWorkers: 'block' });
      const page = await ctx.newPage();
      for (const [name, hash] of SCENES) {
        // 起動表示を飛ばすため、データ読込後に hash を変えるのではなく直接開く
        await page.goto(BASE + hash, { waitUntil: 'networkidle' });
        await page.waitForFunction(() => !document.getElementById('boot'), null, { timeout: 8000 });
        await page.evaluate(() => document.fonts.ready);
        await page.evaluate(async () => {
          const imgs = [...document.images];
          imgs.forEach((i) => { i.loading = 'eager'; });
          await Promise.all(imgs.map((i) => (i.complete ? i.decode().catch(() => {}) : new Promise((r) => { i.onload = i.onerror = r; }))));
        });
        await page.waitForTimeout(600);
        // 全商品の一覧はスマホ（2倍）だと画像の上限 32767px を超えるので、上から切って撮る
        const fullH = await page.evaluate(() => document.documentElement.scrollHeight);
        const opt = fullH * dsf > 32000 ? { clip: { x: 0, y: 0, width: w, height: Math.floor(32000 / dsf) }, fullPage: true } : { fullPage: true };
        await page.screenshot({ path: path.join(OUT, `${name}-${tag}.png`), ...opt });
        if (tag === 'm') {
          await page.addScriptTag({ content: AXE });
          const res = await page.evaluate(async () => {
            // @ts-ignore
            const r = await axe.run(document, { runOnly: { type: 'tag', values: ['wcag2a', 'wcag2aa', 'wcag21aa'] } });
            return r.violations.map((v) => ({ id: v.id, impact: v.impact, n: v.nodes.length, help: v.help, targets: v.nodes.slice(0, 3).map((x) => x.target.join(' ')) }));
          });
          axeAll[name] = res;
        }
      }
      // 読込失敗の状態
      await page.route('**/data/catalog.json', (r) => r.fulfill({ status: 503, body: 'x' }));
      await page.goto(BASE, { waitUntil: 'networkidle' });
      await page.waitForTimeout(800);
      await page.screenshot({ path: path.join(OUT, `12-error-${tag}.png`) });
      await page.unroute('**/data/catalog.json');
      await ctx.close();
    }
    // ダーク（スマホ）
    const dctx = await b.newContext({ viewport: { width: 390, height: 844 }, deviceScaleFactor: 2, colorScheme: 'dark', serviceWorkers: 'block' });
    const dp = await dctx.newPage();
    for (const [name, hash] of [SCENES[0], SCENES[3]]) {
      await dp.goto(BASE + hash, { waitUntil: 'networkidle' });
      await dp.waitForFunction(() => !document.getElementById('boot'), null, { timeout: 8000 });
      await dp.evaluate(async () => { const imgs = [...document.images]; imgs.forEach((i) => { i.loading = 'eager'; }); await Promise.all(imgs.map((i) => i.decode().catch(() => {}))); });
      await dp.waitForTimeout(600);
      await dp.screenshot({ path: path.join(OUT, `${name}-dark.png`), fullPage: true });
    }
    await dctx.close();
  } finally {
    await b.close();
    srv.kill();
  }
  fs.writeFileSync(path.join(OUT, 'axe.json'), JSON.stringify(axeAll, null, 1));
  const total = Object.values(axeAll).reduce((s, v) => s + v.length, 0);
  console.log('shots done; axe violations:', total);
  for (const [k, v] of Object.entries(axeAll)) for (const x of v) console.log(' ', k, x.id, x.impact, x.n, x.targets.join(' | '));
})();
