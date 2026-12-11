// 商品一覧の操作確認：ホーム→一覧→絞り込み・検索・並び→行をタップ→詳細→戻る（状態とスクロール位置が戻るか）。
// タッチ目標（44px未満の押せる物が無いか）も数える。使い方: npx vite build && (. ~/workspace/anker-quiz/build/wk-env.sh; node scripts/list-flow.cjs)
const path = require('path'), { spawn } = require('child_process');
const { webkit } = require('/home/hatch/workspace/anker-quiz/build/tools/node_modules/playwright');
const APP = path.resolve(__dirname, '..');
const PORT = 4319, BASE = `http://127.0.0.1:${PORT}/`;
const ok = (c, m) => { console.log(c ? 'OK ' : 'NG ', m); if (!c) process.exitCode = 1; };
(async () => {
  const srv = spawn(path.join(APP, 'node_modules/.bin/vite'), ['preview', '--port', String(PORT), '--strictPort', '--host', '127.0.0.1'], { cwd: APP, stdio: 'ignore' });
  await new Promise((r) => setTimeout(r, 2500));
  const b = await webkit.launch();
  try {
    for (const [w, h] of [[390, 844], [1280, 800]]) {
      console.log(`--- ${w}px`);
      const page = await (await b.newContext({ viewport: { width: w, height: h }, serviceWorkers: 'block' })).newPage();
      await page.goto(BASE + '#/', { waitUntil: 'networkidle' });
      await page.waitForFunction(() => !document.getElementById('boot'));
      // ホームの入口：「商品一覧を見る」1枚だけ（「おすすめを探す」カードは 2026-12-11 に外した）＋カテゴリのタイル14枚
      ok(await page.getByRole('button', { name: /おすすめを探す/ }).count() === 0, '「おすすめを探す」カードは無い');
      ok(await page.getByRole('button', { name: /商品一覧を見る/ }).count() === 1, '「商品一覧を見る」カードは1枚');
      ok(await page.locator('main ul button').count() === 14, 'カテゴリのタイル14枚も残る');
      ok(await page.evaluate(() => document.getElementById('cats')?.textContent === 'カテゴリを選んで、おすすめを探す'), 'タイルの見出し「カテゴリを選んで、おすすめを探す」');
      { // 1枚目のタイルが最初の画面に見えているか（カードを1枚にして上が詰まったか）
        const t = await page.locator('main ul button').first().boundingBox();
        ok(t && t.y + t.height <= h, `最初のタイルが1画面目に見える（下端 ${Math.round(t.y + t.height)}px / 画面 ${h}px）`);
        const c = await page.getByRole('button', { name: /商品一覧を見る/ }).boundingBox();
        ok(c && c.height >= 44, `「商品一覧を見る」の高さ ${Math.round(c.height)}px（44px以上）`);
      }
      await page.locator('main ul button').first().click();
      await page.waitForURL(/#\/charger\/q\//);
      ok(true, 'タイルからそのまま質問へ');
      await page.goBack();
      await page.waitForFunction(() => !!document.getElementById('cats'));
      await page.evaluate(() => scrollTo(0, 0));
      await page.getByRole('button', { name: /商品一覧を見る/ }).click();
      await page.waitForURL(/#\/list$/);
      await page.waitForFunction(() => document.querySelectorAll('main a[href^="#/list/"]').length > 0);
      await page.waitForTimeout(600);
      ok(await page.locator('main a[href^="#/list/"]').count() === 127, '一覧に127行');
      ok(await page.locator('main section h2').count() === 14, 'カテゴリの見出し14個（カテゴリ順）');
      await page.getByRole('button', { name: /^充電器/ }).click();
      await page.getByRole('button', { name: '安い順' }).click();
      ok((await page.locator('main a[href^="#/list/"]').count()) === 21, '充電器で21行');
      const bands = await page.locator('main section h2').allTextContents();
      ok(bands.length > 1 && bands[0].startsWith('¥5,000未満'), `安い順は価格帯の見出し：${bands.join(' / ')}`);
      ok(/cat=charger/.test(page.url()) && /sort=asc/.test(page.url()), 'URLに絞り込みが入る');
      const prices = await page.locator('main a[href^="#/list/"] .num').allTextContents();
      const nums = prices.map((t) => +t.replace(/\D/g, ''));
      ok(nums.every((v, i) => i === 0 || nums[i - 1] <= v), '安い順に並ぶ');
      await page.getByRole('searchbox').fill('100W');
      const n737 = await page.locator('main a[href^="#/list/"]').count();
      ok(n737 > 0, `「100W」で ${n737} 行`);
      await page.getByRole('searchbox').fill('');
      // 下の方の行を開いて戻る
      const rows = page.locator('main a[href^="#/list/"]');
      const target = rows.nth(15);
      await target.scrollIntoViewIfNeeded();
      const y0 = await page.evaluate(() => scrollY);
      const name = (await target.locator('span').nth(1).locator('span').first().textContent()).trim();
      await target.click();
      await page.waitForURL(/#\/list\/[a-z0-9]+/);
      await page.waitForTimeout(500);
      const body = await page.locator('main').textContent();
      ok(body.includes(name) && body.includes('良い点') && body.includes('気になる点') && body.includes('スペック') && body.includes('税込'), `詳細：${name}`);
      ok(await page.getByRole('button', { name: /おすすめを質問でしぼる/ }).count() === 1, '詳細から質問へ進むボタン');
      await page.getByRole('button', { name: '戻る', exact: true }).click();
      await page.waitForURL(/#\/list\?/);
      await page.waitForTimeout(600);
      const y1 = await page.evaluate(() => scrollY);
      ok((await page.getByRole('button', { name: '安い順' }).getAttribute('aria-pressed')) === 'true' && (await rows.count()) === 21, '戻ると絞り込み・並びが残る');
      ok(Math.abs(y1 - y0) < 4 && y0 > 0, `戻るとスクロール位置が戻る（${y0}→${y1}）`);
      // 0件 → 案内ボタンで戻れる
      await page.getByRole('searchbox').fill('zzzz');
      ok(await page.getByRole('button', { name: /すべてのカテゴリで探す|検索語を消す/ }).count() > 0, '0件で戻り道のボタン');
      await page.getByRole('button', { name: '検索語を消す' }).first().click();
      ok((await rows.count()) === 21, '検索語を消すと元に戻る');
      // タッチ目標
      const small = await page.evaluate(() => [...document.querySelectorAll('main button, main a, main input, main summary, header button')]
        .map((e) => { const r = e.getBoundingClientRect(); return { t: (e.getAttribute('aria-label') || e.textContent || '').trim().slice(0, 20), w: r.width, h: r.height }; })
        .filter((r) => r.w > 0 && (r.h < 44 || r.w < 44)));
      ok(small.length === 0, `44px未満の押せる物：${small.length}件 ${JSON.stringify(small.slice(0, 5))}`);
      // 横はみ出し
      ok(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth), '横にはみ出さない');
    }
  } finally { await b.close(); srv.kill(); }
})();
