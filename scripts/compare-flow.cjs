// 一覧から選んで比べる操作の確認（2026-12-12）：一覧→□で2つ→比べる→表→戻る（選択・絞り込み・位置が残る）、
// 別カテゴリ・5つ目の案内、解除、詳細→「ほかと比べる」、おすすめ結果からの比較が今まで通りか。タッチ目標44px以上も数える。
// 使い方: npx vite build && (. ~/workspace/anker-quiz/build/wk-env.sh; node scripts/compare-flow.cjs)
const path = require('path'), { spawn } = require('child_process');
const { webkit } = require('/home/hatch/workspace/anker-quiz/build/tools/node_modules/playwright');
const APP = path.resolve(__dirname, '..');
const PORT = 4320, BASE = `http://127.0.0.1:${PORT}/`;
const ok = (c, m) => { console.log(c ? 'OK ' : 'NG ', m); if (!c) process.exitCode = 1; };
const ROWS = 'main li[data-pid]';
(async () => {
  const srv = spawn(path.join(APP, 'node_modules/.bin/vite'), ['preview', '--port', String(PORT), '--strictPort', '--host', '127.0.0.1'], { cwd: APP, stdio: 'ignore' });
  await new Promise((r) => setTimeout(r, 2500));
  const b = await webkit.launch();
  const small = (page) => page.evaluate(() => [...document.querySelectorAll('main button, main a, main input, main summary, header button, [role=region] button')]
    .map((e) => { const r = e.getBoundingClientRect(); return { t: (e.getAttribute('aria-label') || e.textContent || '').trim().slice(0, 20), w: r.width, h: r.height }; })
    .filter((r) => r.w > 0 && (r.h < 44 || r.w < 44)));
  try {
    for (const [w, h] of [[390, 844], [1280, 800]]) {
      console.log(`--- ${w}px`);
      const page = await (await b.newContext({ viewport: { width: w, height: h }, serviceWorkers: 'block' })).newPage();
      await page.goto(BASE + '#/list', { waitUntil: 'networkidle' });
      await page.waitForFunction(() => !document.getElementById('boot'));
      await page.waitForSelector(ROWS);
      ok(await page.locator('main button[aria-label^="比べる："]').count() === 127, '全127行に「比べる」チェック');
      ok(await page.getByRole('region', { name: '比べる商品' }).count() === 0, '選ぶ前はトレイが出ない');
      const t0 = Date.now();
      // 「すべて」の一覧で、イヤホンの行を1つ選ぶ → 一覧がイヤホンにしぼられ、選んだ行は指の下に残る
      const first = page.locator(`${ROWS}[data-pid="b17"] button`);
      await first.scrollIntoViewIfNeeded();
      const y0 = (await first.boundingBox()).y;
      await first.click();
      await page.waitForTimeout(300);
      ok(/cat=earbuds/.test(page.url()) && /pick=b17/.test(page.url()), '1つ目でイヤホンにしぼり、URLに選択が入る');
      ok((await page.locator(ROWS).count()) === 14, 'イヤホン14行');
      const y1 = (await page.locator(`${ROWS}[data-pid="b17"] button`).boundingBox()).y;
      ok(Math.abs(y1 - y0) < 4, `選んだ行の位置が動かない（${Math.round(y0)}→${Math.round(y1)}）`);
      const tray = page.getByRole('region', { name: '比べる商品' });
      ok((await tray.textContent()).includes('1/4 選択中') && (await tray.textContent()).includes('イヤホンどうし'), 'トレイ：1/4 選択中（イヤホンどうし）');
      ok(await tray.getByRole('button', { name: /比べる/ }).isDisabled(), '1つだけでは「比べる」は押せない（案内あり）');
      await page.locator(`${ROWS}[data-pid="b14"] button`).click();
      ok((await page.locator(`${ROWS}[data-pid="b14"] button`).getAttribute('aria-pressed')) === 'true', '2つ目を選択');
      await tray.getByRole('button', { name: '2件を比べる' }).click();
      await page.waitForURL(/#\/list\/compare\?/);
      await page.waitForTimeout(500);
      ok(Date.now() - t0 < 8000, `一覧→比較まで3タップ（${Date.now() - t0}ms）`);
      const body = await page.locator('main').textContent();
      ok(await page.locator('main thead th[scope=col]').count() === 3, '比較表に2商品の列');
      ok(['良い点', '気になる点', 'スペック', 'ノイズキャンセリング', 'いちばん良い値'].every((x) => body.includes(x)), '良い点・気になる点・スペック・印の説明が出る');
      ok((await page.locator('header').textContent()).includes('イヤホン 2件を比べる'), '見出し「イヤホン 2件を比べる」');
      ok((await small(page)).length === 0, `比較画面：44px未満の押せる物 ${JSON.stringify(await small(page))}`);
      // 戻る → 選択・絞り込みが残る
      await page.getByRole('button', { name: '戻る', exact: true }).click();
      await page.waitForURL(/#\/list\?/);
      await page.waitForTimeout(500);
      ok((await page.locator(`${ROWS}[data-pid="b17"] button`).getAttribute('aria-pressed')) === 'true' && /cat=earbuds/.test(page.url()), '戻ると選択・絞り込みが残る');
      // 「選び直す」ボタンからも戻れる
      await tray.getByRole('button', { name: '2件を比べる' }).click();
      await page.waitForURL(/#\/list\/compare\?/);
      await page.getByRole('button', { name: /商品一覧に戻って選び直す/ }).click();
      await page.waitForURL(/#\/list\?/);
      await page.waitForTimeout(600);
      ok(true, '比較画面の「商品一覧に戻って選び直す」で一覧へ');
      // 4つまで
      const ebIds = await page.locator(ROWS).evaluateAll((els) => els.map((e) => e.dataset.pid));
      for (const id of ebIds.filter((x) => x !== 'b17' && x !== 'b14').slice(0, 3)) await page.locator(`${ROWS}[data-pid="${id}"] button`).click({ force: true });
      const tt = await tray.textContent();
      ok(tt.includes('4/4') && tt.includes('4つまで'), `5つ目は選ばれず「4つまで」の案内（${tt}）`);
      // 別カテゴリ
      await page.getByRole('button', { name: /^すべて/ }).click();
      await page.locator(`${ROWS}[data-pid="a03"] button`).click({ force: true });
      ok((await page.locator(`${ROWS}[data-pid="a03"] button`).getAttribute('aria-pressed')) === 'false' && (await tray.textContent()).includes('イヤホンどうし'), '別カテゴリは選べず、理由を案内');
      // 外す → 解除
      await page.locator(`${ROWS}[data-pid="b17"] button`).click();
      ok((await tray.textContent()).includes('3/4'), 'もう一度押すと外れる');
      await tray.getByRole('button', { name: '解除' }).click();
      ok(await tray.count() === 0 && !/pick=/.test(page.url()), '「解除」で全部外れてトレイが消える');
      // 詳細 → ほかと比べる
      await page.locator(`${ROWS}[data-pid="a03"] a`).click();
      await page.waitForURL(/#\/list\/a03/);
      await page.getByRole('button', { name: /この商品をほかの充電器と比べる/ }).click();
      await page.waitForURL(/#\/list\?/);
      await page.waitForTimeout(300);
      ok(/cat=charger/.test(page.url()) && (await page.locator(`${ROWS}[data-pid="a03"] button`).getAttribute('aria-pressed')) === 'true', '詳細の「ほかの充電器と比べる」→充電器の一覧で選択済み');
      ok((await small(page)).length === 0, `一覧（トレイ表示中）：44px未満の押せる物 ${JSON.stringify(await small(page))}`);
      ok(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth), '横にはみ出さない');
      { // トレイが最後の行を隠さない
        await page.evaluate(() => scrollTo(0, document.body.scrollHeight));
        await page.waitForTimeout(200);
        const last = await page.locator(ROWS).last().boundingBox();
        const tb = await tray.boundingBox();
        ok(last.y + last.height <= tb.y, '一番下までスクロールすると、最後の行がトレイに隠れない');
      }
      // 壊れたURL
      await page.goto(BASE + '#/list/compare?pick=zzz', { waitUntil: 'networkidle' });
      await page.waitForTimeout(400);
      ok(await page.getByRole('button', { name: '商品一覧に戻って選ぶ' }).count() === 1, '無い商品の比較URL→一覧に戻るボタン');
      await page.goto(BASE + '#/list/compare?pick=a03,b17,a11', { waitUntil: 'networkidle' });
      await page.waitForTimeout(400);
      ok(await page.locator('main thead th[scope=col]').count() === 3, '別カテゴリが混ざったURLは同じカテゴリだけで比べる');
      // おすすめ結果からの比較は今まで通り
      await page.goto(BASE + '#/charger/r?what=laptop&where=carry&cable=want&budget=10000', { waitUntil: 'networkidle' });
      await page.waitForTimeout(400);
      await page.getByRole('button', { name: /件を比べる/ }).click();
      await page.waitForURL(/#\/charger\/c\?/);
      await page.waitForTimeout(400);
      ok((await page.locator('main thead th[scope=col]').count()) >= 3, 'おすすめ結果→比べる（今まで通り）');
      await page.getByRole('button', { name: '戻る', exact: true }).click();
      await page.waitForURL(/#\/charger\/r\?/);
      ok(true, '比較→戻るでおすすめ結果へ');
    }
  } finally { await b.close(); srv.kill(); }
})();
